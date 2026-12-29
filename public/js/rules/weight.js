import { daysBetween } from './dates.js';
import { weights } from './days.js';

// null until there is something to compare.
export function weightProgress(world) {
  const list = weights(world), { startWeight, goalWeight } = world.settings;
  const start = startWeight ?? list[0]?.[1], now = list.at(-1)?.[1] ?? start;
  if (!start) return null;
  const toLose = start - goalWeight;
  return { start, now, lost: start - now, part: goalWeight && toLose !== 0 ? Math.min(1, Math.max(0, (start - now) / toLose)) : 0 };
}

// True when more than a kilo a week is going. The first two weeks are mostly water, so they don't count.
export function losingTooFast(world) {
  const list = weights(world);
  if (list.length < 2) return false;
  const [lastDay, last] = list.at(-1);
  const earlier = list.filter(([d]) => { const gap = daysBetween(d, lastDay); return gap >= 7 && gap <= 21; }).pop();
  if (!earlier || daysBetween(list[0][0], earlier[0]) < 14) return false;
  return (earlier[1] - last) / daysBetween(earlier[0], lastDay) * 7 > 1;
}
