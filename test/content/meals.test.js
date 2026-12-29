import test from 'node:test';
import assert from 'node:assert/strict';
import { MEALS, PLAN } from '../../public/js/content/meals.js';
import { SLOTS } from '../../public/js/rules/meals.js';

test('meal list: complete, unique and used', () => {
  assert.equal(PLAN.length, 14);
  assert.equal(new Set(MEALS.map((m) => m.id)).size, MEALS.length);
  const byId = Object.fromEntries(MEALS.map((m) => [m.id, m]));
  for (const day of PLAN) assert.deepEqual(day.map((id) => byId[id]?.slot), SLOTS);
  for (const m of MEALS) {
    assert.ok(m.id.length <= 40 && m.kcal > 0 && m.protein > 0 && m.method.length, m.id);
    assert.ok(m.items.length && m.items.every((i) => i.length === 4 && i[1] > 0), m.id);
    assert.ok(PLAN.some((d) => d.includes(m.id)), `${m.id} is never planned`);
  }
});

test('meal list: one ingredient has one unit and one part of the shop', () => {
  const known = {};
  for (const [name, , unit, aisle] of MEALS.flatMap((m) => m.items)) {
    known[name] ??= aisle;
    assert.equal(known[name], aisle, name);
    assert.ok(['', 'g', 'ml', 'tbsp', 'tsp', 'slices'].includes(unit), name);
  }
});
