import { addDays, daysBetween } from './dates.js';
import { items, once } from './world.js';

// left is days until due: 0 today, negative when late.
export const chores = (world) => once(world, 'chores', () => items(world, 'chores').map((c) => {
  const due = c.last ? addDays(c.last, c.every ?? 7) : c.start ?? world.today;
  return { ...c, due, left: daysBetween(world.today, due), done: c.last === world.today };
}).sort((a, b) => a.left - b.left || (a.name ?? '').localeCompare(b.name ?? '')));

// What to save when a chore is ticked or unticked today. Unticking brings back the date before.
export function tickChore(chore, today) {
  return chore.last === today ? { last: chore.prev ?? null, prev: null } : { last: today, prev: chore.last ?? null };
}
