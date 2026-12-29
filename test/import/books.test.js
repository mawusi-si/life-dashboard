import test from 'node:test';
import assert from 'node:assert/strict';
import { makeZip } from '../helpers/make-zip.js';
import { openZip } from '../../public/js/import/zip.js';
import { decodeEntities, pageText } from '../../public/js/import/markup.js';
import { linesToBook, readBookFile, readEpub, readPlainText } from '../../public/js/import/books.js';
import { linesOf } from '../../public/js/import/pdf.js';
import { ImportProblem } from '../../public/js/import/problem.js';
import { checkBook } from '../../server/domain/schema.js';

const refuses = (promise, words) => assert.rejects(promise, (e) => e instanceof ImportProblem && words.test(e.message));
const container = '<container><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="x"/></rootfiles></container>';
const opf = (extra = '') => `<package><metadata><dc:title>Tall &amp; Kind</dc:title><dc:creator>A. Writer</dc:creator></metadata><manifest>
  <item id="nav" href="nav.xhtml" properties="nav"/><item id="b" href="text/two.xhtml"/><item id="a" href="text/one%20a.xhtml"/>${extra}</manifest>
  <spine><itemref idref="nav"/><itemref idref="a"/><itemref idref="b"/><itemref idref="gone"/></spine></package>`;
const epub = (over = {}) => makeZip(Object.entries({ mimetype: 'application/epub+zip', 'META-INF/container.xml': container, 'OEBPS/book.opf': opf(), 'OEBPS/nav.xhtml': '<p>Contents</p>', 'OEBPS/text/one a.xhtml': '<html><head><title>no</title></head><body><h1>First</h1><p>Hello <i>there</i>.</p><script>alert("x")</script></body></html>', 'OEBPS/text/two.xhtml': '<body><p>Second part.</p></body>', ...over }));

test('zip: stored and packed files, damaged ones refused', async () => {
  const zip = await openZip(makeZip([['a.txt', 'plain', 0], ['b.txt', 'packed é']]));
  assert.deepEqual([await zip.readText('a.txt'), await zip.readText('b.txt'), await zip.readText('c.txt')], ['plain', 'packed é', null]);
  await refuses(openZip(new Blob(['not a zip'])), /damaged/);
  await refuses(openZip(new Blob([])), /damaged/);
  const good = Buffer.from(await makeZip([['a.txt', 'x'.repeat(500)]]).arrayBuffer());
  for (let cut = 1; cut < good.length; cut += 7) await refuses((async () => { const z = await openZip(new Blob([good.subarray(cut)])); await z.readText('a.txt'); throw new ImportProblem('damaged'); })(), /damaged/);
  await refuses(openZip(makeZip([['a', 'b']], { flags: 1 })).then((z) => z.readText('a')), /password/);
});

test('zip: a bomb is stopped, whatever size it claims', async () => {
  const bomb = makeZip([['a', Buffer.alloc(70 * 1024 * 1024)]], { claim: 10 });
  assert.ok(bomb.size < 100_000);
  await refuses(openZip(bomb).then((z) => z.readText('a')), /too big/);
  const many = await openZip(makeZip([['a', Buffer.alloc(35 * 1024 * 1024)], ['b', Buffer.alloc(35 * 1024 * 1024)]]));
  await many.readText('a');
  await refuses(many.readText('b'), /too big/);
});

test('markup: text only, scripts gone, odd input survives', () => {
  assert.deepEqual(pageText('<h2>One</h2><p>a<b>b</b> c</p><div>d<br/>e</div><style>p{}</style><!-- x --><p title="a>b">f</p>'), { title: 'One', paras: ['ab c', 'd', 'e', 'f'] });
  assert.deepEqual(pageText('1 < 2 &lt;script&gt; &#233;&#xE9; &#0;&#xD800;&bogus;').paras, ['1 < 2 <script> éé &bogus;']);
  assert.equal(decodeEntities('&constructor;'), '&constructor;');
  for (const odd of ['<', '<p', '<p class="', '<!--', '<![CDATA[', '</', '<script>never closed']) assert.ok(pageText(odd));
  const started = performance.now();
  pageText('<'.repeat(200_000)); pageText('<a "'.repeat(50_000)); pageText('&'.repeat(200_000));
  assert.ok(performance.now() - started < 2000, 'no slow path for hostile input');
});

test('epub: order, titles and text, in the shape the server accepts', async () => {
  const book = await readBookFile(epub());
  assert.deepEqual(book, { title: 'Tall & Kind', author: 'A. Writer', chapters: [{ title: 'First', paras: ['Hello there.'] }, { title: 'Part 2', paras: ['Second part.'] }] });
  assert.deepEqual(checkBook(book), book);
});

test('epub: protection, wrong files and picture books get a clear message', async () => {
  const lock = (a) => `<encryption><enc:EncryptedData><enc:EncryptionMethod Algorithm="${a}"/></enc:EncryptedData></encryption>`;
  await refuses(readEpub(epub({ 'META-INF/encryption.xml': lock('http://www.w3.org/2001/04/xmlenc#aes128-cbc') })), /copy protection/);
  assert.ok(await readEpub(epub({ 'META-INF/encryption.xml': lock('http://www.idpf.org/2008/embedding') })));
  await refuses(readEpub(makeZip([['a', 'b']])), /EPUB/);
  await refuses(readEpub(epub({ 'OEBPS/text/one a.xhtml': '<img src="x"/>', 'OEBPS/text/two.xhtml': '' })), /pictures/);
  await refuses(readBookFile(new File(['x'], 'a.docx')), /EPUB, PDF or text/);
  await refuses(readBookFile(new File(['%PDF-1.7'], 'a.pdf')), /can’t be opened here right now/);
});

test('text: chapters, Gutenberg notices, old encodings', async () => {
  const book = await readBookFile(new File(['Title: My Book\nAuthor: Someone\n*** START OF THE BOOK ***\n\nCHAPTER I. A START\n\nOne\nline.\n\nChapter 2\n\nTwo.\n\n*** END OF THE BOOK ***\nlicence'], 'x.txt'));
  assert.deepEqual([book.title, book.author], ['My Book', 'Someone']);
  assert.deepEqual(book.chapters, [{ title: 'CHAPTER I. A START', paras: ['One line.'] }, { title: 'Chapter 2', paras: ['Two.'] }]);
  assert.equal(readPlainText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]), 'cafe.txt').chapters[0].paras[0], 'café');
  assert.equal(readPlainText(new Uint8Array([0xff, 0xfe, 0x68, 0, 0x69, 0])).chapters[0].paras[0], 'hi');
  assert.throws(() => readPlainText(new Uint8Array([1, 0, 0, 2])), ImportProblem);
  assert.throws(() => readPlainText(new Uint8Array()), ImportProblem);
});

test('pdf lines: joined words, page numbers and running titles dropped', () => {
  const page = (n, ...lines) => ['MY BOOK', ...lines, String(n)];
  const pages = [page(1, 'Chapter 1', 'The tall giraffe walked over the won-', 'derful plain and looked at the sky.', 'It rained.', 'Then the sun came back and the plain'), page(2, 'was dry again before the evening came.'), ...[3, 4, 5, 6].map((n) => page(n, `Page ${n} has its own words here.`))];
  const { chapters } = linesToBook(pages, { title: 'T' });
  assert.equal(chapters[0].title, 'Chapter 1');
  assert.equal(chapters[0].paras[0], 'The tall giraffe walked over the wonderful plain and looked at the sky. It rained.');
  assert.ok(chapters[0].paras[1].startsWith('Then the sun came back and the plain was dry again'));
  assert.ok(!JSON.stringify(chapters).includes('MY BOOK'));
});

const pdf = (pages, over = {}) => { const state = { stopped: false }; return { state, open: async () => ({ worker: {}, stop() { state.stopped = true; }, reader: { getDocument: (options) => { state.options = options; return { promise: over.fails ? Promise.reject(over.fails) : Promise.resolve({ numPages: over.count ?? pages.length, getMetadata: async () => ({ info: over.info ?? {} }), getPage: async (n) => ({ getTextContent: async () => ({ items: pages[n - 1] }), cleanup() {} }) }) }; } } }) }; };
const at = (y, str, hasEOL = false) => ({ str, hasEOL, height: 10, transform: [1, 0, 0, 1, 50, y] });

test('pdf: lines come from places on the page, and become a book', async () => {
  assert.deepEqual(linesOf([at(700, 'One '), at(700, 'line'), at(688, 'next'), { type: 'beginMarkedContent' }, at(640, 'after a gap', true), at(628, 'end')]), ['One line', 'next', '', 'after a gap', 'end']);
  const fake = pdf([[at(700, 'Chapter 1', true), at(660, 'A giraffe walks slowly over the wide', true), at(648, 'plain.', true)]], { info: { Title: 'Tall', Author: 'A. Writer' } });
  const book = await readBookFile(new File(['%PDF-1.7'], 'x.pdf'), fake.open);
  assert.deepEqual(book, { title: 'Tall', author: 'A. Writer', chapters: [{ title: 'Chapter 1', paras: ['A giraffe walks slowly over the wide plain.'] }] });
  assert.equal(fake.state.options.isEvalSupported, false);
  assert.ok(fake.state.stopped, 'the reader is shut down');
});

test('pdf: locked, damaged, huge and picture-only files get a clear message', async () => {
  const read = (fake) => readBookFile(new File(['%PDF-1.7'], 'x.pdf'), fake.open), named = (name) => Object.assign(new Error('x'), { name });
  await refuses(read(pdf([], { fails: named('PasswordException') })), /password/);
  const broken = pdf([], { fails: named('InvalidPDFException') });
  await refuses(read(broken), /damaged/);
  assert.ok(broken.state.stopped);
  await refuses(read(pdf([], { count: 9999 })), /too many pages/);
  await refuses(read(pdf([[]])), /pictures/);
});
