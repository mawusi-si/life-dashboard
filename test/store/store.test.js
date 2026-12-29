import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openStore, Conflict, Full } from '../../server/store/index.js';
import { newKey } from '../../server/security/cipher.js';
import { ABSOLUTE_MS, IDLE_MS } from '../../server/store/sessions.js';

const mainKey = newKey();
const open = (extra) => openStore({ file: ':memory:', mainKey, ...extra });
const join = (store, username) => store.accounts.create({ username, passwordHash: 'p', recoveryHash: `r-${username}` });

test('accounts: usernames are unique, each user has their own key', () => {
  const s = open(), a = join(s, 'ama'), b = join(s, 'esi');
  assert.throws(() => join(s, 'ama'), Conflict);
  assert.notDeepEqual(s.accounts.dataKey(a), s.accounts.dataKey(b));
  s.close();
});

test('accounts: a stale password change and a reused recovery code fail', () => {
  const s = open(), a = join(s, 'ama');
  assert.equal(s.accounts.changePassword(a, 'p2'), true);
  assert.equal(s.accounts.changePassword(a, 'p3'), false);
  assert.equal(s.accounts.recover(a, 'r-ama', 'p4', 'new'), true);
  assert.equal(s.accounts.recover(a, 'r-ama', 'p5', 'new2'), false);
  s.close();
});

test('accounts: a 2-step code is spent once', () => {
  const s = open(), a = join(s, 'ama');
  assert.equal(s.accounts.turnOnTotp(a, 5), false);
  s.accounts.startTotp(a, Buffer.from('secret'));
  assert.equal(s.accounts.totpSecret(s.accounts.byId(a.id)).toString(), 'secret');
  assert.equal(s.accounts.turnOnTotp(a, 5), true);
  assert.equal(s.accounts.startTotp(a, Buffer.from('other')), false);
  assert.equal(s.accounts.spendTotp(a, 6), true);
  assert.equal(s.accounts.spendTotp(a, 6), false);
  s.close();
});

test('sessions: end on idle, on age, and on request', () => {
  const s = open(), a = join(s, 'ama'), now = Date.now();
  const t = s.sessions.start(a.id, now);
  assert.ok(s.sessions.find(t, now + IDLE_MS - 1));
  assert.equal(s.sessions.find(t, now + 2 * IDLE_MS), null);
  const old = s.sessions.start(a.id, now - ABSOLUTE_MS);
  assert.equal(s.sessions.find(old, now), null);
  assert.equal(s.sessions.find('made-up', now), null);
  const mine = s.sessions.find(s.sessions.start(a.id));
  s.sessions.endOthers(mine);
  assert.equal(s.sessions.count(a.id), 1);
  s.sessions.end(mine);
  assert.equal(s.sessions.stillOpen(mine), false);
  s.close();
});

test('records: versions, changes since a revision, removal and return', () => {
  const s = open(), a = join(s, 'ama'), put = (v, d) => s.records.put(a, 'todos', 't1', v, d);
  assert.deepEqual(put(0, { text: 'one' }), { version: 1, revision: 1 });
  assert.throws(() => put(0, { text: 'again' }), Conflict);
  put(1, { text: 'two' });
  assert.deepEqual(s.records.since(a, 1).records, [{ kind: 'todos', key: 't1', version: 2, data: { text: 'two' } }]);
  put(2, null);
  assert.deepEqual(s.records.since(a, 2), { revision: 3, records: [{ kind: 'todos', key: 't1', version: 3, data: null }] });
  put(3, { text: 'back' });
  assert.deepEqual(s.records.get(a, 'todos', 't1'), { version: 4, data: { text: 'back' } });
  s.close();
});

test('records and blobs: one user never sees another', () => {
  const s = open(), a = join(s, 'ama'), b = join(s, 'esi');
  s.records.put(a, 'todos', 't1', 0, { text: 'private' });
  const id = s.blobs.add(a, 'image/jpeg', Buffer.from('photo'));
  assert.deepEqual(s.records.since(b, 0).records, []);
  assert.equal(s.records.get(b, 'todos', 't1').data, null);
  assert.equal(s.blobs.get(b, id), null);
  s.blobs.remove(b, id);
  assert.equal(s.blobs.get(a, id).content.toString(), 'photo');
  s.close();
});

test('limits: a full account can still remove things', () => {
  const s = open({ limits: { records: { records: 1, bytes: 1000 }, blobBytes: 5 } }), a = join(s, 'ama');
  s.records.put(a, 'todos', 't1', 0, { text: 'x' });
  assert.throws(() => s.records.put(a, 'todos', 't2', 0, { text: 'x' }), Full);
  assert.throws(() => s.records.put(a, 'todos', 't1', 1, { text: 'x'.repeat(2000) }), Full);
  s.records.put(a, 'todos', 't1', 1, null);
  assert.throws(() => s.blobs.add(a, 'image/jpeg', Buffer.alloc(6)), Full);
  s.close();
});

test('on disk: nothing readable, account removal leaves nothing, keys can be changed', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-')), file = path.join(dir, 'a.db');
  const files = () => fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'latin1')).join('');
  try {
    let s = openStore({ file, mainKey }), a = join(s, 'ama_unique');
    s.records.put(a, 'days', '2027-01-01', 0, { evening: 'DIARY-WORDS', flow: 'Heavy' });
    s.blobs.add(a, 'application/json', Buffer.from('BOOK-WORDS'));
    assert.ok(!/DIARY-WORDS|BOOK-WORDS|Heavy/.test(files()));
    assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    s.close();

    const next = newKey();
    assert.throws(() => openStore({ file, mainKey: next }), /DATA_KEY/);
    openStore({ file, mainKey: next, oldMainKey: mainKey }).close();
    s = openStore({ file, mainKey: next });
    a = s.accounts.byName('ama_unique');
    assert.equal(s.records.get(a, 'days', '2027-01-01').data.evening, 'DIARY-WORDS');
    s.accounts.remove(a);
    assert.equal(s.accounts.byName('ama_unique'), undefined);
    assert.equal(s.records.get(a, 'days', '2027-01-01').version, 0);
    s.close();
    assert.ok(!files().includes('ama_unique'));
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('events: a stranger guessing passwords cannot flood the log', () => {
  const s = open(), a = join(s, 'ama'), now = Date.now();
  s.events.add(a.id, 'Password changed', now);
  for (let i = 1; i <= 50; i++) s.events.addOnceAnHour(a.id, 'Failed sign-in', now + i);
  s.events.addOnceAnHour(a.id, 'Failed sign-in', now + 3_700_000);
  assert.deepEqual(s.events.latest(a.id).map((e) => e.what), ['Failed sign-in', 'Failed sign-in', 'Password changed']);
  s.close();
});
