import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from './index.js';

// A backup file is: mark, salt, iv, the encrypted database, tag. The whole database is encrypted
// because usernames, dates and password hashes are readable in it.
const MARK = Buffer.from('LIFEBAK1'), SALT = 16, IV = 12, TAG = 16, HEAD = MARK.length + SALT + IV;
const NAME = /^dashboard-\d{8}T\d{9}Z\.backup$/;
const TEMP = 'tmp-backup-';
const DAY = 86_400_000, SPARE = 200e6;

export class BackupProblem extends Error {}

const fileKey = (mainKey, salt) => Buffer.from(crypto.hkdfSync('sha256', mainKey, salt, 'life-dashboard backup file', 32));
const sidecars = (file) => [file, `${file}-wal`, `${file}-shm`];

// Unencrypted copies only ever exist in a private folder next to the database, and only while working.
async function inPrivateFolder(near, work) {
  for (const name of fs.readdirSync(near)) {
    const left = path.join(near, name); // from a run that was killed
    if (name.startsWith(TEMP) && Date.now() - fs.statSync(left).mtimeMs > DAY) fs.rmSync(left, { recursive: true });
  }
  const folder = fs.mkdtempSync(path.join(near, TEMP));
  try { return await work(folder); } finally { fs.rmSync(folder, { recursive: true, force: true }); }
}

function sync(file) {
  const handle = fs.openSync(file, 'r');
  try { fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
}

async function encrypt(from, to, mainKey) {
  const salt = crypto.randomBytes(SALT), iv = crypto.randomBytes(IV), head = Buffer.concat([MARK, salt, iv]);
  const cipher = crypto.createCipheriv('aes-256-gcm', fileKey(mainKey, salt), iv);
  cipher.setAAD(MARK);
  fs.writeFileSync(to, head, { mode: 0o600, flag: 'wx' });
  await pipeline(fs.createReadStream(from), cipher, fs.createWriteStream(to, { flags: 'a' }));
  fs.appendFileSync(to, cipher.getAuthTag());
}

// The result must not be used unless this finishes: the tag at the end proves every byte.
async function decrypt(from, to, keys) {
  const size = fs.statSync(from).size, head = Buffer.alloc(HEAD), tag = Buffer.alloc(TAG);
  if (size <= HEAD + TAG) throw new BackupProblem('This is not a backup file, or it was cut off.');
  const handle = fs.openSync(from, 'r');
  try { fs.readSync(handle, head, 0, HEAD, 0); fs.readSync(handle, tag, 0, TAG, size - TAG); } finally { fs.closeSync(handle); }
  if (!head.subarray(0, MARK.length).equals(MARK)) throw new BackupProblem('This is not a backup file.');
  const salt = head.subarray(MARK.length, MARK.length + SALT), iv = head.subarray(MARK.length + SALT);
  for (const key of keys) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', fileKey(key, salt), iv, { authTagLength: TAG });
    decipher.setAAD(MARK);
    decipher.setAuthTag(tag);
    try {
      await pipeline(fs.createReadStream(from, { start: HEAD, end: size - TAG - 1 }), decipher, fs.createWriteStream(to, { mode: 0o600 }));
      return;
    } catch (e) {
      if (e.code && !e.code.startsWith('ERR_OSSL')) throw e; // a disk problem, not a wrong key
    }
  }
  throw new BackupProblem('This backup is damaged, or it was made with another DATA_KEY.');
}

// Reads the whole database, and proves that the key opens the people in it.
function examine(file, { mainKey, oldMainKey }) {
  const db = new DatabaseSync(file);
  try {
    const { integrity_check: found } = db.prepare('PRAGMA integrity_check').get();
    if (found !== 'ok' || db.prepare('PRAGMA foreign_key_check').get()) throw new BackupProblem('The database in this backup is damaged.');
  } finally { db.close(); }
  const store = openStore({ file, mainKey, oldMainKey });
  try { return store.summary(); } finally { store.close(); }
}

const keysOf = ({ mainKey, oldMainKey }) => [mainKey, oldMainKey].filter(Boolean);

export const listBackups = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder).filter((n) => NAME.test(n)).sort() : []);
export function newestBackupTime(folder) {
  const name = listBackups(folder).at(-1);
  return name ? Date.parse(name.replace(/^dashboard-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(\d{3})Z.*$/, '$1-$2-$3T$4:$5:$6.$7Z')) : 0;
}

// Safe while the server is running: the copy is one moment in time.
export async function makeBackup({ file, mainKey, folder, keep = 14, now = new Date() }) {
  if (!fs.existsSync(file)) throw new BackupProblem('There is no database to back up yet.');
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  for (const n of fs.readdirSync(folder)) { // unfinished, from a run that was killed
    if (n.endsWith('.backup.part') && Date.now() - fs.statSync(path.join(folder, n)).mtimeMs > DAY) fs.rmSync(path.join(folder, n));
  }
  // A full disk would also stop people from saving, so it is better to skip the backup.
  const size = sidecars(file).reduce((n, f) => n + (fs.existsSync(f) ? fs.statSync(f).size : 0), 0), free = (at) => { const { bavail, bsize } = fs.statfsSync(at); return bavail * bsize; };
  if (free(path.dirname(file)) < size * 3 + SPARE || free(folder) < size * 3 + SPARE) throw new BackupProblem('There is not enough free disk space for a backup.');
  const name = `dashboard-${now.toISOString().replace(/[-:.]/g, '')}.backup`, target = path.join(folder, name), part = `${target}.part`;
  await inPrivateFolder(path.dirname(file), async (temp) => {
    const copy = path.join(temp, 'copy.db'), db = new DatabaseSync(file, { readOnly: true });
    try {
      db.exec('PRAGMA busy_timeout = 10000');
      db.prepare('VACUUM INTO ?').run(copy);
    } finally { db.close(); }
    try {
      await encrypt(copy, part, mainKey);
      // Read back from the disk before it counts, so a bad copy never replaces a good one.
      const back = path.join(temp, 'back.db');
      await decrypt(part, back, [mainKey]);
      examine(back, { mainKey });
      sync(part);
      fs.renameSync(part, target);
    } finally { fs.rmSync(part, { force: true }); }
  });
  const removed = listBackups(folder).slice(0, -Math.max(1, keep));
  for (const old of removed) fs.rmSync(path.join(folder, old));
  return { name, size: fs.statSync(target).size, removed: removed.length };
}

export async function checkBackup({ file, backup, ...keys }) {
  return inPrivateFolder(path.dirname(file), async (temp) => {
    const copy = path.join(temp, 'check.db');
    await decrypt(backup, copy, keysOf(keys));
    return examine(copy, keys);
  });
}

// Changing the journal needs the database to itself, so this fails while a server has it open.
function insistNobodyIsUsing(file) {
  let db;
  try {
    db = new DatabaseSync(file);
    db.exec('PRAGMA busy_timeout = 500; PRAGMA journal_mode = DELETE;');
  } catch (e) {
    if (/locked|busy/i.test(e.message)) throw new BackupProblem('The server is still running. Stop it first, then restore.');
    // Any other error means the current database is broken, which is a good reason to restore.
  } finally { try { db?.close(); } catch { /* broken */ } }
}

// Puts the backup in place. The current database is moved aside, never deleted.
export async function restoreBackup({ file, backup, now = new Date(), ...keys }) {
  return inPrivateFolder(path.dirname(file), async (temp) => {
    const copy = path.join(temp, 'restore.db');
    await decrypt(backup, copy, keysOf(keys));
    const summary = examine(copy, keys);
    // A device signed out after the backup was made must not be let back in.
    const db = new DatabaseSync(copy);
    try { db.exec('DELETE FROM sessions; PRAGMA journal_mode = DELETE;'); } finally { db.close(); }
    sync(copy);
    let aside = null;
    if (fs.existsSync(file)) {
      insistNobodyIsUsing(file);
      aside = `${file}.before-restore-${now.toISOString().replace(/[-:.]/g, '')}`;
      const to = sidecars(aside);
      sidecars(file).forEach((from, i) => { if (fs.existsSync(from)) fs.renameSync(from, to[i]); });
    }
    fs.renameSync(copy, file);
    return { ...summary, aside };
  });
}
