import http from 'node:http';
import path from 'node:path';
import { contentType, discardRest, readBody, readJson } from './http/body.js';
import { clientAddress } from './http/client-address.js';
import { HttpError, toHttpError } from './http/errors.js';
import { securityHeaders } from './http/headers.js';
import { sessionCookie } from './http/session-cookie.js';
import { loadStaticFiles, sendStaticFile } from './http/static-files.js';
import { accountRoutes } from './routes/account.js';
import { dataRoutes } from './routes/data.js';
import { phoneRoutes } from './routes/phone.js';
import { signInRoutes } from './routes/sign-in.js';
import { Limiter } from './security/limiter.js';

const ROUTES = new Map(Object.entries({ ...signInRoutes, ...accountRoutes, ...dataRoutes, ...phoneRoutes }));
const UPLOADS_EACH = 3, UPLOADS_ALL = 12; // at once. Each may hold 15 MB in memory
const PUBLIC = path.join(import.meta.dirname, '../public');

function sendJson(res, status, value) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(body);
}

export function createApp({ config, store, backups = null, publicFolder = PUBLIC }) {
  const limiter = new Limiter(), uploading = new Map();
  // While developing, edits to pages show without a restart.
  const loaded = loadStaticFiles(publicFolder), files = () => (config.production ? loaded : loadStaticFiles(publicFolder));
  const headers = Object.entries(securityHeaders(config.production));
  const cookie = sessionCookie(config.production);
  const { host } = new URL(config.origin);

  // Against other sites acting for a signed-in person: the cookie is SameSite=Strict,
  // and every change must also name our own origin.
  function checkOrigin(req) {
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin') throw new HttpError(403, 'Wrong origin.');
    if (req.method !== 'GET' && req.headers.origin !== config.origin) throw new HttpError(403, 'Wrong origin.');
  }

  function findSession(req) {
    const token = cookie.read(req);
    const session = token && store.sessions.find(token);
    if (!session) throw new HttpError(401, 'Please sign in.', { code: 'signed-out' });
    return session;
  }

  // Takes a place before any byte is read, and gives it back whatever happens.
  function uploadPlace(userId) {
    const mine = uploading.get(userId) ?? 0, all = [...uploading.values()].reduce((a, b) => a + b, 0);
    if (mine >= UPLOADS_EACH || all >= UPLOADS_ALL) throw new HttpError(503, 'Too many uploads at once. Try again in a moment.', { wait: 5 });
    uploading.set(userId, mine + 1);
    return () => { const left = uploading.get(userId) - 1; if (left) uploading.set(userId, left); else uploading.delete(userId); };
  }

  async function handleApi(route, search, req, res) {
    const ctx = {
      config, store, limiter, cookie, req, res, query: new URLSearchParams(search), body: {},
      address: clientAddress(req.socket.remoteAddress, req.headers['x-forwarded-for'], config.trustProxy),
    };
    if (route.access !== 'key') checkOrigin(req); // the phone is not a browser and has no cookie
    if (route.access === 'user') ctx.session = findSession(req);

    if (!route.types) return answer(route, ctx);
    route.before?.(ctx);
    const done = uploadPlace(ctx.session.user_id);
    try { return await answer(route, ctx); } finally { done(); }
  }

  async function answer(route, ctx) {
    const { req, res } = ctx;
    if (route.types) {
      ctx.type = contentType(req);
      if (!route.types.includes(ctx.type)) throw new HttpError(415, 'That kind of file is not accepted.');
      ctx.raw = await readBody(req, route.maxBody);
    } else if (route.maxBody) {
      ctx.body = await readJson(req, route.maxBody);
    }

    if (route.access === 'user') {
      // Checked again after the body arrived: a slow upload must not outlive a revoked session.
      ctx.user = store.sessions.stillOpen(ctx.session) && store.accounts.byId(ctx.session.user_id);
      if (!ctx.user) throw new HttpError(401, 'Please sign in.', { code: 'signed-out' });
    }
    const value = await route.handle(ctx);
    if (!res.headersSent) sendJson(res, 200, value);
  }

  async function handle(req, res) {
    for (const [name, value] of headers) res.setHeader(name, value);
    const [url, search = ''] = req.url.split('?');
    if (url === '/healthz') return sendJson(res, 200, { ok: true });
    // For an uptime monitor: a failing answer means no good backup for more than a day.
    if (url === '/healthz/backup') return sendJson(res, backups && !backups.late() ? 200 : 503, { ok: !!backups && !backups.late() });
    // A wrong Host means DNS rebinding or a misrouted request.
    if (req.headers.host !== host) throw new HttpError(421, 'Wrong host.');
    if (url.startsWith('/api/')) {
      const route = ROUTES.get(`${req.method} ${url}`);
      if (route) return handleApi(route, search, req, res);
    } else if (sendStaticFile(files(), url, req, res)) {
      return undefined;
    }
    throw new HttpError(404, 'Not found.');
  }

  function answerError(e, req, res) {
    if (res.headersSent || req.socket.destroyed) return res.destroy();
    const known = toHttpError(e);
    if (!known) {
      // Route and stack only. Bodies hold health and money data and must never reach a log.
      console.error(new Date().toISOString(), req.method, req.url.split('?')[0], e.stack);
    }
    const { status, message, code, wait } = known ?? { status: 500, message: 'Something went wrong on our side.' };
    if (wait) res.setHeader('Retry-After', wait);
    if (!req.complete) discardRest(req);
    sendJson(res, status, { error: message, code });
  }

  const server = http.createServer({ maxHeaderSize: 16 * 1024 }, (req, res) => {
    handle(req, res).catch((e) => answerError(e, req, res));
  });
  server.headersTimeout = 10_000;
  server.timeout = 120_000; // a connection where nothing moves
  server.requestTimeout = 120_000; // a book can take a while on a slow phone connection

  store.tidy();
  const tidy = setInterval(() => store.tidy(), 3_600_000);
  tidy.unref();
  server.on('close', () => { clearInterval(tidy); limiter.close(); });
  return server;
}
