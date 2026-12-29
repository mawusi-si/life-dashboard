import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { checkBible, readBible } from '../../tools/fetch/bible.js';
import { numberOf, splitBook } from '../../tools/fetch/books.js';
import { createDownloader } from '../../tools/fetch/download.js';
import { paragraphs } from '../../tools/fetch/gutenberg.js';
import { install } from '../../tools/fetch/install.js';
import { BIBLE, BOOKS, FONTS, HOSTS, PAINTINGS, PDF_READER } from '../../tools/fetch/sources.js';
import { filesFromPackage } from '../../tools/fetch/tar.js';
import { BOOKS as BIBLE_BOOKS } from '../../public/js/content/bible-books.js';
import { shelfFor } from '../../public/js/content/shelf.js';
import { checkBook } from '../../server/domain/schema.js';

const tempFolder = (t) => { const f = fs.mkdtempSync(path.join(os.tmpdir(), 'fetch-')); t.after(() => fs.rmSync(f, { recursive: true, force: true })); return f; };
const gutenberg = (body, top = '') => Buffer.from(`${top}\n*** START OF THE PROJECT GUTENBERG EBOOK X ***\n\n${body}\n\n*** END OF THE PROJECT GUTENBERG EBOOK X ***\nlicence`);
function tgz(files) {
  const blocks = files.map(([name, content]) => { const body = Buffer.from(content), head = Buffer.alloc(512); head.write(`package/${name}`, 0); head.write(body.length.toString(8).padStart(11, '0'), 124); head.write('0', 156); return Buffer.concat([head, body, Buffer.alloc((512 - (body.length % 512)) % 512)]); });
  return zlib.gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

test('sources: https, known hosts, and one text for every book on the shelf', () => {
  const all = [PDF_READER, BIBLE, ...FONTS, ...BOOKS, ...PAINTINGS].flatMap((s) => s.urls ?? [s.url]).map((u) => new URL(u));
  assert.ok(all.every((u) => u.protocol === 'https:' && HOSTS.includes(u.hostname)));
  assert.ok([PDF_READER, ...FONTS].every((s) => /^sha512-.{86}==$/.test(s.integrity)), 'code and fonts have pinned checksums');
  assert.deepEqual(BOOKS.map((b) => b.id), shelfFor(2027).map((b) => b.text));
  assert.equal(BOOKS[1].urls[0], 'https://gutenberg.pglaf.org/5/4/541/541-0.txt');
  assert.equal(BIBLE.urls[0], 'https://gutenberg.pglaf.org/1/10/10-0.txt');
});

test('download: other hosts, wrong checksums, big files and later changes are refused', async (t) => {
  const folder = tempFolder(t), lockFile = path.join(folder, 'lock.json'), url = 'https://good.example/a';
  let body = 'hello', asked = 0;
  const fetcher = async (u, { redirect }) => { asked++; assert.equal(redirect, 'error'); return u.endsWith('missing') ? new Response('', { status: 404 }) : new Response(body); };
  const make = (cache) => createDownloader({ folder: path.join(folder, cache), lockFile, hosts: ['good.example'], fetcher, pause: 0 });
  const get = make('one');
  await assert.rejects(get({ url: 'https://bad.example/a', max: 9 }), /allowed hosts/);
  await assert.rejects(get({ url: 'http://good.example/a', max: 9 }), /allowed hosts/);
  await assert.rejects(get({ url, max: 9, integrity: 'sha512-x' }), /wrong checksum/);
  await assert.rejects(get({ url, max: 4 }), /bigger/);
  assert.equal(String(await get({ urls: ['https://good.example/missing', url], max: 9 })), 'hello');
  const before = asked;
  await get({ url, max: 9 });
  assert.equal(asked, before, 'the kept copy is used');
  body = 'other';
  await assert.rejects(make('two')({ url, max: 9 }), /has changed/);
  await assert.rejects(get({ url: 'https://good.example/missing', max: 9 }), /not found/);
  body = 'hi';
  const integrity = `sha512-${crypto.createHash('sha512').update(body).digest('base64')}`;
  assert.equal(String(await get({ url: 'https://good.example/b', max: 9, integrity })), 'hi');
});

test('package: only named files are taken', () => {
  const pack = tgz([['a.txt', 'A'.repeat(700)], ['../../evil', 'x'], ['b/c.txt', 'C']]);
  assert.deepEqual([...filesFromPackage(pack, ['b/c.txt', 'a.txt'])].map(([n, b]) => [n, b.length]), [['a.txt', 700], ['b/c.txt', 1]]);
  assert.throws(() => filesFromPackage(pack, ['d']), /no d/);
});

test('gutenberg: notices, pictures and underlines go, words stay', () => {
  assert.deepEqual(paragraphs(gutenberg('Produced by _some one_\r\n\r\n[Illustration: a\n[Copyright]]\n\nIt was _very_ good,\nsaid snake_case.\n\n* * * * *')), ['Produced by some one', 'It was very good, said snake_case.']);
  assert.throws(() => paragraphs(Buffer.from('no marks')), /could not be found/);
  const slip = gutenberg('XXVII\nOn\n\nWords.\n\nA Note on it\n\nMore.\n\nEnd of Project Gutenberg\'s X');
  assert.deepEqual(paragraphs(slip, { fixes: [['XXVII\n', 'XVII\n']], stop: 'A Note' }), ['XVII On', 'Words.']);
  assert.throws(() => paragraphs(slip, { fixes: [['nope', '']] }), /known slip/);
  assert.throws(() => paragraphs(slip, { stop: 'nope' }), /end of the story/);
});

test('bible: verses in exact order, or nothing', () => {
  const books = [{ name: 'One', chapters: 2 }, { name: 'Two', chapters: 1 }], paras = ['The First Book', '1:1 In a 1:2 And b', '2:1 Then c', 'The Second Book', '1:1 So d'];
  const bible = readBible(paras, books);
  assert.deepEqual(bible, [[['In a', 'And b'], ['Then c']], [['So d']]]);
  checkBible(bible, books, 4);
  assert.throws(() => checkBible(bible, books, 5), /4 verses instead of 5/);
  assert.throws(() => readBible(['1:1 a', '1:3 c'], books), /After One 1:1 came 1:3/);
  assert.deepEqual(readBible(['Title', '1:1 a', 'goes on', 'and on 1:2 b', 'Amen.', 'Title Two', '1:1 c', 'end.'], books), [[['a goes on and on', 'b Amen.']], [['c end.']]], 'a verse broken by an empty line stays whole');
  assert.throws(() => readBible(['1:1 a', 'x'.repeat(200), '1:1 b'], books), /outside any verse/);
  assert.throws(() => readBible(['words 1:1 b'], books), /before a verse/);
});

const long = (word) => `${word} `.repeat(400).trim();
test('books: chapters are found behind a contents page, with their titles', () => {
  assert.deepEqual(['IV', 'xlvii', '12', 'Nineteen', 'the', 'TWENTY', 'forty-seven', 'twenty-foo'].map(numberOf), [4, 47, 12, 19, 0, 20, 47, 0]);
  const paras = ['CONTENTS', 'CHAPTER I. The Start', 'CHAPTER II. The End', 'A PREFACE', 'CHAPTER I. The Start', long('one'), 'PART TWO', 'CHAPTER II.', 'THE END OF IT', long('two'), 'THE END'];
  assert.deepEqual(splitBook(paras, 2).map((c) => [c.title, c.paras.length]), [['1. The Start', 1], ['2. THE END OF IT', 1]]);
  assert.deepEqual(splitBook(['I', long('a'), 'II', 'He said yes.', long('b')], 2).map((c) => [c.title, c.paras.length]), [['Chapter 1', 1], ['Chapter 2', 2]]);
  assert.deepEqual(splitBook(['CHAPTER I', 'I looked up.', long('a'), 'I. Said he.', long('b'), 'CHAPTER II—CONCLUSION', long('c')], 2).map((c) => [c.title, c.paras.length]), [['Chapter 1', 4], ['2. CONCLUSION', 1]], 'a sentence that starts with I is not chapter one');
  const quoted = Array.from({ length: 9 }, (_, i) => [`${i + 1}`, i === 4 ? '"Is It?"' : 'A Name', long('a')]).flat();
  assert.equal(splitBook(quoted, 9)[4].title, '5. "Is It?"');
  assert.equal(splitBook(['1', '"No!"', long('a'), '2', long('b')], 2)[0].title, 'Chapter 1');
  assert.throws(() => splitBook(paras, 3), /3 chapters could not be found/);
});

test('install: good parts are written, a bad one is left out and named', async (t) => {
  const folder = tempFolder(t), lines = [];
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 4, 1, 2, 0xff, 0xda, 0, 2, 5, 5, 0xff, 0xd9]);
  const get = async (source) => {
    if (source === PDF_READER) return tgz([['legacy/build/pdf.min.mjs', 'x'], ['legacy/build/pdf.worker.min.mjs', 'y'], ['LICENSE', 'z']]);
    if (FONTS.includes(source)) return tgz([[`files/${source.file}-latin-wght-normal.woff2`, 'wOF2a'], [`files/${source.file}-latin-ext-wght-normal.woff2`, 'wOF2b'], ['LICENSE', 'z']]);
    if (source === BIBLE) return gutenberg('1:1 Too short');
    if (BOOKS.includes(source)) {
      const { title, author } = shelfFor(2027).find((b) => b.text === source.id);
      return gutenberg([...(source.cleaning?.fixes ?? []).map(([wrong]) => wrong), ...Array.from({ length: source.chapters }, (_, i) => `CHAPTER ${i + 1}\n\n${long('word')}`), source.cleaning?.stop ?? ''].join('\n\n'), source.id === 'jane-eyre' ? 'Another Book' : `Title: ${title}\nAuthor: ${author}`);
    }
    if (PAINTINGS.includes(source)) return Buffer.from(JSON.stringify({ isPublicDomain: source !== PAINTINGS[1], primaryImageSmall: 'https://images.metmuseum.org/a b.jpg', title: source.title, artistDisplayName: 'P' }));
    assert.equal(source.url, 'https://images2.metmuseum.org/a%20b.jpg');
    return jpeg;
  };
  const failed = await install({ get, folder, say: (l) => lines.push(l) });
  assert.deepEqual(failed, ['Bible, King James Version', 'Jane Eyre', PAINTINGS[1].title]);
  const read = (name) => fs.readFileSync(path.join(folder, name), 'utf8'), index = JSON.parse(read('texts/index.json'));
  assert.deepEqual(index.bible, []);
  assert.equal(BIBLE_BOOKS.length, 66);
  assert.deepEqual(Object.keys(index.books), BOOKS.map((b) => b.id).filter((id) => id !== 'jane-eyre'));
  assert.equal(index.books.persuasion, 48);
  assert.ok(checkBook(JSON.parse(read('texts/books/persuasion.json'))));
  assert.equal(index.paintings.length, 5);
  assert.equal(fs.readFileSync(path.join(folder, `img/paintings/${index.paintings[0].id}.jpg`)).length, jpeg.length - 6, 'camera details are gone');
  assert.match(read('css/fonts.css'), /url\(\/fonts\/fredoka-latin\.woff2\)/);
  assert.equal(read('vendor/pdfjs/pdf.worker.min.mjs'), 'y');
});
