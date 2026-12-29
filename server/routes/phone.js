import { HttpError } from '../http/errors.js';
import { hashToken } from '../security/tokens.js';
import { checkRecord, isDate } from '../domain/schema.js';
import { MINUTE, limit } from './shared.js';

const DAYS_KEPT = 700;
const newest = (map) => Object.fromEntries(Object.entries(map).sort().slice(-DAYS_KEPT));

// For an iPhone shortcut. Its key can only add steps and period days. It reads nothing back.
function receive({ store, limiter, address, req, body }) {
  limit(limiter, `phone:${address}`, 60, 10 * MINUTE);
  const [, key] = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization || '') || [];
  const user = key && store.accounts.byPhone(hashToken(key));
  if (!user) throw new HttpError(401, 'That key is not right.');

  const { version, data } = store.records.get(user, 'health', 'live');
  const steps = { ...data?.steps }, flow = { ...data?.flow };
  if (body.steps !== undefined) {
    const count = Math.round(Number(String(body.steps).replace(/[,\s]/g, '')));
    if (!isDate(body.date) || !(count >= 0 && count <= 200_000)) throw new HttpError(400, 'Send steps as a number and date as YYYY-MM-DD.');
    steps[body.date] = Math.max(count, steps[body.date] || 0); // a day's total only grows
  }
  if (body.period !== undefined) {
    if (!Array.isArray(body.period) || body.period.length > 40 || !body.period.every(isDate)) throw new HttpError(400, 'Send period as a list of YYYY-MM-DD dates.');
    for (const day of body.period) flow[day] ??= 'Logged';
  }
  const next = { ...data, steps: newest(steps), flow: newest(flow), seen: Date.now() };
  store.records.put(user, 'health', 'live', version, checkRecord('health', 'live', next));
  return { ok: true };
}

export const phoneRoutes = { 'POST /api/phone': { access: 'key', maxBody: 16 * 1024, handle: receive } };
