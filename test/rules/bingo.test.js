import assert from 'node:assert/strict';
import test from 'node:test';
import { bingoLines } from '../../public/js/rules/bingo.js';

const card = (...on) => Object.fromEntries(on.map((i) => [i, true]));
test('bingo: rows, columns and both diagonals count, near misses do not', () => {
  assert.equal(bingoLines({}), 0);
  assert.equal(bingoLines(card(4, 5, 6, 7)), 1);
  assert.equal(bingoLines(card(1, 5, 9, 13)), 1);
  assert.equal(bingoLines(card(0, 5, 10, 15)), 1);
  assert.equal(bingoLines(card(3, 6, 9, 12)), 1);
  assert.equal(bingoLines(card(2, 3, 4, 5)), 0);
  assert.equal(bingoLines({ ...card(0, 1, 2), 3: false }), 0);
  assert.equal(bingoLines(card(...Array(16).keys())), 10);
});
