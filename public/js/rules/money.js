import { dayInMonth, monthOf } from './dates.js';
import { sumMoney } from './numbers.js';
import { items, once } from './world.js';

const MAX_MOVES = 300;
const DEFAULT_CATEGORIES = {
  home: { name: 'Home and bills', order: 0 }, food: { name: 'Food', order: 1 }, transport: { name: 'Getting around', order: 2 },
  giving: { name: 'Giving', order: 3 }, health: { name: 'Health', order: 4 }, fun: { name: 'Fun', order: 5 }, other: { name: 'Everything else', order: 6 },
};
export const categories = (world) => world.settings.cats ?? DEFAULT_CATEGORIES;

const isPaid = (bill, month) => bill.paid?.[month] !== undefined;
const isActive = (bill, month) => (!bill.from || bill.from <= month) && (!bill.to || month <= bill.to);

// Bills of a month. A paid month keeps what was paid, even if the bill later changes or ends.
export function billsIn(world, month) {
  return items(world, 'bills').filter((b) => isActive(b, month) || isPaid(b, month))
    .map((b) => { const paid = isPaid(b, month); return { ...b, paid, amount: paid ? b.paid[month] : b.amount ?? 0, due: dayInMonth(month, b.day ?? 1) }; })
    .sort((a, b) => a.due.localeCompare(b.due) || (a.name ?? '').localeCompare(b.name ?? ''));
}

export function monthMoney(world, month) {
  return once(world, `money:${month}`, () => {
    const entries = items(world, 'spend').filter((e) => e.date && monthOf(e.date) === month);
    const bills = billsIn(world, month), known = categories(world);
    const out = [...entries.filter((e) => !e.income), ...bills.filter((b) => b.paid)];
    const base = world.settings.income ?? 0, extra = sumMoney(entries.filter((e) => e.income).map((e) => e.amount));
    const spent = sumMoney(out.map((e) => e.amount)), owing = sumMoney(bills.filter((b) => !b.paid).map((b) => b.amount));
    const saved = sumMoney(items(world, 'jars').flatMap((j) => j.moves ?? []).filter((m) => m.d && monthOf(m.d) === month).map((m) => m.a));
    const byCategory = Object.entries(known).map(([id, c]) => ({ id, ...c, spent: sumMoney(out.filter((e) => e.cat === id).map((e) => e.amount)) })).sort((a, b) => a.order - b.order);
    // Spending whose category was removed must still show, or the parts would not add up to the total.
    const lost = sumMoney(out.filter((e) => !Object.hasOwn(known, e.cat ?? '')).map((e) => e.amount));
    if (lost) byCategory.push({ id: null, name: 'No category', spent: lost });
    const income = sumMoney([base, extra]);
    return { income, extra, spent, owing, saved, left: sumMoney([income, -spent, -owing, -saved]), bills, byCategory };
  });
}

// Returns the changed jar, or null when more would be taken out than is in it.
export function moveJar(jar, amount, day) {
  const saved = sumMoney([jar.saved, amount]);
  if (!amount || saved < 0) return null;
  return { ...jar, saved, moves: [...(jar.moves ?? []), { d: day, a: amount }].slice(-MAX_MOVES) };
}

const CURRENCY = { GSE: 'GHS', US: 'USD' };

// Shares with the same ticker are one row. Without a typed price the value is null, never a guess.
export const portfolio = (world) => once(world, 'portfolio', () => {
  const rows = new Map();
  for (const h of items(world, 'holdings')) {
    const key = `${h.exchange}:${h.ticker}`;
    const row = rows.get(key) ?? { ticker: h.ticker, exchange: h.exchange, currency: CURRENCY[h.exchange], quantity: 0, costs: [], price: null, priceDate: '' };
    row.quantity += h.quantity ?? 0;
    row.costs.push((h.quantity ?? 0) * (h.buy_price ?? 0), h.fees ?? 0);
    if (h.price !== undefined && (row.price === null || (h.priceDate ?? '') > row.priceDate)) { row.price = h.price; row.priceDate = h.priceDate ?? ''; }
    rows.set(key, row);
  }
  const list = [...rows.values()].map(({ costs, ...r }) => ({ ...r, cost: sumMoney(costs), value: r.price === null ? null : sumMoney([r.quantity * r.price]) }));
  // Totals compare like with like: only shares with a price count on either side.
  const totals = {};
  for (const r of list.filter((x) => x.value !== null)) {
    const t = totals[r.currency] ??= { cost: 0, value: 0 };
    t.cost = sumMoney([t.cost, r.cost]); t.value = sumMoney([t.value, r.value]);
  }
  const { fx } = world.settings;
  const together = totals.GHS && totals.USD && fx ? sumMoney([totals.GHS.value, totals.USD.value * fx]) : null;
  return { rows: list, totals, together, unpriced: list.filter((r) => r.value === null).length };
});
