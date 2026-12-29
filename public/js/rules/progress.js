import { addDays, daysBetween } from './dates.js';
import { dayFacts, drankEnough, glassGoal, knownDays, reachedSteps, readEnough, sleptEnough, walked, wrote } from './days.js';
import { fasts } from './fasting.js';
import { goalOn } from './goals.js';
import { bestStreak, habits } from './habits.js';
import { weightProgress } from './weight.js';
import { all, items, once } from './world.js';

export const LEVEL_NAMES = ['Tiny hooves', 'First wobble', 'Path finder', 'Steady strider', 'Sun chaser', 'Deep roots', 'Lantern bearer', 'Tall and calm', 'Joy bringer', 'Crowned heart', 'Star grazer', 'Savanna legend'];
const CHALLENGE_DAYS = 90, WINNING_SCORE = 70;
const count = (map) => Object.values(map ?? {}).filter(Boolean).length;

export function xpOn(world, day) {
  const d = dayFacts(world, day), typed = all(world, 'days')[day];
  const earned = [
    [d.read, 20], [reachedSteps(world, day), 20], [d.tennis, 20], [walked(world, day), 15], [readEnough(world, day), 15],
    [d.wake, 10], [d.listen, 10], [drankEnough(world, day), 10], [sleptEnough(world, day), 10], [d.bed, 10], [d.photo, 10], [wrote(world, day), 10],
    [d.pray, 5], [d.mood, 5], [d.aff, 5], [typed?.weight, 5],
  ];
  return earned.reduce((sum, [on, xp]) => sum + (on ? xp : 0), 0) + (count(d.hab) + count(d.jobs)) * 5;
}

const doneCount = (world, kind, isDone) => items(world, kind).filter(isDone).length;
export const totalXp = (world) => once(world, 'xp', () => knownDays(world).reduce((sum, day) => sum + xpOn(world, day), 0)
  + items(world, 'todos').reduce((sum, t) => sum + (t.done ? (t.top ? 10 : 5) : 0), 0)
  + fasts(world).filter((f) => f.full).length * 20
  + doneCount(world, 'bakes', (b) => b.status === 'baked') * 25
  + doneCount(world, 'reading', (b) => b.done) * 50
  + doneCount(world, 'goals', (g) => g.done) * 100);

export const xpForLevel = (n) => 100 * n * (n - 1);
export function level(world) {
  const xp = totalXp(world);
  let n = 1;
  while (xpForLevel(n + 1) <= xp) n++;
  return { n, xp, name: LEVEL_NAMES[Math.min(n, LEVEL_NAMES.length) - 1], from: xpForLevel(n), to: xpForLevel(n + 1) };
}

export const topThree = (world, day) => items(world, 'todos').filter((t) => t.top === day).slice(0, 3);

// How the day is adding up, out of 100. Top 3 is left out when none were chosen.
export function glow(world, day) {
  return once(world, `glow:${day}`, () => {
    const d = dayFacts(world, day), top = topThree(world, day), list = habits(world);
    const parts = [
      ...(top.length ? [['Top 3', top.filter((t) => t.done).length / top.length]] : []),
      ['Habits', list.filter((h) => h.on(day)).length / list.length],
      ['Water', Math.min(1, (d.water ?? 0) / glassGoal(world, day))],
      ['Sleep', Math.min(1, (d.sleep ?? 0) / goalOn(world, 'sleep', day))],
      ['Mood', d.mood ? 1 : 0],
    ];
    return { parts, score: Math.round(parts.reduce((sum, [, v]) => sum + v, 0) / parts.length * 100) };
  });
}

export function challenge(world) {
  const start = world.settings.chal;
  if (!start) return null;
  const days = Array.from({ length: CHALLENGE_DAYS }, (_, i) => { const day = addDays(start, i); return { day, won: day <= world.today && glow(world, day).score >= WINNING_SCORE }; });
  return { start, at: daysBetween(start, world.today) + 1, won: days.filter((d) => d.won).length, days };
}

export const stats = (world) => once(world, 'stats', () => {
  const days = knownDays(world), on = (test) => days.filter(test).length, has = (f) => on((d) => dayFacts(world, d)[f]);
  return {
    days: on((d) => xpOn(world, d) > 0), streak: Math.max(0, ...habits(world).map((h) => bestStreak(world, h))),
    read: has('read'), wake: has('wake'), tennis: has('tennis'), steps: on((d) => reachedSteps(world, d)), water: on((d) => drankEnough(world, d)), journal: on((d) => wrote(world, d)),
    fasts: fasts(world).filter((f) => f.full).length, tasks: doneCount(world, 'todos', (t) => t.done), bakes: doneCount(world, 'bakes', (b) => b.status === 'baked'),
    chores: days.reduce((sum, d) => sum + count(dayFacts(world, d).jobs), 0), weight: weightProgress(world),
  };
});

const reached = (field, n) => (s) => s[field] >= n;
export const BADGES = [
  ['Off you go', 'Log your first day', reached('days', 1)], ['Seven strong', 'A 7-day streak', reached('streak', 7)],
  ['It’s sticking', 'A 21-day streak', reached('streak', 21)], ['Part of you', 'A 66-day streak', reached('streak', 66)],
  ['Still waters', '10 quiet times', reached('read', 10)], ['Planted', '100 quiet times', reached('read', 100)], ['All the way through', '300 quiet times', reached('read', 300)],
  ['Out the door', '10 full step days', reached('steps', 10)], ['Long legs', '100 full step days', reached('steps', 100)], ['Watering hole', '14 full water days', reached('water', 14)],
  ['Love all', '12 tennis days', reached('tennis', 12)], ['Before the birds', '20 mornings up on time', reached('wake', 20)], ['In rhythm', '10 full fasts', reached('fasts', 10)],
  ['A third there', 'A third of the way to your weight goal', (s) => s.weight?.part >= 1 / 3], ['Two thirds there', 'Two thirds of the way', (s) => s.weight?.part >= 2 / 3], ['Goal weight', 'You reached it', (s) => s.weight?.part >= 1],
  ['List tamer', '25 tasks done', reached('tasks', 25)], ['Dear diary', '15 journal days', reached('journal', 15)], ['Flour power', '6 bakes', reached('bakes', 6)], ['Spick and span', '50 cleaning jobs', reached('chores', 50)],
];
export const badges = (world) => BADGES.map(([name, how, test]) => ({ name, how, earned: !!test(stats(world)) }));
