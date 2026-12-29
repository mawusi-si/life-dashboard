import { EVENT_KINDS } from '../content/words.js';
import { eventRow, habitsCard, kindOf, moodCard, topCard, waterCard } from '../home/cards.js';
import { eventForm, taskForm } from '../frame/forms.js';
import { schedule } from '../rules/schedule.js';
import { clock, localTime } from '../rules/dates.js';
import { bedtime, dayFacts } from '../rules/days.js';
import { taskLists } from '../rules/tasks.js';
import { h } from '../ui/dom.js';
import { btn, card, chip, empty, field, iconBtn, more, rating, ring, tick } from '../ui/parts.js';
import { about, cols, dayNav, longDay, pageTop, photoBox, plural } from './shared.js';

const TASK = '#7A5473', ROUTINE = '#B79BB3';
function scheduleCard(app, day) {
  const w = app.world(), { timed, anyTime } = schedule(w, day), now = localTime(w.now), isToday = day === w.today;
  const row = (e) => h('li', { key: e.id }, h('small', clock(e.time)), h('span.ev', { class: e.done && 'done', style: { '--c': e.type === 'event' ? EVENT_KINDS[kindOf(e.event)][1] : e.type === 'task' ? TASK : ROUTINE } }, e.title),
    e.type === 'task' && iconBtn('tick', `${e.done ? 'Not done' : 'Done'}: ${e.title}`, () => app.act.task(e.task)), e.flag && iconBtn('tick', `${e.done ? 'Not done' : 'Done'}: ${e.title}`, () => app.act.flip(e.flag, day)));
  const later = timed.findIndex((e) => e.time > now), at = later < 0 ? timed.length : later, line = h('li.now-line', { key: 'now' }, h('small', `Now, ${clock(now)}`));
  return card({ key: 'schedule', icon: 'clock', title: 'Schedule', sub: 'Your day, hour by hour' }, anyTime.length > 0 && h('ul.list', anyTime.map((e) => eventRow(app, e, day))),
    h('ol.schedule', isToday ? [timed.slice(0, at).map(row), line, timed.slice(at).map(row)] : timed.map(row)), more(app, 'schedule', 'Add to my schedule', () => eventForm(app, day)));
}

const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function focusCard(app) {
  const { ui, act } = app, w = app.world(), { focus } = ui, minutes = ui.tab.minutes ?? 25, done = dayFacts(w, w.today).focus ?? 0;
  return card({ key: 'focus', icon: 'alarm', title: 'Focus timer', sub: `${plural(done, 'session')} today`, tone: 'lilac' },
    h('div.middle', { key: focus ? 'on' : 'off' }, ring(focus ? 1 - (focus.end - w.now) / (focus.minutes * 60_000) : 0, focus ? h('b.big', { 'data-live': '', live: (el, now) => { el.textContent = mmss(focus.end - now); } }) : h('b.big', `${minutes}:00`), { size: 142 })),
    focus ? h('div.row.center', btn('Stop', act.stopFocus, { quiet: true })) : h('div.row.center', btn('Start', () => act.startFocus(minutes)), [15, 25, 50].map((n) => chip(minutes === n, `${n} min`, () => { ui.tab.minutes = n; app.redraw(); }))));
}

export function todayPage(app) {
  const w = app.world(), day = app.day(), d = dayFacts(w, day), { act } = app, set = (change) => act.day(change, day), isToday = day === w.today;
  const tasks = Object.values(taskLists(w)).flat().filter((t) => t.top !== day && (t.due === day || (isToday && t.done === day && !t.due)));
  return [pageTop(app, isToday ? 'Today' : longDay(day), 'One thing at a time', d.mood), dayNav(app), about(day, cols(topCard(app, day), scheduleCard(app, day),
    card({ key: 'tasks', icon: 'tasks', title: 'Tasks', sub: 'The rest, if there’s time', page: 'tasks' }, tasks.length ? h('ul.list', tasks.map((t) => h('li', { key: t.id }, tick(t.done, t.text, () => act.task(t), t.time && clock(t.time)), iconBtn('x', `Remove ${t.text}`, () => act.removeTask(t))))) : empty('Nothing else for this day.'), more(app, 'task', 'Add a task', () => taskForm(app, day))),
    habitsCard(app, day), moodCard(app, day, { note: true }), waterCard(app, day),
    card({ key: 'body', icon: 'fitness', title: 'Body', sub: 'Sleep and movement', tone: 'mint' }, h('div.two', field('Steps', d.steps || undefined, (v) => set({ steps: v }), { type: 'number', min: 0, max: 200000, whole: true }), field('Hours slept', d.sleep, (v) => set({ sleep: v }), { type: 'number', min: 0, max: 24 })),
      tick(d.tennis, 'Played tennis', () => act.flip('tennis', day)), tick(d.bed, `Lights out by ${clock(bedtime(w))}`, () => act.flip('bed', day)), h('small', 'Energy'), rating('Energy', d.energy, (energy) => set({ energy }), 'fire')),
    isToday && focusCard(app),
    card({ key: 'win', icon: 'star', title: 'Win of the day', sub: 'One small thing you’re proud of', tone: 'butter' }, field('My win', d.win, (win) => set({ win }), { rows: 3 })),
    card({ key: 'photo', icon: 'photo', title: 'Photo of the day', sub: longDay(day), tone: 'pink' }, photoBox(app, d.photo, (photo) => set({ photo }), 'Photo of the day'))))];
}
