import { addDays, dayInMonth, daysBetween, monthOf } from './dates.js';
import { all, once } from './world.js';

export const WORDS_PER_PAGE = 250;
const wordsIn = (text) => text.split(/\s+/).filter(Boolean);

// Cuts a book into pages of about 250 words. A chapter always starts on a new page.
// Paragraphs stay whole when they fit. Very long ones are split between words.
export function paginate(chapters) {
  const pages = [];
  chapters.forEach((chapter, index) => {
    let page = null;
    const open = () => { page = { chapter: index, first: !page, paras: [], words: 0 }; pages.push(page); };
    open();
    for (const para of chapter.paras) {
      const words = wordsIn(para);
      if (page.words && page.words + words.length > WORDS_PER_PAGE * 1.2) open();
      for (let i = 0; i < words.length;) {
        const left = words.length - i, take = left <= WORDS_PER_PAGE * 1.2 ? left : WORDS_PER_PAGE;
        page.paras.push(take === words.length ? para.trim() : words.slice(i, i + take).join(' '));
        page.words += take;
        i += take;
        if (i < words.length) open();
      }
    }
  });
  return pages;
}

const EMPTY = Object.freeze({});
export const progressOf = (world, id) => all(world, 'reading')[id] ?? EMPTY;

// Turning a page. A page counts towards the day's goal only the first time it is read.
export function readPage(progress, page, total, today) {
  const read = new Set(progress.read), isNew = !read.has(page);
  read.add(page);
  const finished = read.size >= total;
  return { counted: isNew ? 1 : 0, progress: { ...progress, at: page, total, read: [...read].sort((a, b) => a - b), ...(finished && !progress.done ? { done: today } : {}) } };
}

// A paper or audio book, where the person types the page they reached.
export function typePage(progress, page, total, today) {
  const at = Math.max(0, total ? Math.min(page, total) : page);
  const next = { ...progress, at, typed: Math.max(at, progress.typed ?? 0), ...(total ? { total } : {}) };
  if (total && at >= total) next.done = progress.done ?? today;
  return { counted: Math.max(0, at - (progress.typed ?? 0)), progress: next };
}

export const bookOfMonth = (world, month = monthOf(world.today)) => world.shelf.find((b) => b.month === month) ?? null;

// Pages a day needed to finish by the end of the month. today is included.
export const monthPace = (world) => once(world, 'monthPace', () => {
  const book = bookOfMonth(world);
  if (!book) return null;
  const p = progressOf(world, book.id), total = p.total ?? book.pages ?? 0, read = p.read?.length ?? p.typed ?? 0;
  const left = p.done ? 0 : Math.max(0, total - read), end = dayInMonth(monthOf(world.today), 31);
  const days = daysBetween(world.today, addDays(end, 1));
  return { book, total, read, left, days, perDay: Math.ceil(left / days) };
});

export const booksFinished = (world, year) => Object.values(all(world, 'reading')).filter((p) => p.done?.startsWith(`${year}-`)).length;
