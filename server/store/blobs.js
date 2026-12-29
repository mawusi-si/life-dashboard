import crypto from 'node:crypto';
import { seal, unseal } from '../security/cipher.js';
import { Full } from './errors.js';

const MAX_BYTES = 400 * 1024 * 1024;
const context = (userId, id, type) => `blob:${userId}:${id}:${type}`;

// Photos and the text of uploaded books.
export class Blobs {
  constructor(db, accounts, maxBytes = MAX_BYTES, room = () => {}) {
    this.accounts = accounts;
    this.maxBytes = maxBytes;
    this.room = room;
    this.q = {
      add: db.prepare('INSERT INTO blobs VALUES (?,?,?,?,?)'),
      get: db.prepare('SELECT type, body FROM blobs WHERE id = ? AND user_id = ?'),
      drop: db.prepare('DELETE FROM blobs WHERE id = ? AND user_id = ?'),
      used: db.prepare('SELECT coalesce(sum(size), 0) AS bytes FROM blobs WHERE user_id = ?'),
    };
  }

  add(user, type, content) {
    if (this.q.used.get(user.id).bytes + content.length > this.maxBytes) throw new Full('Your photo and book storage is full.');
    this.room();
    const id = crypto.randomBytes(16).toString('hex');
    this.q.add.run(id, user.id, type, content.length, seal(this.accounts.dataKey(user), content, context(user.id, id, type)));
    return id;
  }

  get(user, id) {
    const row = this.q.get.get(id, user.id);
    return row ? { type: row.type, content: unseal(this.accounts.dataKey(user), row.body, context(user.id, id, row.type)) } : null;
  }

  remove(user, id) { this.q.drop.run(id, user.id); }
}
