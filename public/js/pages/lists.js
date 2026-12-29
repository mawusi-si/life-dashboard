import { daysBetween, formatDay } from '../rules/dates.js';
import { all, items } from '../rules/world.js';
import { newId } from '../actions/index.js';
import { h } from '../ui/dom.js';
import { bar, btn, card, chip, empty, field, form, iconBtn, input, more, submit, tick } from '../ui/parts.js';
import { cols, pageTop, photoBox, wide } from './shared.js';

// Pages that are lists of things. tabs: [id, name, heading of the add card].
export const LISTS = {
  notes: { title: 'Notes', sub: 'Somewhere to put it down', mood: 'calm', tabs: [['note', 'Notes', 'New note']], open: true },
  style: { title: 'Style', sub: 'Looks you love', mood: 'joyful', tabs: [['outfit', 'Outfits', 'Add an outfit'], ['wish', 'Wishlist', 'Add a wish'], ['skin', 'Skincare shelf', 'Add a product']], by: 'Note', photo: true, date: { skin: 'Use by' } },
  travel: { title: 'Travel', sub: 'Places to go, things to do', mood: 'joyful', tabs: [['trip', 'Trips', 'Add a trip'], ['bucket', 'Bucket list', 'Add a dream'], ['been', 'Places I’ve been', 'Add a place']], by: 'Note', photo: true, date: { trip: 'Leaving on' }, tick: ['bucket'] },
};
export const thingsOn = (world, page, tab) => items(world, 'things').filter((t) => t.page === page && t.tab === tab).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
export const tabChips = (app, page, tabs) => { const now = app.ui.tab[page] ?? tabs[0][0]; return tabs.length > 1 && h('div.row', tabs.map(([id, name]) => chip(id === now, name, () => { app.ui.tab[page] = id; app.redraw(); }))); };

function dateText(world, t, label) {
  if (!t.date) return null;
  const left = daysBetween(world.today, t.date);
  if (label === 'Use by') return left < 0 ? 'Expired' : `${left} days left`;
  return left > 0 ? `In ${left} day${left === 1 ? '' : 's'}` : formatDay(t.date, { day: 'numeric', month: 'short', year: 'numeric' });
}
export const noteOf = (world, t, label) => [t.sub, dateText(world, t, label)].filter(Boolean).join(', ');

function thingCard(app, t, list, label) {
  const save = (change) => app.act.save('things', t.id, change), note = () => field('Note', t.body, (body) => save({ body }), { rows: 5, maxlength: 30000 });
  return card({ key: t.id, title: t.title, sub: noteOf(app.world(), t, label), tone: t.done ? 'mint' : undefined, right: iconBtn('x', `Remove ${t.title}`, () => app.act.remove('things', t, 'Removed.')) },
    list.photo && photoBox(app, t.photo, (photo) => save({ photo }), 'Add a photo'), list.tick?.includes(t.tab) && tick(t.done, 'Done it', () => save({ done: !t.done })), list.open ? note() : more(app, t.id, 'Notes', note),
    list.open && t.stick === undefined && btn('Stick it on Home', () => save({ stick: 0 }), { quiet: true }));
}
export function listPage(app, page, list) {
  const w = app.world(), tab = app.ui.tab[page] ?? list.tabs[0][0], [, , heading] = list.tabs.find(([id]) => id === tab), label = list.date?.[tab], things = thingsOn(w, page, tab);
  const add = ({ title, sub, date }) => { app.act.save('things', newId(), { page, tab, title, at: Date.now(), ...(sub ? { sub } : {}), ...(date ? { date } : {}) }); };
  return [pageTop(app, list.title, list.sub, list.mood), list.tabs.length > 1 && wide(tabChips(app, page, list.tabs)), h('div', { key: tab }, cols(card({ key: 'add', icon: 'plus', title: heading, tone: 'pink' }, form(add, input('Name', 'title', { required: true }), list.by && input(list.by, 'sub'), label && input(label, 'date', { type: 'date', min: '2020-01-01', max: '2049-12-31' }), submit('Add'))),
    things.map((t) => thingCard(app, t, list, label)), !things.length && card({ key: 'none', title: 'Nothing here yet' }, empty('What you add shows up here.'))))];
}

// The tabs a person made: a list, a checklist, or one page to write on.
export function ownTab(app, id, section) {
  const page = `tab-${id}`, w = app.world();
  const bye = wide(btn('Remove this tab', () => { app.act.settings({ sections: { [id]: null } }, { undo: `${section.name} removed. What you wrote is kept.` }); app.open('home'); }, { quiet: true }));
  if (section.kind === 'write') return [pageTop(app, section.name, 'My own page', 'calm'), wide(h('section.card', field('My page', all(w, 'things')[page]?.body, (body) => app.act.save('things', page, { page, tab: 'page', body }), { rows: 16, maxlength: 30000 }))), bye];
  if (section.kind === 'check') {
    const list = thingsOn(w, page, 'x').reverse().sort((a, b) => !!a.done - !!b.done), done = list.filter((t) => t.done).length;
    return [pageTop(app, section.name, list.length ? `${done} of ${list.length} done` : 'My own checklist', 'joyful'), wide(h('section.card', form(({ title }) => { app.act.save('things', newId(), { page, tab: 'x', title, at: Date.now() }); }, h('div.with-button', input('Add something', 'title', { required: true }), submit('Add'))),
      list.length > 0 && bar(done / list.length), h('ul.list', list.map((t) => h('li', { key: t.id }, tick(t.done, t.title, () => app.act.save('things', t.id, { done: !t.done })), iconBtn('x', `Remove ${t.title}`, () => app.act.remove('things', t, 'Removed.'))))))), bye];
  }
  return [listPage(app, page, { title: section.name, sub: 'My own tab', mood: 'joyful', tabs: [['x', 'Items', 'Add something']], by: 'Note', photo: true, date: { x: 'Date' }, tick: ['x'] }), bye];
}
