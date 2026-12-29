import { element } from './fake-page.js';
import { checkRecord } from '../../server/domain/schema.js';

const { patch } = await import('../../public/js/ui/dom.js');
const { createActions } = await import('../../public/js/actions/index.js');
const { bookActions } = await import('../../public/js/actions/books.js');
const { fileActions } = await import('../../public/js/actions/files.js');
const { lifeActions } = await import('../../public/js/actions/life.js');
const { accountActions } = await import('../../public/js/actions/account.js');
const { merge } = await import('../../public/js/data/merge.js');
const { makeWorld } = await import('../../public/js/rules/world.js');
const { shelfFor } = await import('../../public/js/content/shelf.js');

const { pageFor } = await import('../../public/js/pages/index.js');
const { GROUPS } = await import('../../public/js/frame/nav.js');

globalThis.scrollTo ??= () => {};
globalThis.location ??= { hash: '' };
const HOUR = 3_600_000;
// Answers like the real one, for a person with nothing special turned on.
export const server = { get: async (url) => (url === '/api/me' ? { username: 'ama', twoStep: false, phone: true } : { sessions: 2, events: [{ at: Date.now(), what: 'Signed in' }] }), post: async () => ({ recovery: 'AAAA-BBBB', secret: 'ABCDEFGH', key: 'k' }), blob: async () => new Blob(['x'], { type: 'image/jpeg' }) };
// The real actions on a store that applies the server's rules to everything saved.
export function fakeApp(data = {}, day) {
  const save = (kind, key, next) => { const all = (data[kind] ??= {}); if (next === null) delete all[key]; else all[key] = checkRecord(kind, key, next); world = null; };
  let world = null;
  const app = {
    ui: { view: 'home', sheet: null, tab: {} }, user: 'ama', redraw() {}, saves: 0,
    photos: { url: () => null, add: async () => 'a'.repeat(32), remove() {} }, texts: { paintings: () => [{ id: 'met-1', title: 'Hills', artist: 'A. Painter' }], get: () => ({ state: 'none' }), pages: () => undefined, retry() {} }, addText: async () => ({ id: 'c'.repeat(32) }),
    day: () => app.ui.day ?? app.world().today, month: () => app.ui.month ?? app.day().slice(0, 7),
    // Kept until something is saved, as in the real app.
    world: () => (world ??= makeWorld({ data: app.store.data, shelf: shelfFor(2027), ...(day ? { today: day, now: new Date(`${day}T12:00`).getTime() } : {}) })),
    open(view) { app.ui.view = view; }, showDay(d) { app.ui.day = d; }, openDay(d) { app.ui.day = d; }, showMonth(m) { app.ui.month = m; }, openSheet(name, more = {}) { app.ui.sheet = name; app.ui.sheetWith = more; }, closeSheet() { app.ui.sheet = null; },
    changed() {}, signOut() {}, leave() {},
    store: { data, unsaved: 0, saveNow: async () => {}, change(kind, key, change) { app.store.edit(kind, key, (old) => merge(old, change)); }, edit(kind, key, change) { save(kind, key, change(data[kind]?.[key] ?? null)); app.saves++; } },
  };
  app.act = createActions(app);
  app.books = bookActions(app, app.act);
  app.files = fileActions(app, app.act);
  app.life = lifeActions(app, app.act);
  app.account = accountActions(app, server);
  return app;
}
export const draw = (page) => { const el = element('main'); patch(el, [page]); return el; };

export const today = makeWorld({ data: {} }).today;
const photo = 'b'.repeat(32), week = '2027-01-04';
export const full = () => structuredClone({
  settings: { main: { name: 'Ama', fastStart: Date.now() - 5 * HOUR, lastPeriod: today, goalWeight: 60, startWeight: 72, income: 5000, chal: today, word: 'Light', wheel: { Faith: 7 }, hero: photo, sections: { t1: { name: 'Plants', kind: 'list', icon: 'heart' }, t2: { name: 'Packing', kind: 'check' }, t3: { name: 'Story', kind: 'write' } } } },
  days: { [today]: { weight: 70, mood: 'joyful', moodNote: 'sun', water: 6, steps: 12000, sleep: 8, wake: true, read: true, fav: true, photo, thanks: 'tea', sym: { Cramps: true }, flow: 'Light', ate: { open: true }, pages: 4 }, '2026-12-01': { weight: 71, mood: 'sad' }, '2026-11-20': { weight: 72 } },
  todos: { a: { text: 'Call mum', top: today, time: '09:00' }, b: { text: 'Late', due: '2020-01-01' }, c: { text: 'Some day' }, d: { text: 'Done', done: today }, e: { text: 'Later', due: '2049-01-01' } }, events: { e: { title: 'Tennis', date: today, time: '17:00', kind: 'tennis' }, y: { title: 'Birthday', date: '2020-03-03', kind: 'birthday', rep: 'year' } }, spend: { s: { amount: 40, date: today, cat: 'food' }, i: { amount: 10, date: today, income: true } },
  bills: { r: { name: 'Rent', amount: 900, day: 5, cat: 'home', from: '2026-01', paid: { '2026-11': 900 } } }, jars: { j: { name: 'Trip', goal: 1000, saved: 200, moves: [{ d: today, a: 200 }] } }, holdings: { h: { ticker: 'MTNGH', exchange: 'GSE', quantity: 10, buy_price: 2, price: 3, priceDate: today, buy_date: '2026-01-05' }, u: { ticker: 'AAPL', exchange: 'US', quantity: 1, buy_price: 100 } },
  goals: { g: { text: 'Read more', area: 'Faith', q: 'Q1', steps: { x: { t: 'one', done: true }, y: { t: 'two' } } } }, bakes: { b: { name: 'Bread', ingredients: '500 g flour' }, k: { name: 'Cake', status: 'baked', date: today, rating: 4 } }, prayers: { p: { text: 'Family', date: today } }, habits: { h1: { name: 'Stretch', c: 2, at: Date.now() } }, chores: { c: { name: 'Sweep', every: 1, start: today }, l: { name: 'Windows', every: 30, last: '2026-12-20' } }, routines: { m: { name: 'Morning', order: 1, steps: { s1: 'Water', s2: 'Pray' } } },
  things: { n: { page: 'notes', tab: 'note', title: '<b>hi</b>', stick: 1 }, o: { page: 'style', tab: 'outfit', title: 'Dress', photo }, k: { page: 'style', tab: 'skin', title: 'Cream', date: today }, v: { page: 'vision', tab: 'dream', title: 'Garden' }, w: { page: 'library', tab: 'book', title: 'Paper book', pages: 300, place: 'paper', link: 'https://example.com/book' }, f: { page: 'library', tab: 'film', title: 'Film' }, z: { page: 'tab-t2', tab: 'x', title: 'Socks' }, q: { page: 'tab-t1', tab: 'x', title: 'Fern', date: today } },
  fasts: { f: { start: Date.now() - 60 * HOUR, end: Date.now() - 44 * HOUR, goal: 16 } }, reading: { w: { typed: 40, at: 40, total: 300 } }, weeks: { [week]: { bingo: { 0: true } } }, shop: { [week]: { extra: { x1: 'Tea' } } },
});

// Uses one control the way a person would. Returns a promise when the control does.
const SAMPLE = { date: today, time: '10:00', month: '2027-01', 'datetime-local': `${today}T00:01`, checkbox: 'on' };
const inside = (node, found = []) => { if (typeof node === 'object') { found.push(node); node.kids.forEach((k) => inside(k, found)); } return found; };
const sample = ({ tag, props, kids }) => { if (tag === 'select') return props.value ?? kids[0].props.value; if (props.type === 'range') return '5'; return props.value || SAMPLE[props.type] || (props.inputmode === 'decimal' || props.inputmode === 'numeric' || props.type === 'number' ? '30' : 'Test words'); };
globalThis.FormData = class { constructor(el) { this.values = el.values; } [Symbol.iterator]() { return Object.entries(this.values)[Symbol.iterator](); } };
const target = (props) => ({ ...props, classList: { add() {}, remove() {} }, open: true, reset() {}, files: [], getBoundingClientRect: () => ({}) });

export const controls = (page) => { const all = inside({ tag: 'root', props: {}, kids: [page].flat(Infinity).filter((k) => k && typeof k === 'object') }); return all.filter((n) => ['onclick', 'onchange', 'onsubmit', 'ontoggle'].some((k) => n.props[k])); };
export function operate(node) {
  const { props } = node, event = (currentTarget) => ({ currentTarget, target: currentTarget, preventDefault() {}, stopPropagation() {} });
  if (props.onsubmit) return props.onsubmit(event(target({ values: Object.fromEntries(inside(node).filter((n) => n.props.name).map((n) => [n.props.name, sample(n)])) })));
  if (props.ontoggle) return props.ontoggle(event(target({ open: true })));
  if (props.onchange) return props.onchange(event(target({ value: sample(node) })));
  return props.disabled ? undefined : props.onclick?.(event(target({})));
}

// Year has hundreds of buttons, so it has test files of its own.
export const VIEWS = [...GROUPS.map(([, pages]) => pages.map(([id]) => id).filter((id) => id !== 'year')), ['edit', 'tab-t1', 'tab-t2', 'tab-t3']];
const inText = (node) => (typeof node === 'string' ? node : (node.kids ?? []).map(inText).join(' ').slice(0, 60));
const isMore = (node) => !!node.props.ontoggle;

// Uses every button, box and form on a page, each on a fresh copy of the data, with every "more" open.
export async function useEverything(view, data) {
  globalThis.confirm = () => true;
  const open = {}, start = () => { const app = fakeApp(data()); Object.assign(app.ui, { view, tab: { ...open } }); return app; }, page = (app) => controls(pageFor(app)(app));
  for (let before = -1; Object.keys(open).length > before;) {
    before = Object.keys(open).length;
    const app = start();
    page(app).filter(isMore).forEach(operate);
    Object.assign(open, app.ui.tab);
  }
  // After a control that saved nothing, the same page is put back and used again.
  let app = start(), nodes = page(app);
  const count = nodes.length, first = { ...app.ui, tab: { ...app.ui.tab } };
  for (let i = 0; i < count; i++) {
    const node = nodes[i];
    try { await operate(node); draw(pageFor(app)(app)); } catch (e) { throw new Error(`${view}: ${node.tag} ${JSON.stringify(node.props['aria-label'] ?? node.props.name ?? inText(node))}: ${e.message}`, { cause: e }); }
    if (app.saves) { app = start(); nodes = page(app); } else app.ui = { ...first, tab: { ...first.tab } };
  }
  return count;
}
