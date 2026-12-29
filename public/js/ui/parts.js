import { icon } from '../art/icons.js';
import { parseNumber } from '../rules/numbers.js';
import { h } from './dom.js';
import { toast } from './moments.js';

// Small pieces every page uses.
export const btn = (label, onclick, { quiet = false, ...props } = {}) => h(quiet ? 'button.btn.q' : 'button.btn', { type: 'button', onclick, ...props }, label);
export const iconBtn = (name, label, onclick, props = {}) => h('button.ib', { type: 'button', ...props, onclick, 'aria-label': label }, icon(name));
export const tick = (on, label, onclick, sub) => h('button.tick', { type: 'button', 'aria-pressed': !!on, onclick }, h('b', icon('tick')), h('span', label, sub && h('small', sub)));
export const chip = (on, label, onclick) => h('button.chip', { type: 'button', 'aria-pressed': !!on, onclick }, label);
export const seg = (options, value, pick) => h('div.seg', { role: 'group' }, options.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': id === value, onclick: () => pick(id) }, label)));
export const toggle = (on, label, onclick) => h('button.switch', { type: 'button', role: 'switch', 'aria-checked': !!on, 'aria-label': label, onclick }, h('i'));

const part = (n) => Math.max(0, Math.min(1, n || 0));
export const percent = (n) => `${(part(n) * 100).toFixed(1)}%`;
export const bar = (n, colour) => h('div.bar', h('i', { style: { '--p': percent(n), ...(colour ? { '--c': colour } : {}) } }));
export const ring = (n, inner, { colour, size, live } = {}) => h('div.ring', { style: { ...(colour ? { '--c': colour } : {}), ...(size ? { '--size': `${size}px` } : {}) } },
  h('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, h('circle', { cx: 50, cy: 50, r: 43 }), h('circle', { class: part(n) ? 'fill' : 'fill none', cx: 50, cy: 50, r: 43, style: { '--off': (270.2 * (1 - part(n))).toFixed(1) } })), h('div', live ?? {}, inner));

// tone is one of pink, butter, mint, lilac, sky. page adds an arrow to that page.
export function card({ key, icon: name, title, sub, tone, page, right, class: more }, ...kids) {
  return h('section.card', { key, class: [tone, more].filter(Boolean).join(' '), 'aria-label': title },
    h('header', name && h('span.tile', icon(name)), h('div.grow', h('h2', title), sub && h('small', sub)), right, page && location.hash !== `#${page}` && h('a.ib', { href: `#${page}`, 'aria-label': `Open ${title}` }, icon('right'))), kids);
}
export const empty = (text) => h('p.soft', text);

// A box that saves when you leave it. An empty box removes the value.
export const picker = (label, value, options, save) => h('label', label, h('select', { value: String(value ?? ''), onchange: (e) => save(e.currentTarget.value) }, options.map(([id, text]) => h('option', { value: String(id) }, text))));

// Opens and closes. What is inside is only drawn, or fetched, once it is open.
export const more = (app, id, label, inside) => h('details', { key: `more-${id}`, open: !!app.ui.tab[`more-${id}`], ontoggle: (e) => { const now = e.currentTarget.open; if (!!app.ui.tab[`more-${id}`] !== now) { app.ui.tab[`more-${id}`] = now; app.redraw(); } } },
  h('summary', label), app.ui.tab[`more-${id}`] && h('div.stack', inside()));
// Five things to tap, for stars and energy.
export const rating = (name, value, pick, picture = 'star') => h('div.rating', { role: 'group', 'aria-label': name }, [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', 'aria-pressed': n <= (value ?? 0), 'aria-label': `${name}: ${n} of 5`, onclick: () => pick(n === value ? null : n) }, icon(picture))));
export const addRow = (done, label, button = 'Add', props = {}) => form(done, h('div.with-button', input(label, 'text', { required: true, ...props }), submit(button, { class: 'q' })));

export function field(label, value, save, { type = 'text', min = -Infinity, max = Infinity, whole = false, rows, ...props } = {}) {
  const onchange = (e) => {
    const box = e.currentTarget, typed = box.value.trim();
    if (type === 'number' && typed) {
      const n = parseNumber(typed), number = whole && n !== null ? Math.round(n) : n;
      if (number === null || number < min || number > max) { toast(number === null ? 'I couldn’t read that number.' : `That should be between ${min} and ${max}.`); return; }
      save(number);
    } else save(typed || null);
    box.classList.add('kept');
    setTimeout(() => box.classList.remove('kept'), 900);
  };
  const shared = { value: value === undefined || value === null ? '' : String(value), onchange, ...props };
  return h('label', label, rows ? h('textarea', { rows, maxlength: 8000, ...shared }) : h('input', { maxlength: 200, ...shared, type: type === 'number' ? 'text' : type, inputmode: type === 'number' ? 'decimal' : undefined }));
}

export const input = (label, name, props = {}) => h('label', label, h('input', { name, autocomplete: 'off', maxlength: 200, ...props }));
export const numberInput = (label, name, props = {}) => input(label, name, { inputmode: 'decimal', ...props });
export const choice = (label, name, options, value) => h('label', label, h('select', { name, value: value ?? options[0][0] }, options.map(([id, text]) => h('option', { value: id }, text))));

// done gets the typed values. The boxes are emptied unless it returns false.
export function form(done, ...kids) {
  const onsubmit = async (e) => {
    e.preventDefault();
    const el = e.currentTarget, values = Object.fromEntries([...new FormData(el)].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (await done(values, el) !== false) el.reset();
  };
  return h('form', { onsubmit, autocomplete: 'off' }, kids);
}
export const submit = (label, props = {}) => h('button.btn', { type: 'submit', ...props }, label);

export const filePicker = (label, pick, { cls = 'btn q', accept = 'image/*' } = {}) => h('label', { class: cls }, label, h('input.hidden-text', { type: 'file', accept, onchange: (e) => { const [file] = e.currentTarget.files; e.currentTarget.value = ''; if (file) pick(file); } }));
