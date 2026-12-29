import { icon } from '../art/icons.js';
import { FIRST_SHOWN, shownWidgets, widgetOrder } from '../home/widgets.js';
import { ALWAYS_ON, GROUPS } from '../frame/nav.js';
import { h } from '../ui/dom.js';
import { btn, card, iconBtn, seg, toggle } from '../ui/parts.js';
import { pageTop } from './shared.js';

// Hidden cards keep their place at the end of the saved order.
function saveOrder(app, ids) {
  const rest = widgetOrder(app.world().settings).map((w) => w.id).filter((id) => !ids.includes(id));
  app.act.settings({ order: [...ids, ...rest] });
}

function startDrag(app, id) {
  return (e) => {
    if (e.button) return;
    e.preventDefault();
    const { ui } = app, ids = shownWidgets(app.world().settings).map((w) => w.id);
    ui.drag = { id, ids };
    const move = (m) => {
      const rows = [...document.querySelectorAll('.order li')], from = ui.drag.ids.indexOf(id), to = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return m.clientY >= b.top && m.clientY < b.bottom; });
      if (m.clientY < 90) scrollBy(0, -12); else if (m.clientY > innerHeight - 140) scrollBy(0, 12);
      if (to < 0 || to === from) return;
      const next = ui.drag.ids.filter((x) => x !== id);
      next.splice(to, 0, id);
      ui.drag = { id, ids: next };
      app.redraw();
    };
    const end = (m) => {
      ['pointermove', 'pointerup', 'pointercancel'].forEach((name, i) => removeEventListener(name, i ? end : move));
      const { ids: result } = ui.drag;
      ui.drag = null;
      if (m.type === 'pointerup' && result.join() !== ids.join()) saveOrder(app, result);
      app.redraw();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    app.redraw();
  };
}

function homeTab(app) {
  const { settings } = app.world(), { drag } = app.ui, shown = shownWidgets(settings), byId = new Map(shown.map((w) => [w.id, w])), list = drag ? drag.ids.map((id) => byId.get(id)) : shown, hidden = widgetOrder(settings).filter((w) => settings.hide?.[w.id]);
  const step = (i, by) => () => { const ids = list.map((w) => w.id); [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; saveOrder(app, ids); }, gap = h('span.ib');
  return [h('div.wrap', h('div.cols.one', card({ icon: 'home', title: 'On my Home', sub: `Drag the dots or tap an arrow to move a card. Tap × to take it off. The first ${FIRST_SHOWN} show straight away.` }, list.length ? h('ul.list.order', list.map((w, i) => h('li', { key: w.id, class: drag?.id === w.id && 'dragged' }, h('span.grip', { 'aria-hidden': 'true', onpointerdown: startDrag(app, w.id) }, icon('grip')), icon(w.icon), h('b.grow', w.name),
    i > 0 ? iconBtn('up', `Move ${w.name} up`, step(i, -1), { key: 'up' }) : gap, i < list.length - 1 ? iconBtn('down', `Move ${w.name} down`, step(i, 1), { key: 'down' }) : gap, iconBtn('x', `Take ${w.name} off Home`, () => app.act.settings({ hide: { [w.id]: true } }, { undo: `${w.name} is off your Home.` }))))) : h('p.soft', 'Home is empty. Add something back below.')),
  card({ icon: 'plus', title: 'Add to my Home', sub: hidden.length ? 'Tap one to put it back' : 'Everything is on your Home' }, hidden.length > 0 && h('div.links', hidden.map((w) => h('button', { type: 'button', key: w.id, onclick: () => app.act.settings({ hide: { [w.id]: null } }) }, icon(w.icon), w.name)))))),
  h('div.wrap.row', btn([icon('photo'), 'Change picture'], () => app.openSheet('hero'), { quiet: true }), btn([icon('undo'), 'Back to the usual order'], () => app.act.settings({ order: null, hide: null }, { undo: 'Home is back to the usual order.' }), { quiet: true }))];
}

function tabsTab(app) {
  const { off = {}, sections = {} } = app.world().settings, mine = Object.entries(sections);
  return h('div.wrap', h('div.cols.one', card({ icon: 'section', title: 'My tabs', sub: 'Turn off the ones you don’t want. What you saved there stays safe.' }, GROUPS.map(([title, pages]) => [h('h3', title), h('ul.list', pages.filter(([id]) => id !== 'home').map(([id, name]) => h('li', { key: id }, icon(id), h('b.grow', name), ALWAYS_ON.includes(id) ? h('small', 'Always on') : toggle(!off[id], name, () => app.act.settings({ off: { [id]: off[id] ? null : true } })))))])),
    card({ icon: 'plus', title: 'Tabs I added' }, mine.length > 0 && h('ul.list', mine.map(([id, s]) => h('li', { key: id }, icon(s.icon ?? 'section'), h('b.grow', s.name), iconBtn('x', `Remove ${s.name}`, () => app.act.settings({ sections: { [id]: null } }, { undo: `${s.name} removed.` }))))), btn([icon('plus'), 'Add a tab'], () => app.openSheet('tab')))));
}

export function editPage(app) {
  const tab = app.ui.tab.edit ?? 'home';
  return [pageTop(app, 'Edit my dashboard', 'Make it yours', 'joyful'), h('div.wrap.side.apart', seg([['home', 'Home'], ['tabs', 'Tabs']], tab, (id) => { app.ui.tab.edit = id; app.redraw(); }), btn([icon('tick'), 'Done'], () => app.open('home'))), h('div', { key: tab }, tab === 'home' ? homeTab(app) : tabsTab(app))];
}
