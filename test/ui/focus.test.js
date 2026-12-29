import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { keepFocus } from '../../public/js/ui/focus.js';

const body = { name: 'body' };
let page;
function thing(name, parentElement, usable = true) {
  return { name, parentElement, isConnected: true, attributes: {}, matches: () => usable, querySelector: () => null, setAttribute(k, v) { this.attributes[k] = v; }, focus() { page.activeElement = this; } };
}
beforeEach(() => { page = { body, activeElement: body }; globalThis.document = page; });

test('focus stays on something that a redraw moved', () => {
  const card = thing('card', body, false), button = thing('button', card);
  page.activeElement = button;
  keepFocus(() => { page.activeElement = body; });
  assert.equal(page.activeElement, button);
});

test('focus goes to the nearest thing left when its button is removed', () => {
  const card = thing('card', body, false), row = thing('row', card, false), button = thing('button', row), other = thing('other', card);
  card.querySelector = () => other;
  page.activeElement = button;
  keepFocus(() => { row.isConnected = button.isConnected = false; page.activeElement = body; });
  assert.equal(page.activeElement, other);
});

test('focus is left alone when nothing was focused, or something else took it on purpose', () => {
  keepFocus(() => {});
  assert.equal(page.activeElement, body);
  const card = thing('card', body, false), button = thing('button', card), sheet = thing('sheet', body);
  page.activeElement = button;
  keepFocus(() => { page.activeElement = sheet; });
  assert.equal(page.activeElement, sheet);
});
