import { addHours } from './dates.js';
import { goalOn } from './goals.js';
import { all, once } from './world.js';

export const GLASS_LITRES = 0.5;
const EMPTY = Object.freeze({});
const IMPORTED = ['steps', 'sleep', 'weight', 'flow'];

// One day from every source: typed values first, then phone, then the Apple Health import.
export function dayFacts(world, day) {
  return once(world, `day:${day}`, () => {
    const typed = all(world, 'days')[day] ?? EMPTY, { import: health = EMPTY, live = EMPTY } = all(world, 'health');
    const facts = { ...typed, day };
    for (const f of IMPORTED) facts[f] ??= health[f]?.[day];
    facts.flow = typed.flow ?? live.flow?.[day] ?? health.flow?.[day];
    facts.steps = Math.max(facts.steps ?? 0, live.steps?.[day] ?? 0);
    return facts;
  });
}

// Every day anything is known about, oldest first. Future days are left out.
export const knownDays = (world) => once(world, 'knownDays', () => {
  const { import: health = EMPTY, live = EMPTY } = all(world, 'health');
  const sources = [all(world, 'days'), live.steps, live.flow, ...IMPORTED.map((f) => health[f])];
  return [...new Set(sources.flatMap((s) => Object.keys(s ?? EMPTY)))].filter((d) => d <= world.today).sort();
});

export const glassGoal = (world, day) => Math.max(1, Math.round(goalOn(world, 'water', day) / GLASS_LITRES));
export const drankEnough = (world, day) => (dayFacts(world, day).water ?? 0) >= glassGoal(world, day);
export const reachedSteps = (world, day) => dayFacts(world, day).steps >= goalOn(world, 'stepGoal', day);
export const walked = (world, day) => !!dayFacts(world, day).walk || reachedSteps(world, day);
export const readEnough = (world, day) => (dayFacts(world, day).pages ?? 0) >= goalOn(world, 'pages', day);
export const sleptEnough = (world, day) => (dayFacts(world, day).sleep ?? 0) >= goalOn(world, 'sleep', day);
export const wrote = (world, day) => { const d = dayFacts(world, day); return !!(d.thanks || d.answer || d.evening); };
export const bedtime = (world) => addHours(world.settings.wake, -world.settings.sleep);

export const weights = (world) => once(world, 'weights', () => knownDays(world).map((d) => [d, dayFacts(world, d).weight]).filter(([, kg]) => kg));
