import test from 'node:test';
import assert from 'node:assert/strict';
import { element, find } from '../helpers/fake-page.js';
import { draw, fakeApp, full, today } from '../helpers/fake-app.js';

const { h } = await import('../../public/js/ui/dom.js');
const { WIDGETS, shownWidgets, widgetOrder } = await import('../../public/js/home/widgets.js');
const { PAGES, pageFor } = await import('../../public/js/pages/index.js');
const { recoveryPage } = await import('../../public/js/pages/gate.js');
const { drawNav, GROUPS } = await import('../../public/js/frame/nav.js');
const { drawSheet } = await import('../../public/js/frame/sheets.js');
const { toast } = await import('../../public/js/ui/moments.js');

const HOUR = 3_600_000;

test('nested lists, empty children and text are all drawn', () => {
  const el = draw([null, false, [[h('p', 'a')], ['b', undefined]], '']);
  assert.equal(el.textContent, 'ab');
});

test('saved words stay text and unsafe links are dropped', () => {
  const el = draw(h('a', { href: 'javascript:alert(1)' }, '<img src=x>'));
  assert.equal(el.children[0].attributes.href, undefined);
  assert.equal(el.children[0].childNodes[0].nodeType, 3);
});

test('every Home card, page, menu and sheet draws for a new and a busy person', () => {
  for (const data of [{}, full()]) {
    const app = fakeApp(data);
    for (const w of WIDGETS) assert.ok(draw(w.draw(app)).textContent, w.id);
    for (const page of Object.values(PAGES)) assert.ok(draw(page(app)).textContent.length > 40);
    assert.match(draw(drawNav(app)).textContent, /Settings/);
    for (const name of ['add', 'more', 'sticky', 'tab', 'hero', 'reset', 'steps', 'snap', 'task', 'event', 'spend', 'water', 'mood', 'weight', 'fast', 'journal', 'note', 'tennis', 'sleep', 'bed']) {
      const sheet = element('dialog'); sheet.append(element());
      app.ui.sheet = name; drawSheet(app, sheet, true);
      assert.ok(sheet.open && sheet.textContent.length > 10, name);
    }
  }
});

test('Home shows the welcome-back, Sunday and Wrapped strips only on their days', () => {
  const read = (from, n) => ({ days: Object.fromEntries(Array.from({ length: n }, (_, i) => [`2027-${from}-${String(i + 1).padStart(2, '0')}`, { read: true }])) });
  const home = (data, day) => draw(PAGES.home(fakeApp(data, day))).textContent;
  assert.match(home(read('03', 5), '2027-03-09'), /Welcome back.*4 days/); // last used on the 5th
  assert.doesNotMatch(home(read('03', 5), '2027-03-08'), /Welcome back/);
  assert.match(home({}, '2027-03-07'), /Sunday reset/);
  assert.doesNotMatch(home({}, '2027-03-08'), /Sunday reset/);
  assert.match(home(read('12', 14), '2027-12-25'), /Your 2027 Wrapped/);
  assert.match(home(read('12', 14), '2028-01-31'), /Your 2027 Wrapped/);
  assert.doesNotMatch(home(read('12', 14), '2028-02-01'), /Wrapped is ready/);
  assert.doesNotMatch(home(read('12', 13), '2027-12-25'), /Wrapped is ready/);
});

test('the cycle card always says it is not birth control', () => {
  assert.match(draw(WIDGETS.find((w) => w.id === 'cycle').draw(fakeApp(full()))).textContent, /Don’t use them as birth control/);
});

test('a message shown in a sheet survives the sheet closing', () => {
  const app = fakeApp(), sheet = element('dialog'); sheet.append(element());
  globalThis.openSheet = sheet; app.ui.sheet = 'task'; drawSheet(app, sheet, true);
  toast('Task added.');
  app.ui.sheet = null; drawSheet(app, sheet, true);
  assert.equal(sheet.children[0].childNodes.length, 0);
  assert.ok(find(document.body, (el) => el.className === 'toast' && el.textContent === 'Task added.'));
});

test('the recovery code page shows the code', () => {
  assert.match(draw(recoveryPage({ ui: { recovery: 'ABCD-EFGH' } })).textContent, /ABCD-EFGH/);
});

test('Home order: saved first, unknown ids ignored, new cards keep their place', () => {
  const ids = (s) => widgetOrder(s).map((w) => w.id);
  assert.deepEqual(ids({}), WIDGETS.map((w) => w.id));
  const saved = ids({ order: ['water', 'gone', 'verse', 'water'] });
  assert.equal(saved[0], 'water');
  assert.equal(new Set(saved).size, WIDGETS.length);
  assert.equal(saved[saved.indexOf('verse') + 1], 'steps');
  assert.ok(!shownWidgets({ hide: { money: true } }).some((w) => w.id === 'money'));
});

test('actions: glasses, future days, a full Top 3 and moving late tasks', () => {
  const data = {}, app = fakeApp(data), day = () => data.days?.[today] ?? {};
  app.act.glass(3); assert.equal(day().water, 3);
  app.act.glass(3); assert.equal(day().water, 2);
  app.act.flip('read', '2999-01-01'); assert.equal(data.days['2999-01-01'], undefined);
  for (const text of ['a', 'b', 'c']) assert.ok(app.act.addTask({ text, top: true }));
  assert.equal(app.act.addTask({ text: 'd', top: true }), false);
  app.store.change('todos', 'late', { text: 'late', due: '2020-01-01' });
  app.act.bringTasks(); assert.equal(data.todos.late.due, today);
});

test('actions: fasts need a sensible start and end', () => {
  const data = {}, app = fakeApp(data), now = Date.now();
  assert.equal(app.act.startFast(now + HOUR), false);
  assert.equal(app.act.startFast(NaN), false);
  assert.ok(app.act.startFast(now - 17 * HOUR));
  assert.equal(app.act.endFast(now - 18 * HOUR), false);
  assert.ok(app.act.endFast(now - HOUR));
  assert.equal(Object.values(data.fasts).length, 1);
  assert.ok(!app.world().settings.fastStart);
});

test('every page in the menu has its own name', () => {
  const ids = GROUPS.flatMap(([, pages]) => pages.map(([id]) => id));
  assert.equal(new Set(ids).size, ids.length);
});
