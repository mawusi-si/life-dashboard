import { EVENT_KINDS, HABIT_COLOURS, RESET } from '../content/words.js';
import { eventForm } from '../frame/forms.js';
import { kindOf } from '../home/cards.js';
import { eventsOn } from '../rules/calendar.js';
import { addDays, clock, dayOfMonth, formatDay, weekOf } from '../rules/dates.js';
import { habits } from '../rules/habits.js';
import { topThree } from '../rules/progress.js';
import { all } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { btn, card, field, iconBtn, rating, tick } from '../ui/parts.js';
import { about, cols, pageTop, wide } from './shared.js';

const eventTag = (e) => h('span.ev', { class: e.paid && 'done', style: { '--c': EVENT_KINDS[kindOf(e)][1] } }, e.time && h('small', `${clock(e.time)} `), e.title);

export const habitSquares = (app, h1, days) => days.map((day) => { const on = h1.on(day); return h('button', { type: 'button', key: `${h1.id}-${day}`, 'aria-pressed': on, disabled: h1.auto || day > app.world().today, 'aria-label': `${h1.name}, ${formatDay(day)}`, onclick: () => app.act.habit(h1, day) }); });

export function weekPage(app) {
  const w = app.world(), days = weekOf(app.day()), [monday] = days, saved = all(w, 'weeks')[monday] ?? {}, before = all(w, 'weeks')[addDays(monday, -7)] ?? {}, set = (change) => app.act.save('weeks', monday, change);
  const area = (label, name) => field(label, saved[name], (v) => set({ [name]: v }), { rows: 3 });
  return [pageTop(app, 'Week', `${formatDay(days[0])} to ${formatDay(days[6])}`, 'calm'), h('div.wrap', { key: 'nav' }, h('div.month-nav', iconBtn('left', 'Previous week', () => app.showDay(addDays(monday, -7))), btn('This week', () => app.showDay(w.today), { quiet: true }), iconBtn('right', 'Next week', () => app.showDay(addDays(monday, 7))))),
    about(monday, wide(field('My focus this week', saved.focus ?? before.next, (focus) => set({ focus }), { placeholder: 'One thing to keep in front of you' }),
      h('div.week', days.map((day) => h('section', { key: day, class: day === w.today && 'now' }, h('button', { type: 'button', 'aria-label': `Open ${formatDay(day)}`, onclick: () => app.openDay(day) }, h('small', formatDay(day, { weekday: 'short' })), h('b', dayOfMonth(day))), h('div', eventsOn(w, day).map(eventTag), topThree(w, day).map((t) => h('span.ev', { class: t.done && 'done', style: { '--c': '#7A5473' } }, t.text))))))),
    cols(card({ key: 'habits', icon: 'habits', title: 'Habit check-in', sub: 'Tap a square. Steps, fasting, pages and photos fill in by themselves.', page: 'habits' }, h('div.habit-week', habits(w).map((x, i) => [h('span', x.name), h('div', { style: { '--c': HABIT_COLOURS[x.colour ?? i % 8] } }, habitSquares(app, x, days))]))),
      card({ key: 'back', icon: 'journal', title: 'Weekly reflection', sub: 'Look back, then let it go' }, area('What went well?', 'well'), area('What am I letting go of?', 'letgo'), field('Focus for next week', saved.next, (next) => set({ next })), h('small', 'How was this week?'), rating('My week', saved.stars, (stars) => set({ stars }))),
      card({ key: 'reset', icon: 'routines', title: 'Sunday reset', sub: 'A calm start for next week', tone: 'mint' }, RESET.map((name, i) => tick(saved.reset?.[`r${i}`], name, () => set({ reset: { [`r${i}`]: !saved.reset?.[`r${i}`] } })))),
      card({ key: 'add', icon: 'month', title: 'Add to this week', tone: 'pink' }, eventForm(app, days.includes(w.today) ? w.today : monday))))];
}
