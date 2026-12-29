import { BAKES } from '../content/words.js';
import { CHORES, CUPS, HOW_OFTEN } from '../content/life.js';
import { chores } from '../rules/chores.js';
import { formatDay } from '../rules/dates.js';
import { parseNumber, scaleRecipe } from '../rules/numbers.js';
import { items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { addRow, bar, btn, card, choice, chip, field, form, iconBtn, input, more, picker, rating, submit, tick } from '../ui/parts.js';
import { cols, monthName, pageTop, photoBox } from './shared.js';

const GROUPS = [['Every day', 0, 2, 'mint'], ['Through the week', 2, 14, 'butter'], ['The big clean, every 2 weeks', 14, 28, 'pink'], ['Once in a while', 28, Infinity, 'lilac']];
export function homecarePage(app) {
  const list = chores(app.world()), editing = app.ui.edit === 'chores', have = new Set(list.map((c) => c.name)), ready = CHORES.filter(([name]) => !have.has(name));
  const status = (c) => (c.done ? 'Done today' : c.left > 0 ? `Due ${c.left === 1 ? 'tomorrow' : formatDay(c.due)}` : c.last ? `Last done ${formatDay(c.last)}` : 'Ready when you are');
  const group = ([title, from, to, tone]) => { const l = list.filter((c) => (c.every ?? 7) >= from && (c.every ?? 7) < to), fresh = l.filter((c) => c.done || c.left > 0).length; return l.length > 0 && card({ key: title, icon: 'homecare', title, sub: `${fresh} of ${l.length} fresh`, tone }, bar(fresh / l.length), h('ul.list', l.map((c) => h('li', { key: c.id }, tick(c.done, c.name, () => app.act.chore(c), status(c)), editing && iconBtn('x', `Remove ${c.name}`, () => app.act.save('chores', c.id, null, { undo: 'Task removed.' })))))); };
  return [pageTop(app, 'Home care', 'Little jobs often, one big clean every two weeks', 'joyful'), cols(GROUPS.map(group), card({ key: 'add', icon: 'plus', title: 'Add a task' }, form(({ name, every }) => { app.life.addChores([[name, Number(every)]]); }, input('Task', 'name', { required: true }), choice('How often', 'every', HOW_OFTEN, 7), submit('Add task')), list.length > 0 && h('div.row', chip(editing, editing ? 'Finish removing' : 'Remove tasks', () => { app.ui.edit = editing ? null : 'chores'; app.redraw(); }))),
    ready.length > 0 && card({ key: 'ready', icon: 'homecare', title: 'Ready-made list', sub: 'Take what fits your home' }, !list.length && btn('Add them all', () => app.life.addChores(ready)), h('div.row', ready.map(([name, every]) => btn(name, () => app.life.addChores([[name, every]]), { quiet: true, 'aria-label': `Add ${name}` })))))];
}

function bakeCard(app, b) {
  const save = (change, options) => app.act.save('bakes', b.id, change, options), baked = b.status === 'baked', factor = app.ui.tab[`scale-${b.id}`] ?? 1;
  return card({ key: b.id, icon: 'baking', title: b.name, sub: baked ? `Baked ${b.date ? formatDay(b.date) : ''}` : 'On my list', tone: baked ? 'butter' : undefined, right: iconBtn('x', `Remove ${b.name}`, () => app.act.remove('bakes', b, 'Bake removed.')) }, (baked || b.photo) && photoBox(app, b.photo, (photo) => save({ photo }), 'Add a photo'), baked ? rating(b.name, b.rating, (n) => save({ rating: n })) : btn('I baked this', () => save({ status: 'baked', date: app.world().today })),
    b.ingredients && [h('div.row', [[0.5, 'Half'], [1, 'Recipe'], [2, 'Double']].map(([n, name]) => chip(factor === n, name, () => { app.ui.tab[`scale-${b.id}`] = n; app.redraw(); }))), h('p.lines', scaleRecipe(b.ingredients, factor))],
    more(app, `bake-${b.id}`, 'Recipe and notes', () => [field('Ingredients, one per line', b.ingredients, (ingredients) => save({ ingredients }), { rows: 5, placeholder: '250 g plain flour' }), field('Method', b.method, (method) => save({ method }), { rows: 5 }), field('Next time I would', b.notes, (notes) => save({ notes }), { rows: 2 })]));
}
export function bakingPage(app) {
  const w = app.world(), list = items(w, 'bakes'), baked = list.filter((b) => b.status === 'baked').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')), month = Number(w.today.slice(5, 7)) - 1, [name, why] = BAKES[month], { tab } = app.ui, [, grams] = CUPS[tab.cup ?? 0], cups = tab.cups ?? 1, year = w.today.slice(0, 4);
  const setTab = (change) => { Object.assign(tab, change); app.redraw(); };
  return [pageTop(app, 'Baking', 'Your happy place', 'grateful'), cols(card({ key: 'idea', icon: 'baking', title: name, sub: `An idea for ${monthName(w.today.slice(0, 7))}`, tone: 'pink' }, h('p', `${why}.`), btn('Add to my list', () => app.life.bake(name)), more(app, 'ideas', 'See the whole year', () => h('ul.list', BAKES.map(([bake], i) => h('li', { key: bake }, h('span.grow', h('b', bake), h('small', monthName(`${year}-${String(i + 1).padStart(2, '0')}`))), btn('Add', () => app.life.bake(bake), { quiet: true, 'aria-label': `Add ${bake}` })))))),
    card({ key: 'new', icon: 'plus', title: 'Something new', sub: `${baked.length} baked so far`, tone: 'mint' }, addRow(({ text }) => { app.life.bake(text); }, 'I want to bake')), card({ key: 'cups', icon: 'scale', title: 'Cups to grams', sub: 'For a 240 ml cup, spooned and levelled', tone: 'butter' }, h('div.two', h('label', 'Cups', h('input', { inputmode: 'decimal', maxlength: 8, value: String(cups), onchange: (e) => { const n = parseNumber(e.currentTarget.value); if (n !== null && n >= 0 && n <= 1000) setTab({ cups: n }); } })), picker('Of', tab.cup ?? 0, CUPS.map(([x], i) => [i, x]), (i) => setTab({ cup: Number(i) }))), h('p.big', { role: 'status' }, `About ${Math.round(cups * grams).toLocaleString('en-GB')} g`)),
    list.filter((b) => b.status !== 'baked').map((b) => bakeCard(app, b)), baked.map((b) => bakeCard(app, b)))];
}
