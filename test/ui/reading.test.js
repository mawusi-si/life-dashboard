import assert from 'node:assert/strict';
import test from 'node:test';
import { find } from '../helpers/fake-page.js';
import { controls, draw, fakeApp, operate, today } from '../helpers/fake-app.js';

const { createTexts } = await import('../../public/js/data/texts.js');
const { pageFor } = await import('../../public/js/pages/index.js');
const { bookById, bookProgress, currentBook, stateOf } = await import('../../public/js/rules/library.js');

const story = { title: 'Tall tales', author: 'Ama', chapters: [{ title: 'One', paras: ['word '.repeat(240).trim(), 'word '.repeat(240).trim()] }, { title: 'Two', paras: ['The end.'] }] };
const own = () => ({ things: { b: { page: 'library', tab: 'book', title: 'Tall tales', blob: 'a'.repeat(32), pages: 3 } } });
const press = (app, label) => { const n = controls(pageFor(app)(app)).find((c) => [c.props['aria-label'], ...c.kids].includes(label)); assert.ok(n, `no button “${label}”`); return operate(n); };

test('turning pages counts each page once, keeps the place, and finishes the book', () => {
  const app = fakeApp(own()), w = () => app.world();
  app.texts.get = () => ({ state: 'ready', data: story });
  app.ui.view = 'reading'; app.books.goTo = (n) => { app.ui.page = n; }; app.ui.book = 'b';
  press(app, 'Next page');
  assert.equal(w().data.days[today].pages, 1);
  assert.equal(w().data.reading.b.at, 2);
  press(app, 'Back'); press(app, 'Next page');
  assert.equal(w().data.days[today].pages, 1, 'reading a page again earns nothing');
  assert.ok(draw(pageFor(app)(app)));
});

test('a typed page count adds to today and moves the book along', () => {
  const app = fakeApp({ things: { p: { page: 'library', tab: 'book', title: 'Paper', pages: 100 } } }), book = () => bookById(app.world(), 'p');
  assert.equal(app.books.typed(book(), 0), false);
  assert.equal(app.books.typed(book(), 1.5), false);
  app.books.typed(book(), 40);
  assert.equal(app.world().data.days[today].pages, 40);
  assert.equal(stateOf(app.world(), book().thing), 1);
  app.books.typed(book(), 60);
  assert.equal(stateOf(app.world(), book().thing), 2);
  assert.equal(bookProgress(app.world(), book()).share, 1);
  app.books.state(book().thing, 1);
  assert.equal(app.world().data.reading.p.done, undefined);
});

test('the chosen book stays current until it is finished', () => {
  const app = fakeApp(own());
  app.act.settings({ readNow: 'b' });
  assert.equal(currentBook(app.world()).id, 'b');
  app.books.state(bookById(app.world(), 'b').thing, 2);
  assert.notEqual(currentBook(app.world())?.id, 'b');
});

test('texts say whether they are loading, ready, not installed or failed', async () => {
  let online = true, asked = [];
  const read = async (path) => { asked.push(path); if (path.endsWith('index.json')) return { bible: ['GEN'], books: {} }; if (!online) throw new Error('offline'); return { chapters: [['Light.']] }; };
  const texts = createTexts({ api: {}, onReady() {}, read }), settle = () => new Promise((r) => setTimeout(r, 5));
  assert.equal(texts.get('bible', 'GEN').state, 'loading');
  texts.get('bible', 'EXO'); texts.get('books', 'constructor');
  await settle();
  assert.equal(texts.get('bible', 'GEN').state, 'ready');
  assert.equal(texts.get('bible', 'EXO').state, 'none');
  assert.equal(texts.get('books', 'constructor').state, 'none');
  assert.deepEqual(asked, ['/texts/index.json', '/texts/bible/GEN.json'], 'what is not installed is never asked for');
  online = false;
  texts.retry('bible', 'GEN'); texts.get('bible', 'GEN'); await settle();
  assert.equal(texts.get('bible', 'GEN').state, 'failed');
});
