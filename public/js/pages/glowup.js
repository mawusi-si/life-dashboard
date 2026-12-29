import { BINGO } from '../content/glow.js';
import { AFFIRMATIONS } from '../content/words.js';
import { daysBetween, formatDay, mondayOf } from '../rules/dates.js';
import { bingoLines } from '../rules/bingo.js';
import { challenge } from '../rules/progress.js';
import { all } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { btn, card, empty, field, ring } from '../ui/parts.js';
import { noteOf, thingsOn } from './lists.js';
import { cols, longDay, pageTop, photoBox, plural, wide } from './shared.js';

function challengeCard(app) {
  const w = app.world(), c = challenge(w), date = (label) => field(label, c?.start, (chal) => app.act.settings({ chal }), { type: 'date', min: '2020-01-01', max: '2049-12-31' });
  if (!c) return card({ key: 'chal', icon: 'glowup', title: '90-day challenge', sub: 'A day counts when your glow score reaches 70', tone: 'pink' }, btn('Start today', () => app.act.settings({ chal: w.today })), date('Or choose a start date'));
  return card({ key: 'chal', icon: 'glowup', title: '90-day challenge', sub: c.at < 1 ? `Starts ${longDay(c.start)}` : c.at > 90 ? 'Finished' : `Day ${c.at} of 90`, tone: 'pink' }, h('div.challenge', h('div.stack.middle', ring(c.won / 90, [h('b.big', c.won), h('small', 'of 90')], { size: 142 }), h('small', 'A day counts when your glow score reaches 70.'), date('Start date')),
    h('div.ninety', c.days.map(({ day, won }, i) => h('span', { key: day, class: [won && 'on', day === w.today && 'now'].filter(Boolean).join(' '), title: `${formatDay(day)}${won ? ', done' : ''}` }, i + 1)))));
}
export function glowupPage(app) {
  const w = app.world(), week = mondayOf(w.today), bingo = all(w, 'weeks')[week]?.bingo ?? {}, lines = bingoLines(bingo), { before, after } = w.settings, saying = AFFIRMATIONS[(app.ui.tab.saying ?? daysBetween('2020-01-01', w.today)) % AFFIRMATIONS.length], skin = thingsOn(w, 'style', 'skin');
  return [pageTop(app, 'Glow up', '90 days of showing up', 'joyful'), wide(challengeCard(app)), cols(card({ key: 'bingo', icon: 'smile', title: 'Self-care bingo', sub: lines ? `${plural(lines, 'line')} this week` : 'Four in a row. A new card every Monday', tone: 'lilac' }, h('div.bingo', BINGO.map((text, i) => h('button', { type: 'button', key: i, 'aria-pressed': !!bingo[i], onclick: () => app.act.save('weeks', week, { bingo: { [i]: !bingo[i] } }) }, text)))),
    card({ key: 'deck', icon: 'star', title: 'Affirmation deck', tone: 'butter' }, h('p.hand', { key: saying }, saying), btn('Draw another', () => { app.ui.tab.saying = AFFIRMATIONS.indexOf(saying) + 1 + Math.floor(Math.random() * (AFFIRMATIONS.length - 1)); app.redraw(); }, { quiet: true })),
    card({ key: 'pair', icon: 'photo', title: 'Before and after', sub: 'Encrypted, and only for you' }, h('div.two', [['before', 'Before', before], ['after', 'After', after]].map(([name, label, id]) => h('div.stack', { key: name }, h('small', label), photoBox(app, id, (photo) => app.act.settings({ [name]: photo }), label))))),
    card({ key: 'skin', icon: 'style', title: 'Skincare shelf', sub: 'Know when things expire', page: 'style' }, skin.length ? h('ul.list', skin.slice(0, 8).map((t) => h('li', { key: t.id }, h('span.grow', h('b', t.title), h('small', noteOf(w, t, 'Use by')))))) : empty('Add products on the Style page.')))];
}
