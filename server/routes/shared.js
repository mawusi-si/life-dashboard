import { HttpError } from '../http/errors.js';
import { passwordProblem, verifyPassword } from '../security/passwords.js';

export const MINUTE = 60_000;

// Reads a text field. Anything else, or too long, counts as empty.
export const text = (value, max = 200) => (typeof value === 'string' && value.length <= max ? value : '');
export const cleanUsername = (value) => text(value, 40).trim().toLowerCase();
export const cleanCode = (value) => text(value, 10).replace(/\s/g, '');

export function limit(limiter, key, max, windowMs) {
  const wait = limiter.take(key, max, windowMs);
  if (wait) throw new HttpError(429, `Too many attempts. Try again in ${Math.ceil(wait / 60)} min.`, { code: 'wait', wait });
}

export function requireGoodPassword(password, username) {
  const problem = passwordProblem(password, username);
  if (problem) throw new HttpError(400, problem);
}

// Sensitive actions ask for the password again, so an open session on a borrowed phone is not enough.
export async function confirmPassword({ limiter, store, session, user, body }) {
  const key = `confirm:${user.id}`;
  limit(limiter, key, 10, 15 * MINUTE);
  if (!await verifyPassword(text(body.password), user.password_hash)) throw new HttpError(403, 'That password is not right.');
  // The check takes a moment. If the password changed or this device was signed out meanwhile, stop.
  if (!store.sessions.stillOpen(session) || store.accounts.byId(user.id)?.password_hash !== user.password_hash) throw new HttpError(401, 'Please sign in.', { code: 'signed-out' });
  limiter.clear(key);
}
