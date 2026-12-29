import assert from 'node:assert/strict';
import test from 'node:test';
import { endBill } from '../../public/js/rules/bills.js';
import { billsIn } from '../../public/js/rules/money.js';
import { makeWorld } from '../../public/js/rules/world.js';

test('ending a bill: paid months stay, later ones go, a never-paid bill is deleted', () => {
  assert.equal(endBill({ name: 'Gym', amount: 50 }, '2027-03'), null);
  const bill = { name: 'Rent', amount: 900, day: 5, from: '2027-01', paid: { '2027-01': 850 } };
  const world = makeWorld({ data: { bills: { r: { ...bill, ...endBill(bill, '2027-01') } } } });
  assert.equal(billsIn(world, '2027-01')[0].amount, 850);
  assert.equal(billsIn(world, '2027-02').length, 0);
});
