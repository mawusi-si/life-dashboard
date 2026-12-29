import { monthOf } from './dates.js';
import { bookOfMonth, booksFinished, progressOf } from './reading.js';
import { items, once } from './world.js';

export const PLACES = { paper: 'Paper copy', apple: 'Apple Books', kindle: 'Kindle', audio: 'Audiobook', other: 'Somewhere else' };
const isBook = (t) => t.page === 'library' && t.tab === 'book';

// Every book has the same shape, whether it came with the app or was added.
// from says where its text is: ['books', id] or ['blob', id], or nothing when it is only tracked.
const classic = (b) => ({ ...b, from: ['books', b.text] });
const own = (t) => ({ id: t.id, own: true, title: t.title, author: t.sub ?? '', pages: t.pages, colour: '#8A6FD6', photo: t.photo, place: t.place, link: t.link, from: t.blob ? ['blob', t.blob] : null, thing: t });
export const classics = (world) => world.shelf.map(classic);
export const ownBooks = (world) => once(world, 'ownBooks', () => items(world, 'things').filter((t) => isBook(t) && !t.shelf).sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).map(own));
export const bookById = (world, id) => classics(world).find((b) => b.id === id) ?? ownBooks(world).find((b) => b.id === id) ?? null;

export function bookProgress(world, book) {
  const p = progressOf(world, book.id), total = p.total ?? book.pages ?? 0, read = p.done && total ? total : p.read?.length ?? p.typed ?? 0;
  return { total, read, done: p.done ?? null, started: read > 0 || !!p.at, share: p.done ? 1 : total ? Math.min(1, read / total) : 0 };
}
// The book the person chose, or this month's classic.
export function currentBook(world) {
  const chosen = world.settings.readNow && bookById(world, world.settings.readNow);
  if (chosen && !bookProgress(world, chosen).done) return chosen;
  const month = bookOfMonth(world, monthOf(world.today));
  return month && classic(month);
}
// 0 want, 1 now, 2 finished. Reading a book moves it along by itself.
export function stateOf(world, thing) {
  const book = isBook(thing) && bookById(world, thing.shelf ?? thing.id);
  if (!book) return thing.state ?? 0;
  const { done, started } = bookProgress(world, book);
  return done ? 2 : Math.max(started ? 1 : 0, Math.min(1, thing.state ?? 0));
}
export const booksThisYear = (world) => booksFinished(world, world.today.slice(0, 4));
