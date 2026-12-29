import { addDays, addMonths, dayInMonth, dayOfMonth, daysBetween, monthOf, yearlyDay } from './dates.js';
import { billsIn } from './money.js';
import { all, items, once } from './world.js';

// The start of the occurrence that covers this day, or null.
function occurrence(event, day) {
  if (!event.date || day < event.date) return null;
  const length = event.end > event.date ? daysBetween(event.date, event.end) : 0;
  const covers = (start) => start >= event.date && start <= day && daysBetween(start, day) <= length;
  if (event.rep === 'week') {
    const start = addDays(day, -(daysBetween(event.date, day) % 7));
    return covers(start) ? start : null;
  }
  if (event.rep === 'month') {
    // A trip over a month end started in an earlier month, so look back as far as it is long.
    for (let m = monthOf(day), first = monthOf(addDays(day, -length)); m >= first; m = addMonths(m, -1)) {
      const start = dayInMonth(m, dayOfMonth(event.date));
      if (covers(start)) return start;
    }
    return null;
  }
  if (event.rep === 'year') {
    for (let y = +day.slice(0, 4), first = +addDays(day, -length).slice(0, 4); y >= first; y--) {
      const start = yearlyDay(event.date, y);
      if (covers(start)) return start;
    }
    return null;
  }
  return covers(event.date) ? event.date : null;
}

const byTime = (a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title);

// Everything on a day: own events, the imported calendar and bills. All-day entries come first.
export function eventsOn(world, day) {
  return once(world, `events:${day}`, () => {
    const own = items(world, 'events').map((e) => ({ ...e, title: e.title ?? '', start: occurrence(e, day) })).filter((e) => e.start)
      .map((e) => ({ ...e, source: 'own', time: e.start === day ? e.time : undefined }));
    const imported = (all(world, 'gcal').main?.events ?? []).filter((e) => e.a <= day && day <= (e.z ?? e.a))
      .map((e) => ({ title: e.t ?? '', source: 'imported', start: e.a, time: e.a === day ? e.time : undefined }));
    const bills = billsIn(world, monthOf(day)).filter((b) => b.due === day)
      .map((b) => ({ id: b.id, title: b.name ?? '', source: 'bill', start: day, amount: b.amount, paid: b.paid }));
    return [...own, ...imported, ...bills].sort(byTime);
  });
}

// The next days that have something starting on them.
export function comingUp(world, days = 30, max = 8) {
  const found = [];
  for (let i = 0; i <= days && found.length < max; i++) {
    const day = addDays(world.today, i);
    for (const e of eventsOn(world, day)) if (e.start === day && !e.paid) found.push({ ...e, day, inDays: i });
  }
  return found.slice(0, max);
}
