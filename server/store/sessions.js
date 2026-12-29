import { hashToken, newToken } from '../security/tokens.js';

const DAY = 86_400_000;
export const IDLE_MS = 7 * DAY, ABSOLUTE_MS = 30 * DAY;
const TOUCH_MS = 5 * 60_000;

export class Sessions {
  constructor(db) {
    this.q = {
      add: db.prepare('INSERT INTO sessions VALUES (?,?,?,?)'),
      find: db.prepare('SELECT * FROM sessions WHERE token_hash = ?'),
      touch: db.prepare('UPDATE sessions SET seen_at = ? WHERE token_hash = ?'),
      drop: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
      dropAll: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
      dropOthers: db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?'),
      count: db.prepare('SELECT count(*) AS n FROM sessions WHERE user_id = ?'),
      expire: db.prepare('DELETE FROM sessions WHERE seen_at <= ? OR created_at <= ?'),
    };
  }

  // Returns the token for the cookie. Only its hash is stored.
  start(userId, now = Date.now()) {
    const token = newToken();
    this.q.add.run(hashToken(token), userId, now, now);
    return token;
  }

  find(token, now = Date.now()) {
    const s = this.q.find.get(hashToken(token));
    if (!s || now - s.seen_at >= IDLE_MS || now - s.created_at >= ABSOLUTE_MS) return null;
    if (now - s.seen_at > TOUCH_MS) this.q.touch.run(now, s.token_hash);
    return s;
  }

  stillOpen(session) { return this.q.find.get(session.token_hash) !== undefined; }
  end(session) { this.q.drop.run(session.token_hash); }
  endAll(userId) { this.q.dropAll.run(userId); }
  endOthers(session) { this.q.dropOthers.run(session.user_id, session.token_hash); }
  count(userId) { return this.q.count.get(userId).n; }
  expire(now = Date.now()) { this.q.expire.run(now - IDLE_MS, now - ABSOLUTE_MS); }
}
