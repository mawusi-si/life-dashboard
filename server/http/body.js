import { HttpError } from './errors.js';

const tooBig = () => new HttpError(413, 'That is too much data for one save.', { code: 'too-big' });
export const contentType = (req) => (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();

export function readBody(req, max) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers['content-length']) > max) return reject(tooBig());
    const parts = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > max) {
        parts.length = 0;
        reject(tooBig());
      } else {
        parts.push(chunk);
      }
    });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
    req.on('close', () => reject(new HttpError(400, 'The request was cut off.')));
  });
}

// Browsers only show an answer once they have finished sending, so the rest of a refused
// upload is read and thrown away, up to a point.
export function discardRest(req, max = 64 * 1024 * 1024) {
  let size = 0;
  req.on('data', (chunk) => { if ((size += chunk.length) > max) req.destroy(); });
  req.resume();
}

export async function readJson(req, max) {
  if (contentType(req) !== 'application/json') throw new HttpError(415, 'Send JSON.');
  const raw = await readBody(req, max);
  let value;
  try { value = JSON.parse(raw.toString('utf8')); } catch { /* handled below */ }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Bad JSON.');
  return value;
}
