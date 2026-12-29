import { Busy } from '../security/passwords.js';
import { Invalid } from '../domain/schema.js';
import { Conflict, Full } from '../store/index.js';

// message is shown to people. code lets the browser react without reading the words.
export class HttpError extends Error {
  constructor(status, message, { code, wait } = {}) {
    super(message);
    Object.assign(this, { status, code, wait });
  }
}

// Turns errors from inner layers into answers. Anything unknown stays private.
export function toHttpError(e) {
  if (e instanceof HttpError) return e;
  if (e instanceof Invalid) return new HttpError(400, e.message);
  if (e instanceof Conflict) return new HttpError(409, e.message, { code: 'conflict' });
  if (e instanceof Full) return new HttpError(413, e.message, { code: 'full' });
  if (e instanceof Busy) return new HttpError(503, 'Busy right now. Try again in a moment.', { wait: 5 });
  return null;
}
