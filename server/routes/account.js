import crypto from 'node:crypto';
import { HttpError } from '../http/errors.js';
import { hashPassword } from '../security/passwords.js';
import { base32, hashRecoveryCode, hashToken, newRecoveryCode, newToken } from '../security/tokens.js';
import { matchTotp } from '../security/totp.js';
import { MINUTE, cleanCode, confirmPassword, limit, requireGoodPassword } from './shared.js';

const me = ({ user }) => ({ username: user.username, twoStep: !!user.totp_on, phone: !!user.phone_hash });

const security = ({ store, user }) => ({ sessions: store.sessions.count(user.id), events: store.events.latest(user.id) });

function signOut({ store, session, cookie, res }) {
  store.sessions.end(session);
  cookie.clear(res);
  return {};
}

function signOutOthers({ store, user, session }) {
  store.sessions.endOthers(session);
  store.events.add(user.id, 'Signed out other devices');
  return {};
}

async function changePassword(ctx) {
  const { store, user, body, cookie, res } = ctx;
  await confirmPassword(ctx);
  requireGoodPassword(body.next, user.username);
  if (!store.accounts.changePassword(user, await hashPassword(body.next))) throw new HttpError(409, 'The password was just changed elsewhere.');
  store.sessions.endAll(user.id);
  store.events.add(user.id, 'Password changed');
  cookie.set(res, store.sessions.start(user.id));
  return {};
}

async function replaceRecoveryCode(ctx) {
  await confirmPassword(ctx);
  const recovery = newRecoveryCode();
  ctx.store.accounts.setRecovery(ctx.user, hashRecoveryCode(recovery));
  ctx.store.events.add(ctx.user.id, 'New recovery code made');
  return { recovery };
}

async function startTwoStep(ctx) {
  await confirmPassword(ctx);
  const secret = crypto.randomBytes(20);
  if (!ctx.store.accounts.startTotp(ctx.user, secret)) throw new HttpError(409, '2-step sign-in is already on.');
  return { secret: base32(secret) };
}

function confirmTwoStep({ store, limiter, user, body }) {
  limit(limiter, `confirm:${user.id}`, 10, 15 * MINUTE);
  const secret = !user.totp_on && store.accounts.totpSecret(user);
  if (!secret) throw new HttpError(409, 'Start the 2-step setup again.');
  const step = matchTotp(secret, cleanCode(body.code), user.totp_step);
  if (step === null) throw new HttpError(400, 'That code is not right. Check the time on your phone.');
  store.accounts.turnOnTotp(user, step);
  store.events.add(user.id, '2-step sign-in turned on');
  return {};
}

async function stopTwoStep(ctx) {
  await confirmPassword(ctx);
  ctx.store.accounts.turnOffTotp(ctx.user);
  ctx.store.events.add(ctx.user.id, '2-step sign-in turned off');
  return {};
}

async function makePhoneKey(ctx) {
  await confirmPassword(ctx);
  const key = newToken();
  ctx.store.accounts.setPhone(ctx.user, hashToken(key));
  ctx.store.events.add(ctx.user.id, 'iPhone key made');
  return { key };
}

function dropPhoneKey({ store, user }) {
  store.accounts.setPhone(user, null);
  store.events.add(user.id, 'iPhone key removed');
  return {};
}

async function deleteAccount(ctx) {
  await confirmPassword(ctx);
  ctx.store.accounts.remove(ctx.user);
  ctx.cookie.clear(ctx.res);
  return {};
}

const SMALL = 8 * 1024;
const post = (handle) => ({ access: 'user', maxBody: SMALL, handle });
export const accountRoutes = {
  'GET /api/me': { access: 'user', handle: me },
  'GET /api/security': { access: 'user', handle: security },
  'POST /api/logout': post(signOut),
  'POST /api/logout-others': post(signOutOthers),
  'POST /api/password': post(changePassword),
  'POST /api/recovery-code': post(replaceRecoveryCode),
  'POST /api/2step/start': post(startTwoStep),
  'POST /api/2step/confirm': post(confirmTwoStep),
  'POST /api/2step/off': post(stopTwoStep),
  'POST /api/phone-key': post(makePhoneKey),
  'POST /api/phone-key/off': post(dropPhoneKey),
  'POST /api/account/delete': post(deleteAccount),
};
