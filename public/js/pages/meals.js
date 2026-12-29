import { newId } from '../actions/index.js';
import { MEAL_NOTES } from '../content/life.js';
import { addDays, clock, formatDay } from '../rules/dates.js';
import { dayFacts } from '../rules/days.js';
import { eatingWindow } from '../rules/fasting.js';
import { eatenOn, mealsOn, shoppingList, SLOTS, swapsFor } from '../rules/meals.js';
import { h } from '../ui/dom.js';
import { addRow, card, chip, field, iconBtn, more, picker, tick } from '../ui/parts.js';
import { about, cols, dayNav, pageTop } from './shared.js';

const NAMES = { open: 'First meal', snack: 'Snack', close: 'Last meal' };
const amount = (n, unit) => [Number(n.toFixed(2)), unit].filter(Boolean).join(' ');
const recipe = (m) => [h('small', `About ${m.kcal} kcal and ${m.protein} g protein`), h('ul.plain', m.items.map(([name, n, unit]) => h('li', `${amount(n, unit)} ${name}`))), h('ol.how', m.method.map((step) => h('li', step)))];

export function mealsPage(app) {
  const w = app.world(), day = app.day(), eat = eatingWindow(w, day), when = { open: `From ${clock(eat.opens)}`, snack: 'In between', close: `Finish by ${clock(eat.closes)}` }, eaten = eatenOn(w, day), { week, items: shop } = shoppingList(w, day), box = app.ui.tab.box ?? 'open', aisles = [...new Set(shop.map((i) => i.aisle))];
  const save = (change) => app.act.save('shop', week, change);
  const meal = ({ slot, meal: m, swapped, eaten: ate }) => card({ key: slot, icon: 'meals', title: NAMES[slot], sub: when[slot], tone: slot === 'snack' ? 'pink' : 'butter' }, h('p.big', m.name), tick(ate, 'I ate this', () => app.act.flipIn('ate', slot, day)), more(app, `meal-${slot}`, 'Recipe', () => recipe(m)),
    picker('Swap it for', swapped ? m.id : '', [['', 'Planned meal'], ...swapsFor(slot).map((x) => [x.id, x.name])], (id) => app.act.save('days', day, { menu: { [slot]: id || null } })));
  return [pageTop(app, 'Meals', 'Good food, planned two weeks ahead', 'joyful'), dayNav(app), about(day, cols(mealsOn(w, day).map(meal), card({ key: 'sum', icon: 'goals', title: 'Eaten from the plan', sub: 'Estimates, not rules', tone: 'mint' }, h('div.two', h('div', h('small', 'Protein'), h('p.big', `${eaten.protein} g`)), h('div', h('small', 'Energy'), h('p.big', `${eaten.kcal.toLocaleString('en-GB')} kcal`))), h('small', 'This adds up the meals you tick.')),
    card({ key: 'shop', icon: 'tasks', title: 'Shopping list', sub: `${shop.filter((i) => i.got).length} of ${shop.length} in the basket, ${formatDay(week)} to ${formatDay(addDays(week, 6))}`, tone: 'mint' }, aisles.map((aisle) => more(app, `aisle-${aisle}`, aisle, () => h('ul.list', shop.filter((i) => i.aisle === aisle).map((i) => h('li', { key: i.key }, tick(i.got, i.name, () => save({ got: { [i.key]: !i.got } }), i.extra ? undefined : amount(i.amount, i.unit)), i.extra && iconBtn('x', `Remove ${i.name}`, () => save({ extra: { [i.key]: null }, got: { [i.key]: null } }))))))), addRow(({ text }) => { save({ extra: { [newId()]: text } }); app.ui.tab['more-aisle-Extra'] = true; }, 'Add to the list')),
    card({ key: 'box', icon: 'reading', title: 'Recipe box', sub: `${SLOTS.reduce((n, s) => n + swapsFor(s).length, 0)} recipes` }, h('div.row', SLOTS.map((s) => chip(box === s, NAMES[s], () => { app.ui.tab.box = s; app.redraw(); }))), swapsFor(box).map((m) => more(app, `recipe-${m.id}`, m.name, () => recipe(m)))),
    card({ key: 'notes', icon: 'journal', title: 'Good to know' }, h('ul.plain', MEAL_NOTES.map((x) => h('li', x))), field('Notes on what I ate', dayFacts(w, day).meals, (meals) => app.act.day({ meals }, day), { rows: 3 }))))];
}
