import assert from 'node:assert/strict';
import test from 'node:test';
import { makeWorld } from '../../public/js/rules/world.js';
import { wrapped, wrapYear } from '../../public/js/rules/wrapped.js';

test('wrapped opens at Christmas, stays through January and shows the year that ended', () => {
  assert.deepEqual(wrapYear('2027-12-24'), { year: '2027', open: false });
  assert.deepEqual(wrapYear('2027-12-25'), { year: '2027', open: true });
  assert.deepEqual(wrapYear('2028-01-31'), { year: '2027', open: true });
  assert.deepEqual(wrapYear('2028-02-01'), { year: '2028', open: false });
});

test('wrapped counts only its own year', () => {
  const w = makeWorld({ today: '2028-01-05', data: { days: { '2026-12-31': { read: true, steps: 5000 }, '2027-03-01': { read: true, steps: 9000 }, '2027-03-02': { read: true, steps: 4000, water: 5 }, '2028-01-01': { read: true } }, reading: { 'persuasion-2027': { done: '2027-02-01' }, 'persuasion-2028': { done: '2028-01-02' } }, goals: { a: { text: 'Old', done: true, doneOn: '2026-05-01' }, b: { text: 'New', done: true, doneOn: '2027-05-01' }, c: { text: 'Open' } }, jars: { j: { name: 'A', moves: [{ d: '2027-01-01', a: 50 }, { d: '2028-01-01', a: 20 }] } } } });
  const y = wrapped(w, '2027');
  assert.deepEqual([y.quiet, y.steps, y.best.day, y.streak, y.litres, y.saved, y.books, y.goals], [2, 13000, '2027-03-01', 2, 2, 50, ['Persuasion'], ['New']]);
});
