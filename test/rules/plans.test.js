import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from '../../public/js/rules/world.js';
import { BOOKS, FIRST_NEW_TESTAMENT } from '../../public/js/content/bible-books.js';
import { bibleLink, missedReadings, planDay, planPassages } from '../../public/js/rules/bible.js';
import { booksFinished, monthPace, paginate, readPage, typePage } from '../../public/js/rules/reading.js';
import { eatenOn, mealsOn, shoppingList } from '../../public/js/rules/meals.js';
import { checkRecord } from '../../server/domain/schema.js';

const world = ({ settings = {}, today = '2027-03-10', shelf, ...data } = {}) => makeWorld({ today, now: 0, shelf, data: { ...data, settings: { main: settings } } });

test('bible: 66 books with the right number of chapters', () => {
  const sum = (list) => list.reduce((n, b) => n + b.chapters, 0);
  assert.equal(BOOKS.length, 66);
  assert.equal(new Set(BOOKS.map((b) => b.code)).size, 66);
  assert.deepEqual([sum(BOOKS.slice(0, FIRST_NEW_TESTAMENT)), sum(BOOKS.slice(FIRST_NEW_TESTAMENT))], [929, 260]);
});

test('bible: every chapter exactly once a year, no empty or heavy day', () => {
  for (const year of [2027, 2028]) {
    const seen = new Map();
    let days = 0;
    for (let ms = Date.UTC(year, 0, 1); ms < Date.UTC(year + 1, 0, 1); ms += 86_400_000) {
      const { passages, rest } = planDay(new Date(ms).toISOString().slice(0, 10));
      if (rest) continue;
      days++;
      let n = 0;
      for (const p of passages) for (let c = p.from; c <= p.to; c++, n++) seen.set(`${p.code}${c}`, (seen.get(`${p.code}${c}`) ?? 0) + 1);
      assert.ok(n >= 2 && n <= 5, `${n} chapters`);
    }
    assert.equal(days, 365);
    assert.equal(seen.size, 1189);
    assert.ok([...seen.values()].every((n) => n === 1));
  }
});

test('bible: 29 February rests, both sides carry on, the year ends the Bible', () => {
  assert.equal(planDay('2028-02-29').rest, true);
  assert.deepEqual(planDay('2028-03-01'), planDay('2027-03-01'));
  assert.deepEqual(planDay('2028-12-31'), planDay('2027-12-31'));
  const last = planDay('2027-12-31').passages.map((p) => `${p.code}${p.to}`);
  assert.deepEqual(last, ['MAL4', 'REV22', 'PRO31']);
  assert.equal(planPassages(0)[0].title, 'Genesis 1-2');
});

test('bible: a new member has missed nothing, a fresh start clears the rest', () => {
  assert.deepEqual(missedReadings(world()), []);
  assert.deepEqual(missedReadings(world({ health: { import: { steps: { '2027-01-02': 5000 } } } })), [], 'old health data is not a start');
  const days = { '2027-03-07': { read: true }, '2027-03-09': { mood: 'calm' } };
  assert.deepEqual(missedReadings(world({ days })), ['2027-03-08', '2027-03-09']);
  assert.deepEqual(missedReadings(world({ days, settings: { graceFrom: '2027-03-10' } })), []);
  assert.equal(missedReadings(world({ days: { '2026-06-01': { read: true } }, today: '2027-01-03' })).length, 2, 'last year is left alone');
});

test('bible: links', () => {
  const p = { title: '1 John 1-2', code: '1JN', from: 1, to: 2 };
  assert.equal(bibleLink(p, { bapp: 'youversion', bver: 'NIV' }), 'https://www.bible.com/bible/111/1JN.1.NIV');
  assert.equal(bibleLink(p, { bapp: 'gateway', bver: 'ESV' }), 'https://www.biblegateway.com/passage/?search=1%20John%201-2&version=ESV');
});

const words = (n, w = 'word') => Array(n).fill(w).join(' ');
test('pages: about 250 words, chapters start fresh, no word lost', () => {
  const chapters = [{ paras: [words(100), words(100), words(100), words(700, 'long'), ''] }, { paras: [words(10)] }, { paras: [] }];
  const pages = paginate(chapters);
  assert.ok(pages.every((p) => p.words <= 300));
  assert.equal(pages.reduce((n, p) => n + p.words, 0), 1010);
  assert.equal(pages.flatMap((p) => p.paras).join(' ').split(' ').length, 1010);
  assert.deepEqual(pages.filter((p) => p.first).map((p) => p.chapter), [0, 1, 2]);
  assert.deepEqual(paginate([]), []);
});

test('reading: pages count once, and the last one finishes the book', () => {
  let r = readPage({}, 0, 2, '2027-03-01');
  assert.deepEqual([r.counted, r.progress.done], [1, undefined]);
  r = readPage(r.progress, 0, 2, '2027-03-01');
  assert.equal(r.counted, 0);
  r = readPage(r.progress, 1, 2, '2027-03-02');
  assert.deepEqual([r.counted, r.progress.done], [1, '2027-03-02']);
  assert.equal(readPage(r.progress, 0, 2, '2027-03-09').progress.done, '2027-03-02');
  assert.ok(checkRecord('reading', 'b1', r.progress));
});

test('reading: typed pages never count twice and stop at the end', () => {
  let r = typePage({}, 50, 200, '2027-03-01');
  assert.equal(r.counted, 50);
  r = typePage(r.progress, 30, 200, '2027-03-02');
  assert.deepEqual([r.counted, r.progress.at], [0, 30]);
  r = typePage(r.progress, 60, 200, '2027-03-02');
  assert.equal(r.counted, 10);
  r = typePage(r.progress, 999, 200, '2027-03-03');
  assert.deepEqual([r.counted, r.progress.at, r.progress.done], [140, 200, '2027-03-03']);
});

test('reading: pace to the end of the month', () => {
  const shelf = [{ id: 'b3', month: '2027-03', pages: 220 }];
  assert.deepEqual([monthPace(world({ shelf })).days, monthPace(world({ shelf })).perDay], [22, 10]);
  assert.equal(monthPace(world({ shelf, today: '2027-03-31' })).perDay, 220);
  assert.equal(monthPace(world({ shelf, reading: { b3: { done: '2027-03-05' } } })).perDay, 0);
  assert.equal(monthPace(world()), null);
  assert.equal(booksFinished(world({ reading: { a: { done: '2027-01-01' }, b: { done: '2026-12-31' }, c: {} } }), 2027), 1);
});

test('meals: repeat every 14 days, swaps last one day', () => {
  const w = world({ days: { '2027-03-10': { menu: { open: 'red-red', close: 'popcorn', snack: 'gone' }, ate: { open: true } } } });
  const ids = (d) => mealsOn(w, d).map((m) => m.meal.id);
  assert.deepEqual(ids('2027-03-11'), ids('2027-03-25'));
  assert.deepEqual(ids('2026-12-14'), ids('2026-12-28'), 'before the first plan too');
  assert.equal(ids('2027-03-10')[0], 'red-red');
  assert.deepEqual(ids('2027-03-10').slice(1), ids('2027-03-24').slice(1), 'wrong or unknown swaps are ignored');
  assert.deepEqual(eatenOn(w, '2027-03-10'), { kcal: 620, protein: 28 });
});

test('shopping: adds up the week, follows swaps, keeps ticks', () => {
  const amount = (w, name) => shoppingList(w, '2026-12-30').items.find((i) => i.name === name)?.amount;
  assert.equal(amount(world(), 'egg'), 6); // omelette 3, bean stew 1, boiled eggs 2
  const swapped = world({ days: { '2026-12-29': { menu: { open: 'lentil-soup' } } }, shop: { '2026-12-28': { got: { egg: true }, extra: { x1: 'Candles' } } } });
  assert.equal(amount(swapped, 'egg'), 3);
  const { week, items } = shoppingList(swapped, '2027-01-03');
  assert.equal(week, '2026-12-28');
  assert.deepEqual(items.filter((i) => i.got).map((i) => i.name), ['egg']);
  assert.equal(items.at(-1).name, 'Candles');
  assert.ok(checkRecord('shop', week, { got: Object.fromEntries(items.map((i) => [i.key, true])) }), 'the server accepts every key');
  assert.equal(new Set(items.map((i) => i.key)).size, items.length);
});
