import { addDays } from './dates.js';

export const DATED_GOALS = ['stepGoal', 'water', 'sleep', 'pages', 'fastGoal'];
const EPSILON = 0.02;

// What a goal was on a day. Days before the first dated entry use that first entry.
export function goalOn(world, field, day) {
  const log = world.settings.goals?.[field];
  const days = log ? Object.keys(log).sort() : [];
  if (!days.length) return world.settings[field];
  return log[days.filter((d) => d <= day).pop() ?? days[0]];
}

// Returns the settings to save for a changed goal. achieved is what today already holds.
// A harder goal waits until tomorrow when today's old goal was already met.
export function changeGoal(world, field, value, achieved = 0) {
  const { today } = world, before = goalOn(world, field, today);
  const log = { ...(world.settings.goals?.[field] ?? { '2020-01-01': before }) };
  const tomorrow = addDays(today, 1);
  const waits = value > before && achieved >= before - EPSILON && achieved < value - EPSILON;
  for (const d of Object.keys(log)) if (d >= today) delete log[d];
  if (waits) { log[today] = before; log[tomorrow] = value; } else log[today] = value;
  return { waits, settings: { [field]: value, goals: { ...world.settings.goals, [field]: log } } };
}
