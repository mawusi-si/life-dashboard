import { icon } from '../art/icons.js';
import { pet } from '../home/cards.js';
import { addDays, addMonths, daysInMonth, formatDay, weekday } from '../rules/dates.js';
import { h } from '../ui/dom.js';
import { btn, filePicker, iconBtn } from '../ui/parts.js';

export const pageTop = (app, title, sub, mood = 'okay') => h('header.top', { key: 'top' }, h('div.grow', h('h1', title), h('p.soft', sub)), h('div.pet', pet(app, mood)));
// Everything inside belongs to one day, week or month. Changing it starts clean, so words
// typed for one day can never be left standing in another.
export const about = (key, ...kids) => h('div', { key: `about-${key}` }, kids);
export const cols = (...cards) => h('div.wrap', h('div.cols', cards));
export const wide = (...kids) => h('div.wrap.stack', kids);

export const longDay = (day) => formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' });
export const monthName = (month, year = false) => formatDay(`${month}-01`, { month: 'long', ...(year ? { year: 'numeric' } : {}) });
const FIRST = '2020-01-01', LAST = '2049-12-31';
export function dayNav(app) {
  const day = app.day(), { today } = app.world();
  return h('div.wrap', { key: 'day-nav' }, h('div.month-nav', day > FIRST && iconBtn('left', 'Previous day', () => app.showDay(addDays(day, -1))), h('b', longDay(day)), day < LAST && iconBtn('right', 'Next day', () => app.showDay(addDays(day, 1))), day !== today && btn('Today', () => app.showDay(today), { quiet: true })));
}
export const monthNav = (app, month = app.month()) => h('div.month-nav', month > '2020-01' && iconBtn('left', 'Previous month', () => app.showMonth(addMonths(month, -1))), h('b', monthName(month, true)), month < '2049-12' && iconBtn('right', 'Next month', () => app.showMonth(addMonths(month, 1))));

export const daysOf = (month) => Array.from({ length: daysInMonth(month) }, (_, i) => addDays(`${month}-01`, i));
export const monthGrid = (month, cell, cls = '') => h('div.month', { class: cls }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => h('span.head', x)), Array.from({ length: (weekday(`${month}-01`) + 6) % 7 }, () => h('span')), daysOf(month).map((day, i) => cell(day, i + 1)));
export const legend = (list) => h('p.legend', list.map(([name, colour]) => h('span', h('u', { style: { '--c': colour } }), name)));

export function photoBox(app, id, save, label = 'Add a photo') {
  const url = app.photos.url(id);
  return filePicker(id ? [url ? h('img', { src: url, alt: label }) : h('span', 'Opening…'), h('span', 'Change')] : [icon('photo'), h('b', label)], (file) => app.act.photo(file, save, id), { cls: id ? 'frame has' : 'frame' });
}
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
