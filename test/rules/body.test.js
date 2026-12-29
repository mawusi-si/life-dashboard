import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from '../../public/js/rules/world.js';
import { cycleLength, cycleOn, periodStarts, symptomPattern } from '../../public/js/rules/cycle.js';
import { currentFast, eatingWindow, fastHours, fasts, finishedFast, isGentleDay } from '../../public/js/rules/fasting.js';
import { bestStreak, habit, streak } from '../../public/js/rules/habits.js';
import { badges, challenge, glow, level, totalXp, xpForLevel, xpOn } from '../../public/js/rules/progress.js';

const HOUR = 3_600_000;
const world = ({ today = '2027-03-10', settings = {}, days = {}, now = Date.parse(`${today}T12:00:00`), shelf, ...data } = {}) => makeWorld({ today, now, shelf, data: { settings: { main: settings }, days, ...data } });
const flow = (...list) => Object.fromEntries(list.map((d) => [d, { flow: 'Medium' }]));

test('cycle: nothing is claimed before a period is known', () => {
  assert.equal(cycleOn(world(), '2027-03-10'), null);
  assert.equal(cycleOn(world({ settings: { lastPeriod: '2027-03-05' } }), '2027-03-04'), null);
});

test('cycle: phases of a 28-day cycle', () => {
  const w = world({ today: '2027-03-28', settings: { lastPeriod: '2027-03-01' } });
  const phase = (n) => cycleOn(w, `2027-03-${String(n).padStart(2, '0')}`).phase;
  assert.deepEqual([1, 5, 6, 12, 13, 15, 16, 28].map(phase), ['period', 'period', 'follicular', 'follicular', 'ovulation', 'ovulation', 'luteal', 'luteal']);
  assert.equal(cycleOn(w, '2027-03-28').next, '2027-03-29');
});

test('cycle: spotting does not restart it, two gaps give an average', () => {
  const w = world({ days: flow('2027-01-01', '2027-01-02', '2027-01-12', '2027-01-31', '2027-03-04'), settings: { cycleLen: 28 } });
  assert.deepEqual(periodStarts(w), ['2027-01-01', '2027-01-31', '2027-03-04']);
  assert.equal(cycleLength(w), 31); // 30 and 32
  assert.equal(cycleLength(world({ days: flow('2027-01-01', '2027-01-31'), settings: { cycleLen: 27 } })), 27);
  assert.equal(cycleLength(world({ days: flow('2026-10-01', '2027-01-01', '2027-01-31'), settings: { cycleLen: 27 } })), 27, 'a missed period is not a 92-day cycle');
});

test('cycle: late today, and estimates start again from tomorrow', () => {
  const w = world({ today: '2027-03-31', settings: { lastPeriod: '2027-03-01' } });
  assert.equal(cycleOn(w, '2027-03-31').late, 3);
  const tomorrow = cycleOn(w, '2027-04-01');
  assert.deepEqual([tomorrow.n, tomorrow.phase, tomorrow.guess, tomorrow.late], [1, 'period', true, 0]);
  assert.equal(cycleOn(w, '2027-04-29').n, 1);
});

test('cycle: estimates run on without gaps for a year', () => {
  const w = world({ today: '2027-03-10', settings: { lastPeriod: '2027-03-01' } });
  let before = cycleOn(w, '2027-03-11').n;
  for (let i = 12; i < 377; i++) {
    const day = new Date(Date.UTC(2027, 2, i)).toISOString().slice(0, 10), c = cycleOn(w, day);
    assert.equal(c.n, before % 28 + 1, day);
    before = c.n;
  }
});

test('cycle: symptoms are grouped by cycle day', () => {
  const w = world({ settings: { lastPeriod: '2027-03-01' }, days: { '2027-03-02': { sym: { Cramps: true, Acne: false } }, '2027-03-03': { sym: { Cramps: true } } } });
  assert.deepEqual(symptomPattern(w), [{ name: 'Cramps', times: 2, days: [2, 3] }]);
});

test('fasting: gentler near a period, opens earlier, same close', () => {
  const w = world({ settings: { lastPeriod: '2027-03-01', fastGoal: 18, eatFrom: '12:00' }, today: '2027-03-20' });
  assert.deepEqual(['2027-03-05', '2027-03-06', '2027-03-25', '2027-03-26'].map((d) => fastHours(w, d)), [14, 18, 18, 14]);
  assert.deepEqual(eatingWindow(w, '2027-03-06'), { opens: '12:00', closes: '18:00' });
  assert.deepEqual(eatingWindow(w, '2027-03-05'), { opens: '08:00', closes: '18:00' });
  assert.equal(isGentleDay(world({ settings: { lastPeriod: '2027-03-10', fastGoal: 18, soft: 'off' } }), '2027-03-10'), false);
  assert.equal(isGentleDay(world({ settings: { lastPeriod: '2027-03-10', fastGoal: 18, softOff: '2027-03-10' } }), '2027-03-10'), false);
  assert.equal(fastHours(world({ settings: { lastPeriod: '2027-03-10', fastGoal: 13 } }), '2027-03-10'), 13, 'never longer than the chosen goal');
});

test('fasting: stages, time left, and a forgotten timer', () => {
  const now = Date.parse('2027-03-10T12:00:00'), at = (h) => currentFast(world({ now, settings: { fastGoal: 16, fastStart: now - h * HOUR } }));
  assert.equal(currentFast(world()), null);
  assert.equal(currentFast(world({ now, settings: { fastStart: now + HOUR } })), null);
  assert.deepEqual([at(0).stage.name, at(9).stage.name, at(16).stage.name], ['Digesting', 'Using reserves', 'Goal reached']);
  assert.equal(at(10).msLeft, 6 * HOUR);
  assert.deepEqual([at(20).forgotten, at(20.1).forgotten], [false, true]);
  assert.equal(at(16).next, null);
});

test('fasting: short ones are dropped, longer ones earn no extra', () => {
  const start = Date.parse('2027-03-09T18:00:00'), fast = { start, goal: 16 };
  assert.equal(finishedFast(fast, start + 0.2 * HOUR), null);
  assert.equal(finishedFast(fast, start - 1), null);
  const saved = (h) => world({ fasts: { a: { start, end: start + h * HOUR, goal: 16 } } });
  assert.deepEqual([15.9, 15.99, 16, 30].map((h) => fasts(saved(h))[0].full), [false, true, true, true]);
  assert.equal(totalXp(saved(16)), totalXp(saved(30)));
});

const run = (n, last, value) => Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(Date.parse(`${last}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10), value]));
test('streaks: today not done yet does not break it, a missed day does', () => {
  const s = (days) => { const w = world({ days }); return [streak(w, habit(w, 'read')), bestStreak(w, habit(w, 'read'))]; };
  assert.deepEqual(s(run(5, '2027-03-10', { read: true })), [5, 5]);
  assert.deepEqual(s(run(5, '2027-03-09', { read: true })), [5, 5]);
  assert.deepEqual(s(run(5, '2027-03-08', { read: true })), [0, 5]);
  assert.deepEqual(s({}), [0, 0]);
  assert.deepEqual(s({ '2027-03-11': { read: true } }), [0, 0], 'the future does not count');
});

test('streaks: finishing the month’s book gives rest days', () => {
  const days = { '2027-03-01': { pages: 20 }, '2027-03-02': { pages: 25 }, '2027-03-05': { pages: 20 } };
  const w = world({ days, shelf: [{ id: 'b3', month: '2027-03' }], reading: { b3: { done: '2027-03-02' } } });
  assert.equal(streak(w, habit(w, 'pages')), 3);
  assert.equal(bestStreak(w, habit(w, 'pages')), 3);
  assert.equal(streak(world({ days }), habit(world({ days }), 'pages')), 0);
});

test('streaks: the person’s own habits count too', () => {
  const w = world({ habits: { h1: { name: 'Stretch' } }, days: run(3, '2027-03-10', { hab: { h1: true } }) });
  assert.equal(streak(w, habit(w, 'h1')), 3);
});

test('xp: each rule as written', () => {
  const xp = (d) => xpOn(world({ days: { '2027-03-10': d } }), '2027-03-10');
  const rules = [[{}, 0], [{ read: true }, 20], [{ steps: 10000 }, 35], [{ walk: true, steps: 10000 }, 35], [{ tennis: true }, 20], [{ pages: 20 }, 15], [{ wake: true }, 10], [{ listen: true }, 10], [{ water: 6 }, 10], [{ sleep: 7.5 }, 10], [{ bed: true }, 10], [{ photo: 'x' }, 10], [{ thanks: 'a', evening: 'b' }, 10], [{ pray: true }, 5], [{ mood: 'sad' }, 5], [{ aff: true }, 5], [{ weight: 70 }, 5], [{ hab: { a: true, b: true, c: false } }, 10], [{ jobs: { a: true } }, 5]];
  for (const [d, n] of rules) assert.equal(xp(d), n, JSON.stringify(d));
  const w = world({ todos: { a: { done: '2027-03-01', top: '2027-03-01' }, b: { done: '2027-03-01' }, c: {} }, bakes: { a: { status: 'baked' }, b: { status: 'want' } }, reading: { a: { done: '2027-03-01' } }, goals: { a: { done: true } } });
  assert.equal(totalXp(w), 10 + 5 + 25 + 50 + 100);
});

test('levels: start exactly on their XP, names run out safely', () => {
  assert.deepEqual([1, 2, 3, 4].map(xpForLevel), [0, 200, 600, 1200]);
  const goals = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`g${i}`, { done: true }]));
  assert.equal(level(world({ goals: goals(1) })).n, 1);
  assert.equal(level(world({ goals: goals(2) })).n, 2);
  assert.equal(level(world({ goals: goals(300) })).name, 'Savanna legend');
});

test('glow and challenge', () => {
  const full = { read: true, wake: true, walk: true, bed: true, steps: 10000, water: 6, pages: 20, photo: 'x', sleep: 8, mood: 'calm' };
  const w = world({ days: { '2027-03-10': full, '2027-03-09': { mood: 'calm' } }, settings: { chal: '2027-03-09' } });
  assert.equal(glow(w, '2027-03-10').score, 97); // everything except the fast
  assert.equal(glow(w, '2027-03-09').score, 25);
  assert.equal(glow(world({ todos: { a: { top: '2027-03-09' } }, days: { '2027-03-09': { mood: 'calm' } } }), '2027-03-09').score, 20);
  const c = challenge(w);
  assert.deepEqual([c.at, c.won, c.days.length, c.days.at(-1).day], [2, 1, 90, '2027-06-06']);
  assert.equal(challenge(world()), null);
});

test('badges: none for an empty account, no weight badge without a goal', () => {
  assert.equal(badges(world()).filter((b) => b.earned).length, 0);
  assert.equal(badges(world()).length, 20);
  assert.deepEqual(badges(world({ days: { '2027-03-10': { weight: 70 } } })).filter((b) => b.earned).map((b) => b.name), ['Off you go']);
});

test('cycle: a typed start is kept when bleeding is only logged later in the same period', () => {
  const world = makeWorld({ today: '2026-12-28', data: { settings: { main: { lastPeriod: '2026-12-20' } }, days: { '2026-12-28': { flow: 'Light' } } } });
  assert.deepEqual(periodStarts(world), ['2026-12-20']);
  assert.equal(cycleOn(world, '2026-12-28').n, 9);
});
