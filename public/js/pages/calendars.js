import { EVENT_KINDS } from '../content/words.js';
import { eventForm } from '../frame/forms.js';
import { eventRow, kindOf } from '../home/cards.js';
import { eventsOn } from '../rules/calendar.js';
import { cycleOn } from '../rules/cycle.js';
import { addMonths, formatDay, yearlyDay } from '../rules/dates.js';
import { all, items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { card, empty, field, iconBtn } from '../ui/parts.js';
import { about, cols, legend, longDay, monthGrid, monthName, monthNav, pageTop, wide } from './shared.js';

const PERIOD = '#E0607E';
export function monthPage(app) {
  const w = app.world(), month = app.month(), saved = all(w, 'months')[month] ?? {}, set = (change) => app.act.save('months', month, change), picked = app.day().startsWith(month) ? app.day() : `${month}-01`, list = eventsOn(w, picked);
  const cell = (day, n) => { const events = eventsOn(w, day), period = cycleOn(w, day)?.phase === 'period';
    return h('button', { type: 'button', class: `${day === w.today ? 'today' : ''} ${day === picked ? 'picked' : ''}`, 'aria-label': `${longDay(day)}, ${events.length} planned${period ? ', period' : ''}`, onclick: () => { app.ui.day = day; app.redraw(); } }, h('b', n), period && h('s'), events.slice(0, 3).map((e) => h('span.ev', { class: e.paid && 'done', style: { '--c': EVENT_KINDS[kindOf(e)][1] } }, e.title)), events.length > 3 && h('small', `+${events.length - 3}`)); };
  return [pageTop(app, 'Month', 'The whole picture', 'joyful'), about(month, wide(monthNav(app), monthGrid(month, cell, 'large'), legend([...Object.values(EVENT_KINDS), ['Period, estimated ahead', PERIOD]])),
    cols(card({ key: picked, icon: 'month', title: longDay(picked), sub: `${list.length} planned` }, list.length > 0 && h('ul.list', list.map((e) => eventRow(app, e, picked))), eventForm(app, picked)),
      card({ key: 'month', icon: 'goals', title: 'This month', sub: monthName(month, true), tone: 'pink' }, field('Word of the month', saved.word, (word) => set({ word })), field('What I want from this month', saved.goals, (goals) => set({ goals }), { rows: 3 }), field('Looking back', saved.back, (back) => set({ back }), { rows: 3 }))))];
}

export function yearPage(app) {
  const w = app.world(), year = app.month().slice(0, 4), move = (n) => () => app.showMonth(addMonths(`${year}-01`, 12 * n));
  const dates = items(w, 'events').map((e) => ({ ...e, day: e.rep === 'year' ? e.date?.slice(0, 4) <= year && yearlyDay(e.date, year) : ['birthday', 'trip'].includes(e.kind) && e.date?.startsWith(year) && e.date })).filter((e) => e.day).sort((a, b) => a.day.localeCompare(b.day));
  const cell = (day, n) => { const [first] = eventsOn(w, day); return h('button', { type: 'button', class: day === w.today && 'now', 'aria-label': `${formatDay(day)}${first ? `, ${first.title}` : ''}`, style: first && day !== w.today ? { '--c': EVENT_KINDS[kindOf(first)][1] } : {}, onclick: () => app.openDay(day) }, n); };
  return [pageTop(app, year, 'Your year on one page', 'grateful'), about(year, wide(h('div.month-nav', year > '2020' && iconBtn('left', 'Previous year', move(-1)), h('b', year), year < '2049' && iconBtn('right', 'Next year', move(1))), field('My word for the year', w.settings.word, (word) => app.act.settings({ word })),
    h('div.year', Array.from({ length: 12 }, (_, i) => { const m = `${year}-${String(i + 1).padStart(2, '0')}`; return h('section.card', { key: m }, h('h2', monthName(m)), monthGrid(m, cell, 'tiny')); }))),
  cols(card({ key: 'dates', icon: 'star', title: 'Important dates', sub: 'Birthdays, trips and everything yearly' }, dates.length ? h('ul.list', dates.map((e) => eventRow(app, { ...e, source: 'own' }, e.day))) : empty('Add the birthdays you never want to miss.')), card({ key: 'add', icon: 'month', title: 'Add a date', sub: 'It repeats every year if you choose', tone: 'pink' }, eventForm(app, `${year}-01-01` > w.today ? `${year}-01-01` : w.today))))];
}
