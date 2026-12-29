import { animal, avatar } from '../art/animals.js';
import { icon } from '../art/icons.js';
import { VIBES } from '../art/vibes.js';
import { pet } from '../home/cards.js';
import { MOODS, MOOD_COLOURS } from '../content/words.js';
import { addDays, formatDay, weekday } from '../rules/dates.js';
import { dayFacts, knownDays } from '../rules/days.js';
import { LEVEL_NAMES, badges, glow, level, stats } from '../rules/progress.js';
import { formatMoney } from '../rules/numbers.js';
import { wrapped, wrapYear } from '../rules/wrapped.js';
import { all } from '../rules/world.js';
import { barChart, lineChart } from '../ui/charts.js';
import { h } from '../ui/dom.js';
import { party } from '../ui/moments.js';
import { bar, btn, card } from '../ui/parts.js';
import { cols, daysOf, legend, pageTop, plural, wide } from './shared.js';

const HOW_XP = [['Quiet time, a full step day, tennis or a full fast', 20], ['A walk, or your page goal', 15], ['Up on time, water, sleep, lights out, listening, a photo or journalling', 10], ['A Top 3 task', 10], ['Another task, a habit, a cleaning job, your mood, a prayer', 5], ['A bake', 25], ['A book finished', 50], ['A goal reached', 100]];
const BRIGHTNESS = ['unwell', 'stressed', 'sad', 'tired', 'okay', 'calm', 'grateful', 'joyful'], number = (n) => n.toLocaleString('en-GB');

function levelCard(app) {
  const w = app.world(), l = level(w), name = VIBES[w.settings.vibe]?.animal ?? 'giraffe';
  return h('section.card.pink', { key: 'level', 'aria-label': 'My level' }, h('div.side', h('div.avatar', avatar(w.settings.av, l.n)), h('div.grow.stack', h('small', `Level ${l.n}`), h('p.big', l.name), bar((l.xp - l.from) / (l.to - l.from)), h('small', `${number(l.xp)} XP, ${number(l.to - l.xp)} to level ${l.n + 1}`))),
    h('div.path', [1, 3, 5, 7, 10, 12].map((n) => h('div', { key: n, class: l.n < n && 'off' }, animal(name, l.n >= n ? 'joyful' : 'okay', n), h('small', `${n}: ${LEVEL_NAMES[n - 1]}`)))), h('small', `Your ${name} grows with you.`));
}
function moodYear(w) {
  const year = w.today.slice(0, 4), cell = (day) => { const { mood } = dayFacts(w, day); return h('i', { key: day, title: `${formatDay(day)}${mood ? `: ${MOODS[mood]}` : ''}`, class: day === w.today && 'now', style: mood ? { '--c': MOOD_COLOURS[mood] } : {} }); };
  return card({ key: 'moods', icon: 'smile', title: 'Your year in moods', sub: 'One square a day' }, h('div.pixels', Array.from({ length: 12 }, (_, i) => { const month = `${year}-${String(i + 1).padStart(2, '0')}`; return h('div', { key: month }, h('span', formatDay(`${month}-01`, { month: 'short' })), daysOf(month).map(cell)); })), legend(Object.entries(MOODS).map(([id, name]) => [name, MOOD_COLOURS[id]])));
}
export function insightsPage(app) {
  const w = app.world(), s = stats(w), list = badges(w), days = knownDays(w), recent = days.filter((d) => d > addDays(w.today, -30)).map((d) => [d, glow(w, d).score]), lost = Math.max(0, s.weight?.lost ?? 0);
  const byDay = [1, 2, 3, 4, 5, 6, 0].map((n) => { const v = days.filter((d) => weekday(d) === n).map((d) => BRIGHTNESS.indexOf(dayFacts(w, d).mood) + 1).filter(Boolean); return [['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][n], v.length ? v.reduce((a, b) => a + b) / v.length : 0, '']; });
  const tiles = [['Days logged', s.days], ['Longest streak', s.streak], ['Quiet times', s.read], ['Full step days', s.steps], ['Tasks done', s.tasks], ['Tennis days', s.tennis], ['Full fasts', s.fasts], ...(lost && w.settings.goalWeight < s.weight.start ? [['Kilos lighter', lost.toFixed(1)]] : [])];
  return [pageTop(app, 'Insights', 'Look how far you’ve come', 'joyful'), wide(levelCard(app), h('div.tiles', tiles.map(([name, n]) => h('div.card', { key: name }, h('small', name), h('p.big', n)))), moodYear(w)),
    cols(card({ key: 'glow', icon: 'glowup', title: 'Glow score', sub: 'Last 30 days' }, lineChart(recent)), card({ key: 'weekday', icon: 'smile', title: 'Mood by weekday', sub: 'Taller is brighter', tone: 'butter' }, barChart(byDay, BRIGHTNESS.length)),
      card({ key: 'badges', icon: 'star', title: 'Badges', sub: `${list.filter((b) => b.earned).length} of ${list.length} earned` }, h('div.badges', list.map((b) => h('div', { key: b.name, class: b.earned && 'on' }, h('span', icon('star')), h('b', b.name), h('small', b.how))))),
      card({ key: 'xp', icon: 'glowup', title: 'How you earn XP', tone: 'lilac' }, h('ul.list', HOW_XP.map(([what, xp]) => h('li', { key: what }, h('span.grow', what), h('b', `${xp} XP`))))), card({ key: 'wrapped', icon: 'gift', title: `Your ${wrapYear(w.today).year} so far`, tone: 'pink', page: 'wrapped' }, h('a.btn', { href: '#wrapped' }, 'Open Wrapped')))];
}

// Each slide: [first colour, second colour, what it shows]. Empty parts of the year are skipped.
function slides(app) {
  const w = app.world(), { year, open } = wrapYear(w.today), y = wrapped(w, year), l = level(w), { name, currency } = w.settings, out = [];
  const big = (n, title, ...more) => [h('p.huge', typeof n === 'number' ? number(n) : n), h('h2', title), more], names = (list) => h('ul.list', list.slice(0, 5).map((x) => h('li', x)), list.length > 5 && h('li', `and ${list.length - 5} more`)), word = (n, one, many = `${one}s`) => (n === 1 ? one : many);
  const facts = (list) => h('ul.facts', list.filter(([n]) => n).map(([n, text]) => h('li', h('b', number(n)), ` ${text}`)));
  const add = (when, a, b, content) => { if (when) out.push([a, b, content()]); };
  add(true, '#FFD3E0', '#E3D9FF', () => [h('div.wrap-pet', pet(app, 'joyful')), h('h2', open ? `Your ${year}, wrapped` : `Your ${year} so far`), h('p', open ? `Look at everything you did, ${name}.` : `A preview, ${name}. It fills up as the year goes on, and the full show opens at Christmas.`)]);
  add(y.days, '#FFE9AE', '#FFC9DA', () => big(y.days, `${word(y.days, 'day')} you showed up`, y.streak > 1 && h('p', `Your longest streak was ${y.streak} days.`)));
  add(y.quiet, '#E3D9FF', '#FFF1C9', () => big(y.quiet, word(y.quiet, 'quiet time'), h('p', [y.kept && `${plural(y.kept, 'verse')} kept.`, y.answered && `${plural(y.answered, 'prayer')} answered.`].filter(Boolean).join(' '))));
  add(y.steps, '#CDEFD9', '#D3E9FF', () => big(y.steps, 'steps', h('p', `Your best day was ${formatDay(y.best.day, { day: 'numeric', month: 'long' })}, with ${number(y.best.steps)}.`)));
  add(y.wake, '#FFE0B8', '#FFD3E0', () => big(y.wake, `${word(y.wake, 'morning')} up on time`));
  add(y.tennis || y.fasts || y.litres || y.lost, '#D3E9FF', '#CDEFD9', () => [h('h2', 'Your body says thank you'), facts([[y.tennis, word(y.tennis, 'tennis day')], [y.fasts, word(y.fasts, 'full fast')], [y.litres, 'litres of water'], [y.lost, 'kilos lighter']])]);
  add(y.pages || y.books.length, '#FFDDBB', '#E3D9FF', () => big(y.pages, `${word(y.pages, 'page')} read`, y.books.length > 0 && [h('p', `${plural(y.books.length, 'book')} finished`), names(y.books)]));
  add(y.mood, '#FFF1A8', '#CDEFD9', () => [h('div.wrap-pet', pet(app, y.mood.name)), h('h2', `Mostly ${MOODS[y.mood.name].toLowerCase()}`), h('p', `The mood you picked most, on ${plural(y.mood.days, 'day')}.`)]);
  add(y.saved, '#CDEFD9', '#FFF1A8', () => big(formatMoney(y.saved, currency), 'put in your jars', y.full.length > 0 && h('p', `Full to the top: ${y.full.join(', ')}.`)));
  add(y.bakes.length, '#FFE3BD', '#FFD3E0', () => big(y.bakes.length, `${word(y.bakes.length, 'bake')} from your oven`, names(y.bakes)));
  add(y.goals.length, '#E3D9FF', '#FFC9DA', () => big(y.goals.length, `${word(y.goals.length, 'goal')} reached`, names(y.goals)));
  add(y.photos.length, '#FFD3E0', '#D3E9FF', () => { const p = y.photos, nine = p.length <= 9 ? p : Array.from({ length: 9 }, (_, i) => p[Math.floor(i * (p.length - 1) / 8)]); return [h('h2', plural(p.length, 'photo')), h('div.nine', nine.map((d) => { const url = app.photos.url(all(w, 'days')[d]?.photo); return h('div', { key: d }, url && h('img', { src: url, alt: formatDay(d) })); }))]; });
  add(true, '#FFC9DA', '#FFE9AE', () => [h('div.wrap-pet', avatar(w.settings.av, l.n)), h('h2', `${name}, level ${l.n}: ${l.name}`), w.settings.word && h('p', 'Your word was ', h('b', w.settings.word), '.'), facts([[y.days, `${word(y.days, 'day')} shown up`], [y.quiet, word(y.quiet, 'quiet time')], [y.steps, 'steps'], [y.pages, 'pages read'], [y.tasks, `${word(y.tasks, 'task')} done`], [y.goals.length, `${word(y.goals.length, 'goal')} reached`]]), h('p', open ? 'Well done. Take a screenshot to keep it.' : 'Keep going. Every tick lands here.')]);
  return { list: out, open };
}
export function wrappedPage(app) {
  const { list, open } = slides(app), n = Math.min(app.ui.slide ?? 0, list.length - 1), [a, b, content] = list[n], go = (to) => () => { app.ui.slide = to; app.redraw(); if (open && to === list.length - 1) party('What a year!'); };
  return h('div.wrap', h('h1.hidden-text', 'Wrapped'), h('section.wrapped', { style: { '--a': a, '--b': b }, 'aria-label': `Slide ${n + 1} of ${list.length}` }, h('div.steps', { 'aria-hidden': 'true' }, list.map((_, i) => h('i', { class: i <= n && 'on' }))), h('div.slide-body', { key: `slide-${n}`, 'aria-live': 'polite' }, content), h('div.row.center', n > 0 && btn('Back', go(n - 1), { quiet: true }), n < list.length - 1 ? btn('Next', go(n + 1)) : list.length > 1 && btn('Watch again', go(0)))));
}
