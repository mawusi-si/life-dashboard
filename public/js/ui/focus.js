const USABLE = 'button:not([disabled]), a[href], input:not([disabled]), select, textarea, summary';

function put(el) {
  if (!el.matches(USABLE)) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}

// People using a keyboard or screen reader must not be thrown back to the top of the page when
// a redraw moves or removes the thing they were on. Focus stays there, or goes to what is nearest.
export function keepFocus(redraw) {
  const was = document.activeElement, around = [];
  for (let el = was?.parentElement; el && el !== document.body; el = el.parentElement) around.push(el);
  redraw();
  if (!was || !around.length || document.activeElement === was) return;
  if (document.activeElement && document.activeElement !== document.body) return; // something else took it on purpose
  if (was.isConnected) { put(was); return; }
  const near = around.find((el) => el.isConnected);
  if (near) put(near.querySelector(USABLE) ?? near);
}

// After opening another page, reading and tabbing start at its title.
export function focusTitle(main) {
  const title = main.querySelector('h1');
  if (title) put(title);
}
