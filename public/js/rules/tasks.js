import { items, once } from './world.js';

export const TOP_LIMIT = 3;
const byDue = (a, b) => (a.due ?? '').localeCompare(b.due ?? '') || (a.time ?? '99').localeCompare(b.time ?? '99') || (a.text ?? '').localeCompare(b.text ?? '');

export const taskLists = (world) => once(world, 'taskLists', () => {
  const list = items(world, 'todos'), open = list.filter((t) => !t.done).sort(byDue), { today } = world;
  return {
    overdue: open.filter((t) => t.due < today),
    today: open.filter((t) => t.due === today || (t.top === today && !(t.due < today))),
    upcoming: open.filter((t) => t.due > today && t.top !== today),
    someday: open.filter((t) => !t.due && t.top !== today),
    done: list.filter((t) => t.done).sort((a, b) => b.done.localeCompare(a.done)),
  };
});

export const canAddTop = (world, day) => items(world, 'todos').filter((t) => t.top === day).length < TOP_LIMIT;
