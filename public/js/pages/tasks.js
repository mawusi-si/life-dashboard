import { taskForm } from '../frame/forms.js';
import { clock, formatDay } from '../rules/dates.js';
import { taskLists } from '../rules/tasks.js';
import { h } from '../ui/dom.js';
import { card, chip, empty, iconBtn, tick } from '../ui/parts.js';
import { pageTop, wide } from './shared.js';

const DONE_SHOWN = 60;
export function tasksPage(app) {
  const w = app.world(), lists = taskLists(w), tab = app.ui.tab.tasks ?? 'today', tabs = { today: ['Today', [...lists.overdue, ...lists.today]], upcoming: ['Upcoming', lists.upcoming], someday: ['Someday', lists.someday], done: ['Done', lists.done.slice(0, DONE_SHOWN)] }, [, list] = tabs[tab];
  const note = (t) => [t.top === w.today && 'Top 3', t.due && (t.due < w.today && !t.done ? `Was for ${formatDay(t.due)}` : t.due === w.today ? 'Today' : formatDay(t.due)), t.time && clock(t.time), t.done && `Done ${formatDay(t.done)}`].filter(Boolean).join(', ');
  return [pageTop(app, 'Tasks', 'Out of your head and onto the list', 'joyful'), wide(h('div.row', Object.entries(tabs).map(([id, [name, l]]) => chip(tab === id, `${name} ${l.length}`, () => { app.ui.tab.tasks = id; app.redraw(); }))),
    h('div.cols.one', card({ key: tab, icon: 'tasks', title: tabs[tab][0] }, list.length ? h('ul.list', list.map((t) => h('li', { key: t.id }, tick(t.done, t.text, () => app.act.task(t), note(t)), !t.done && t.top !== w.today && iconBtn('star', `Make “${t.text}” a Top 3 for today`, () => app.act.promote(t)), iconBtn('x', `Remove ${t.text}`, () => app.act.removeTask(t))))) : empty('Nothing here.')),
      card({ key: 'add', icon: 'plus', title: 'Add a task', tone: 'pink' }, taskForm(app))))];
}
