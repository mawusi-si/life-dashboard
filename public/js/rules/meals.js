import { MEALS, PLAN } from '../content/meals.js';
import { daysBetween, mondayOf, weekOf } from './dates.js';
import { all, once } from './world.js';

export const SLOTS = ['open', 'snack', 'close'];
const PLAN_START = '2026-12-28'; // a Monday
const byId = new Map(MEALS.map((m) => [m.id, m]));
const planIndex = (day) => ((daysBetween(PLAN_START, day) % PLAN.length) + PLAN.length) % PLAN.length;

export const swapsFor = (slot) => MEALS.filter((m) => m.slot === slot);

// The day's three meals. A swap applies to that day only. One that no longer exists falls back to the plan.
export function mealsOn(world, day) {
  return once(world, `meals:${day}`, () => {
    const typed = all(world, 'days')[day], planned = PLAN[planIndex(day)];
    return SLOTS.map((slot, i) => {
      const swap = byId.get(typed?.menu?.[slot]), meal = swap?.slot === slot ? swap : byId.get(planned[i]);
      return { slot, meal, swapped: meal.id !== planned[i], eaten: !!typed?.ate?.[slot] };
    });
  });
}

export function eatenOn(world, day) {
  const eaten = mealsOn(world, day).filter((m) => m.eaten).map((m) => m.meal);
  return { kcal: eaten.reduce((n, m) => n + m.kcal, 0), protein: eaten.reduce((n, m) => n + m.protein, 0) };
}

const itemKey = (name, unit) => `${name}_${unit}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '').slice(0, 40);
const buyable = (amount, unit) => (unit === '' || unit === 'slices' ? Math.ceil(amount - 1e-9) : Math.round(amount * 10) / 10);

// What seven days of the plan need, swaps included, plus anything typed in by hand.
export function shoppingList(world, day) {
  const week = mondayOf(day);
  return once(world, `shopping:${week}`, () => {
    const saved = all(world, 'shop')[week], needed = new Map();
    for (const d of weekOf(day)) {
      for (const { meal } of mealsOn(world, d)) {
        for (const [name, amount, unit, aisle] of meal.items) {
          const key = itemKey(name, unit), item = needed.get(key) ?? { key, name, unit, aisle, amount: 0 };
          item.amount += amount;
          needed.set(key, item);
        }
      }
    }
    const planned = [...needed.values()].map((i) => ({ ...i, amount: buyable(i.amount, i.unit) })).sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name));
    const extra = Object.entries(saved?.extra ?? {}).map(([key, name]) => ({ key, name, aisle: 'Extra', extra: true }));
    return { week, items: [...planned, ...extra].map((i) => ({ ...i, got: !!saved?.got?.[i.key] })) };
  });
}
