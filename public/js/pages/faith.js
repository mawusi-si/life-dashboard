import { newId } from '../actions/index.js';
import { PRAYER_POINTS, SEASONS, THOUGHTS, VERSES } from '../content/faith.js';
import { bibleLink, missedReadings, planDay, PLAN_DAYS } from '../rules/bible.js';
import { daysBetween, formatDay } from '../rules/dates.js';
import { dayFacts } from '../rules/days.js';
import { all, items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { addRow, bar, btn, card, chip, empty, field, iconBtn, more, tick } from '../ui/parts.js';
import { about, cols, dayNav, monthName, pageTop, plural } from './shared.js';

const LINKS = 10, MISSED_SHOWN = 14;
const verseOf = (day) => { const [code, chapter, verse, title] = VERSES[daysBetween('2020-01-01', day) % VERSES.length]; return { code, from: chapter, to: chapter, verse, title }; };
const outside = (href, text) => h('a.btn.q', { href, target: '_blank', rel: 'noopener noreferrer' }, text);
const chaptersOf = (p) => Array.from({ length: p.to - p.from + 1 }, (_, i) => ({ ...p, from: p.from + i, to: p.from + i, title: `${p.name} ${p.from + i}` }));

const missing = 'The Bible text isn’t installed here yet. Use the Bible app links, then tick your reading.';
function passage(app, p) {
  const text = app.texts.get('bible', p.code);
  if (text.state === 'loading') return empty('Opening…');
  if (text.state === 'failed') return [h('p', 'This passage couldn’t be opened. Check your connection.'), btn('Try again', () => app.texts.retry('bible', p.code), { quiet: true })];
  if (text.state === 'none') return h('p', missing);
  return chaptersOf(p).map(({ from, title }) => [h('h3', title), h('p.scripture', (text.data.chapters[from - 1] ?? []).map((verse, i) => [h('sup', i + 1), `${verse} `]))]);
}
function verseText(app, v) { const text = app.texts.get('bible', v.code); return text.state === 'ready' ? text.data.chapters[v.from - 1]?.[v.verse - 1] : null; }

function verseCard(app, day, d, plan) {
  const v = verseOf(day), text = verseText(app, v);
  return card({ key: 'verse', icon: 'faith', title: plan.rest ? 'A day to rest' : `Day ${plan.n + 1} of ${PLAN_DAYS}`, sub: 'Verse for today', tone: 'pink' }, text && h('p.verse', text), h(text ? 'small' : 'p.verse', v.title),
    h('div.row', chip(d.fav, d.fav ? 'Kept' : 'Keep this verse', () => app.act.flip('fav', day)), outside(bibleLink(v, app.world().settings), 'Open in Bible app')));
}
function readingCard(app, day, d, plan) {
  const { settings } = app.world(), links = plan.passages.flatMap(chaptersOf);
  return card({ key: 'reading', icon: 'reading', title: 'Reading', sub: plan.rest ? 'Rest, or catch up on an open day' : plan.passages.map((p) => p.title).join(', ') }, tick(d.read, 'Quiet time', () => app.act.flip('read', day), 'I read today’s passages'), tick(d.listen, 'I listened instead', () => app.act.day({ listen: !d.listen, ...(d.listen ? {} : { read: true }) }, day)),
    plan.passages.map((p) => more(app, `${day}-${p.code}-${p.from}`, `Read ${p.title}`, () => passage(app, p))), links.length > 0 && [h('small', 'Open in my Bible app'), h('div.row', links.slice(0, LINKS).map((p) => outside(bibleLink(p, settings), p.title)))]);
}
function openCard(app, missed) {
  if (!missed.length) return null;
  return card({ key: 'missed', icon: 'routines', title: 'Pick up from today', sub: `${plural(missed.length, 'earlier reading')} still open`, tone: 'butter' }, h('p', 'Start again from today whenever you like. What you ticked stays.'),
    btn('Start again from today', () => app.act.settings({ graceFrom: app.world().today }, { undo: 'A fresh start from today.' })),
    more(app, 'missed', 'See the open readings', () => h('ul.list', missed.slice(-MISSED_SHOWN).reverse().map((day) => h('li', { key: day }, btn(`${formatDay(day)}: ${planDay(day).passages[0]?.title ?? ''}`, () => app.openDay(day, 'faith'), { quiet: true }))))));
}
function prayerList(app) {
  const list = items(app.world(), 'prayers').sort((a, b) => !!a.answered - !!b.answered || String(b.date).localeCompare(a.date)), { today } = app.world();
  return card({ key: 'prayers', icon: 'smile', title: 'My prayer list', tone: 'mint' }, addRow(({ text }) => { app.act.save('prayers', newId(), { text, date: today }); }, 'I’m praying for'),
    h('ul.list', list.map((p) => h('li', { key: p.id }, tick(p.answered, p.text, () => app.act.save('prayers', p.id, { answered: p.answered ? null : today }), p.answered ? `Answered ${formatDay(p.answered)}` : 'Tick when it’s answered'), iconBtn('x', `Remove ${p.text}`, () => app.act.save('prayers', p.id, null, { undo: 'Prayer removed.' }))))));
}
function yearCard(app, year) {
  const days = Object.entries(all(app.world(), 'days')).filter(([day]) => day.startsWith(year)), read = days.filter(([, d]) => d.read).length, kept = days.filter(([, d]) => d.fav).map(([day]) => day).sort().reverse();
  return card({ key: 'year', icon: 'star', title: 'My year in the Word', sub: `${read} of ${PLAN_DAYS} readings`, tone: 'butter' }, bar(read / PLAN_DAYS),
    kept.length > 0 && [h('h3', 'Verses I kept'), h('ul.list', kept.map((day) => { const v = verseOf(day), text = verseText(app, v); return h('li', { key: day }, h('span.grow', h('b', v.title), text ? ` ${text}` : ''), iconBtn('right', `Open ${formatDay(day)}`, () => app.openDay(day, 'faith'))); }))],
    more(app, 'seasons', 'The twelve themes', () => h('ul.list', SEASONS.map(([title], i) => { const month = `${year}-${String(i + 1).padStart(2, '0')}`; return h('li', { key: month }, h('span.grow', h('b', title), h('small', monthName(month))), iconBtn('right', `Open ${title}`, () => app.openDay(`${month}-01`, 'faith'))); }))));
}

export function faithPage(app) {
  const w = app.world(), day = app.day(), d = dayFacts(w, day), plan = planDay(day), [season, intro] = SEASONS[Number(day.slice(5, 7)) - 1], [thought, question] = THOUGHTS[Number(day.slice(8)) - 1], points = PRAYER_POINTS[daysBetween('2020-01-01', day) % PRAYER_POINTS.length];
  return [pageTop(app, 'God first', season, 'grateful'), dayNav(app), h('div.wrap', { key: 'intro' }, h('p.intro', intro)), about(day, cols(verseCard(app, day, d, plan), readingCard(app, day, d, plan), card({ key: 'thought', icon: 'journal', title: 'A thought for today' }, h('p', thought)),
    card({ key: 'points', icon: 'smile', title: 'Prayer points', tone: 'lilac' }, points.map((text, i) => tick(d.points?.[i], text, () => app.act.flipIn('points', String(i), day))), tick(d.pray, 'I prayed today', () => app.act.flip('pray', day))),
    card({ key: 'reflect', icon: 'edit', title: question }, field('My answer', d.reflect, (reflect) => app.act.day({ reflect }, day), { rows: 4 })), openCard(app, missedReadings(w)), prayerList(app), yearCard(app, day.slice(0, 4))))];
}
