// Just enough of a browser page to draw screens in Node.
class Node {
  constructor(name, type) { this.localName = name; this.nodeType = type; this.childNodes = []; this.parentNode = null; this.attributes = {}; this.style = { setProperty: (k, v) => { this.style[k] = v; }, removeProperty: (k) => { delete this.style[k]; } }; }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(text) { this.childNodes = [document.createTextNode(text)]; }
  setAttribute(k, v) { this.attributes[k] = v; }
  removeAttribute(k) { delete this.attributes[k]; }
  insertBefore(el, before) { el.remove(); this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, el); el.parentNode = this; }
  append(...els) { els.forEach((el) => this.insertBefore(el, null)); }
  remove() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } }
  querySelectorAll() { return []; }
  showModal() { this.open = true; }
  close() { this.open = false; }
}
export const element = (name = 'div') => new Node(name, 1);
export const find = (el, test) => (el.nodeType === 1 && test(el) ? el : el.childNodes.map((c) => find(c, test)).find(Boolean));

const body = element('body');
Object.assign(globalThis, {
  innerWidth: 400, innerHeight: 800, addEventListener() {}, matchMedia: () => ({ matches: true }),
  document: { body, createElement: element, createElementNS: (_, name) => element(name), createTextNode: (text) => Object.assign(new Node('#text', 3), { nodeValue: String(text) }), querySelector: () => (globalThis.openSheet?.open ? globalThis.openSheet : null) },
});

// Messages stay on screen for seconds. Their timers must not keep a finished test open.
const later = globalThis.setTimeout;
globalThis.setTimeout = (work, ms, ...rest) => { const timer = later(work, ms, ...rest); if (ms > 1000) timer.unref(); return timer; };
