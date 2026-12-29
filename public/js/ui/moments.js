import { h, patch } from './dom.js';

// Short messages and celebrations.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// An open sheet covers the page, so messages have to go inside it to be seen.
const host = () => document.querySelector('dialog[open]') ?? document.body;
let last = { x: innerWidth / 2, y: innerHeight / 2 }, message = null, hide = 0;

addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; }, true);
addEventListener('keydown', () => { const r = document.activeElement?.getBoundingClientRect(); if (r?.width) last = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, true);

function place(cls, props, ...kids) {
  const el = document.createElement('div');
  el.className = cls;
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  patch(el, kids);
  host().append(el);
  return el;
}

let undoing = null;
// Ctrl or Cmd + Z does the same as the Undo button, while that button is showing.
export function undoLast() {
  if (!undoing || !message?.isConnected) return false;
  const run = undoing;
  undoing = null; message.remove(); run();
  return true;
}

export function toast(text, undo) {
  undoing = undo ?? null;
  message?.remove();
  clearTimeout(hide);
  message = place('toast', { role: 'status' }, text, undo && h('button', { type: 'button', onclick: undoLast }, 'Undo'));
  hide = setTimeout(() => message.remove(), undo ? 10_000 : 5000);
}

export function xpPop(amount) {
  if (calm()) return;
  const el = place('xp', { 'aria-hidden': 'true' }, `+${amount} XP`);
  el.style.left = `${Math.max(40, Math.min(innerWidth - 40, last.x))}px`;
  el.style.top = `${Math.max(100, last.y - 20)}px`;
  setTimeout(() => el.remove(), 1200);
}

const CONFETTI = ['#FF7FA8', '#FFD23F', '#8FD9C0', '#A9CFFF', '#C9B8F5'];
export function party(text, picture) {
  if (calm()) { toast(text); return; }
  const bits = Array.from({ length: 46 }, (_, i) => h('i', { style: { '--x': `${Math.random() * 100}%`, '--c': CONFETTI[i % 5], '--wait': `${(Math.random() * 0.7).toFixed(2)}s`, '--turn': `${Math.round(Math.random() * 700)}deg` } }));
  const el = place('party', { role: 'status' }, ...bits, h('p', picture, h('b', text)));
  setTimeout(() => el.remove(), 3800);
}
