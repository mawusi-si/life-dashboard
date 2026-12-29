import { FetchProblem } from './download.js';

const ROMAN = { i: 1, v: 5, x: 10, l: 50, c: 100 };
const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function numberOf(word) {
  const w = word.toLowerCase();
  if (/^\d+$/.test(w)) return Number(w);
  if (WORDS.includes(w)) return WORDS.indexOf(w) + 1;
  const [ten, one] = w.split('-');
  if (TENS.includes(ten)) return (TENS.indexOf(ten) + 2) * 10 + (one ? (WORDS.indexOf(one) + 1 || NaN) : 0) || 0;
  if (!/^[ivxlc]+$/.test(w)) return 0;
  return [...w].reduce((sum, c, i) => sum + (ROMAN[c] < (ROMAN[w[i + 1]] ?? 0) ? -ROMAN[c] : ROMAN[c]), 0);
}
const HEADING = /^(?:(?:chapter|stave)\s+((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-[a-z]+|[a-z]+|\d+)|([ivxlc]+|\d+))(?:[.:]\s*|\s*[—–-]+\s*|\s+|$)(.*)$/i, LONGEST_TITLE = 100;

// Cuts a book at its numbered headings. Contents pages repeat the headings, so of each number the
// last run that counts 1, 2, 3 … up to the known total and has text in every chapter is used.
// A run says "chapter" every time or never, so that a sentence such as "I looked up." is not taken for number one.
export function splitBook(paras, count) {
  const heads = paras.flatMap((p, at) => { const m = p.length <= LONGEST_TITLE + 20 && HEADING.exec(p); const n = m && numberOf(m[1] ?? m[2]); return n && (m[1] || !/^\p{Ll}/u.test(m[3])) ? [{ at, n, title: m[3].trim(), word: Boolean(m[1]) }] : []; });
  for (const first of heads.filter((x) => x.n === 1).reverse()) {
    const run = [first];
    for (const x of heads) if (x.at > run.at(-1).at && x.n === run.length + 1 && x.word === first.word) run.push(x);
    if (run.length !== count) continue;
    const bodies = run.map((x, i) => paras.slice(x.at + 1, run[i + 1]?.at));
    const looksLikeTitle = (p) => p.length <= LONGEST_TITLE && !/[,;”"]$/.test(p) && (p === p.toUpperCase() || !/[.!?]$/.test(p));
    // A short first line in quotation marks may be speech. It is a title only where nearly all chapters have one.
    const mostHaveTitles = run.filter((x, i) => !x.title && looksLikeTitle(bodies[i][0] ?? '')).length > run.length * 0.8;
    const chapters = run.map((x, i) => {
      let body = bodies[i], title = x.title;
      if (!title && body.length > 1 && (looksLikeTitle(body[0]) || (mostHaveTitles && body[0].length <= LONGEST_TITLE))) [title, ...body] = body;
      return { title: title ? `${x.n}. ${title.replace(/(?<!\.\p{L})\.$/u, '')}` : `Chapter ${x.n}`, paras: body.filter((p) => !/^(?:the end|finis|(?:part|volume|book) (?:[ivx]+|\w+)\b.{0,60})\.?$/i.test(p)) };
    });
    if (chapters.every((c) => c.paras.join(' ').split(' ').length >= 300)) return chapters;
  }
  throw new FetchProblem(`The ${count} chapters could not be found.`);
}
