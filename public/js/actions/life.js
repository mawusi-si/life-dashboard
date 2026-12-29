import { newId } from './index.js';
import { categories, moveJar } from '../rules/money.js';
import { endBill } from '../rules/bills.js';
import { parseNumber } from '../rules/numbers.js';
import { all } from '../rules/world.js';
import { toast } from '../ui/moments.js';

const MOST = 1e9;
// Reads a typed amount. Tells the person what is wrong and returns null when it can't be used.
export function amountOf(text, { above = 0, most = MOST } = {}) {
  const n = parseNumber(text);
  if (n === null) toast('I couldn’t read that number.');
  else if (n <= above && above === 0) toast('Type an amount above zero.');
  else if (n > most) toast('That number is too big.');
  else return n;
  return null;
}

export function lifeActions(app, act) {
  // The built-in categories are only saved once one of them is changed.
  const cats = (change) => act.edit('settings', 'main', (s) => ({ ...s, cats: change({ ...(s?.cats ?? categories(app.world())) }) }));
  return {
    budget: (id, budget) => cats((c) => { const { budget: _, ...rest } = c[id]; return { ...c, [id]: budget ? { ...rest, budget } : rest }; }),
    addCategory(name) {
      const now = categories(app.world());
      if (Object.keys(now).length >= 30) { toast('That’s the most categories you can have.'); return false; }
      cats((c) => ({ ...c, [`c-${newId().slice(0, 8)}`]: { name: name.slice(0, 40), order: Math.max(0, ...Object.values(now).map((x) => x.order)) + 1 } }));
      return true;
    },
    dropCategory: (id) => cats(({ [id]: _, ...rest }) => rest),
    payBill: (b, month) => act.save('bills', b.id, { paid: { [month]: b.paid ? null : b.amount } }),
    endBill: (b, month) => act.save('bills', b.id, endBill(all(app.world(), 'bills')[b.id], month), { undo: 'Bill removed. Months you paid are kept.' }),
    jar(jar, text, sign) {
      const n = amountOf(text);
      if (n === null) return false;
      let moved = null;
      act.edit('jars', jar.id, (j) => { moved = moveJar(j, sign * n, app.world().today); return moved ?? j; });
      if (!moved) { toast('There isn’t that much in this jar.'); return false; }
      if (moved.goal && moved.saved >= moved.goal && jar.saved < moved.goal) toast(`${jar.name} is full. Well done.`);
      return true;
    },
    // The newest price sits on one purchase, always the same one, so it replaces the last.
    price(lots, text) {
      const price = amountOf(text), { today } = app.world();
      if (price === null) return false;
      const [lot] = [...lots].sort((a, b) => (b.priceDate ?? '').localeCompare(a.priceDate ?? '') || a.id.localeCompare(b.id));
      act.save('holdings', lot.id, { price, priceDate: today });
      return true;
    },
    shares({ ticker, exchange, quantity, buy_price, buy_date, fees }) {
      const q = amountOf(quantity), p = q === null ? null : amountOf(buy_price), f = fees ? amountOf(fees) : 0;
      if (q === null || p === null || f === null) return false;
      const name = ticker.toUpperCase().replace(/\s/g, '');
      if (!/^[A-Z0-9.-]{1,12}$/.test(name)) { toast('A ticker is letters and numbers, like MTNGH.'); return false; }
      act.save('holdings', newId(), { ticker: name, exchange, quantity: q, buy_price: p, ...(buy_date ? { buy_date } : {}), ...(f ? { fees: f } : {}) });
      return true;
    },
    addChores: (list) => act.reward(() => list.forEach(([name, every]) => app.store.change('chores', newId(), { name, every, start: app.world().today }))),
    bake: (name) => { act.save('bakes', newId(), { name, status: 'want' }); toast(`${name} is on your list.`); },
  };
}
