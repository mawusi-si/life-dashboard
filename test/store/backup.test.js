import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore } from '../../server/store/index.js';
import { newKey } from '../../server/security/cipher.js';
import { checkBackup, listBackups, makeBackup, newestBackupTime, restoreBackup } from '../../server/store/backup.js';
import { startBackups } from '../../server/backup-timer.js';

function setUp(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'backup-')), file = path.join(home, 'dashboard.db'), folder = path.join(home, 'backups'), mainKey = newKey();
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const open = (key = mainKey, more) => openStore({ file, mainKey: key, ...more });
  const store = open(), user = store.accounts.create({ username: 'findable-name', passwordHash: 'p', recoveryHash: 'r' });
  store.records.put(user, 'todos', 't1', 0, { text: 'first' });
  return { home, file, folder, mainKey, store, user, open, leftovers: () => fs.readdirSync(home).filter((n) => n.startsWith('tmp-')) };
}

test('backup: made while the server runs, encrypted, and gives everything back', async (t) => {
  const { file, folder, mainKey, store, user, open, leftovers } = setUp(t), token = store.sessions.start(user.id);
  const { name } = await makeBackup({ file, mainKey, folder }), backup = path.join(folder, name);
  const bytes = fs.readFileSync(backup);
  assert.ok(!bytes.includes('findable-name') && !bytes.includes('SQLite format'), 'nothing readable');
  assert.equal(fs.statSync(backup).mode & 0o077, 0, 'nobody else may read it');
  assert.deepEqual(await checkBackup({ file, mainKey, backup }), { people: 1, entries: 1, files: 0 });

  store.records.put(user, 'todos', 't2', 0, { text: 'after the backup' });
  await assert.rejects(restoreBackup({ file, mainKey, backup }), /still running/);
  assert.equal(store.summary().entries, 2, 'a refused restore changes nothing');
  store.close();

  const done = await restoreBackup({ file, mainKey, backup }), again = open();
  assert.equal(again.summary().entries, 1);
  assert.equal(again.records.since(again.accounts.byName('findable-name'), 0).records[0].data.text, 'first');
  assert.equal(again.sessions.find(token), null, 'old sessions are gone');
  again.close();
  const before = openStore({ file: done.aside, mainKey });
  assert.equal(before.summary().entries, 2, 'the database from before is kept whole');
  before.close();
  assert.deepEqual(leftovers(), []);
});

test('backup: damaged, cut, foreign and wrong-key files are refused, and the database stays', async (t) => {
  const { file, folder, mainKey, store, leftovers } = setUp(t);
  const { name } = await makeBackup({ file, mainKey, folder }), good = fs.readFileSync(path.join(folder, name)), bad = path.join(folder, 'bad');
  store.close();
  const kept = fs.readFileSync(file);
  for (const at of [9, 30, 5000, good.length - 1]) {
    const copy = Buffer.from(good); copy[at] ^= 1; fs.writeFileSync(bad, copy);
    await assert.rejects(restoreBackup({ file, mainKey, backup: bad }), /damaged/, `byte ${at}`);
  }
  for (const content of [good.subarray(0, -100), Buffer.alloc(0), Buffer.from('x'.repeat(5000))]) {
    fs.writeFileSync(bad, content);
    await assert.rejects(checkBackup({ file, mainKey, backup: bad }), /damaged|not a backup/);
  }
  await assert.rejects(checkBackup({ file, mainKey: newKey(), backup: path.join(folder, name) }), /another DATA_KEY/);
  assert.deepEqual(fs.readFileSync(file), kept);
  assert.deepEqual(leftovers(), []);
});

test('backup: one made before the key changed still opens with the old key', async (t) => {
  const { file, folder, mainKey, store, open } = setUp(t), next = newKey();
  const { name } = await makeBackup({ file, mainKey, folder }), backup = path.join(folder, name);
  store.close();
  open(next, { oldMainKey: mainKey }).close();
  await assert.rejects(restoreBackup({ file, mainKey: next, backup }), /another DATA_KEY/);
  await restoreBackup({ file, mainKey: next, oldMainKey: mainKey, backup });
  const s = open(next);
  assert.equal(s.summary().people, 1);
  s.close();
});

test('backup: a broken or missing database can be replaced', async (t) => {
  const { file, folder, mainKey, store, open } = setUp(t);
  const { name } = await makeBackup({ file, mainKey, folder }), backup = path.join(folder, name);
  store.close();
  fs.writeFileSync(file, 'rubbish'.repeat(3000));
  assert.ok((await restoreBackup({ file, mainKey, backup })).aside);
  let s = open(); assert.equal(s.summary().people, 1); s.close();
  fs.rmSync(file);
  assert.equal((await restoreBackup({ file, mainKey, backup })).aside, null);
  s = open(); assert.equal(s.summary().people, 1); s.close();
});

test('backup: only the newest are kept, and other files are left alone', async (t) => {
  const { file, folder, mainKey, store } = setUp(t);
  fs.mkdirSync(folder); fs.writeFileSync(path.join(folder, 'my-notes.txt'), 'x');
  for (let day = 1; day <= 4; day++) await makeBackup({ file, mainKey, folder, keep: 2, now: new Date(Date.UTC(2027, 0, day)) });
  assert.deepEqual(listBackups(folder), ['dashboard-20270103T000000000Z.backup', 'dashboard-20270104T000000000Z.backup']);
  assert.equal(newestBackupTime(folder), Date.UTC(2027, 0, 4));
  assert.ok(fs.existsSync(path.join(folder, 'my-notes.txt')));
  store.close();
});

test('daily backups: one a day, failures are tried again and reported as late', async (t) => {
  const HOUR = 3_600_000;
  let now = 1.8e12, newest = 0, runs = 0, works = true;
  t.mock.method(console, 'error', () => {});
  const b = startBackups({ folder: '', clock: () => now, newest: () => newest, run: async () => { runs++; if (!works) throw new Error('disk full'); newest = now; } });
  t.after(b.stop);
  assert.equal(b.late(), false, 'a new server gets time for its first one');
  await b.look(); await b.look();
  assert.equal(runs, 1);
  now += 25 * HOUR; works = false;
  await b.look(); now += 2 * HOUR; await b.look();
  assert.equal(runs, 3);
  assert.equal(b.late(), true);
  works = true; await b.look();
  assert.equal(b.late(), false);
});
