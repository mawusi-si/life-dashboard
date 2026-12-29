import { HttpError } from '../http/errors.js';
import { checkBook, checkRecord, tooDeep } from '../domain/schema.js';
import { cleanJpeg } from '../domain/jpeg.js';
import { MINUTE, limit, text } from './shared.js';

const HEAVY_BYTES = 2 * 1024 * 1024;
const wholeNumber = (n) => Number.isSafeInteger(n) && n >= 0;

function listRecords({ store, limiter, user, query }) {
  limit(limiter, `read:${user.id}`, 90, MINUTE);
  const since = Number(query.get('since') || 0);
  if (!wholeNumber(since)) throw new HttpError(400, 'Bad revision.');
  // Opening a big account keeps the server busy for a moment, so that is allowed less often.
  if (store.records.bytesSince(user, since) > HEAVY_BYTES) limit(limiter, `read-heavy:${user.id}`, 12, MINUTE);
  return store.records.since(user, since);
}

function saveRecord({ store, limiter, user, body }) {
  limit(limiter, `write:${user.id}`, 400, MINUTE);
  const kind = text(body.kind, 20), key = text(body.key, 40);
  if (!wholeNumber(body.version) || body.data === undefined) throw new HttpError(400, 'Bad save.');
  return store.records.put(user, kind, key, body.version, checkRecord(kind, key, body.data));
}

const cleaners = {
  'image/jpeg': cleanJpeg,
  'application/json': (raw) => {
    if (tooDeep(raw)) throw new HttpError(400, 'Bad book.');
    let book;
    try { book = JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400, 'Bad book.'); }
    return Buffer.from(JSON.stringify(checkBook(book)));
  },
};

function addBlob({ store, user, raw, type }) {
  return { id: store.blobs.add(user, type, cleaners[type](raw)) };
}

function getBlob({ store, user, query, res }) {
  const blob = store.blobs.get(user, query.get('id') || '');
  if (!blob) throw new HttpError(404, 'Not found.');
  res.writeHead(200, { 'Content-Type': blob.type, 'Content-Length': blob.content.length, 'Cache-Control': 'no-store' });
  res.end(blob.content);
}

function removeBlob({ store, user, body }) {
  store.blobs.remove(user, text(body.id, 40));
  return {};
}

export const dataRoutes = {
  'GET /api/records': { access: 'user', handle: listRecords },
  'PUT /api/record': { access: 'user', maxBody: 512 * 1024, handle: saveRecord },
  'GET /api/blob': { access: 'user', handle: getBlob },
  'POST /api/blob': { access: 'user', maxBody: 15 * 1024 * 1024, types: Object.keys(cleaners), before: ({ limiter, session }) => limit(limiter, `blob:${session.user_id}`, 60, 10 * MINUTE), handle: addBlob },
  'POST /api/blob/delete': { access: 'user', maxBody: 8 * 1024, handle: removeBlob },
};
