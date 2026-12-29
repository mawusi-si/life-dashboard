import crypto from 'node:crypto';
import { newKey, seal, unseal } from '../security/cipher.js';
import { Conflict } from './errors.js';
import { transaction } from './database.js';

const keyContext = (id) => `key:${id}`;
const totpContext = (id) => `totp:${id}`;

export class Accounts {
  constructor(db, { mainKey, oldMainKey = null }) {
    this.db = db;
    this.mainKey = mainKey;
    this.#checkKeys(oldMainKey);
    const one = (where) => db.prepare(`SELECT * FROM users WHERE ${where} = ?`);
    this.q = {
      byName: one('username'), byId: one('id'), byPhone: one('phone_hash'),
      add: db.prepare('INSERT INTO users (id, username, password_hash, recovery_hash, data_key, created_at) VALUES (?,?,?,?,?,?)'),
      // The old hash is part of each condition, so two changes at once cannot both win.
      password: db.prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?'),
      recover: db.prepare('UPDATE users SET password_hash = ?, recovery_hash = ?, totp_on = 0, totp_secret = NULL, phone_hash = NULL WHERE id = ? AND recovery_hash = ?'),
      recovery: db.prepare('UPDATE users SET recovery_hash = ? WHERE id = ?'),
      totpStart: db.prepare('UPDATE users SET totp_secret = ?, totp_step = 0 WHERE id = ? AND totp_on = 0'),
      totpOn: db.prepare('UPDATE users SET totp_on = 1, totp_step = ? WHERE id = ? AND totp_on = 0 AND totp_secret IS NOT NULL'),
      totpSpend: db.prepare('UPDATE users SET totp_step = ? WHERE id = ? AND totp_step < ?'),
      totpOff: db.prepare('UPDATE users SET totp_on = 0, totp_secret = NULL WHERE id = ?'),
      phone: db.prepare('UPDATE users SET phone_hash = ? WHERE id = ?'),
      remove: db.prepare('DELETE FROM users WHERE id = ?'),
    };
  }

  // Fails at start, not on first use, when the main key does not fit this database.
  // With an old key given, every user's key is sealed again under the new one.
  #checkKeys(oldMainKey) {
    transaction(this.db, () => {
      const save = this.db.prepare('UPDATE users SET data_key = ? WHERE id = ?');
      for (const { id, data_key: sealed } of this.db.prepare('SELECT id, data_key FROM users').all()) {
        try { unseal(this.mainKey, sealed, keyContext(id)); continue; } catch { /* not under the current key */ }
        if (!oldMainKey) throw new Error('DATA_KEY does not match this database');
        save.run(seal(this.mainKey, unseal(oldMainKey, sealed, keyContext(id)), keyContext(id)), id);
      }
    });
  }

  byName(username) { return this.q.byName.get(username); }
  byId(id) { return this.q.byId.get(id); }
  byPhone(hash) { return this.q.byPhone.get(hash); }
  dataKey(user) { return unseal(this.mainKey, user.data_key, keyContext(user.id)); }

  create({ username, passwordHash, recoveryHash }) {
    const id = crypto.randomUUID();
    if (this.byName(username)) throw new Conflict('That username is taken.');
    this.q.add.run(id, username, passwordHash, recoveryHash, seal(this.mainKey, newKey(), keyContext(id)), Date.now());
    return this.byId(id);
  }

  // These return false when the account changed in the meantime.
  changePassword(user, passwordHash) { return this.q.password.run(passwordHash, user.id, user.password_hash).changes === 1; }
  recover(user, givenHash, passwordHash, recoveryHash) { return this.q.recover.run(passwordHash, recoveryHash, user.id, givenHash).changes === 1; }
  startTotp(user, secret) { return this.q.totpStart.run(seal(this.dataKey(user), secret, totpContext(user.id)), user.id).changes === 1; }
  turnOnTotp(user, step) { return this.q.totpOn.run(step, user.id).changes === 1; }
  spendTotp(user, step) { return this.q.totpSpend.run(step, user.id, step).changes === 1; }

  totpSecret(user) { return user.totp_secret && unseal(this.dataKey(user), user.totp_secret, totpContext(user.id)); }
  turnOffTotp(user) { this.q.totpOff.run(user.id); }
  setRecovery(user, recoveryHash) { this.q.recovery.run(recoveryHash, user.id); }
  setPhone(user, hash) { this.q.phone.run(hash, user.id); }

  // Everything else goes with it by cascade. The checkpoint clears it from the write-ahead log too.
  remove(user) {
    this.q.remove.run(user.id);
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }
}
