// Pulls plain text out of book pages. The page is never handed to the browser as HTML,
// so scripts, images and links inside a book can do nothing.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ouml: 'ö', uuml: 'ü', auml: 'ä', pound: '£', copy: '©', shy: '' };

export function decodeEntities(text) {
  return text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (all, hex, dec, name) => {
    if (name) return Object.hasOwn(NAMED, name) ? NAMED[name] : all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '';
  });
}

// Yields { text } and { tag, close, attrs } in order.
export function* tokens(source) {
  let i = 0;
  while (i < source.length) {
    const open = source.indexOf('<', i);
    if (open < 0) { yield { text: source.slice(i) }; return; }
    if (open > i) yield { text: source.slice(i, open) };
    if (source.startsWith('<!--', open)) { const e = source.indexOf('-->', open + 4); i = e < 0 ? source.length : e + 3; continue; }
    if (source.startsWith('<![CDATA[', open)) { const e = source.indexOf(']]>', open); yield { text: source.slice(open + 9, e < 0 ? undefined : e), raw: true }; i = e < 0 ? source.length : e + 3; continue; }
    // A lone < is just text, as in 1 < 2.
    if (!/[a-z/!?]/i.test(source[open + 1] ?? '')) { yield { text: '<' }; i = open + 1; continue; }
    let end = open + 1, quote = '';
    for (; end < source.length; end++) {
      const c = source[end];
      if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c; else if (c === '>') break;
    }
    const inside = source.slice(open + 1, end), name = /^\/?\s*([\w:.-]+)/.exec(inside)?.[1];
    if (name) yield { tag: name.toLowerCase().replace(/^.*:/, ''), close: inside[0] === '/', attrs: inside };
    i = end + 1;
  }
}

export function attribute(attrs, name) {
  const found = new RegExp(`(?:^|\\s)(?:[\\w-]+:)?${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs);
  return found ? decodeEntities(found[1] ?? found[2]) : '';
}

const SKIP = new Set(['script', 'style', 'head', 'svg', 'math']);
const BLOCK = new Set(['p', 'div', 'br', 'li', 'ul', 'ol', 'tr', 'table', 'section', 'article', 'blockquote', 'hr', 'pre', 'dt', 'dd', 'figcaption', 'body', 'header', 'footer', 'aside', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

// { title, paras }: the first heading and every paragraph as plain text.
export function pageText(source) {
  const paras = [];
  let title = '', now = '', skip = '', heading = false;
  const flush = () => {
    const text = now.replace(/\s+/g, ' ').trim();
    now = '';
    if (!text) return;
    if (heading && !title) title = text; else paras.push(text);
  };
  for (const t of tokens(source)) {
    if (t.tag === undefined) { if (!skip) now += t.raw ? t.text : decodeEntities(t.text); continue; }
    if (skip) { if (t.close && t.tag === skip) skip = ''; continue; }
    if (SKIP.has(t.tag)) { if (!t.close && !t.attrs.endsWith('/')) skip = t.tag; continue; }
    if (!BLOCK.has(t.tag)) continue;
    flush();
    if (/^h[1-3]$/.test(t.tag)) heading = !t.close;
  }
  flush();
  return { title, paras };
}
