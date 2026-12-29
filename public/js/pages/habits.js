import { newId } from '../actions/index.js';
import { ROUTINE_PACKS } from '../content/glow.js';
import { HABIT_COLOURS } from '../content/words.js';
import { addDays, formatDay, mondayOf } from '../rules/dates.js';
import { dayFacts } from '../rules/days.js';
import { BADGE_DAYS, bestStreak, habits, streak } from '../rules/habits.js';
import { items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { addRow, bar, btn, card, chip, form, iconBtn, input, submit, tick } from '../ui/parts.js';
import { about, cols, dayNav, daysOf, monthNav, pageTop, wide } from './shared.js';
import { habitSquares } from './week.js';

const HEAT_DAYS = 112;
export const colourOf = (x, i) => HABIT_COLOURS[x.colour ?? i % HABIT_COLOURS.length];

export function habitsPage(app) {
  const w = app.world(), month = app.month(), days = daysOf(month), past = days.filter((d) => d <= w.today), list = habits(w), start = addDays(mondayOf(w.today), 7 - HEAT_DAYS);
  const heat = Array.from({ length: HEAT_DAYS }, (_, i) => addDays(start, i)).map((day) => { const n = day > w.today ? 0 : list.filter((x) => x.on(day)).length; return h('i', { key: day, title: `${formatDay(day)}: ${n} of ${list.length}`, class: day > w.today && 'future', style: { '--o': `${Math.round(12 + 88 * n / list.length)}%` } }); });
  const add = ({ name }) => { app.act.save('habits', newId(), { name, c: list.length % HABIT_COLOURS.length, at: Date.now() }, { undo: 'Habit added.' }); };
  return [pageTop(app, 'Habits', 'Little things, often', 'joyful'), about(month, wide(monthNav(app), h('section.card', h('div.scroll', h('div.habit-month', { style: { '--n': String(days.length) } }, h('span'), days.map((d, i) => h('small', { class: d === w.today && 'now' }, i + 1)), h('small', '%'),
    list.map((x, i) => [h('span', x.name), h('div.squares', { key: x.id, style: { '--c': colourOf(x, i) } }, habitSquares(app, x, days)), h('b', past.length ? Math.round(past.filter(x.on).length / past.length * 100) : 0)]))), h('small', 'Steps, fasting, pages and photos fill in by themselves from what you log.')))),
  cols(card({ key: 'badges', icon: 'star', title: 'Milestones', sub: 'Badges at 7, 21 and 66 days in a row' }, h('ul.list', list.map((x) => { const best = bestStreak(w, x); return h('li', { key: x.id }, h('span.grow', h('b', x.name), h('small', `Now ${streak(w, x)}, best ${best}`)), BADGE_DAYS.map((n) => h('span.medal', { class: best >= n && 'on', 'aria-label': `${n} days${best >= n ? ', earned' : ''}` }, n)), x.own && iconBtn('x', `Remove ${x.name}`, () => app.act.save('habits', x.id, null, { undo: 'Habit removed.' }))); }))),
    card({ key: 'new', icon: 'habits', title: 'New habit', sub: 'Make it small enough for a hard day', tone: 'pink' }, form(add, input('Habit', 'name', { required: true, maxlength: 60 }), submit('Add habit'))), card({ key: 'heat', icon: 'insights', title: 'Last 16 weeks', sub: 'All habits together' }, h('div.heat', { role: 'img', 'aria-label': 'Darker squares are days with more habits done' }, heat)))];
}

const stepsOf = (r) => Object.entries(r.steps ?? {}).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
const nextStep = (r) => `s${Math.max(0, ...Object.keys(r.steps ?? {}).map((k) => Number(k.slice(1)) || 0)) + 1}`;
function routineCard(app, r, day) {
  const d = dayFacts(app.world(), day), steps = stepsOf(r), on = (id) => !!d.rout?.[r.id]?.[id], done = steps.filter(([id]) => on(id)).length, editing = app.ui.edit === r.id;
  return card({ key: r.id, icon: 'routines', title: r.name, sub: `${done} of ${steps.length} steps`, tone: ['butter', 'lilac', 'mint'][(r.order ?? 1) % 3] }, bar(steps.length ? done / steps.length : 0),
    h('ul.list', steps.map(([id, text]) => h('li', { key: id }, tick(on(id), text, () => app.act.day({ rout: { [r.id]: { [id]: !on(id) } } }, day)), editing && iconBtn('x', `Remove ${text}`, () => app.act.save('routines', r.id, { steps: { [id]: null } }, { undo: 'Step removed.' }))))),
    editing && [addRow(({ text }) => { app.act.save('routines', r.id, { steps: { [nextStep(r)]: text } }); }, 'New step'), btn('Delete this routine', () => app.act.save('routines', r.id, null, { undo: 'Routine deleted.' }), { quiet: true })], h('div.row', chip(editing, editing ? 'Finish editing' : 'Edit', () => { app.ui.edit = editing ? null : r.id; app.redraw(); })));
}
export function routinesPage(app) {
  const day = app.day(), list = items(app.world(), 'routines').sort((a, b) => (a.order ?? 99) - (b.order ?? 99)), have = new Set(list.map((r) => r.name)), order = Math.max(0, ...list.map((r) => r.order ?? 0)) + 1;
  const add = (name, steps = []) => { const id = newId(); app.act.save('routines', id, { name, order, steps: Object.fromEntries(steps.map((s, i) => [`s${i + 1}`, s])) }); return id; };
  return [pageTop(app, 'Routines', 'Your days, a little easier', 'calm'), dayNav(app), about(day, cols(list.map((r) => routineCard(app, r, day)), card({ key: 'packs', icon: 'plus', title: 'Ready-made routines', sub: 'Add one and make it yours' }, h('ul.list', ROUTINE_PACKS.filter(([name]) => !have.has(name)).map(([name, steps]) => h('li', { key: name }, h('span.grow', h('b', name), h('small', steps.join(', '))), btn('Add', () => { add(name, steps); }, { quiet: true, 'aria-label': `Add ${name}` })))),
    addRow(({ text }) => { app.ui.edit = add(text.slice(0, 60)); }, 'Or start your own', 'Add', { maxlength: 60 }))))];
}
