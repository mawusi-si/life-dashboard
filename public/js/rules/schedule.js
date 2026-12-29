import { eventsOn } from './calendar.js';
import { bedtime, dayFacts, walked } from './days.js';
import { eatingWindow } from './fasting.js';
import { items } from './world.js';

// The day hour by hour: the person's own rhythm, timed events and timed tasks.
export function schedule(world, day) {
  const d = dayFacts(world, day), eat = eatingWindow(world, day), { wake, walk } = world.settings, events = eventsOn(world, day);
  const rhythm = [
    { id: 'wake', time: wake, title: 'Wake up', flag: 'wake', done: !!d.wake }, { id: 'walk', time: walk, title: 'Morning walk', flag: 'walk', done: walked(world, day) },
    { id: 'opens', time: eat.opens, title: 'First meal' }, { id: 'closes', time: eat.closes, title: 'Kitchen closes' }, { id: 'bed', time: bedtime(world), title: 'Lights out', flag: 'bed', done: !!d.bed },
  ].map((e) => ({ ...e, type: 'rhythm' }));
  const tasks = items(world, 'todos').filter((t) => t.time && (t.due === day || t.top === day)).map((t) => ({ id: t.id, type: 'task', time: t.time, title: t.text, done: !!t.done, task: t }));
  const timed = events.filter((e) => e.time).map((e, i) => ({ id: `event-${i}`, type: 'event', time: e.time, title: e.title, event: e }));
  return { timed: [...rhythm, ...timed, ...tasks].sort((a, b) => a.time.localeCompare(b.time)), anyTime: events.filter((e) => !e.time) };
}
