import { FetchProblem } from './download.js';

const MARK = /(\d{1,3}):(\d{1,3})\s+/g, LONGEST_HEADING = 140, SENTENCE_END = /[.?!]$/;

// The King James text marks each verse as "chapter:verse". The marks must come in exact order,
// so a missing, doubled or misread verse stops the work instead of slipping through.
// The file breaks some verses in two with an empty line. Words without a mark therefore go on with the
// verse before them, except for the book titles, which stand right before a 1:1 and end without a full stop.
export function readBible(paras, books) {
  const bible = [];
  let chapter = 0, verse = 0, waiting = [];
  const goOn = (words) => {
    if (!bible.length) throw new FetchProblem(`Text outside any verse: ${words.slice(0, 80)}`);
    const verses = bible.at(-1).at(-1);
    verses.push(`${verses.pop()} ${words}`.trim());
  };
  for (const para of paras) {
    const marks = [...para.matchAll(MARK)], before = para.slice(0, marks[0]?.index).trim();
    if (before) waiting.push(before);
    if (!marks.length) continue;
    const newBook = Number(marks[0][1]) === 1 && Number(marks[0][2]) === 1;
    if (newBook && before) throw new FetchProblem(`Words before a verse mark: ${para.slice(0, 80)}`);
    while (waiting.length && (!newBook || (bible.length && SENTENCE_END.test(waiting[0])))) goOn(waiting.shift());
    if (bible.length && waiting.some((w) => w.length > LONGEST_HEADING)) throw new FetchProblem(`Text outside any verse: ${waiting.join(' ').slice(0, 80)}`);
    waiting = [];
    marks.forEach((m, i) => {
      const c = Number(m[1]), v = Number(m[2]);
      if (c === 1 && v === 1) bible.push([]); else if (!(c === chapter && v === verse + 1) && !(c === chapter + 1 && v === 1)) throw new FetchProblem(`After ${books[bible.length - 1]?.name} ${chapter}:${verse} came ${c}:${v}.`);
      [chapter, verse] = [c, v];
      if (v === 1) bible.at(-1).push([]);
      bible.at(-1).at(-1).push(para.slice(m.index + m[0].length, marks[i + 1]?.index).trim());
    });
  }
  waiting.forEach(goOn);
  return bible;
}

export function checkBible(bible, books, verses) {
  if (bible.length !== books.length) throw new FetchProblem(`Found ${bible.length} books of the Bible instead of ${books.length}.`);
  books.forEach((b, i) => { if (bible[i].length !== b.chapters) throw new FetchProblem(`${b.name} has ${bible[i].length} chapters instead of ${b.chapters}.`); });
  const all = bible.flat(2);
  if (all.length !== verses || all.some((v) => !v)) throw new FetchProblem(`Found ${all.length} verses instead of ${verses}.`);
}
