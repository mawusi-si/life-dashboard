import { Full } from './errors.js';
import { openDatabase } from './database.js';
import { Accounts } from './accounts.js';
import { Sessions } from './sessions.js';
import { Records } from './records.js';
import { Blobs } from './blobs.js';
import { Events } from './events.js';

export { Conflict, Full } from './errors.js';

// The only door to the database. Another database would replace this folder and nothing else.
export function openStore({ file, mainKey, oldMainKey, limits }) {
  const db = openDatabase(file);
  try {
    const accounts = new Accounts(db, { mainKey, oldMainKey });
    const sessions = new Sessions(db), events = new Events(db);
    // Each account has its own limit, but many accounts together could still fill the disk.
    const pages = db.prepare('SELECT (SELECT page_count FROM pragma_page_count) - (SELECT freelist_count FROM pragma_freelist_count) AS used, (SELECT page_size FROM pragma_page_size) AS size');
    const room = () => { const { used, size } = pages.get(); if (used * size > (limits?.totalBytes ?? Infinity)) throw new Full('This server is full, so nothing new can be saved. Tell the person who runs it.'); };
    return {
      room, accounts, sessions, events,
      records: new Records(db, accounts, limits?.records, room),
      blobs: new Blobs(db, accounts, limits?.blobBytes, room),
      // Counts only, for checking a backup.
      summary: () => ({ ...db.prepare('SELECT (SELECT count(*) FROM users) AS people, (SELECT count(*) FROM records WHERE body IS NOT NULL) AS entries, (SELECT count(*) FROM blobs) AS files').get() }),
      tidy() { sessions.expire(); events.expire(); },
      close() { db.close(); },
    };
  } catch (e) {
    db.close();
    throw e;
  }
}
