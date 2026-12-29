import { avatar } from '../art/animals.js';
import { icon } from '../art/icons.js';
import { level } from '../rules/progress.js';
import { h } from '../ui/dom.js';
import { bar } from '../ui/parts.js';

export const GROUPS = [
  ['Plan', [['home', 'Home'], ['today', 'Today'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['tasks', 'Tasks'], ['notes', 'Notes']]],
  ['God first', [['faith', 'Bible and prayer']]],
  ['Read', [['reading', 'Reading'], ['library', 'Books and watchlist']]],
  ['Glow', [['habits', 'Habits'], ['routines', 'Routines'], ['glowup', 'Glow up'], ['fitness', 'Fitness and fasting'], ['cycle', 'Cycle and mood']]],
  ['Life', [['money', 'Money'], ['meals', 'Meals'], ['homecare', 'Home care'], ['baking', 'Baking'], ['goals', 'Goals and vision'], ['journal', 'Journal'], ['style', 'Style'], ['travel', 'Travel']]],
  ['You', [['insights', 'Insights'], ['wrapped', 'Wrapped'], ['setup', 'Settings']]],
];
export const ALWAYS_ON = ['home', 'setup'];
const DOCK = [['faith', 'Bible'], ['reading', 'Reading'], ['today', 'Today'], ['habits', 'Habits'], ['month', 'Month'], ['tasks', 'Tasks'], ['meals', 'Meals'], ['money', 'Money'], ['fitness', 'Fitness'], ['journal', 'Journal'], ['insights', 'Insights'], ['setup', 'Settings']];

const isOn = (app, id) => ALWAYS_ON.includes(id) || !app.world().settings.off?.[id];
export const ownTabs = (app) => Object.entries(app.world().settings.sections ?? {}).map(([id, s]) => [`tab-${id}`, s.name ?? '', s.icon]);

// The menu without the tabs that were turned off. The person's own tabs sit before "You".
function groups(app) {
  const own = ownTabs(app), list = [...GROUPS.slice(0, 5), ...(own.length ? [['My tabs', own]] : []), GROUPS[5]];
  return list.map(([title, pages]) => [title, pages.filter(([id]) => isOn(app, id))]).filter(([, pages]) => pages.length);
}
export const pageName = (app) => [...GROUPS.flatMap(([, p]) => p), ...ownTabs(app), ['edit', 'Edit']].find(([id]) => id === app.ui.view)?.[1] ?? 'Home';

const link = (app, [id, name, picture]) => h('a', { key: id, href: `#${id}`, 'aria-current': app.ui.view === id && 'page' }, icon(picture ?? id), name);
export const pageLinks = (app) => groups(app).flatMap(([title, pages]) => [h('h3', title), h('div.links', pages.map((p) => link(app, p)))]);
export const togglePen = (app) => app.open(app.ui.view === 'edit' ? 'home' : 'edit');

export function drawNav(app) {
  const world = app.world(), { settings } = world, l = level(world), editing = app.ui.view === 'edit';
  const [first, second = ['edit', 'Edit', 'pencil']] = DOCK.filter(([id]) => isOn(app, id)), dock = [['home', 'Home'], first, second];
  return [
    h('div.rail', h('a.me', { href: '#insights' }, avatar(settings.av, l.n), h('span.grow', h('b', settings.name), h('small', `Level ${l.n}: ${l.name}`), bar((l.xp - l.from) / (l.to - l.from)))),
      groups(app).flatMap(([title, pages]) => [h('h3', { key: `h-${title}` }, title), pages.map((p) => link(app, p))]),
      h('button.new-tab', { type: 'button', key: 'new', onclick: () => app.openSheet('tab') }, icon('plus'), 'Add a tab')),
    h('div.dock', link(app, dock[0]), link(app, dock[1]),
      h('div.pillbar', { key: 'pill' }, h('button', { type: 'button', 'aria-label': 'Sticky note', onclick: () => app.openSheet('sticky') }, icon('sticky')),
        h('button.plus', { type: 'button', 'aria-label': 'Quick add', onclick: () => app.openSheet('add') }, icon('plus')),
        h('button', { type: 'button', class: editing && 'on', 'aria-label': editing ? 'Done editing' : 'Edit my dashboard', onclick: () => togglePen(app) }, icon(editing ? 'tick' : 'pencil'))),
      link(app, dock[2]), h('button', { type: 'button', key: 'more', 'aria-current': !dock.some(([id]) => id === app.ui.view) && 'page', onclick: () => app.openSheet('more') }, icon('more'), 'More')),
  ];
}
