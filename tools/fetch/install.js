import fs from 'node:fs';
import path from 'node:path';
import { cleanJpeg } from '../../server/domain/jpeg.js';
import { Invalid } from '../../server/domain/schema.js';
import { BOOKS as BIBLE_BOOKS } from '../../public/js/content/bible-books.js';
import { shelfFor } from '../../public/js/content/shelf.js';
import { paginate } from '../../public/js/rules/reading.js';
import { FetchProblem } from './download.js';
import { BIBLE, BOOKS, FONTS, PAINTINGS, PDF_READER, PICTURE_MAX, pictureUrl } from './sources.js';
import { checkBible, readBible } from './bible.js';
import { splitBook } from './books.js';
import { SETS, fontCss, fontFile } from './fonts.js';
import { paragraphs } from './gutenberg.js';
import { filesFromPackage } from './tar.js';

const PDF_FILES = ['pdf.min.mjs', 'pdf.worker.min.mjs'];

// Each part is fetched, checked and only then written. One that fails leaves the others alone.
// index.json comes last and lists what is really there.
export async function install({ get, folder, say = () => {} }) {
  const write = (name, content) => { const to = path.join(folder, name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, content); };
  const failed = [];
  async function part(name, work) {
    try { const result = await work(); say(`ok      ${name}`); return result; } catch (e) {
      if (!(e instanceof FetchProblem) && !(e instanceof Invalid)) throw e;
      failed.push(name);
      say(`FAILED  ${name}: ${e.message}`);
      return null;
    }
  }
  const index = { bible: [], books: {}, paintings: [] };

  await part('Fonts', async () => {
    const files = [];
    for (const font of FONTS) {
      const names = SETS.map((set) => fontFile(font, set)), found = filesFromPackage(await get(font), [...names, 'LICENSE']);
      SETS.forEach((set, i) => files.push([`fonts/${font.file}-${set}.woff2`, found.get(names[i])]));
      files.push([`fonts/${font.file}-LICENSE.txt`, found.get('LICENSE')]);
    }
    if (files.some(([name, body]) => name.endsWith('.woff2') && body.toString('latin1', 0, 4) !== 'wOF2')) throw new FetchProblem('A font file is not a font.');
    files.forEach(([name, body]) => write(name, body));
    write('css/fonts.css', fontCss(FONTS));
  });

  await part('PDF reader', async () => {
    const found = filesFromPackage(await get(PDF_READER), [...PDF_FILES.map((f) => `legacy/build/${f}`), 'LICENSE']);
    for (const f of PDF_FILES) write(`vendor/pdfjs/${f}`, found.get(`legacy/build/${f}`));
    write('vendor/pdfjs/LICENSE.txt', found.get('LICENSE'));
  });

  await part('Bible, King James Version', async () => {
    const bible = readBible(paragraphs(await get(BIBLE)), BIBLE_BOOKS);
    checkBible(bible, BIBLE_BOOKS, BIBLE.verses);
    BIBLE_BOOKS.forEach(({ code }, i) => write(`texts/bible/${code}.json`, JSON.stringify({ chapters: bible[i] })));
    index.bible = BIBLE_BOOKS.map((b) => b.code);
  });

  const shelf = shelfFor(2027);
  for (const source of BOOKS) {
    const { title, author } = shelf.find((b) => b.text === source.id);
    await part(title, async () => {
      const bytes = await get(source), plain = (s) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ');
      const head = plain(bytes.toString('utf8', 0, 3000)), surname = author.split(' ').at(-1);
      if (!head.includes(plain(title)) || !head.includes(plain(surname))) throw new FetchProblem('This is a different book.');
      const chapters = splitBook(paragraphs(bytes, source.cleaning), source.chapters);
      write(`texts/books/${source.id}.json`, JSON.stringify({ title, author, chapters }));
      index.books[source.id] = paginate(chapters).length;
    });
  }

  for (const source of PAINTINGS) {
    await part(source.title, async () => {
      const facts = JSON.parse(await get(source));
      if (facts.isPublicDomain !== true || !facts.primaryImageSmall) throw new FetchProblem('The museum no longer offers this picture as public domain.');
      if (!String(facts.title).startsWith(source.title)) throw new FetchProblem('This is a different picture.');
      const id = `met-${source.id}`;
      write(`img/paintings/${id}.jpg`, cleanJpeg(await get({ url: pictureUrl(facts.primaryImageSmall), max: PICTURE_MAX })));
      index.paintings.push({ id, title: source.title, artist: String(facts.artistDisplayName).slice(0, 80) });
    });
  }
  write('texts/index.json', `${JSON.stringify(index)}\n`);
  return failed;
}
