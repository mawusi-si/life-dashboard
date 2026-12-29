import { icon } from '../art/icons.js';
import { formatDay } from '../rules/dates.js';
import { dayFacts } from '../rules/days.js';
import { habits, streak } from '../rules/habits.js';
import { PLACES, bookById, bookProgress, booksThisYear, classics, currentBook, ownBooks, stateOf } from '../rules/library.js';
import { parseNumber } from '../rules/numbers.js';
import { monthPace, paginate, progressOf } from '../rules/reading.js';
import { all } from '../rules/world.js';
import { weekBars } from '../ui/charts.js';
import { h } from '../ui/dom.js';
import { addRow, bar, btn, card, choice, chip, empty, field, filePicker, form, iconBtn, input, more, numberInput, picker, ring, submit } from '../ui/parts.js';
import { tabChips, thingsOn } from './lists.js';
import { newId } from '../actions/index.js';
import { cols, monthName, pageTop, photoBox, plural, wide } from './shared.js';

const cover = (app, b) => { const url = b.photo && app.photos.url(b.photo); return url ? h('img.cover', { src: url, alt: b.title }) : h('div.cover', { style: { '--c': b.colour } }, h('span', b.title), h('small', b.author)); };
const pagesToday = (w) => dayFacts(w, w.today).pages ?? 0;
const pageRing = (w, size) => ring(pagesToday(w) / w.settings.pages, [h('b.big', pagesToday(w)), h('small', `of ${w.settings.pages}`)], { size });
const progressText = (w, b) => { const p = bookProgress(w, b); return p.done ? `Finished ${formatDay(p.done)}` : p.total ? `${p.read.toLocaleString('en-GB')} of ${plural(p.total, 'page')}` : p.read ? `${plural(p.read, 'page')} read` : 'Not started'; };
const typed = (app, b) => more(app, `typed-${b.id}`, 'I read a paper copy or listened', () => addRow(({ text }) => app.books.typed(b, parseNumber(text)), 'Pages I just read', 'Add', { inputmode: 'numeric' }));
const readButton = (app, b) => b.from && btn(bookProgress(app.world(), b).started ? 'Carry on reading' : 'Start reading', () => app.books.open(b));
const linkButton = (b) => b.link && /^https:\/\//.test(b.link) && h('a.btn.q', { href: b.link, target: '_blank', rel: 'noopener noreferrer' }, 'Open the link');

const cut = new WeakMap(); // pages are cut once for each text
const pagesIn = (book) => { if (!cut.has(book)) cut.set(book, paginate(book.chapters)); return cut.get(book); };

function reader(app, b) {
  const w = app.world(), [kind, id] = b.from, text = app.texts.get(kind, id), size = w.settings.readSize ?? 19, back = iconBtn('left', 'Back to my books', app.books.close);
  if (text.state !== 'ready') return wide(h('section.card.leaf', { key: b.id }, h('div.side', back, h('h2', b.title)), { loading: empty('Opening your book…'), none: h('p', 'This book’s text isn’t installed here yet. Until then, read any copy and type your pages on the Reading page.'), failed: [h('p', 'This book couldn’t be opened. Check your connection.'), btn('Try again', () => app.texts.retry(kind, id))] }[text.state]));
  const pages = pagesIn(text.data), total = pages.length, n = Math.min(total, Math.max(1, app.ui.page ?? progressOf(w, b.id).at ?? 1)), page = pages[n - 1], left = w.settings.pages - pagesToday(w), resize = (by) => () => app.act.settings({ readSize: Math.max(14, Math.min(30, size + by)) });
  const starts = pages.flatMap((p, i) => (p.first ? [[i + 1, text.data.chapters[p.chapter].title || `Part ${p.chapter + 1}`]] : []));
  return wide(h('section.card.leaf', { key: b.id }, h('div.side', back, h('div.grow', h('b', b.title), h('small', `Page ${n} of ${total}`)), btn('A−', resize(-2), { quiet: true, 'aria-label': 'Smaller text' }), btn('A+', resize(2), { quiet: true, 'aria-label': 'Larger text' })), bar(n / total),
    starts.length > 1 && [h('div.row', chip(app.ui.all, app.ui.all ? 'Hide chapters' : 'Chapters', () => { app.ui.all = !app.ui.all; app.redraw(); })), app.ui.all && h('ul.list.chapters', starts.map(([at, title]) => h('li', { key: at }, btn(title, () => app.books.goTo(at), { quiet: true }), h('small', at))))],
    h('div.page-text', { key: `page-${n}`, style: { '--size': `${size}px` } }, page.first && h('h2', text.data.chapters[page.chapter].title), page.paras.map((p) => h('p', p))),
    h('div.row.center', n > 1 && btn('Back', () => app.books.goTo(n - 1), { quiet: true }), btn(n === total ? 'Finish the book' : 'Next page', () => app.books.turn(b, n, total))), h('div.side', pageRing(w, 92), h('p.grow', left > 0 ? `${plural(left, 'more page')} and today’s reading is done.` : 'That’s your pages for today. Anything more is a treat.'))));
}

function nowCard(app, b) {
  if (!b) return card({ key: 'now', icon: 'reading', title: 'My current book' }, empty('Pick a book below.'));
  const w = app.world(), pace = monthPace(w), mine = pace?.book.id === b.id && pace.left > 0 && pace;
  return card({ key: 'now', icon: 'reading', title: b.own ? 'My current book' : `${monthName(b.month)}’s book`, sub: b.own ? 'One of your own' : 'Book of the month', tone: 'butter' }, h('div.book', cover(app, b), h('div.stack', h('h3', b.title), h('small', b.author), bar(bookProgress(w, b).share), h('small', progressText(w, b)), mine && h('p', `${plural(mine.perDay, 'page')} a day finishes it this month.`))),
    h('div.row', readButton(app, b), linkButton(b), w.settings.readNow === b.id && btn('Back to the month’s book', () => app.act.settings({ readNow: null }), { quiet: true })), typed(app, b));
}
const shelfItem = (app, b, label, open) => { const p = bookProgress(app.world(), b); return h('button.on-shelf', { type: 'button', key: b.id, 'aria-label': `Open ${b.title}`, onclick: open }, cover(app, b), h('b', label), bar(p.share), h('small', progressText(app.world(), b))); };

export function readingPage(app) {
  const w = app.world(), open = app.ui.book && bookById(w, app.ui.book), own = ownBooks(w), { pages: goal, books } = w.settings, year = w.today.slice(0, 4);
  if (open?.from) return reader(app, open);
  const days = streak(w, habits(w).find((x) => x.id === 'pages')), yearPages = Object.entries(all(w, 'days')).reduce((n, [day, d]) => n + (day.startsWith(year) ? d.pages ?? 0 : 0), 0);
  return [pageTop(app, 'Reading', `A book every month, ${goal} pages a day`, 'calm'), cols(nowCard(app, currentBook(w)),
    card({ key: 'today', icon: 'fire', title: 'Today', sub: days ? `${days}-day reading streak` : 'Turn a page and it counts itself', tone: 'pink' }, h('div.side', pageRing(w, 128), h('div.grow.stack', h('small', 'Books finished'), h('b.big', `${booksThisYear(w)} of ${books}`), h('small', `Pages in ${year}`), h('b', yearPages.toLocaleString('en-GB')))), weekBars(w.today, (day) => dayFacts(w, day).pages, goal), field('Pages a day', goal, (n) => n && app.act.goal('pages', n), { type: 'number', min: 1, max: 500, whole: true }))),
  wide(card({ key: 'own', icon: 'library', title: 'My own books', sub: own.length ? plural(own.length, 'book') : 'Add as many as you like', tone: 'lilac' }, own.length > 0 && h('div.shelf', own.slice(0, 12).map((b) => shelfItem(app, b, b.from ? 'Read here' : PLACES[b.place] ?? 'My list', () => (b.from ? app.books.open(b) : app.open('library'))))), h('div.row', btn('Add a book', () => app.openSheet('book')), own.length > 0 && h('a.btn.q', { href: '#library' }, 'Open my library'))),
    card({ key: 'shelf', icon: 'reading', title: `My ${year} bookshelf`, sub: 'A classic for every month' }, h('div.shelf', classics(w).map((b) => shelfItem(app, b, monthName(b.month), () => app.books.open(b))))))];
}

export function bookSheet(app) {
  const track = (v) => { const pages = v.pages ? parseNumber(v.pages) : null; if (v.pages && !(Number.isInteger(pages) && pages > 0 && pages <= 50000)) { app.ui.fileProblem = 'Type the pages as a whole number.'; app.redraw(); return false; } if (v.link && !v.link.startsWith('https://')) { app.ui.fileProblem = 'A link should start with https://'; app.redraw(); return false; } app.ui.fileProblem = null; app.books.track({ ...v, pages }); app.closeSheet(); return true; };
  return [h('h3', 'Upload a book'), app.ui.reading ? h('p', { role: 'status' }, `Reading ${app.ui.reading}…`) : filePicker([icon('plus'), 'Choose a file'], app.books.upload, { cls: 'btn', accept: '.epub,.pdf,.txt,.md,application/epub+zip,application/pdf,text/plain' }), app.ui.fileProblem && h('p.bad', { role: 'alert' }, app.ui.fileProblem), h('small', 'EPUB, PDF or text. The file is read on your device, and its words are saved encrypted, without pictures. Copy-protected books can’t be opened, so track those below.'),
    h('h3', 'Or track a book you read elsewhere'), form(track, input('Title', 'title', { required: true }), input('Author', 'sub'), h('div.two', numberInput('Pages in the book', 'pages'), choice('I read it in', 'place', Object.entries(PLACES))), input('Link, if you have one', 'link', { type: 'url', placeholder: 'https://', maxlength: 500 }), submit('Add to my library'))];
}

const STATES = { book: ['Want to read', 'Reading', 'Finished'], film: ['Want to watch', 'Watching', 'Watched'] }, TABS = [['book', 'Books'], ['film', 'Films and series']];
function libraryCard(app, t) {
  const w = app.world(), b = t.tab === 'book' && bookById(w, t.shelf ?? t.id), state = stateOf(w, t), save = (change) => app.act.save('things', t.id, change);
  return card({ key: t.id, title: t.title, sub: t.sub, tone: state === 2 ? 'mint' : undefined, right: iconBtn('x', `Remove ${t.title}`, () => app.act.remove('things', t, 'Removed.')) }, h('div.row', STATES[t.tab].map((name, i) => chip(state === i, name, () => app.books.state(t, i)))),
    b && [bar(bookProgress(w, b).share), h('small', progressText(w, b)), h('div.row', readButton(app, b) && btn('Read here', () => { app.ui.nextBook = b.id; app.open('reading'); }), linkButton(b), state < 2 && chip(w.settings.readNow === b.id, w.settings.readNow === b.id ? 'My current book' : 'Make it my current book', () => app.act.settings({ readNow: w.settings.readNow === b.id ? null : b.id }))), typed(app, b)],
    !t.shelf && more(app, `about-${t.id}`, 'Details and photo', () => [photoBox(app, t.photo, (photo) => save({ photo }), 'Add a cover'), b && !t.blob && [field('Pages in the book', t.pages, (pages) => save({ pages }), { type: 'number', min: 1, max: 50000, whole: true }), picker('I read it in', t.place ?? 'paper', Object.entries(PLACES), (place) => save({ place }))]]), more(app, `note-${t.id}`, 'Notes', () => field('My notes', t.body, (body) => save({ body }), { rows: 4, maxlength: 30000 })));
}
export function libraryPage(app) {
  const w = app.world(), tab = app.ui.tab.library ?? 'book', list = thingsOn(w, 'library', tab), show = app.ui.tab.state ?? -1, shown = show < 0 ? list : list.filter((t) => stateOf(w, t) === show), free = classics(w).filter((b) => !list.some((t) => t.shelf === b.id));
  const only = (n) => () => { app.ui.tab.state = n; app.redraw(); }, add = ({ title, sub }) => { app.act.save('things', newId(), { page: 'library', tab, title, at: Date.now(), ...(sub ? { sub } : {}) }); };
  return [pageTop(app, 'Books and watchlist', 'Stories to live in', 'calm'), wide(tabChips(app, 'library', TABS), h('div.row', chip(show < 0, `All ${list.length}`, only(-1)), STATES[tab].map((name, i) => chip(show === i, name, only(i))))),
    h('div', { key: tab }, cols(card({ key: 'add', icon: 'plus', title: tab === 'book' ? 'Add a book' : 'Add a film or series', tone: 'pink' }, tab === 'book' ? [h('div.row', btn('Upload or track a book', () => app.openSheet('book'))), free.length > 0 && picker('Or pick from the bookshelf', '', [['', 'Choose…'], ...free.map((b) => [b.id, b.title])], (id) => { const b = free.find((x) => x.id === id); if (b) app.act.save('things', newId(), { page: 'library', tab, title: b.title, sub: b.author, shelf: b.id, at: Date.now() }); })] : form(add, input('Name', 'title', { required: true }), input('Note', 'sub'), submit('Add'))),
      tab === 'book' && card({ key: 'goal', icon: 'goals', title: 'My yearly goal', sub: `${booksThisYear(w)} of ${w.settings.books} books finished`, tone: 'butter' }, bar(booksThisYear(w) / w.settings.books), field('Books a year', w.settings.books, (books) => books && app.act.settings({ books }), { type: 'number', min: 1, max: 365, whole: true })),
      shown.map((t) => libraryCard(app, t)), !shown.length && card({ key: 'none', title: 'Nothing here yet' }, empty('What you add shows up here.'))))];
}
