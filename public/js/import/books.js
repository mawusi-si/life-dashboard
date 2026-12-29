import { attribute, decodeEntities, pageText, tokens } from './markup.js';
import { readPdf } from './pdf.js';
import { ImportProblem } from './problem.js';
import { openZip } from './zip.js';

const MAX_FILE = 80 * 1024 * 1024, MAX_BOOK = 14 * 1024 * 1024, MAX_CHAPTERS = 3000, MAX_PARA = 200_000;
const clip = (text) => text.replace(/\s+/g, ' ').trim().slice(0, 500);

// The shape the server stores. Everything is plain text and within its limits.
function finish(title, author, chapters) {
  const kept = chapters.filter((c) => c.paras.length).map((c) => ({
    title: clip(c.title), paras: c.paras.flatMap((p) => (p.length <= MAX_PARA ? [p] : p.match(new RegExp(`[^]{1,${MAX_PARA}}`, 'g')))),
  }));
  if (!kept.length) throw new ImportProblem('No text was found in this file. It may be made of pictures.');
  const book = { title: clip(title) || 'Untitled book', author: clip(author), chapters: kept };
  if (kept.length > MAX_CHAPTERS || new TextEncoder().encode(JSON.stringify(book)).length > MAX_BOOK) throw new ImportProblem('This book is too big to save.');
  return book;
}

function resolvePath(base, href) {
  const parts = base.split('/').slice(0, -1);
  let path = href.split('#')[0];
  try { path = decodeURIComponent(path); } catch { /* keep it as written */ }
  for (const p of path.split('/')) { if (p === '..') parts.pop(); else if (p && p !== '.') parts.push(p); }
  return parts.join('/');
}

// Locked fonts are common and harmless. Locked pages mean the shop's copy protection is on.
const FONT_LOCKS = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC'];
const isProtected = (xml) => [...tokens(xml)].some((t) => t.tag === 'encryptionmethod' && !t.close && !FONT_LOCKS.includes(attribute(t.attrs, 'Algorithm')));

export async function readEpub(blob) {
  const zip = await openZip(blob);
  const locks = await zip.readText('META-INF/encryption.xml');
  if (locks && isProtected(locks)) throw new ImportProblem('This book has copy protection, so it cannot be opened here. You can still track it by page number.');
  const container = await zip.readText('META-INF/container.xml');
  const root = container && [...tokens(container)].find((t) => t.tag === 'rootfile' && !t.close);
  const packagePath = root && attribute(root.attrs, 'full-path'), opf = packagePath && await zip.readText(packagePath);
  if (!opf) throw new ImportProblem('This does not look like an EPUB book.');

  const files = new Map(), order = [], meta = { title: '', creator: '' };
  let field = '';
  for (const t of tokens(opf)) {
    if (t.tag === undefined) { if (field) meta[field] += decodeEntities(t.text); continue; }
    field = !t.close && Object.hasOwn(meta, t.tag) && !meta[t.tag] ? t.tag : '';
    if (t.close) continue;
    if (t.tag === 'item' && !/\bnav\b/.test(attribute(t.attrs, 'properties'))) files.set(attribute(t.attrs, 'id'), attribute(t.attrs, 'href'));
    if (t.tag === 'itemref' && attribute(t.attrs, 'linear') !== 'no') order.push(attribute(t.attrs, 'idref'));
  }
  const chapters = [];
  for (const id of order.slice(0, MAX_CHAPTERS)) {
    const source = files.has(id) && await zip.readText(resolvePath(packagePath, files.get(id)));
    if (source) chapters.push(pageText(source));
  }
  return finish(meta.title, meta.creator, chapters.map((c, i) => ({ ...c, title: c.title || `Part ${i + 1}` })));
}

const HEADING = /^(?:(?:chapter|part|book|letter|stave)\s+(?:[ivxlcdm]+|\d+|[a-z]+)\b.{0,80}|prologue|epilogue|introduction|preface)[.:]?$/i;

function splitChapters(paras) {
  const chapters = [{ title: 'Beginning', paras: [] }];
  for (const p of paras) if (HEADING.test(p)) chapters.push({ title: p, paras: [] }); else chapters.at(-1).paras.push(p);
  return chapters;
}

function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export function readPlainText(bytes, name = '') {
  let text = decodeText(bytes).replace(/\r\n?/g, '\n');
  if (text.includes('\0')) throw new ImportProblem('This is not a text file.');
  const title = /^Title:\s*(.+)$/m.exec(text.slice(0, 5000))?.[1] ?? name.replace(/\.\w+$/, ''), author = /^Author:\s*(.+)$/m.exec(text.slice(0, 5000))?.[1] ?? '';
  // Project Gutenberg wraps books in its own notices.
  const start = /^\*\*\* ?START OF.*$/m.exec(text), end = /^\*\*\* ?END OF.*$/m.exec(text);
  if (start) text = text.slice(start.index + start[0].length, end?.index > start.index ? end.index : undefined);
  const paras = text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return finish(title, author, splitChapters(paras));
}

// For the PDF reader: pages of text lines become paragraphs again.
export function linesToBook(pages, { title = '', author = '' } = {}) {
  const edges = new Map();
  for (const lines of pages) for (const l of new Set([lines[0], lines.at(-1)])) if (l) edges.set(l.trim(), (edges.get(l.trim()) ?? 0) + 1);
  const repeats = (l) => /^\d{1,4}$/.test(l) || (pages.length >= 6 && edges.get(l) > pages.length / 4); // page numbers, running titles
  const paras = [];
  let now = '';
  const flush = () => { if (now) paras.push(now); now = ''; };
  for (const lines of pages) {
    const long = Math.max(...lines.map((l) => l.length), 0) * 0.75;
    lines.forEach((raw, i) => {
      const line = raw.trim(), atEdge = i === 0 || i === lines.length - 1;
      if (!line) return flush();
      if (atEdge && repeats(line)) return undefined;
      if (HEADING.test(line)) { flush(); paras.push(line); return undefined; }
      now = /\p{L}-$/u.test(now) && /^\p{Ll}/u.test(line) ? now.slice(0, -1) + line : now ? `${now} ${line}` : line;
      if (line.length < long && /[.!?”"’]$/.test(line)) flush();
      return undefined;
    });
  }
  flush();
  return finish(title, author, splitChapters(paras));
}

export async function readBookFile(file, openPdf) {
  if (file.size > MAX_FILE) throw new ImportProblem('This file is too big to open.');
  const name = file.name ?? '', head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4b) return readEpub(file);
  if (/\.(txt|text|md)$/i.test(name) || file.type === 'text/plain') return readPlainText(new Uint8Array(await file.arrayBuffer()), name);
  if (head[0] === 0x25 && head[1] === 0x50) {
    const { pages, title, author } = await readPdf(new Uint8Array(await file.arrayBuffer()), openPdf);
    return linesToBook(pages, { title: title || name.replace(/\.\w+$/, ''), author });
  }
  throw new ImportProblem('Choose an EPUB, PDF or text file.');
}
