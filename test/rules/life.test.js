import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from '../../public/js/rules/world.js';
import { billsIn, monthMoney, moveJar, portfolio } from '../../public/js/rules/money.js';
import { comingUp, eventsOn } from '../../public/js/rules/calendar.js';
import { chores, tickChore } from '../../public/js/rules/chores.js';
import { canAddTop, taskLists } from '../../public/js/rules/tasks.js';

const world = (data = {}, today = '2027-03-10') => makeWorld({ today, now: 0, data: { ...data, settings: { main: data.settings ?? {} } } });

test('bills: months they run, short months, and paid amounts that stay', () => {
  const rent = { name: 'Rent', amount: 900, day: 31, from: '2027-02', to: '2027-03', paid: { '2027-02': 800 } };
  const w = world({ bills: { rent } });
  assert.deepEqual(billsIn(w, '2027-01'), []);
  assert.deepEqual(billsIn(w, '2027-02').map((b) => [b.due, b.amount, b.paid]), [['2027-02-28', 800, true]]);
  assert.deepEqual(billsIn(w, '2027-03').map((b) => [b.due, b.amount, b.paid]), [['2027-03-31', 900, false]]);
  assert.deepEqual(billsIn(w, '2027-04'), []);
  assert.equal(billsIn(world({ bills: { rent: { ...rent, to: '2027-01' } } }), '2027-02')[0].amount, 800, 'history survives ending the bill');
  assert.equal(billsIn(world({ bills: { free: { name: 'Trial', amount: 50, day: 1, paid: { '2027-03': 0 } } } }), '2027-03')[0].paid, true, 'paid zero is paid');
});

test('money: what is left', () => {
  const w = world({
    settings: { income: 5000 },
    spend: { a: { date: '2027-03-01', cat: 'food', amount: 100.1 }, b: { date: '2027-03-31', cat: 'gone', amount: 50.2 }, c: { date: '2027-03-05', amount: 200, income: true }, d: { date: '2027-04-01', cat: 'food', amount: 999 } },
    bills: { r: { amount: 1000, day: 1, cat: 'home' }, p: { amount: 300, day: 2, cat: 'home', paid: { '2027-03': 250 } } },
    jars: { j: { saved: 400, moves: [{ d: '2027-03-02', a: 500 }, { d: '2027-03-09', a: -100 }, { d: '2027-02-01', a: 77 }] } },
  });
  const m = monthMoney(w, '2027-03');
  assert.deepEqual([m.income, m.spent, m.owing, m.saved, m.left], [5200, 400.3, 1000, 400, 3399.7]);
  assert.equal(m.byCategory.find((c) => c.id === 'home').spent, 250);
  assert.equal(m.byCategory.find((c) => c.id === null).spent, 50.2);
  assert.equal(monthMoney(world(), '2027-03').left, 0);
});

test('jars: never below zero', () => {
  assert.deepEqual(moveJar({ saved: 0.1 }, 0.2, '2027-03-10'), { saved: 0.3, moves: [{ d: '2027-03-10', a: 0.2 }] });
  assert.equal(moveJar({ saved: 10 }, -10.01, '2027-03-10'), null);
  assert.equal(moveJar({ saved: 10 }, 0, '2027-03-10'), null);
});

test('shares: fees count, newest price wins, no price means no value', () => {
  const h = (o) => ({ exchange: 'GSE', ticker: 'MTN', quantity: 100, buy_price: 2, ...o });
  const p = portfolio(world({ settings: { fx: 10 }, holdings: { a: h({ fees: 5, price: 3, priceDate: '2027-03-01' }), b: h({ price: 2.5, priceDate: '2027-02-01' }), c: h({ exchange: 'US', ticker: 'VOO', quantity: 1, buy_price: 500, price: 600, priceDate: '2027-03-01' }), d: h({ ticker: 'GCB' }) } }));
  assert.deepEqual(p.rows.map((r) => [r.ticker, r.cost, r.value]), [['MTN', 405, 600], ['VOO', 500, 600], ['GCB', 200, null]]);
  assert.deepEqual([p.totals.GHS, p.together, p.unpriced], [{ cost: 405, value: 600 }, 6600, 1]);
});

const on = (event, ...days) => { const w = world({ events: { e: { title: 'E', ...event } } }); return days.map((d) => eventsOn(w, d).length === 1); };
test('events: once, over several days, and repeating', () => {
  assert.deepEqual(on({ date: '2027-03-10' }, '2027-03-09', '2027-03-10', '2027-03-11'), [false, true, false]);
  assert.deepEqual(on({ date: '2027-03-30', end: '2027-04-02' }, '2027-03-29', '2027-03-31', '2027-04-02', '2027-04-03'), [false, true, true, false]);
  assert.deepEqual(on({ date: '2027-03-10', rep: 'week' }, '2027-03-03', '2027-03-17', '2027-03-18', '2028-03-08'), [false, true, false, true]);
  assert.deepEqual(on({ date: '2027-01-31', rep: 'month' }, '2027-02-28', '2027-03-28', '2027-03-31', '2027-04-30', '2028-02-29'), [true, false, true, true, true]);
  assert.deepEqual(on({ date: '2028-02-29', rep: 'year' }, '2029-02-28', '2029-03-01', '2032-02-28', '2032-02-29'), [true, false, false, true]);
  assert.deepEqual(on({ date: '2027-01-30', end: '2027-02-02', rep: 'month' }, '2027-03-01', '2027-03-02', '2027-03-04'), [true, true, false]);
  assert.deepEqual(on({ date: '2027-12-30', end: '2028-01-02', rep: 'year' }, '2028-01-01', '2029-01-02', '2029-01-03'), [true, true, false]);
  assert.deepEqual(on({ date: '2027-03-10', end: '2027-03-01' }, '2027-03-10', '2027-03-05'), [true, false], 'an end before the start is ignored');
});

test('events: all sources, all-day first, then by time', () => {
  const w = world({ events: { a: { title: 'Late', date: '2027-03-10', time: '18:00' }, b: { title: 'All day', date: '2027-03-10' } }, gcal: { main: { events: [{ t: 'Early', a: '2027-03-10', time: '08:00' }, { t: 'Trip', a: '2027-03-09', z: '2027-03-11', time: '07:00' }] } }, bills: { r: { name: 'Rent', day: 10, amount: 5 } } });
  assert.deepEqual(eventsOn(w, '2027-03-10').map((e) => e.title), ['All day', 'Rent', 'Trip', 'Early', 'Late']);
  assert.deepEqual(comingUp(w).map((e) => [e.title, e.inDays]), [['All day', 0], ['Rent', 0], ['Early', 0], ['Late', 0]]);
});

test('chores: due dates, late ones first, undo', () => {
  const w = world({ chores: { a: { name: 'Big clean', every: 14, last: '2027-03-01' }, b: { name: 'Bins', every: 1, last: '2027-03-08' }, c: { name: 'New', every: 7 }, d: { name: 'Later', every: 7, start: '2027-03-12' } } });
  assert.deepEqual(chores(w).map((c) => [c.name, c.left]), [['Bins', -1], ['New', 0], ['Later', 2], ['Big clean', 5]]);
  const ticked = tickChore({ last: '2027-03-01' }, '2027-03-10');
  assert.deepEqual(ticked, { last: '2027-03-10', prev: '2027-03-01' });
  assert.deepEqual(tickChore(ticked, '2027-03-10'), { last: '2027-03-01', prev: null });
});

test('tasks: every open task is in exactly one list', () => {
  const t = { late: { due: '2027-03-09' }, lateTop: { due: '2027-03-09', top: '2027-03-10' }, now: { due: '2027-03-10' }, top: { top: '2027-03-10' }, soon: { due: '2027-03-11' }, soonTop: { due: '2027-03-11', top: '2027-03-10' }, some: {}, oldTop: { top: '2027-03-01' }, done: { done: '2027-03-09', due: '2027-03-01' } };
  const lists = taskLists(world({ todos: t }));
  assert.deepEqual(Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, v.map((x) => x.id).sort()])), { overdue: ['late', 'lateTop'], today: ['now', 'soonTop', 'top'], upcoming: ['soon'], someday: ['oldTop', 'some'], done: ['done'] });
  assert.equal(canAddTop(world({ todos: t }), '2027-03-10'), false);
});
