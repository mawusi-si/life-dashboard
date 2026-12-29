import { ImportProblem } from './problem.js';

const READER = '/vendor/pdfjs/pdf.min.mjs', WORKER = '/vendor/pdfjs/pdf.worker.min.mjs';
const MAX_PAGES = 3000, PAGE_MS = 30_000;

// Mozilla's PDF reader is big, so it is only fetched when someone opens a PDF. It runs in a worker,
// away from the page. The page's rules allow no other script address than this one.
let policy;
async function openReader() {
  let reader;
  try { reader = await import(READER); } catch { throw new ImportProblem('PDF books can’t be opened here right now. Choose an EPUB or text file, or track this one by its pages.'); }
  policy ??= globalThis.trustedTypes ? trustedTypes.createPolicy('dashboard', { createScriptURL: (url) => { if (url !== WORKER) throw new TypeError('Not allowed'); return url; } }) : { createScriptURL: (url) => url };
  const port = new Worker(policy.createScriptURL(WORKER), { type: 'module' });
  return { reader, worker: new reader.PDFWorker({ port }), stop: () => port.terminate() };
}

// Pieces of text come with their place on the page. A new height is a new line, a big gap a blank one.
export function linesOf(items) {
  const lines = [];
  let line = '', y = null, height = 0;
  const flush = () => { if (line.trim()) lines.push(line.trim()); line = ''; };
  for (const { str, hasEOL, transform, height: size } of items) {
    if (typeof str !== 'string') continue; // a mark, not text
    if (str.trim()) {
      const now = transform[5], gap = y === null ? 0 : Math.abs(y - now);
      if (gap > (height || size) * 0.6) { flush(); if (gap > (height || size) * 2) lines.push(''); }
      [y, height] = [now, size];
    }
    line += str;
    if (hasEOL) flush();
  }
  flush();
  return lines;
}

const inTime = (work) => { let timer; return Promise.race([work, new Promise((_, reject) => { timer = setTimeout(() => reject(new ImportProblem('This PDF takes too long to read.')), PAGE_MS); })]).finally(() => clearTimeout(timer)); };

// Gives the lines of every page. open is replaced in tests.
export async function readPdf(bytes, open = openReader) {
  const { reader, worker, stop } = await open();
  try {
    const pdf = await inTime(reader.getDocument({ data: bytes, worker, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise);
    if (pdf.numPages > MAX_PAGES) throw new ImportProblem('This PDF has too many pages.');
    const { info } = await inTime(pdf.getMetadata()).catch(() => ({ info: {} })), pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await inTime(pdf.getPage(n));
      pages.push(linesOf((await inTime(page.getTextContent())).items));
      page.cleanup();
    }
    const word = (v) => (typeof v === 'string' ? v : '');
    return { pages, title: word(info?.Title), author: word(info?.Author) };
  } catch (e) {
    if (e instanceof ImportProblem) throw e;
    throw new ImportProblem(e?.name === 'PasswordException' ? 'This PDF is locked with a password, so it can’t be opened here. You can still track it by its pages.' : 'This PDF is damaged and couldn’t be read.');
  } finally { stop(); }
}
