const KEEP_MS = 90 * 86_400_000, REPEAT_MS = 3_600_000;

// What happened to an account, for its owner to check. No addresses or devices are kept.
export class Events {
  constructor(db) {
    this.q = {
      add: db.prepare('INSERT INTO events VALUES (?,?,?)'),
      last: db.prepare('SELECT max(at) AS at FROM events WHERE user_id = ? AND what = ?'),
      trim: db.prepare('DELETE FROM events WHERE at < ?'),
      latest: db.prepare('SELECT at, what FROM events WHERE user_id = ? ORDER BY at DESC, rowid DESC LIMIT 20'),
    };
  }
  add(userId, what, now = Date.now()) { this.q.add.run(userId, now, what); }
  // For things a stranger can cause: once an hour, so guessing cannot push real events out of view.
  addOnceAnHour(userId, what, now = Date.now()) {
    const { at } = this.q.last.get(userId, what);
    if (at === null || now - at >= REPEAT_MS) this.add(userId, what, now);
  }
  latest(userId) { return this.q.latest.all(userId); }
  expire(now = Date.now()) { this.q.trim.run(now - KEEP_MS); }
}
