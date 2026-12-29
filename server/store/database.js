import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// Each entry moves the database one version forward. Never edit an entry that has shipped: add a new one.
const MIGRATIONS = [`
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    recovery_hash TEXT NOT NULL,
    data_key BLOB NOT NULL,                  -- this user's key, sealed with the main key
    totp_secret BLOB,
    totp_on INTEGER NOT NULL DEFAULT 0,
    totp_step INTEGER NOT NULL DEFAULT 0,
    phone_hash TEXT UNIQUE,
    revision INTEGER NOT NULL DEFAULT 0,     -- goes up with every saved record
    created_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    seen_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE records (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    key TEXT NOT NULL,
    version INTEGER NOT NULL,
    revision INTEGER NOT NULL,
    body BLOB,                               -- NULL marks a removed record, so other devices hear about it
    PRIMARY KEY (user_id, kind, key)
  ) STRICT;
  CREATE INDEX records_revision ON records(user_id, revision);
  CREATE TABLE blobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    size INTEGER NOT NULL,
    body BLOB NOT NULL
  ) STRICT;
  CREATE INDEX blobs_user ON blobs(user_id);
  CREATE TABLE events (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    at INTEGER NOT NULL,
    what TEXT NOT NULL
  ) STRICT;
  CREATE INDEX events_user ON events(user_id, at);
`, `
  -- Every save checks how full the account is. This answers it without reading the entries themselves.
  CREATE INDEX records_size ON records(user_id, length(body));
`];

export function openDatabase(file) {
  const db = new DatabaseSync(file);
  if (file !== ':memory:') fs.chmodSync(file, 0o600);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 3000;');
  transaction(db, () => {
    const { user_version: from } = db.prepare('PRAGMA user_version').get();
    if (from > MIGRATIONS.length) throw new Error('This database was made by a newer version of the app');
    for (const step of MIGRATIONS.slice(from)) db.exec(step);
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
  return db;
}

// All or nothing. The work must be synchronous: nothing else may run in the middle.
export function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
