import { BOOKS, FIRST_NEW_TESTAMENT } from '../content/bible-books.js';
import { addDays, daysBetween, isLeap } from './dates.js';
import { dayFacts } from './days.js';
import { all, once } from './world.js';

export const PLAN_DAYS = 365;
const WISDOM = new Set(['PSA', 'PRO']);
const chaptersOf = (books) => books.flatMap((book) => Array.from({ length: book.chapters }, (_, i) => ({ book, chapter: i + 1 })));

// Three readings run side by side through the year, so no month is all law or all prophecy.
const TRACKS = [
  chaptersOf(BOOKS.slice(0, FIRST_NEW_TESTAMENT).filter((b) => !WISDOM.has(b.code))),
  chaptersOf(BOOKS.slice(FIRST_NEW_TESTAMENT)),
  chaptersOf(BOOKS.filter((b) => WISDOM.has(b.code))),
];

// Neighbouring chapters of one book become one passage: Genesis 1-3.
function toPassages(chapters) {
  const passages = [];
  for (const { book, chapter } of chapters) {
    const last = passages.at(-1);
    if (last?.code === book.code && last.to === chapter - 1) last.to = chapter;
    else passages.push({ code: book.code, name: book.name, from: chapter, to: chapter });
  }
  return passages.map((p) => ({ ...p, title: `${p.name} ${p.from}${p.to > p.from ? `-${p.to}` : ''}` }));
}

// The passages of plan day 0 to 364. Each track is spread evenly, so every chapter comes up exactly once.
export function planPassages(n) {
  return TRACKS.flatMap((t) => toPassages(t.slice(Math.floor(n * t.length / PLAN_DAYS), Math.floor((n + 1) * t.length / PLAN_DAYS))));
}

// 29 February is a day to rest or catch up, so 31 December always finishes the Bible.
export function planDay(day) {
  const year = day.slice(0, 4), n = daysBetween(`${year}-01-01`, day);
  if (!isLeap(year) || n < 59) return { n, passages: planPassages(n), rest: false };
  return n === 59 ? { n: null, passages: [], rest: true } : { n: n - 1, passages: planPassages(n - 1), rest: false };
}

// Days of this year not read yet. Counting starts at the first day typed in the app, or at a fresh start.
// Imported health data is older than that and must not make a new member look behind.
export const missedReadings = (world) => once(world, 'missedReadings', () => {
  const first = [`${world.today.slice(0, 4)}-01-01`, world.settings.graceFrom ?? Object.keys(all(world, 'days')).sort()[0] ?? world.today].sort().at(-1);
  const missed = [];
  for (let d = first; d < world.today; d = addDays(d, 1)) if (!planDay(d).rest && !dayFacts(world, d).read) missed.push(d);
  return missed;
});

const YOUVERSION = { BSB: 3034, NIV: 111, KJV: 1, NKJV: 114, NLT: 116, ESV: 59, AMP: 1588 };
export function bibleLink(passage, { bapp, bver }) {
  if (bapp === 'gateway') return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(passage.title)}&version=${bver}`;
  return `https://www.bible.com/bible/${YOUVERSION[bver]}/${passage.code}.${passage.from}.${bver}`;
}
