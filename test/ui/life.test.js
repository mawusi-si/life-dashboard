import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeApp, today } from '../helpers/fake-app.js';

const { monthMoney, portfolio } = await import('../../public/js/rules/money.js');
const month = today.slice(0, 7);

test('jars: money goes in and out, never below zero, and unclear amounts change nothing', () => {
  const app = fakeApp({ jars: { j: { name: 'Trip', goal: 100, saved: 20 } } }), saved = () => app.world().data.jars.j.saved, jar = () => ({ ...app.world().data.jars.j, id: 'j' });
  assert.ok(app.life.jar(jar(), '30.50', 1)); assert.equal(saved(), 50.5);
  assert.ok(app.life.jar(jar(), '0.5', -1)); assert.equal(saved(), 50);
  assert.equal(app.life.jar(jar(), '51', -1), false);
  for (const text of ['', '-5', '0', 'ten', '1,2,3']) assert.equal(app.life.jar(jar(), text, 1), false, text);
  assert.equal(saved(), 50);
  assert.equal(monthMoney(app.world(), month).saved, 30);
});

test('budget: changing one category keeps the others, and removing one keeps its spending in the total', () => {
  const app = fakeApp({ spend: { s: { amount: 40, date: today, cat: 'food' } } }), names = () => monthMoney(app.world(), month).byCategory.map((c) => c.name);
  const before = names().length;
  app.life.budget('food', 300);
  assert.equal(names().length, before);
  assert.equal(app.world().settings.cats.food.budget, 300);
  assert.ok(app.life.addCategory('Hair'));
  app.life.dropCategory('food');
  assert.equal(monthMoney(app.world(), month).spent, 40);
  assert.ok(names().includes('No category') && names().includes('Hair') && !names().includes('Food'));
});

test('bills: paying keeps the amount of that day, unticking gives it back', () => {
  const app = fakeApp({ bills: { r: { name: 'Rent', amount: 900, day: 1, from: '2020-01' } } }), bill = () => monthMoney(app.world(), month).bills[0];
  app.life.payBill(bill(), month);
  app.act.save('bills', 'r', { amount: 1000 });
  assert.equal(monthMoney(app.world(), month).spent, 900);
  app.life.payBill(bill(), month);
  assert.equal(monthMoney(app.world(), month).owing, 1000);
});

test('shares: purchases of one ticker add up and a newer price replaces the last', () => {
  const app = fakeApp(), buy = (quantity, buy_price) => app.life.shares({ ticker: ' mtngh ', exchange: 'GSE', quantity, buy_price, buy_date: '', fees: '' });
  assert.ok(buy('10', '2')); assert.ok(buy('5', '4'));
  assert.equal(app.life.shares({ ticker: '<b>', exchange: 'GSE', quantity: '1', buy_price: '1' }), false);
  const lots = () => Object.entries(app.world().data.holdings).map(([id, x]) => ({ ...x, id }));
  app.life.price(lots(), '3'); app.life.price(lots(), '6');
  const [row, ...rest] = portfolio(app.world()).rows;
  assert.equal(rest.length, 0);
  assert.deepEqual([row.ticker, row.quantity, row.cost, row.value], ['MTNGH', 15, 40, 90]);
});
