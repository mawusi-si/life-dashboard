import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../server/app.js';
import { openStore } from '../../server/store/index.js';
import { newKey } from '../../server/security/cipher.js';
import { totpAt } from '../../server/security/totp.js';
import { clientAddress } from '../../server/http/client-address.js';
import { loadConfig } from '../../server/config.js';

const PASSWORD = 'plum kettle orbit';
let app, folder;

// A real server on a free port. trustProxy lets each test use its own address, so limits do not mix.
async function startApp(over = {}) {
  const store = openStore({ file: ':memory:', mainKey: newKey() });
  const config = { production: false, origin: 'http://localhost', trustProxy: true, signupsOpen: true, ...over };
  const probe = http.createServer().listen(0, '127.0.0.1');
  await new Promise((r) => probe.once('listening', r));
  const { port } = probe.address();
  await new Promise((r) => probe.close(r));
  if (!over.origin) config.origin = `http://localhost:${port}`;
  const server = createApp({ config, store, publicFolder: folder });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { port, config, store, server, close: () => new Promise((r) => { server.close(() => { store.close(); r(); }); server.closeAllConnections(); }) };
}

let lastAddress = 0;
function client(a = app) {
  const address = `10.0.0.${++lastAddress}`;
  let jar = '';
  const send = (method, url, body, { headers = {}, raw, chunked } = {}) => new Promise((resolve, reject) => {
    const data = raw ?? (body === undefined ? undefined : JSON.stringify(body));
    const req = http.request({ host: '127.0.0.1', port: a.port, method, path: url, headers: {
      Host: new URL(a.config.origin).host, 'X-Forwarded-For': address, ...(jar ? { Cookie: jar } : {}),
      ...(method === 'GET' ? {} : { Origin: a.config.origin, 'Content-Type': 'application/json' }),
      ...(data === undefined || chunked ? {} : { 'Content-Length': Buffer.byteLength(data) }), ...headers,
    } }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => {
        const set = res.headers['set-cookie']?.[0];
        if (set) jar = set.split(';')[0];
        const buffer = Buffer.concat(parts);
        let json; try { json = JSON.parse(buffer); } catch { /* not JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, json, buffer });
      });
    });
    req.on('error', reject);
    req.end(data);
  });
  return { send, get: (u, o) => send('GET', u, undefined, o), post: (u, b = {}, o) => send('POST', u, b, o), put: (b, o) => send('PUT', '/api/record', b, o), cookie: () => jar, useCookie: (c) => { jar = c; } };
}
async function member(username, a = app) {
  const c = client(a), r = await c.post('/api/signup', { username, password: PASSWORD });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return Object.assign(c, { recovery: r.json.recovery });
}

before(async () => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-'));
  fs.writeFileSync(path.join(folder, 'index.html'), '<!doctype html><title>t</title>');
  fs.writeFileSync(path.join(folder, 'notes.txt'), 'not served');
  app = await startApp();
});
after(async () => { await app.close(); fs.rmSync(folder, { recursive: true }); });

test('sign-up: good, taken, bad name, weak password', async () => {
  const a = await member('ama');
  assert.equal((await a.get('/api/me')).json.username, 'ama');
  const c = client(), status = async (b) => (await c.post('/api/signup', b)).status;
  assert.equal(await status({ username: 'AMA', password: PASSWORD }), 409);
  assert.equal(await status({ username: 'a b', password: PASSWORD }), 400);
  assert.equal(await status({ username: 'kofi', password: 'short' }), 400);
  assert.equal(await status({ username: { $ne: 1 }, password: PASSWORD }), 400);
});

test('sign-up can be closed', async () => {
  const closed = await startApp({ signupsOpen: false });
  assert.equal((await client(closed).post('/api/signup', { username: 'ama', password: PASSWORD })).status, 403);
  await closed.close();
});

test('every private route refuses a visitor without a session', async () => {
  const c = client();
  for (const [m, u] of [['GET', '/api/me'], ['GET', '/api/security'], ['GET', '/api/records'], ['GET', '/api/blob?id=x'], ['PUT', '/api/record'], ...['logout', 'logout-others', 'password', 'recovery-code', '2step/start', '2step/confirm', '2step/off', 'phone-key', 'phone-key/off', 'account/delete', 'blob', 'blob/delete'].map((x) => ['POST', `/api/${x}`])]) {
    assert.equal((await c.send(m, u, m === 'GET' ? undefined : {})).status, 401, `${m} ${u}`);
  }
});

test('sign-in: same answer for a wrong password and an unknown name, then a limit', async () => {
  await member('esi');
  const c = client();
  const wrong = await c.post('/api/login', { username: 'esi', password: 'nope' }), unknown = await c.post('/api/login', { username: 'nobody', password: 'nope' });
  assert.deepEqual([wrong.status, wrong.json], [unknown.status, unknown.json]);
  assert.equal((await c.post('/api/login', { username: ' Esi ', password: PASSWORD })).status, 200);
  const g = client();
  let last; for (let i = 0; i < 11; i++) last = await g.post('/api/login', { username: 'esi', password: `bad${i}` });
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers['retry-after']) > 0);
  assert.equal((await g.post('/api/login', { username: 'esi', password: PASSWORD })).status, 429);
  assert.equal((await client().post('/api/login', { username: 'esi', password: PASSWORD })).status, 200, 'the owner elsewhere is not locked out');
});

test('cookie: hidden from scripts, strict, and secure in production', async () => {
  const flags = (await client().post('/api/signup', { username: 'cookie1', password: PASSWORD })).headers['set-cookie'][0];
  assert.match(flags, /^sid=[\w-]{43}; Path=\/; HttpOnly; SameSite=Strict/);
  const live = await startApp({ production: true, origin: 'https://dash.example' });
  const r = await client(live).post('/api/signup', { username: 'cookie1', password: PASSWORD });
  assert.match(r.headers['set-cookie'][0], /^__Host-sid=.*; Secure$/);
  assert.ok(r.headers['strict-transport-security']);
  await live.close();
});

test('other sites cannot act for a signed-in person', async () => {
  const a = await member('csrf1'), body = { kind: 'todos', key: 't1', version: 0, data: { text: 'x' } };
  assert.equal((await a.put(body, { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await a.put(body, { headers: { Origin: 'null' } })).status, 403);
  assert.equal((await a.put(body, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await a.get('/api/records', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await a.put(body, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await a.get('/api/me', { headers: { Host: 'evil.example' } })).status, 421);
  assert.equal((await a.put(body)).status, 200);
});

test('records: save, conflict, changes, bad input', async () => {
  const a = await member('rec1'), save = (o) => a.put({ kind: 'todos', key: 't1', version: 0, data: { text: 'one' }, ...o });
  assert.deepEqual((await save()).json, { version: 1, revision: 1 });
  const again = await save();
  assert.deepEqual([again.status, again.json.code], [409, 'conflict']);
  await save({ version: 1, data: null });
  assert.equal((await a.get('/api/records?since=1')).json.records[0].data, null);
  for (const bad of [{ kind: 'users' }, { key: '../../x' }, { version: -1 }, { version: '1' }, { data: { text: 5 } }, { data: undefined }]) assert.equal((await save(bad)).status, 400, JSON.stringify(bad));
  for (const bad of ['-1', 'x', '1.5', '1e999']) assert.equal((await a.get(`/api/records?since=${bad}`)).status, 400);
  assert.equal((await a.put(undefined, { raw: '{bad' })).status, 400);
  assert.equal((await a.put(undefined, { raw: '[]' })).status, 400);
});

test('one account cannot reach another', async () => {
  const a = await member('own1'), b = await member('own2');
  await a.put({ kind: 'days', key: '2027-01-01', version: 0, data: { evening: 'private' } });
  const book = { title: 'T', author: 'A', chapters: [{ title: 'C', paras: ['p'] }] };
  const { id } = (await a.post('/api/blob', book)).json;
  assert.deepEqual((await b.get('/api/records')).json.records, []);
  assert.equal((await b.get(`/api/blob?id=${id}`)).status, 404);
  await b.post('/api/blob/delete', { id });
  assert.deepEqual((await a.get(`/api/blob?id=${id}`)).json, book);
});

test('uploads: only pictures and books, and only up to the size limit', async () => {
  const a = await member('up1');
  const send = (type, raw) => a.post('/api/blob', undefined, { raw, headers: { 'Content-Type': type } });
  assert.equal((await send('text/html', '<script>')).status, 415);
  assert.equal((await send('image/svg+xml', '<svg/>')).status, 415);
  assert.equal((await send('image/jpeg', '<script>alert(1)</script>')).status, 400);
  assert.equal((await send('application/json', '{"html":"x"}')).status, 400);
  assert.equal((await send('image/jpeg', Buffer.alloc(16 * 1024 * 1024))).status, 413);
  assert.equal((await a.put(undefined, { raw: Buffer.alloc(600 * 1024, 32), chunked: true })).status, 413, 'size not announced');
  assert.equal((await a.get('/api/me')).status, 200, 'the server carries on');
});

test('password change needs the old one and ends other sessions', async () => {
  const a = await member('pw1'), other = client(), next = 'seven river lamps';
  await other.post('/api/login', { username: 'pw1', password: PASSWORD });
  const stolen = a.cookie();
  assert.equal((await a.post('/api/password', { password: 'wrong', next })).status, 403);
  assert.equal((await a.post('/api/password', { password: PASSWORD, next: 'short' })).status, 400);
  assert.equal((await a.post('/api/password', { password: PASSWORD, next })).status, 200);
  assert.equal((await a.get('/api/me')).status, 200);
  assert.equal((await other.get('/api/me')).status, 401);
  other.useCookie(stolen);
  assert.equal((await other.get('/api/me')).status, 401);
  assert.equal((await client().post('/api/login', { username: 'pw1', password: next })).status, 200);
});

const secretOf = (b32) => { const bits = [...b32].map((ch) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5, '0')).join(''); return Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))); };
test('2-step: needed at sign-in, works once, recovery code gets past it once', async () => {
  const a = await member('two1');
  assert.equal((await a.post('/api/2step/start', { password: 'wrong' })).status, 403);
  const secret = secretOf((await a.post('/api/2step/start', { password: PASSWORD })).json.secret), step = Math.floor(Date.now() / 30000);
  assert.equal((await a.post('/api/2step/confirm', { code: '000000' })).status, 400);
  assert.equal((await a.post('/api/2step/confirm', { code: totpAt(secret, step) })).status, 200);
  const c = client(), login = (code) => c.post('/api/login', { username: 'two1', password: PASSWORD, code });
  assert.equal((await login()).json.code, 'need-code');
  assert.equal((await login(totpAt(secret, step))).status, 401, 'a spent code');
  assert.equal((await login(totpAt(secret, step + 1))).status, 200);
  const r = client(), recover = (recovery) => r.post('/api/recover', { username: 'two1', recovery, password: 'seven river lamps' });
  assert.equal((await recover('AAAA-BBBB')).status, 401);
  const done = await recover(a.recovery);
  assert.equal(done.status, 200);
  assert.notEqual(done.json.recovery, a.recovery);
  assert.equal((await a.get('/api/me')).status, 401);
  assert.equal((await recover(a.recovery)).status, 401);
  assert.equal((await r.get('/api/me')).json.twoStep, false);
});

test('phone key: adds steps and period days, and nothing else', async () => {
  const a = await member('phone1'), { key } = (await a.post('/api/phone-key', { password: PASSWORD })).json, p = client();
  const send = (body, k = key) => p.post('/api/phone', body, { headers: { Authorization: `Bearer ${k}`, Origin: '' } });
  const live = async () => (await a.get('/api/records')).json.records.find((r) => r.key === 'live').data;
  assert.equal((await send({ steps: '8,432', date: '2027-01-04', period: ['2027-01-03'] })).status, 200);
  await send({ steps: 500, date: '2027-01-04' });
  assert.equal((await live()).steps['2027-01-04'], 8432);
  assert.equal((await live()).flow['2027-01-03'], 'Logged');
  assert.equal((await send({ steps: 'many', date: '2027-01-04' })).status, 400);
  assert.equal((await send({ steps: 5, date: '__proto__' })).status, 400);
  assert.equal((await send({}, 'x'.repeat(43))).status, 401);
  assert.equal((await p.get('/api/records', { headers: { Authorization: `Bearer ${key}` } })).status, 401);
  await a.post('/api/phone-key/off');
  assert.equal((await send({ steps: 5, date: '2027-01-04' })).status, 401);
});

test('sign-out and account deletion', async () => {
  const a = await member('bye1'), stolen = a.cookie();
  const out = await a.post('/api/logout');
  assert.match(out.headers['set-cookie'][0], /Max-Age=0/);
  a.useCookie(stolen);
  assert.equal((await a.get('/api/me')).status, 401);
  await a.post('/api/login', { username: 'bye1', password: PASSWORD });
  assert.equal((await a.post('/api/account/delete', { password: 'wrong' })).status, 403);
  assert.equal((await a.post('/api/account/delete', { password: PASSWORD })).status, 200);
  assert.equal((await client().post('/api/login', { username: 'bye1', password: PASSWORD })).status, 401);
});

test('files: safety headers, no way outside the folder', async () => {
  const c = client(), home = await c.get('/');
  assert.equal(home.status, 200);
  assert.match(home.headers['content-security-policy'], /default-src 'none'.*require-trusted-types-for 'script'/);
  assert.equal(home.headers['x-content-type-options'], 'nosniff');
  assert.equal((await c.get('/', { headers: { 'If-None-Match': home.headers.etag } })).status, 304);
  for (const bad of ['/../package.json', '/%2e%2e/package.json', '/..%2fserver/index.js', '//etc/passwd', '/notes.txt', '/api', '/api/nope', '/api/constructor']) assert.equal((await c.get(bad)).status, 404, bad);
});

test('an unexpected error says nothing about its cause', async (t) => {
  const a = await member('err1'), log = t.mock.method(console, 'error', () => {});
  t.mock.method(app.store.records, 'since', () => { throw new Error('SECRET DETAIL'); });
  const r = await a.get('/api/records?since=0');
  assert.equal(r.status, 500);
  assert.ok(!r.buffer.includes('SECRET'));
  assert.equal(log.mock.callCount(), 1);
});

test('addresses: forged ones are ignored, IPv6 counts per /64', () => {
  assert.equal(clientAddress('1.1.1.1', '9.9.9.9', false), '1.1.1.1');
  assert.equal(clientAddress('1.1.1.1', 'forged, 2.2.2.2', true), '2.2.2.2');
  assert.equal(clientAddress('::ffff:1.2.3.4', undefined, false), '1.2.3.4');
  assert.equal(clientAddress('2001:db8:0:1::5', undefined, false), clientAddress('2001:0db8::1:ffff:0:0:9', undefined, false));
  assert.equal(clientAddress('::1', undefined, true), '0:0:0:0');
});

test('config: refuses to run unsafely in production', () => {
  const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-')), live = { NODE_ENV: 'production', DATA_DIR };
  const DATA_KEY = newKey().toString('base64'), APP_ORIGIN = 'https://dash.example';
  assert.throws(() => loadConfig({ ...live, DATA_KEY }), /APP_ORIGIN/);
  assert.throws(() => loadConfig({ ...live, DATA_KEY, APP_ORIGIN: 'http://dash.example' }), /https/);
  assert.throws(() => loadConfig({ ...live, DATA_KEY, APP_ORIGIN: 'nonsense' }), /APP_ORIGIN/);
  assert.throws(() => loadConfig({ ...live, APP_ORIGIN }), /DATA_KEY/);
  assert.throws(() => loadConfig({ ...live, APP_ORIGIN, DATA_KEY: 'short' }), /32 bytes/);
  const DATA_KEY_FILE = path.join(DATA_DIR, 'key'); fs.writeFileSync(DATA_KEY_FILE, `${DATA_KEY}\n`);
  assert.deepEqual(loadConfig({ ...live, APP_ORIGIN, DATA_KEY_FILE }).store.mainKey, Buffer.from(DATA_KEY, 'base64'));
  assert.throws(() => loadConfig({ ...live, APP_ORIGIN, DATA_KEY, DATA_KEY_FILE }), /not both/);
  assert.throws(() => loadConfig({ ...live, APP_ORIGIN, DATA_KEY, BACKUP_KEEP: '0' }), /BACKUP_KEEP/);
  assert.equal(loadConfig({ ...live, APP_ORIGIN, DATA_KEY }).production, true);
  assert.ok(!fs.existsSync(path.join(DATA_DIR, 'dev.key')));
  fs.rmSync(DATA_DIR, { recursive: true });
});

// ---- Found in the stage 6 review ----
test('removing records that never existed leaves nothing behind', async () => {
  const c = await member('ghosts'), user = app.store.accounts.byName('ghosts');
  for (let i = 0; i < 20; i++) assert.equal((await c.put({ kind: 'todos', key: `x${i}`, version: 0, data: null })).status, 200);
  assert.equal(app.store.records.since(user, 0).records.length, 0);
  await c.put({ kind: 'todos', key: 'a', version: 0, data: { text: 'x' } });
  assert.equal((await c.put({ kind: 'todos', key: 'a', version: 1, data: null })).json.version, 2);
  assert.equal((await c.put({ kind: 'todos', key: 'a', version: 2, data: null })).json.version, 2);
  assert.equal((await c.put({ kind: 'todos', key: 'a', version: 2, data: { text: 'back' } })).status, 200);
});

test('crafted uploads are refused before they can eat memory', async () => {
  const c = await member('crafted'), send = (raw, type) => c.post('/api/blob', undefined, { raw, headers: { 'Content-Type': type } });
  const parts = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(8000, Buffer.from([0xff, 0xe0, 0, 2])), Buffer.from([0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9])]);
  assert.equal((await send(parts, 'image/jpeg')).status, 400);
  assert.equal((await send(Buffer.from('['.repeat(100000)), 'application/json')).status, 400);
  const book = { title: 'He said "[[[[[["', author: 'a \\', chapters: [{ title: '{{{{{{', paras: ['[[[[[[ \\" {{{{'] }] };
  assert.equal((await send(Buffer.from(JSON.stringify(book)), 'application/json')).status, 200);
});

test('uploads: only a few at once for each person, and places are given back', async () => {
  const c = await member('uploads'), open = [];
  const hold = () => new Promise((r) => { const req = http.request({ host: '127.0.0.1', port: app.port, method: 'POST', path: '/api/blob', headers: { Host: new URL(app.config.origin).host, Origin: app.config.origin, Cookie: c.cookie(), 'Content-Type': 'application/json', 'Content-Length': 1000 } }); req.on('error', () => {}); req.write('{'); open.push(req); setTimeout(r, 40); });
  await hold(); await hold(); await hold();
  const small = () => c.post('/api/blob', undefined, { raw: Buffer.from('{"title":"a","chapters":[]}'), headers: { 'Content-Type': 'application/json' } });
  const refused = await small();
  assert.deepEqual([refused.status, refused.headers['retry-after']], [503, '5']);
  open.forEach((r) => r.destroy());
  await new Promise((r) => setTimeout(r, 80));
  assert.equal((await small()).status, 200);
});

test('a full server takes nothing new, but removing and reading still work', async () => {
  const store = openStore({ file: ':memory:', mainKey: newKey(), limits: { totalBytes: 400_000 } }), user = store.accounts.create({ username: 'a', passwordHash: 'x', recoveryHash: 'y' });
  let n = 0;
  assert.throws(() => { for (; n < 500; n++) store.records.put(user, 'answers', `a${n}`, 0, { text: 'x'.repeat(8000) }); }, /server is full/);
  assert.ok(n > 10);
  assert.throws(() => store.blobs.add(user, 'image/jpeg', Buffer.alloc(10)), /server is full/);
  assert.throws(() => store.room(), /server is full/);
  for (let i = 0; i < n; i++) store.records.put(user, 'answers', `a${i}`, 1, null);
  store.records.put(user, 'answers', 'new', 0, { text: 'fits again' });
  store.close();
});

test('2-step codes: tries are counted per account, whatever the address', async () => {
  const c = await member('codes'), { json: { secret } } = await c.post('/api/2step/start', { password: PASSWORD });
  assert.ok(secret);
  const key = app.store.accounts.totpSecret(app.store.accounts.byName('codes')), step = Math.floor(Date.now() / 30000);
  assert.equal((await c.post('/api/2step/confirm', { code: totpAt(key, step) })).status, 200);
  const seen = [];
  for (let i = 0; i < 11; i++) seen.push((await client().post('/api/login', { username: 'codes', password: PASSWORD, code: '000000' })).status);
  assert.deepEqual([seen[9], seen[10]], [401, 429]);
});

test('signing in again in the same browser closes its old session', async () => {
  const c = await member('again'), old = c.cookie();
  await c.post('/api/login', { username: 'again', password: PASSWORD });
  assert.equal((await c.get('/api/security')).json.sessions, 1);
  c.useCookie(old);
  assert.equal((await c.get('/api/me')).status, 401);
});

test('a device signed out while its password was being checked cannot finish the action', async () => {
  const c = await member('racing'), user = app.store.accounts.byName('racing');
  const slow = c.post('/api/recovery-code', { password: PASSWORD });
  await new Promise((r) => setTimeout(r, 30));
  app.store.sessions.endAll(user.id);
  assert.equal((await slow).status, 401);
});

test('the backup check for monitors says whether backups are on time, and nothing else', async () => {
  const c = client();
  assert.equal((await c.get('/healthz/backup')).status, 503);
});
