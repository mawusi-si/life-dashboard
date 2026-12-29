import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../../public/js/rules/dates.js';
import { formatMoney, parseNumber, scaleRecipe, sumMoney } from '../../public/js/rules/numbers.js';
import { makeWorld } from '../../public/js/rules/world.js';
import { changeGoal, goalOn } from '../../public/js/rules/goals.js';
import { bedtime, dayFacts, drankEnough, knownDays, walked } from '../../public/js/rules/days.js';
import { losingTooFast, weightProgress } from '../../public/js/rules/weight.js';

test('dates: sums across months, years and leap days', () => {
  assert.equal(d.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(d.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(d.addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(d.daysBetween('2027-01-01', '2028-01-01'), 365);
  assert.equal(d.daysBetween('2028-01-01', '2029-01-01'), 366);
  assert.equal(d.mondayOf('2027-01-03'), '2026-12-28'); // a Sunday
  assert.equal(d.mondayOf('2027-01-04'), '2027-01-04');
  assert.equal(d.weekOf('2026-12-31').at(-1), '2027-01-03');
  assert.equal(d.addMonths('2027-01', -1), '2026-12');
  assert.equal(d.addMonths('2026-12', 14), '2028-02');
  assert.equal(d.dayInMonth('2027-02', 31), '2027-02-28');
  assert.equal(d.yearlyDay('2028-02-29', '2027'), '2027-02-28');
  assert.equal(d.yearlyDay('2028-02-29', '2032'), '2032-02-29');
});

test('dates: clock changes do not move days', () => {
  const zone = process.env.TZ;
  try {
    for (const tz of ['America/New_York', 'Pacific/Auckland', 'Africa/Accra', 'Asia/Kolkata']) {
      process.env.TZ = tz;
      let day = '2027-01-01';
      for (let i = 0; i < 365; i++) day = d.addDays(day, 1);
      assert.equal(day, '2028-01-01', tz);
      assert.equal(d.localDay(new Date(2027, 2, 14, 23, 59).getTime()), '2027-03-14', tz);
      assert.equal(d.formatDay('2027-03-14'), '14 Mar', tz);
    }
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
});

test('times: past midnight in both directions', () => {
  assert.equal(d.addHours('04:30', -7.5), '21:00');
  assert.equal(d.addHours('22:15', 2), '00:15');
  assert.deepEqual(['00:05', '12:00', '23:30'].map(d.clock), ['12:05 am', '12:00 pm', '11:30 pm']);
  assert.equal(d.hoursAndMinutes(3_725_000), '1h 02m');
});

test('numbers: what people type', () => {
  const cases = { '1,250': 1250, '1 250': 1250, '79,5': 79.5, '10k': 10000, '7.5k': 7500, '7:30': 7.5, 'GH₵ 1,234.50': 1234.5, '80 kg': 80, '-5': -5, '.5': 0.5, '1,234,567': 1234567 };
  for (const [typed, n] of Object.entries(cases)) assert.equal(parseNumber(typed), n, typed);
  for (const unclear of ['', 'abc', '5 apples', '1.2.3', '1,23,4', '7:75', null, undefined, '1e5', 'NaN', '--5']) assert.equal(parseNumber(unclear), null, String(unclear));
});

test('money: exact sums and display', () => {
  assert.equal(sumMoney([0.1, 0.2]), 0.3);
  assert.equal(sumMoney([19.99, 5.01, undefined]), 25);
  assert.equal(formatMoney(1250.4), 'GH₵1,250');
  assert.equal(formatMoney(-12.5, 'USD'), '−$12.50');
  assert.equal(formatMoney(-0), 'GH₵0');
});

test('recipes: scaling keeps words and unknown lines', () => {
  assert.equal(scaleRecipe('250 g flour\n1 1/2 cups milk\n1/2 tsp salt\nA pinch of love\n2.5 eggs', 2), '500 g flour\n3 cups milk\n1 tsp salt\nA pinch of love\n5 eggs');
  assert.equal(scaleRecipe('1/0 cup', 2), '1/0 cup');
});

const withDays = (days, settings = {}, extra = {}) => makeWorld({ today: '2027-01-10', data: { days, settings: { main: settings }, ...extra } });

test('goals: a change never rewrites earlier days', () => {
  const before = withDays({}, { water: 3 });
  const { waits, settings } = changeGoal(before, 'water', 2);
  assert.equal(waits, false);
  const after = withDays({}, { water: 3, ...settings });
  assert.equal(goalOn(after, 'water', '2027-01-09'), 3);
  assert.equal(goalOn(after, 'water', '2027-01-10'), 2);
  assert.equal(goalOn(after, 'water', '2010-01-01'), 3);
});

test('goals: a harder one waits when today was already earned', () => {
  const { waits, settings } = changeGoal(withDays({}, { stepGoal: 8000 }), 'stepGoal', 12000, 9000);
  assert.equal(waits, true);
  const after = withDays({}, settings);
  assert.equal(goalOn(after, 'stepGoal', '2027-01-10'), 8000);
  assert.equal(goalOn(after, 'stepGoal', '2027-01-11'), 12000);
  // changing your mind the same day replaces the waiting goal
  const again = changeGoal(after, 'stepGoal', 7000, 9000);
  const last = withDays({}, { ...settings, ...again.settings });
  assert.equal(goalOn(last, 'stepGoal', '2027-01-11'), 7000);
  assert.equal(changeGoal(withDays({}, { stepGoal: 8000 }), 'stepGoal', 12000, 3000).waits, false);
});

test('day: typed first, then phone, then import; steps take the larger', () => {
  const w = withDays({ '2027-01-02': { steps: 500, sleep: 6, flow: 'Light' } }, {}, { health: {
    live: { steps: { '2027-01-02': 900 }, flow: { '2027-01-02': 'Logged', '2027-01-03': 'Logged' } },
    import: { sleep: { '2027-01-02': 8, '2027-01-03': 7 }, flow: { '2027-01-03': 'Heavy' }, steps: { '2027-01-04': 100 } },
  } });
  const a = dayFacts(w, '2027-01-02'), b = dayFacts(w, '2027-01-03');
  assert.deepEqual([a.steps, a.sleep, a.flow], [900, 6, 'Light']);
  assert.deepEqual([b.steps, b.sleep, b.flow], [0, 7, 'Logged']);
  assert.deepEqual(knownDays(w), ['2027-01-02', '2027-01-03', '2027-01-04']);
});

test('day: water, walking and bedtime', () => {
  const w = withDays({ '2027-01-02': { water: 6, steps: 10000 }, '2027-01-03': { water: 5 } }, { wake: '04:30' });
  assert.deepEqual([drankEnough(w, '2027-01-02'), drankEnough(w, '2027-01-03')], [true, false]);
  assert.deepEqual([walked(w, '2027-01-02'), walked(w, '2027-01-03')], [true, false]);
  assert.equal(bedtime(w), '21:00');
});

test('weight: progress, and a warning only for a real fast loss', () => {
  assert.equal(weightProgress(withDays({})), null);
  const p = weightProgress(withDays({ '2027-01-02': { weight: 78 } }, { startWeight: 80, goalWeight: 70 }));
  assert.deepEqual([p.lost, p.part], [2, 0.2]);
  assert.equal(weightProgress(withDays({ '2027-01-02': { weight: 70 } }, { startWeight: 70, goalWeight: 70 })).part, 0);
  const steady = { '2026-12-01': { weight: 80 }, '2026-12-20': { weight: 79 }, '2026-12-30': { weight: 78.2 } };
  assert.equal(losingTooFast(withDays(steady)), false);
  assert.equal(losingTooFast(withDays({ ...steady, '2026-12-30': { weight: 76 } })), true);
  assert.equal(losingTooFast(withDays({ '2026-12-20': { weight: 80 }, '2026-12-30': { weight: 76 } })), false);
});
