import { bookSheet } from '../pages/reading.js';
import { icon } from '../art/icons.js';
import { SCENE_NAMES, scene } from '../art/scenes.js';
import { VIBES } from '../art/vibes.js';
import { RESET } from '../content/words.js';
import { eventForm, noteForm, spendForm, stickyForm, taskForm } from './forms.js';
import { eventRow, fastCard, moodCard, photoCard, stepsCard, waterCard, weightCard } from '../home/cards.js';
import { newId } from '../actions/index.js';
import { pageLinks } from './nav.js';
import { eventsOn } from '../rules/calendar.js';
import { clock, formatDay, mondayOf } from '../rules/dates.js';
import { bedtime, dayFacts } from '../rules/days.js';
import { all } from '../rules/world.js';
import { h, patch } from '../ui/dom.js';
import { btn, choice, empty, field, filePicker, form, iconBtn, input, submit, tick } from '../ui/parts.js';

const done = (app) => btn('Done', app.closeSheet);
const todayAnd = (app, f) => [[app.world().today, 'today'], [app.act.yesterday(), 'yesterday']].map(([day, word]) => f(day, word));

function heroSheet(app) {
  const { settings } = app.world(), now = settings.pic ?? VIBES[settings.vibe]?.scene, url = app.photos.url(settings.hero), paintings = app.texts.paintings();
  const pick = (pic) => { const old = settings.hero; app.act.settings({ pic, hero: null }); if (old) app.store.saveNow().then(() => { if (!app.store.unsaved) app.photos.remove(old); }); };
  const picture = (id, ...show) => h('button', { type: 'button', 'aria-pressed': !settings.hero && now === id, onclick: () => pick(id) }, show);
  return [filePicker([icon('photo'), 'Use my own photo'], (file) => app.act.photo(file, (hero) => app.act.settings({ hero }), settings.hero), { cls: 'btn' }),
    settings.hero && [url && h('p.soft', 'Which part of your photo should show?'), h('div.row', [['15%', 'Top'], ['50%', 'Middle'], ['85%', 'Bottom']].map(([at, name]) => h('button.chip', { type: 'button', 'aria-pressed': (settings.heroAt ?? '50%') === at, onclick: () => app.act.settings({ heroAt: at }) }, name)))],
    h('h3', 'Or pick a scene'), h('div.pics', SCENE_NAMES.map((s) => picture(s.id, scene(s.id), s.title))),
    paintings.length > 0 && [h('h3', 'Or a painting'), h('div.pics', paintings.map((p) => picture(p.id, h('img.pic', { src: `/img/paintings/${p.id}.jpg`, alt: '', loading: 'lazy' }), p.title, h('small', p.artist)))), h('small', 'Public domain pictures from The Metropolitan Museum of Art.')]];
}
function journalSheet(app) {
  const day = dayFacts(app.world(), app.world().today), box = (label, name) => field(label, day[name], (v) => app.act.day({ [name]: v }), { rows: 3 });
  return [box('Three things I’m thankful for', 'thanks'), box('What made me smile', 'joy'), box('How the day went', 'evening'), done(app)];
}
function daySheet(app) {
  const { day = app.world().today } = app.ui.sheetWith, list = eventsOn(app.world(), day);
  return [h('p.big', formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })), h('section.card', list.length ? h('ul.list', list.map((e) => eventRow(app, e, day))) : empty('Nothing on this day yet.')), h('section.card', h('h2', 'Add something'), eventForm(app, day))];
}
function resetSheet(app) {
  const week = mondayOf(app.world().today), did = all(app.world(), 'weeks')[week]?.reset ?? {};
  return [h('section.card', RESET.map((name, i) => tick(did[`r${i}`], name, () => app.act.save('weeks', week, { reset: { [`r${i}`]: !did[`r${i}`] } })))), done(app)];
}
const TAB_ICONS = ['section', 'heart', 'star', 'home', 'reading', 'travel', 'baking', 'money', 'fitness', 'photo', 'gift', 'glowup'];
const tabSheet = (app) => form(({ name, kind, picture }) => { const id = `t${newId().slice(0, 8)}`; app.act.settings({ sections: { [id]: { name, kind, icon: picture } } }); app.closeSheet(); app.open(`tab-${id}`); }, input('Name', 'name', { required: true, maxlength: 40 }), choice('What kind of page?', 'kind', [['list', 'A list with photos and notes'], ['check', 'A checklist'], ['write', 'A page to write on']]),
  h('fieldset.swatches', h('legend', 'Icon'), TAB_ICONS.map((n, i) => h('label', h('input', { type: 'radio', name: 'picture', value: n, checked: i === 0, 'aria-label': n }), h('span', icon(n))))), submit('Add my tab'));

// [icon, title, what it shows]
const QUICK = {
  task: ['tasks', 'Task', taskForm], event: ['month', 'Event', (app) => eventForm(app)], spend: ['money', 'Spending', spendForm], water: ['drop', 'Water', (app) => [waterCard(app), done(app)]], mood: ['smile', 'Mood', (app) => [moodCard(app, app.world().today, { note: true }), done(app)]],
  weight: ['scale', 'Weight', weightCard], fast: ['clock', 'Fast', fastCard], journal: ['journal', 'Journal', journalSheet], note: ['notes', 'Note', noteForm],
  tennis: ['tennis', 'Tennis', (app) => [todayAnd(app, (day, word) => tick(dayFacts(app.world(), day).tennis, `I played ${word}`, () => app.act.flip('tennis', day))), done(app)]],
  sleep: ['alarm', 'Sleep', (app) => [field('Hours I slept last night', dayFacts(app.world(), app.world().today).sleep, (v) => app.act.day({ sleep: v }), { type: 'number', min: 0, max: 24, placeholder: '7.5 or 7:30' }), done(app)]],
  bed: ['bed', 'Lights out', (app) => [todayAnd(app, (day, word) => tick(dayFacts(app.world(), day).bed, `Lights out by ${clock(bedtime(app.world()))} ${word === 'today' ? 'tonight' : 'last night'}`, () => app.act.flip('bed', day))), done(app)]],
};
const OTHERS = {
  add: ['Quick add', (app) => h('div.links', Object.entries(QUICK).map(([id, [picture, name]]) => h('button', { type: 'button', onclick: () => app.openSheet(id) }, icon(picture), name)))],
  more: ['All pages', (app) => [pageLinks(app), btn([icon('plus'), 'Add a tab'], () => app.openSheet('tab'))]], sticky: ['Sticky note', stickyForm], tab: ['Add a tab', tabSheet], hero: ['Change picture', heroSheet], day: ['Your day', daySheet], reset: ['Sunday reset', resetSheet],
  book: ['Add a book', bookSheet],
  steps: ['Steps', (app) => [stepsCard(app), done(app)]], snap: ['Photo check-in', (app) => [photoCard(app), done(app)]],
};

// The sheet's own content sits in the first box. Messages are added after it, so a redraw
// leaves them alone, and they move to the page when the sheet closes.
export function drawSheet(app, el, inside) {
  const [content, ...messages] = el.children;
  const name = inside ? app.ui.sheet : null, entry = OTHERS[name] ?? QUICK[name]?.slice(1);
  if (!entry) { if (el.open) el.close(); patch(content, []); document.body.append(...messages); return; }
  const [title, body] = entry;
  patch(content, [h('div.sheet', { key: name }, h('header.side.apart', h('h2', { id: 'sheet-title' }, title), h('span.row', app.ui.back && iconBtn('left', 'Back to quick add', () => app.openSheet('add')), iconBtn('x', 'Close', app.closeSheet))), body(app))]);
  if (!el.open) el.showModal();
}
