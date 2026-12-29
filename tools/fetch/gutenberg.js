import { FetchProblem } from './download.js';

// The book itself, without Project Gutenberg's notices around it, as paragraphs on one line each.
// fixes are [wrong, right] pairs for known slips in one file; each must be there exactly once.
// stop is how the first paragraph after the story begins, such as an editor's note.
export function paragraphs(bytes, { fixes = [], stop } = {}) {
  let text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(bytes);
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (const [wrong, right] of fixes) {
    if (text.split(wrong).length !== 2) throw new FetchProblem(`A known slip was not found once: ${wrong.trim()}`);
    text = text.replace(wrong, () => right);
  }
  const start = /^\*\*\* ?START OF.*$/m.exec(text), end = /^\*\*\* ?END OF.*$/m.exec(text);
  if (!start || !end || end.index < start.index) throw new FetchProblem('The start or end of the book could not be found.');
  text = text.slice(start.index + start[0].length, end.index);
  text = text.replace(/\[(?:Illustration|Transcriber)(?:[^[\]]|\[[^[\]]*\])*\]/gi, '\n\n'); // captions may hold one more pair of brackets
  const paras = text.split(/\n\s*\n/).map((p) => p.replace(/(?<![\p{L}\d])_|_(?![\p{L}\d])/gu, '').replace(/\s+/g, ' ').trim()).filter((p) => /[\p{L}\d]/u.test(p) && !/^End of (?:the )?Project Gutenberg/i.test(p));
  if (!stop) return paras;
  const last = paras.findLastIndex((p) => p.startsWith(stop));
  if (last < 0) throw new FetchProblem(`The end of the story was not found: ${stop}`);
  return paras.slice(0, last);
}
