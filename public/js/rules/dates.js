// Days are text like "2027-01-04", months "2027-01", times "04:30". Sums are done in UTC,
// where every day has 24 hours, so clock changes can never skip or repeat a day.
const DAY_MS = 86_400_000;
const pad = (n) => String(n).padStart(2, '0');
const toMs = (day) => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);

// The day on this person's own calendar at a moment in time.
export function localDay(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const localTime = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export const addDays = (day, n) => fromMs(toMs(day) + n * DAY_MS);
export const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY_MS);
export const weekday = (day) => new Date(toMs(day)).getUTCDay(); // 0 is Sunday
export const mondayOf = (day) => addDays(day, -((weekday(day) + 6) % 7));
export const weekOf = (day) => Array.from({ length: 7 }, (_, i) => addDays(mondayOf(day), i));

export const monthOf = (day) => day.slice(0, 7);
export const dayOfMonth = (day) => Number(day.slice(8));
export const daysInMonth = (month) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
export const isLeap = (year) => daysInMonth(`${year}-02`) === 29;
export function addMonths(month, n) {
  const total = +month.slice(0, 4) * 12 + (+month.slice(5, 7) - 1) + n;
  return `${Math.floor(total / 12)}-${pad(total % 12 + 1)}`;
}
// The 31st becomes the last day in shorter months.
export const dayInMonth = (month, n) => `${month}-${pad(Math.min(n, daysInMonth(month)))}`;
export const yearlyDay = (day, year) => dayInMonth(`${year}-${day.slice(5, 7)}`, dayOfMonth(day));

export const minutesOf = (time) => +time.slice(0, 2) * 60 + +time.slice(3, 5);
export function addHours(time, hours) {
  const m = ((minutesOf(time) + Math.round(hours * 60)) % 1440 + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}
export function clock(time) {
  const h = +time.slice(0, 2);
  return `${h % 12 || 12}:${time.slice(3, 5)} ${h < 12 ? 'am' : 'pm'}`;
}
export const hoursAndMinutes = (ms) => { const m = Math.max(0, Math.floor(ms / 60_000)); return `${Math.floor(m / 60)}h ${pad(m % 60)}m`; };

// Making a formatter is slow and pages format hundreds of days, so each one is made once.
const formatters = new Map();
export function formatDay(day, options = { day: 'numeric', month: 'short' }) {
  const key = JSON.stringify(options);
  if (!formatters.has(key)) formatters.set(key, new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }));
  return formatters.get(key).format(toMs(day));
}
