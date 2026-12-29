import { HttpError } from '../http/errors.js';
import { hashPassword, verifyPassword } from '../security/passwords.js';
import { hashRecoveryCode, newRecoveryCode } from '../security/tokens.js';
import { matchTotp } from '../security/totp.js';
import { MINUTE, cleanCode, cleanUsername, limit, requireGoodPassword, text } from './shared.js';

const HOUR = 60 * MINUTE;

async function signUp({ req, config, limiter, store, cookie, address, body, res }) {
  if (!config.signupsOpen) throw new HttpError(403, 'New accounts are closed.');
  limit(limiter, `signup-try:${address}`, 30, HOUR);
  const username = cleanUsername(body.username);
  if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new HttpError(400, 'Use 3 to 24 letters, numbers or _ for the username.');
  requireGoodPassword(body.password, username);
  if (store.accounts.byName(username)) throw new HttpError(409, 'That username is taken.', { code: 'taken' });
  store.room();
  limit(limiter, `signup:${address}`, 5, HOUR);

  const recovery = newRecoveryCode();
  const user = store.accounts.create({ username, passwordHash: await hashPassword(body.password), recoveryHash: hashRecoveryCode(recovery) });
  endOld({ store, cookie, req });
  store.events.add(user.id, 'Account created');
  cookie.set(res, store.sessions.start(user.id));
  return { username, recovery };
}

// Signing in again on the same browser replaces its session instead of leaving the old one open.
function endOld({ store, cookie, req }) {
  const token = cookie.read(req), old = token && store.sessions.find(token);
  if (old) store.sessions.end(old);
}

async function signIn({ req, limiter, store, cookie, address, body, res }) {
  const username = cleanUsername(body.username), pair = `login:${address}:${username}`;
  limit(limiter, `login:${address}`, 60, 15 * MINUTE);
  limit(limiter, pair, 10, 15 * MINUTE);
  limit(limiter, `login-name:${username}`, 100, HOUR); // many addresses, one account

  const wrong = () => new HttpError(401, 'Username or password is not right.');
  const before = store.accounts.byName(username);
  if (!await verifyPassword(text(body.password), before?.password_hash)) {
    if (before) store.events.addOnceAnHour(before.id, 'Failed sign-in');
    throw wrong();
  }
  // Read again: the password may have been changed while the slow check ran.
  const user = store.accounts.byId(before.id);
  if (user?.password_hash !== before.password_hash) throw wrong();

  if (user.totp_on) {
    const code = cleanCode(body.code);
    if (!code) throw new HttpError(401, 'Enter the 6-digit code from your authenticator app.', { code: 'need-code' });
    // Counted per account, whatever address it comes from: someone who has the password must not get to try many codes.
    limit(limiter, `code:${user.id}`, 10, HOUR);
    limit(limiter, `code-day:${user.id}`, 40, 24 * HOUR);
    const step = matchTotp(store.accounts.totpSecret(user), code, user.totp_step);
    if (step === null || !store.accounts.spendTotp(user, step)) {
      store.events.addOnceAnHour(user.id, 'Failed 2-step code');
      throw new HttpError(401, 'That code is not right. Wait for a new one and try again.', { code: 'need-code' });
    }
  }
  limiter.clear(pair);
  limiter.clear(`code:${user.id}`);
  endOld({ store, cookie, req });
  store.events.add(user.id, 'Signed in');
  cookie.set(res, store.sessions.start(user.id));
  return { username };
}

// The recovery code replaces both the password and the 2-step code, then is replaced itself.
async function recover({ limiter, store, cookie, address, body, res }) {
  limit(limiter, `recover:${address}`, 10, HOUR);
  const username = cleanUsername(body.username);
  requireGoodPassword(body.password, username);
  const passwordHash = await hashPassword(body.password), recovery = newRecoveryCode();
  const user = store.accounts.byName(username);
  if (!user || !store.accounts.recover(user, hashRecoveryCode(text(body.recovery, 80)), passwordHash, hashRecoveryCode(recovery))) {
    throw new HttpError(401, 'Username or recovery code is not right.');
  }
  store.sessions.endAll(user.id);
  store.events.add(user.id, 'Password reset with recovery code');
  cookie.set(res, store.sessions.start(user.id));
  return { username, recovery };
}

const SMALL = 8 * 1024;
export const signInRoutes = {
  'POST /api/signup': { access: 'anyone', maxBody: SMALL, handle: signUp },
  'POST /api/login': { access: 'anyone', maxBody: SMALL, handle: signIn },
  'POST /api/recover': { access: 'anyone', maxBody: SMALL, handle: recover },
};
