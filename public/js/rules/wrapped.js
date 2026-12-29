import { shelfFor } from '../content/shelf.js';
import { dayFacts, knownDays, walked, weights } from './days.js';
import { fasts } from './fasting.js';
import { habits } from './habits.js';
import { ownBooks } from './library.js';
import { sumMoney } from './numbers.js';
import { xpOn } from './progress.js';
import { all, items } from './world.js';

// The show opens on 25 December and stays until the end of January.
export function wrapYear(today) {
  const year = Number(today.slice(0, 4)), date = today.slice(5);
  return date < '02-01' ? { year: String(year - 1), open: true } : { year: String(year), open: date >= '12-25' };
}

// The longest run of days in a row inside a list of days.
function longestRun(days) {
  let best = 0, run = 0, last = null;
  for (const day of days) { run = last && Date.parse(day) - Date.parse(last) === 86_400_000 ? run + 1 : 1; last = day; best = Math.max(best, run); }
  return best;
}

export function wrapped(world, year) {
  const inYear = (day) => typeof day === 'string' && day.startsWith(`${year}-`), days = knownDays(world).filter(inYear), facts = days.map((d) => dayFacts(world, d));
  const count = (test) => facts.filter(test).length, sum = (f) => facts.reduce((n, d) => n + (d[f] || 0), 0), moods = {};
  for (const { mood } of facts) if (mood) moods[mood] = (moods[mood] ?? 0) + 1;
  const [mood] = Object.entries(moods).sort(([, a], [, b]) => b - a), best = facts.reduce((a, d) => (d.steps > (a?.steps ?? 0) ? d : a), null), kilos = weights(world).filter(([d]) => inYear(d)), titles = new Map([...shelfFor(year), ...ownBooks(world)].map((b) => [b.id, b.title]));
  const jars = items(world, 'jars'), photos = days.filter((d) => dayFacts(world, d).photo);
  return {
    year, days: days.filter((d) => xpOn(world, d) > 0).length, streak: Math.max(0, ...habits(world).map((h) => longestRun(days.filter(h.on)))),
    quiet: count((d) => d.read), kept: count((d) => d.fav), answered: items(world, 'prayers').filter((p) => inYear(p.answered)).length,
    steps: sum('steps'), best: best && { day: best.day, steps: best.steps }, walks: days.filter((d) => walked(world, d)).length, wake: count((d) => d.wake), tennis: count((d) => d.tennis),
    litres: Math.floor(sum('water') / 2), fasts: fasts(world).filter((f) => f.full && inYear(f.day)).length, lost: kilos.length > 1 && world.settings.goalWeight < kilos[0][1] ? Math.max(0, Math.round((kilos[0][1] - kilos.at(-1)[1]) * 10) / 10) : 0,
    pages: sum('pages'), books: Object.entries(all(world, 'reading')).filter(([, p]) => inYear(p.done)).map(([id]) => titles.get(id)).filter(Boolean),
    mood: mood ? { name: mood[0], days: mood[1] } : null, saved: Math.max(0, sumMoney(jars.flatMap((j) => j.moves ?? []).filter((m) => inYear(m.d)).map((m) => m.a))), full: jars.filter((j) => j.goal && j.saved >= j.goal).map((j) => j.name),
    bakes: items(world, 'bakes').filter((b) => b.status === 'baked' && inYear(b.date)).map((b) => b.name), goals: items(world, 'goals').filter((g) => g.done && inYear(g.doneOn)).map((g) => g.text), tasks: items(world, 'todos').filter((t) => inYear(t.done)).length, photos,
  };
}
