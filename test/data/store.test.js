import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, undoOf } from '../../public/js/data/merge.js';
import { createStore } from '../../public/js/data/store.js';

test('merge and undo take a record there and back', () => {
  const day = { water: 3, hab: { a: true, b: true }, list: [1] };
  const cases = [{ water: 4 }, { water: null }, { hab: { a: null, c: true } }, { mood: 'calm' }, { list: [2, 3] }, { rout: { x: { y: true } } }, null];
  for (const change of cases) {
    const after = merge(day, change), back = merge(after, undoOf(day, change));
    assert.deepEqual({ ...back, rout: undefined }, { ...day, rout: undefined }, JSON.stringify(change));
  }
  assert.deepEqual(day, { water: 3, hab: { a: true, b: true }, list: [1] }, 'the original is not touched');
  assert.equal(undoOf(undefined, { a: 1 }), null);
  assert.deepEqual(merge(null, { a: 1 }), { a: 1 });
});

// A small server with the same version rules as the real one. fail makes the next calls fail.
function fakeServer() {
  const rows = new Map();
  let revision = 0;
  const server = {
    fail: null, saves: 0,
    async records(since) {
      if (server.fail) throw server.fail;
      return structuredClone({ revision, records: [...rows.values()].filter((r) => r.revision > since) });
    },
    async save({ kind, key, version, data }) {
      server.saves++;
      await null;
      if (server.fail) throw server.fail;
      const at = `${kind}/${key}`;
      if ((rows.get(at)?.version ?? 0) !== version) throw Object.assign(new Error('conflict'), { status: 409, code: 'conflict' });
      rows.set(at, { kind, key, version: version + 1, data: structuredClone(data), revision: ++revision });
      return { version: version + 1, revision };
    },
    row: (at) => rows.get(at)?.data,
  };
  return server;
}
// Timers run only when the test says so.
function device(server, more = {}) {
  const timers = [];
  const store = createStore({ api: server, timer: (fn, ms) => timers.push({ fn, ms }), ...more });
  const settle = async () => { for (let i = 0; i < 20; i++) { timers.splice(0).forEach((t) => t.fn()); await new Promise(setImmediate); } };
  return { store, timers, settle };
}

test('store: shows at once, sends quick changes together', async () => {
  const server = fakeServer(), a = device(server);
  a.store.change('days', '2027-01-01', { water: 1 });
  a.store.change('days', '2027-01-01', { water: 2, mood: 'calm' });
  assert.deepEqual(a.store.data.days['2027-01-01'], { water: 2, mood: 'calm' });
  assert.equal(a.store.unsaved, 1);
  await a.settle();
  assert.equal(server.saves, 1);
  assert.deepEqual(server.row('days/2027-01-01'), { water: 2, mood: 'calm' });
  assert.equal(a.store.unsaved, 0);
});

test('store: two devices changing the same day both keep their change', async () => {
  const server = fakeServer(), a = device(server), b = device(server), day = '2027-01-01';
  a.store.edit('days', day, (d) => ({ ...d, water: (d?.water ?? 0) + 1 }));
  await a.settle();
  await b.store.sync();
  a.store.edit('days', day, (d) => ({ ...d, water: d.water + 1 }));
  b.store.edit('days', day, (d) => ({ ...d, water: d.water + 1 }));
  b.store.change('days', day, { mood: 'joyful' });
  await Promise.all([a.settle(), b.settle()]);
  assert.deepEqual(server.row(`days/${day}`), { water: 3, mood: 'joyful' });
  await a.store.sync();
  assert.deepEqual(a.store.data.days[day], { water: 3, mood: 'joyful' });
});

test('store: a change made while saving is not lost', async () => {
  const server = fakeServer(), a = device(server);
  a.store.change('todos', 't1', { text: 'one' });
  a.timers.splice(0)[0].fn(); // the save is now on its way
  a.store.change('todos', 't1', { text: 'two' });
  await a.settle();
  assert.deepEqual(server.row('todos/t1'), { text: 'two' });
});

test('store: removed on one device, gone on the other', async () => {
  const server = fakeServer(), a = device(server), b = device(server);
  a.store.change('todos', 't1', { text: 'one' });
  await a.settle();
  await b.store.sync();
  a.store.change('todos', 't1', null);
  await a.settle();
  await b.store.sync();
  assert.deepEqual(b.store.data.todos, {});
});

test('store: keeps trying without a connection, more slowly each time', async () => {
  const server = fakeServer(), a = device(server);
  server.fail = Object.assign(new Error('offline'), { status: 0 });
  a.store.change('todos', 't1', { text: 'one' });
  const waits = [];
  for (let i = 0; i < 8; i++) { const [t] = a.timers.splice(0); waits.push(t.ms); t.fn(); await new Promise(setImmediate); }
  assert.deepEqual(waits, [300, 2000, 4000, 8000, 16000, 32000, 60000, 60000]);
  assert.equal(a.store.held, 'offline');
  assert.deepEqual(a.store.data.todos.t1, { text: 'one' });
  server.fail = null;
  await a.settle();
  assert.equal(a.store.held, null);
  assert.deepEqual(server.row('todos/t1'), { text: 'one' });
});

test('store: a refused change is taken back and reported', async () => {
  const problems = [], server = fakeServer(), a = device(server, { onProblem: (m) => problems.push(m) });
  a.store.change('days', '2027-01-01', { water: 1 });
  await a.settle();
  server.fail = Object.assign(new Error('days.water: must be 0 to 40'), { status: 400 });
  a.store.change('days', '2027-01-01', { water: 99 });
  await a.settle();
  assert.deepEqual(problems, ['days.water: must be 0 to 40']);
  assert.deepEqual(a.store.data.days['2027-01-01'], { water: 1 });
});

test('store: signed out keeps unsaved work until signed in again', async () => {
  let out = 0;
  const server = fakeServer(), a = device(server, { onSignedOut: () => out++ });
  server.fail = Object.assign(new Error('Please sign in.'), { status: 401 });
  a.store.change('todos', 't1', { text: 'one' });
  await a.settle();
  assert.equal(out, 1);
  assert.equal(a.store.held, 'signed-out');
  server.fail = null;
  await a.store.resume();
  await a.settle();
  assert.deepEqual(server.row('todos/t1'), { text: 'one' });
  a.store.close();
  assert.deepEqual(a.store.data, {});
});
