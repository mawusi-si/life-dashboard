import { seal, unseal } from '../security/cipher.js';
import { Conflict, Full } from './errors.js';
import { transaction } from './database.js';

const LIMITS = { records: 30_000, bytes: 60 * 1024 * 1024 };
const context = (userId, kind, key) => `record:${userId}:${kind}:${key}`;

export class Records {
  constructor(db, accounts, limits = LIMITS, room = () => {}) {
    this.db = db;
    this.accounts = accounts;
    this.limits = limits;
    this.room = room;
    this.q = {
      since: db.prepare('SELECT kind, key, version, body FROM records WHERE user_id = ? AND revision > ?'),
      bytesSince: db.prepare('SELECT coalesce(sum(length(body)), 0) AS bytes FROM records WHERE user_id = ? AND revision > ?'),
      one: db.prepare('SELECT version, body FROM records WHERE user_id = ? AND kind = ? AND key = ?'),
      put: db.prepare('INSERT INTO records VALUES (?,?,?,?,?,?) ON CONFLICT DO UPDATE SET version = excluded.version, revision = excluded.revision, body = excluded.body'),
      nextRevision: db.prepare('UPDATE users SET revision = revision + 1 WHERE id = ? RETURNING revision'),
      revision: db.prepare('SELECT revision FROM users WHERE id = ?'),
      usage: db.prepare('SELECT count(length(body)) AS n, count(*) AS rows, coalesce(sum(length(body)), 0) AS bytes FROM records WHERE user_id = ?'),
    };
  }

  #open(dataKey, userId, kind, key, body) {
    return body ? JSON.parse(unseal(dataKey, body, context(userId, kind, key))) : null;
  }

  // How much since() would have to decrypt.
  bytesSince(user, revision) { return this.q.bytesSince.get(user.id, revision).bytes; }

  // Everything saved after that revision. Removed records come back with data null.
  since(user, revision) {
    const dataKey = this.accounts.dataKey(user);
    return {
      revision: this.q.revision.get(user.id).revision,
      records: this.q.since.all(user.id, revision).map(({ kind, key, version, body }) => ({ kind, key, version, data: this.#open(dataKey, user.id, kind, key, body) })),
    };
  }

  get(user, kind, key) {
    const row = this.q.one.get(user.id, kind, key);
    return { version: row?.version ?? 0, data: row ? this.#open(this.accounts.dataKey(user), user.id, kind, key, row.body) : null };
  }

  // version is the one the writer last saw, 0 for a new record. data must already be checked. null removes.
  put(user, kind, key, version, data) {
    return transaction(this.db, () => {
      const old = this.q.one.get(user.id, kind, key);
      if ((old?.version ?? 0) !== version) throw new Conflict('This was changed on another device.');
      // Nothing to remove. Without this, made-up names could fill the database with empty rows.
      if (data === null && !old?.body) return { version, revision: this.q.revision.get(user.id).revision };
      const body = data === null ? null : seal(this.accounts.dataKey(user), JSON.stringify(data), context(user.id, kind, key));
      const used = this.q.usage.get(user.id);
      const bytes = used.bytes - (old?.body?.length ?? 0) + (body?.length ?? 0);
      // Removing must always work, or a full account could never be emptied.
      if (body && ((!old?.body && used.n >= this.limits.records) || (!old && used.rows >= this.limits.records * 4) || bytes > this.limits.bytes)) throw new Full('Your storage is full.');
      if (body) this.room();
      const { revision } = this.q.nextRevision.get(user.id);
      this.q.put.run(user.id, kind, key, version + 1, revision, body);
      return { version: version + 1, revision };
    });
  }
}
