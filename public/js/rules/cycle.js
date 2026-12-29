import { addDays, daysBetween } from './dates.js';
import { dayFacts, knownDays } from './days.js';
import { all, once } from './world.js';

const NEW_PERIOD_GAP = 15;           // light spotting mid-cycle must not restart the count
const SHORTEST = 18, LONGEST = 45, CYCLES_USED = 6;
const LUTEAL_DAYS = 14, LOGGED_PERIOD_LIMIT = 10;

export const periodStarts = (world) => once(world, 'periodStarts', () => {
  const flow = knownDays(world).filter((d) => dayFacts(world, d).flow), { lastPeriod } = world.settings;
  // The typed start stands, even when bleeding was only logged some days later.
  const typed = lastPeriod && lastPeriod <= world.today ? [lastPeriod] : [];
  const starts = [];
  for (const d of [...flow, ...typed].sort()) if (!starts.length || daysBetween(starts.at(-1), d) >= NEW_PERIOD_GAP) starts.push(d);
  return starts;
});

// The person's own average once two cycles are known, otherwise the length typed in Settings.
export const cycleLength = (world) => once(world, 'cycleLength', () => {
  const starts = periodStarts(world);
  const gaps = starts.slice(1).map((d, i) => daysBetween(starts[i], d)).filter((g) => g >= SHORTEST && g <= LONGEST).slice(-CYCLES_USED);
  return gaps.length >= 2 ? Math.round(gaps.reduce((a, b) => a + b) / gaps.length) : world.settings.cycleLen;
});

// Where a day falls in the cycle, or null before the first known period.
// guess marks days that have not come yet. late is how many days past the expected start.
export function cycleOn(world, day) {
  return once(world, `cycle:${day}`, () => {
    const start = periodStarts(world).filter((d) => d <= day).pop();
    if (!start) return null;
    const { today } = world, length = cycleLength(world), guess = day > today;
    let n = daysBetween(start, day) + 1, next = addDays(start, length);
    if (guess && n > length) {
      // If the period is already late, the soonest it can start is tomorrow.
      const expected = next <= today ? addDays(today, 1) : next;
      n = daysBetween(expected, day) % length + 1;
      next = addDays(day, length - n + 1);
    }
    const late = !guess && n > length ? n - length : 0;
    const ovulation = length - LUTEAL_DAYS;
    const bleeding = (dayFacts(world, day).flow && n <= LOGGED_PERIOD_LIMIT) || n <= world.settings.periodLen;
    const phase = bleeding ? 'period' : n < ovulation - 1 ? 'follicular' : n <= ovulation + 1 ? 'ovulation' : 'luteal';
    return { n, length, phase, guess, late, next };
  });
}

// Which cycle days each symptom was logged on, most frequent first.
export const symptomPattern = (world) => once(world, 'symptomPattern', () => {
  const found = new Map();
  for (const day of knownDays(world)) {
    const c = cycleOn(world, day), logged = all(world, 'days')[day]?.sym;
    if (!c || !logged) continue;
    for (const [name, on] of Object.entries(logged)) {
      if (!on) continue;
      const s = found.get(name) ?? { name, times: 0, days: new Set() };
      s.times++; s.days.add(c.n);
      found.set(name, s);
    }
  }
  return [...found.values()].map((s) => ({ ...s, days: [...s.days].sort((a, b) => a - b) })).sort((a, b) => b.times - a.times || a.name.localeCompare(b.name));
});
