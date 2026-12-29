// Describes the page as plain objects, then changes only what differs. Typing, focus and
// animations carry on through a redraw. Text always becomes text nodes: there is no way
// here to turn a string into HTML, so saved words can never become code.
const SVG = 'http://www.w3.org/2000/svg';
const SAFE_LINK = /^(#|\/(?!\/)|https:\/\/|blob:)/;
const drawn = new WeakMap(); // element -> the description it was drawn from

const tidy = (kids) => kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== true && k !== '');

// h('button.btn.q', { onclick }, 'Save'). null, false and '' children are skipped.
export function h(what, props, ...kids) {
  const [tag, ...classes] = what.split('.');
  if (props === null || typeof props !== 'object' || Array.isArray(props) || props.tag) { kids.unshift(props); props = {}; }
  const cls = [...classes, props.class].filter(Boolean).join(' ');
  return { tag, props: cls ? { ...props, class: cls } : props, kids: tidy(kids) };
}

const isText = (v) => typeof v !== 'object';

function setProp(el, name, value, old) {
  if (name === 'key' || name === 'value' || name === 'live') return;
  if (name === 'style') {
    for (const k of Object.keys(old ?? {})) if (!(k in (value ?? {}))) el.style.removeProperty(k);
    for (const [k, v] of Object.entries(value ?? {})) if (old?.[k] !== v) el.style.setProperty(k, v);
  } else if (name.startsWith('on')) el[name] = value ?? null;
  else if (name === 'checked' || name === 'open') { if (value !== old) el[name] = !!value; }
  else if (value === null || value === undefined || value === false) el.removeAttribute(name);
  else if ((name === 'href' || name === 'src') && !SAFE_LINK.test(value)) el.removeAttribute(name);
  else el.setAttribute(name, value === true && !name.startsWith('aria-') ? '' : String(value));
}

function update(el, node, ns) {
  const old = drawn.get(el)?.props ?? {}, now = node.props;
  for (const name of Object.keys(old)) if (!(name in now)) setProp(el, name, null, old[name]);
  for (const name of Object.keys(now)) if (now[name] !== old[name]) setProp(el, name, now[name], old[name]);
  drawn.set(el, node);
  patch(el, node.kids, ns);
  // A saved value replaces what is in the box only when the saved value itself changed.
  if ('value' in now && now.value !== old.value) {
    const value = now.value ?? '';
    if ('defaultValue' in el) el.defaultValue = value; // what a form goes back to after it is sent
    el.value = value;
  }
  if (now.live) now.live(el, Date.now());
}

export function patch(parent, kids, ns = null) {
  const old = [...parent.childNodes], keyed = new Map(), loose = [];
  for (const el of old) { const key = drawn.get(el)?.props.key; if (key !== undefined) keyed.set(key, el); else loose.push(el); }
  const kept = new Set();
  let at = parent.firstChild;
  for (const node of tidy(kids)) {
    let el;
    if (isText(node)) {
      if (loose[0]?.nodeType === 3) { el = loose.shift(); if (el.nodeValue !== String(node)) el.nodeValue = String(node); } else el = document.createTextNode(String(node));
    } else {
      const space = node.tag === 'svg' ? SVG : ns, { key } = node.props;
      if (key !== undefined) { el = keyed.get(key); keyed.delete(key); } else {
        const i = loose.findIndex((e) => e.nodeType === 1 && e.localName === node.tag);
        // Anything skipped over is dropped, so the rest still lines up.
        if (i >= 0) el = loose.splice(0, i + 1).pop();
      }
      if (!el || el.localName !== node.tag) el = space ? document.createElementNS(space, node.tag) : document.createElement(node.tag);
      update(el, node, space);
    }
    kept.add(el);
    if (el === at) at = at.nextSibling; else parent.insertBefore(el, at);
    while (at && kept.has(at)) at = at.nextSibling;
  }
  for (const el of old) if (!kept.has(el)) el.remove();
}

// Runs the once-a-second parts: clocks and timers.
export function tickLive(root, now) {
  for (const el of root.querySelectorAll('[data-live]')) drawn.get(el)?.props.live?.(el, now);
}
