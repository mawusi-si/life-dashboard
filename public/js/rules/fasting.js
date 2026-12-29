import { addHours, daysBetween, localDay } from './dates.js';
import { cycleOn } from './cycle.js';
import { goalOn } from './goals.js';
import { items, once } from './world.js';

export const GENTLE_HOURS = 14;
const HOUR = 3_600_000, NEARLY = 0.02, FORGOTTEN_AFTER = 4, SHORTEST_SAVED = 0.25;

// Broad and approximate. Real timing differs with the meal, the person and activity.
const STAGES = [
  { from: 0, name: 'Digesting', about: 'Your body is working through your last meal.' },
  { from: 4, name: 'Levelling out', about: 'Blood sugar and insulin are drifting back down.' },
  { from: 8, name: 'Using reserves', about: 'Your liver is letting out the sugar it had stored.' },
  { from: 12, name: 'Switching over', about: 'With less stored sugar left, more energy comes from fat.' },
  { from: 16, name: 'Mostly fat', about: 'Fat is doing much of the work now.' },
];
const DONE = { name: 'Goal reached', about: 'Time to eat. Start gently, with protein and vegetables.' };

// From three days before a period until it ends, or while it is up to a week late.
export function nearPeriod(world, day) {
  const c = cycleOn(world, day);
  if (!c) return false;
  if (c.phase === 'period' || (c.late > 0 && c.late <= 7)) return true;
  const left = daysBetween(day, c.next);
  return !c.late && left >= 1 && left <= 3;
}

export const isGentleDay = (world, day) => goalOn(world, 'fastGoal', day) > GENTLE_HOURS
  && world.settings.soft === 'on' && world.settings.softOff !== day && nearPeriod(world, day);
export const fastHours = (world, day) => (isGentleDay(world, day) ? GENTLE_HOURS : goalOn(world, 'fastGoal', day));

// On gentle days the window opens earlier and closes at the usual time.
export function eatingWindow(world, day) {
  const usual = goalOn(world, 'fastGoal', day), { eatFrom } = world.settings;
  return { opens: addHours(eatFrom, fastHours(world, day) - usual), closes: addHours(eatFrom, 24 - usual) };
}

// The day a fast is meant to end on, which decides whether it is a gentle one.
export const fastDay = (startMs) => localDay(startMs + GENTLE_HOURS * HOUR);

export function currentFast(world) {
  const start = world.settings.fastStart;
  if (!start || start > world.now) return null;
  const hours = (world.now - start) / HOUR, goal = fastHours(world, fastDay(start));
  const stages = [...STAGES.filter((s) => s.from < goal), { ...DONE, from: goal }];
  const at = stages.findLastIndex((s) => hours >= s.from);
  return { start, hours, goal, stages, stage: stages[at], next: stages[at + 1] ?? null, msLeft: start + goal * HOUR - world.now, forgotten: hours > goal + FORGOTTEN_AFTER };
}

// What to save when a fast ends at that moment: null when it was too short to count.
export function finishedFast(fast, endMs) {
  if (endMs <= fast.start || (endMs - fast.start) / HOUR < SHORTEST_SAVED) return null;
  return { start: fast.start, end: endMs, goal: fast.goal };
}

export const fasts = (world) => once(world, 'fasts', () => items(world, 'fasts').filter((f) => f.end > f.start)
  .map((f) => { const hours = (f.end - f.start) / HOUR; return { ...f, hours, day: localDay(f.end), full: hours >= f.goal - NEARLY }; })
  .sort((a, b) => b.end - a.end));
export const fullFastOn = (world, day) => fasts(world).some((f) => f.day === day && f.full);
