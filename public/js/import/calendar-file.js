import { addDays, addMonths, dayOfMonth, daysBetween, daysInMonth, localDay, localTime, mondayOf, monthOf, weekday } from '../rules/dates.js';
import { ImportProblem } from './problem.js';

const DAYS_BACK = 60, DAYS_AHEAD = 400, MAX_EVENTS = 3000, MAX_STEPS = 20_000;
const WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'], HANDLED = new Set(['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'BYDAY', 'BYMONTHDAY', 'BYMONTH', 'WKST']);
const pad = (n) => String(n).padStart(2, '0');
const unescape = (text) => text.replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? ' ' : c)).replace(/\s+/g, ' ').trim();

// Only the events. Alarms and time zone tables inside the file are skipped.
function readEvents(text) {
  const events = [], open = [];
  let event = null;
  for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    const m = /^([\w-]+)((?:;[\w-]+=(?:"[^"]*"|[^";:]*(?:,"[^"]*")*))*):(.*)$/.exec(line);
    if (!m) continue;
    const name = m[1].toUpperCase(), value = m[3];
    if (name === 'BEGIN') { open.push(value.toUpperCase()); if (value.toUpperCase() === 'VEVENT') event = { EXDATE: [] }; continue; }
    if (name === 'END') { if (open.pop() === 'VEVENT' && event) { events.push(event); event = null; } continue; }
    if (!event || open.at(-1) !== 'VEVENT') continue;
    const params = Object.fromEntries([...m[2].matchAll(/;([\w-]+)=("[^"]*"|[^;]*)/g)].map((p) => [p[1].toUpperCase(), p[2].replaceAll('"', '')]));
    if (name === 'EXDATE') event.EXDATE.push({ value, params }); else event[name] ??= { value, params };
  }
  return events;
}

const formats = new Map();
function zoneOffset(ms, zone) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }));
  const p = Object.fromEntries(formats.get(zone).formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 60_000) * 60_000;
}
function knownZone(zone) { try { zoneOffset(0, zone); return true; } catch { return false; } }

// A clock time in a zone as a moment. zone null means the clock of this device.
function momentOf(day, time, zone) {
  if (!zone) return new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8), +time.slice(0, 2), +time.slice(3)).getTime();
  const wall = Date.parse(`${day}T${time}:00Z`), first = wall - zoneOffset(wall, zone);
  return wall - zoneOffset(first, zone);
}
function wallIn(ms, zone) {
  if (!zone) return `${localDay(ms)}T${localTime(ms)}`;
  return new Date(ms + zoneOffset(ms, zone)).toISOString().slice(0, 16);
}

function parseWhen(field, notes) {
  const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?$/.exec(field?.value.trim() ?? '');
  if (!m) return null;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  if (+m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > daysInMonth(day.slice(0, 7)) || +(m[4] ?? 0) > 23 || +(m[5] ?? 0) > 59) return null;
  if (!m[4]) return { day, time: null, zone: null };
  let zone = m[6] ? 'UTC' : field.params.TZID ?? null;
  if (zone && !knownZone(zone)) { notes.zones.add(zone); zone = null; }
  return { day, time: `${m[4]}:${m[5]}`, zone };
}

function durationMs(text) {
  const m = /^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(text ?? '');
  return m ? ((+(m[1] ?? 0) * 7 + +(m[2] ?? 0)) * 86_400 + +(m[3] ?? 0) * 3600 + +(m[4] ?? 0) * 60 + +(m[5] ?? 0)) * 1000 : 0;
}

// The days a repeating event starts on, oldest first. null when the rule is one we cannot follow exactly.
function* repeatDays(start, rule) {
  const every = Number(rule.INTERVAL ?? 1), byDay = rule.BYDAY?.split(',').map((d) => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(d));
  if (rule.FREQ === 'DAILY') { for (let d = start; ; d = addDays(d, every)) if (!byDay || byDay.some((b) => WEEKDAYS[weekday(d)] === b[2])) yield d; else yield null; }
  if (rule.FREQ === 'WEEKLY') {
    const offsets = (byDay ? byDay.map((b) => (WEEKDAYS.indexOf(b[2]) + 6) % 7) : [(weekday(start) + 6) % 7]).sort((a, b) => a - b);
    for (let week = mondayOf(start); ; week = addDays(week, every * 7)) for (const o of offsets) yield addDays(week, o);
  }
  if (rule.FREQ === 'MONTHLY') {
    for (let month = monthOf(start); ; month = addMonths(month, every)) {
      const size = daysInMonth(month), days = [];
      if (byDay) {
        for (const [, nth, name] of byDay) {
          const all = Array.from({ length: size }, (_, i) => `${month}-${pad(i + 1)}`).filter((d) => WEEKDAYS[weekday(d)] === name);
          days.push(...(nth ? [all.at(nth > 0 ? nth - 1 : Number(nth))] : all));
        }
      } else for (const n of (rule.BYMONTHDAY ?? String(dayOfMonth(start))).split(',').map(Number)) { const d = n > 0 ? n : size + n + 1; if (d >= 1 && d <= size) days.push(`${month}-${pad(d)}`); }
      yield* days.filter(Boolean).sort();
      yield null; // a month without that day still counts as a step
    }
  }
  if (rule.FREQ === 'YEARLY') for (let y = +start.slice(0, 4); ; y += every) yield +start.slice(8) <= daysInMonth(`${y}${start.slice(4, 7)}`) ? `${y}${start.slice(4)}` : null;
}

function canFollow(rule, start) {
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(rule.FREQ) || Object.keys(rule).some((k) => !HANDLED.has(k)) || !(Number(rule.INTERVAL ?? 1) >= 1)) return false;
  const days = rule.BYDAY?.split(',') ?? [];
  if (!days.every((d) => (rule.FREQ === 'MONTHLY' ? /^([+-]?[1-5])?(SU|MO|TU|WE|TH|FR|SA)$/ : /^(SU|MO|TU|WE|TH|FR|SA)$/).test(d))) return false;
  if (rule.BYDAY && rule.BYMONTHDAY) return false;
  if (rule.FREQ === 'WEEKLY') return !rule.BYMONTHDAY && !rule.BYMONTH && !((rule.WKST ?? 'MO') !== 'MO' && Number(rule.INTERVAL ?? 1) > 1);
  if (rule.FREQ === 'YEARLY') return !rule.BYDAY && [undefined, String(+start.slice(5, 7))].includes(rule.BYMONTH) && [undefined, String(dayOfMonth(start))].includes(rule.BYMONTHDAY);
  return !rule.BYMONTH && (rule.FREQ === 'MONTHLY' || !rule.BYMONTHDAY);
}

// Turns a calendar file into plain dated entries, from two months ago to a little over a year ahead.
// skippedRules and unknownZones tell the person what could not be read exactly.
export function readCalendarFile(text, today) {
  if (!/^\uFEFF?BEGIN:VCALENDAR/i.test(text.trimStart())) throw new ImportProblem('This is not a calendar file. Choose one that ends in .ics.');
  const from = addDays(today, -DAYS_BACK), to = addDays(today, DAYS_AHEAD), notes = { zones: new Set(), rules: 0 };
  const source = readEvents(text), found = [], moved = new Set();
  // One changed date of a repeating event comes as its own entry, so the original date is dropped.
  for (const e of source) { const w = parseWhen(e['RECURRENCE-ID'], notes); if (w) moved.add(`${e.UID?.value}|${w.day}`); }

  for (const e of source) {
    const start = parseWhen(e.DTSTART, notes);
    if (!start || e.STATUS?.value === 'CANCELLED') continue;
    const stop = parseWhen(e.DTEND, notes), title = unescape(e.SUMMARY?.value ?? '').slice(0, 200) || 'Busy';
    const startMs = start.time ? momentOf(start.day, start.time, start.zone) : 0;
    const lengthMs = !start.time ? 0 : Math.max(0, stop?.time ? momentOf(stop.day, stop.time, stop.zone) - startMs : durationMs(e.DURATION?.value));
    // The end of an all-day event is the morning after its last day.
    const lengthDays = start.time ? 0 : Math.max(0, (stop ? daysBetween(start.day, stop.day) : durationMs(e.DURATION?.value) / 86_400_000) - 1);

    const add = (day) => {
      if (!start.time) { if (addDays(day, lengthDays) >= from && day <= to) found.push({ t: title, a: day, z: addDays(day, lengthDays) }); return; }
      const ms = momentOf(day, start.time, start.zone), a = localDay(ms), z = localDay(Math.max(ms, ms + lengthMs - 1));
      if (z >= from && a <= to) found.push({ t: title, a, z, time: localTime(ms) });
    };

    const rule = e.RRULE && Object.fromEntries(e.RRULE.value.toUpperCase().split(';').map((p) => p.split('=')));
    if (!rule || e['RECURRENCE-ID']) { add(start.day); continue; }
    const until = rule.UNTIL && parseWhen({ value: rule.UNTIL, params: {} }, notes);
    if (!canFollow(rule, start.day) || (rule.UNTIL && !until) || (rule.COUNT && !/^\d+$/.test(rule.COUNT))) { notes.rules++; add(start.day); continue; }
    const except = new Set(e.EXDATE.flatMap((x) => x.value.split(',').map((value) => {
      const w = parseWhen({ value, params: x.params }, notes);
      return w && (w.time && w.zone !== start.zone ? wallIn(momentOf(w.day, w.time, w.zone), start.zone).slice(0, 10) : w.day);
    })));
    const last = !until ? null : until.time && start.time ? wallIn(momentOf(until.day, until.time, until.zone ?? start.zone), start.zone) : `${until.day}T99`;
    const count = rule.COUNT ? Number(rule.COUNT) : Infinity, farStart = addDays(from, -Math.ceil(lengthMs / 86_400_000) - lengthDays - 2);
    let n = 0, steps = 0;
    for (const day of repeatDays(start.day, rule)) {
      if (++steps > MAX_STEPS) break;
      if (!day || day < start.day) continue;
      if (++n > count || (last && `${day}T${start.time ?? '00:00'}` > last) || day > addDays(to, 1)) break;
      if (day >= farStart && !except.has(day) && !moved.has(`${e.UID?.value}|${day}`)) add(day);
    }
  }
  found.sort((a, b) => a.a.localeCompare(b.a) || (a.time ?? '').localeCompare(b.time ?? ''));
  return { data: { at: today, events: found.slice(0, MAX_EVENTS) }, skippedRules: notes.rules, unknownZones: [...notes.zones], tooMany: found.length > MAX_EVENTS };
}
