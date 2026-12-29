import { ImportProblem } from '../import/problem.js';
import { readBookFile } from '../import/books.js';
import { paginate, readPage, typePage } from '../rules/reading.js';
import { all } from '../rules/world.js';
import { newId } from './index.js';
import { party, toast } from '../ui/moments.js';

// What the reading and book pages can do.
export function bookActions(app, act) {
  const addPages = (count) => { if (count) app.store.edit('days', app.world().today, (d) => ({ ...d, pages: Math.min(2000, (d?.pages ?? 0) + count) })); };
  // step is given the saved progress and returns the new one, with the pages it earned.
  function progress(book, step) {
    let counted = 0, finished = false;
    act.reward(() => {
      app.store.edit('reading', book.id, (p) => { const next = step(p ?? {}); counted = next.counted; finished = !!next.progress.done && !p?.done; return next.progress; });
      addPages(counted);
    });
    if (finished) party(`You finished ${book.title}.`);
    return counted;
  }
  const books = {
    turn(book, page, total) {
      progress(book, (p) => { const next = readPage(p, page, total, app.world().today); return { ...next, progress: { ...next.progress, at: Math.min(total, page + 1) } }; });
      if (page < total) books.goTo(page + 1); else books.close();
    },
    goTo(page) { Object.assign(app.ui, { page, all: false }); app.redraw(); scrollTo(0, 0); },
    open(book) { Object.assign(app.ui, { book: book.id, page: null, all: false }); app.redraw(); scrollTo(0, 0); },
    close() { app.ui.book = null; app.redraw(); scrollTo(0, 0); },
    // Pages from a paper or audio copy: how many more were read.
    typed(book, count) {
      if (!Number.isInteger(count) || count < 1 || count > 2000) { toast('Type a whole number of pages.'); return false; }
      progress(book, (p) => { const total = p.total ?? book.pages ?? 0; if (!p.read) return typePage(p, (p.typed ?? 0) + count, total, app.world().today); return { counted: count, progress: p }; });
      toast(`${count} ${count === 1 ? 'page' : 'pages'} added to today.`);
      return true;
    },
    state(thing, state) {
      const { today } = app.world();
      act.reward(() => {
        app.store.change('things', thing.id, { state });
        if (thing.tab !== 'book') return;
        const id = thing.shelf ?? thing.id, done = all(app.world(), 'reading')[id]?.done;
        if ((state === 2) !== !!done) app.store.change('reading', id, { done: state === 2 ? today : null });
      });
    },
    track: ({ title, sub, pages, place, link }) => act.save('things', newId(), { page: 'library', tab: 'book', title, at: Date.now(), ...(sub ? { sub } : {}), ...(pages ? { pages } : {}), ...(place ? { place } : {}), ...(link ? { link } : {}) }),
    async upload(file) {
      app.ui.reading = file.name; app.ui.fileProblem = null; app.redraw();
      try {
        const book = await readBookFile(file), { id: blob } = await app.addText(book), id = newId();
        act.save('things', id, { page: 'library', tab: 'book', title: (book.title || file.name.replace(/\.[^.]+$/, '')).slice(0, 500), at: Date.now(), blob, pages: paginate(book.chapters).length, ...(book.author ? { sub: book.author.slice(0, 500) } : {}) });
        app.closeSheet(); toast('Your book is ready to read.');
      } catch (e) { app.ui.fileProblem = e instanceof ImportProblem || e.status ? e.message : 'This file couldn’t be opened as a book.'; }
      app.ui.reading = null; app.redraw();
    },
  };
  return books;
}
