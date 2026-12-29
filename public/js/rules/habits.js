import { addDays, clock, monthOf } from './dates.js';
import { bedtime, dayFacts, drankEnough, knownDays, reachedSteps, readEnough, walked } from './days.js';
import { fastHours, fullFastOn } from './fasting.js';
import { all, items, once } from './world.js';

const LONGEST_STREAK = 5000;
export const BADGE_DAYS = [7, 21, 66];

// Once this month's book is finished, a day without reading neither breaks nor adds to the streak.
function restFromReading(world, day) {
  return world.shelf.some((book) => {
    const done = all(world, 'reading')[book.id]?.done;
    return done && book.month === monthOf(day) && done <= day;
  });
}

// Habits that fill themselves in from the rest of the app, then the person's own.
export const habits = (world) => once(world, 'habits', () => {
  const s = world.settings, flag = (f) => (day) => !!dayFacts(world, day)[f];
  const own = items(world, 'habits').sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  return [
    { id: 'wake', name: `Up at ${clock(s.wake)}`, icon: 'alarm', on: flag('wake') },
    { id: 'read', name: 'Quiet time', icon: 'faith', on: flag('read') },
    { id: 'walk', name: 'Morning walk', icon: 'shoe', on: (day) => walked(world, day) },
    { id: 'steps', name: `${s.stepGoal.toLocaleString('en-GB')} steps`, icon: 'fitness', auto: true, on: (day) => reachedSteps(world, day) },
    { id: 'water', name: `${s.water} litres of water`, icon: 'drop', on: (day) => drankEnough(world, day) },
    { id: 'fast', name: `${fastHours(world, world.today)}-hour fast`, icon: 'clock', auto: true, on: (day) => fullFastOn(world, day) },
    { id: 'pages', name: `${s.pages} pages read`, icon: 'reading', auto: true, on: (day) => readEnough(world, day), rest: (day) => restFromReading(world, day) },
    { id: 'snap', name: 'Photo check-in', icon: 'photo', auto: true, on: flag('photo') },
    { id: 'bed', name: `Lights out by ${clock(bedtime(world))}`, icon: 'bed', on: flag('bed') },
    ...own.map((h) => ({ id: h.id, name: h.name, icon: 'habits', colour: h.c, own: true, on: (day) => !!dayFacts(world, day).hab?.[h.id] })),
  ];
});
export const habit = (world, id) => habits(world).find((h) => h.id === id);

// Days in a row up to today. Today only counts once it is done, but does not break the run before that.
export function streak(world, h) {
  return once(world, `streak:${h.id}`, () => {
    let day = h.on(world.today) ? world.today : addDays(world.today, -1), n = 0;
    const first = knownDays(world)[0] ?? world.today;
    for (let i = 0; i < LONGEST_STREAK && day >= first; i++, day = addDays(day, -1)) {
      if (h.on(day)) n++; else if (!h.rest?.(day)) break;
    }
    return n;
  });
}

export function bestStreak(world, h) {
  return once(world, `best:${h.id}`, () => {
    let best = 0, run = 0;
    const last = world.today;
    for (let day = knownDays(world)[0]; day && day <= last; day = addDays(day, 1)) {
      if (h.on(day)) run++; else if (!h.rest?.(day)) run = 0;
      best = Math.max(best, run);
    }
    return best;
  });
}
