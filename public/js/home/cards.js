import { animal } from '../art/animals.js';
import { icon } from '../art/icons.js';
import { VIBES } from '../art/vibes.js';
import { AFFIRMATIONS, BAKES, EVENT_KINDS, HABIT_COLOURS, MOODS, PHASES } from '../content/words.js';
import { planDay } from '../rules/bible.js';
import { comingUp, eventsOn } from '../rules/calendar.js';
import { chores } from '../rules/chores.js';
import { cycleOn } from '../rules/cycle.js';
import * as d from '../rules/dates.js';
import { dayFacts, glassGoal, reachedSteps, weights } from '../rules/days.js';
import { currentFast, eatingWindow, fastDay, fasts, GENTLE_HOURS, isGentleDay, nearPeriod } from '../rules/fasting.js';
import { goalOn } from '../rules/goals.js';
import { habit, habits, streak } from '../rules/habits.js';
import { mealsOn } from '../rules/meals.js';
import { monthMoney, portfolio } from '../rules/money.js';
import { formatMoney } from '../rules/numbers.js';
import { glow, topThree } from '../rules/progress.js';
import { monthPace } from '../rules/reading.js';
import { weightProgress } from '../rules/weight.js';
import { items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { bar, btn, card, empty, field, filePicker, form, iconBtn, input, percent, ring, seg, submit, tick } from '../ui/parts.js';
import { eventForm, startedForm } from '../frame/forms.js';

// Each card takes the app and draws itself from the saved data.
export const pet = (app, mood = 'okay', level = 1) => animal(VIBES[app.world().settings.vibe]?.animal, mood, level);
export const dayLetter = (day) => d.formatDay(day, { weekday: 'narrow' }), days = (n) => `${n} day${n === 1 ? '' : 's'}`;

export function waterCard(app, day = app.world().today) {
  const w = app.world(), n = dayFacts(w, day).water ?? 0, goal = glassGoal(w, day), full = n >= goal;
  return card({ key: 'water', icon: 'drop', title: 'Water', sub: `${n / 2} of ${goalOn(w, 'water', day)} litres`, tone: 'sky' },
    h('div.water', h('div.tank', { 'aria-hidden': 'true' }, h('i', { class: n && !full && 'wet', style: { '--p': percent(n / goal) } }), h('b', `${Math.round(Math.min(1, n / goal) * 100)}%`)),
      h('div.grow', h('div.glasses', Array.from({ length: Math.max(goal, n) }, (_, i) => h('button.glass', { type: 'button', 'aria-pressed': i < n, 'aria-label': `Glass ${i + 1}, half a litre`, onclick: () => app.act.glass(i + 1, day) }, h('span', h('i'))))),
        btn(full ? 'One more glass' : 'Drink a glass', () => app.act.oneMoreGlass(day), { quiet: true }))),
    h('div.mini', d.weekOf(day).map((x) => h('div', h('span.tube', h('i', { style: { '--p': percent((dayFacts(w, x).water ?? 0) / glassGoal(w, x)) } })), dayLetter(x)))));
}

export function moodCard(app, day = app.world().today, { note = false } = {}) {
  const w = app.world(), { mood } = dayFacts(w, day);
  return card({ key: 'mood', icon: 'smile', title: 'Mood', sub: 'How are you feeling?', tone: 'butter' },
    h('div.moods', Object.entries(MOODS).map(([id, name]) => h('button', { type: 'button', 'aria-pressed': mood === id, onclick: () => app.act.mood(id, day) }, pet(app, id), name))),
    note ? mood && field('What’s behind it? (if you like)', dayFacts(w, day).moodNote, (v) => app.act.day({ moodNote: v }, day), { rows: 3 })
      : h('div.mini', d.weekOf(day).map((x) => { const m = dayFacts(w, x).mood; return h('div', m ? pet(app, m) : h('span.empty'), dayLetter(x)); })));
}

export function topCard(app, day = app.world().today) {
  const list = topThree(app.world(), day);
  return card({ key: 'top', icon: 'star', title: 'Top 3', sub: 'What matters most', right: h('span.pill', `${list.filter((t) => t.done).length}/${Math.max(3, list.length)}`) },
    list.length > 0 && h('ul.list', list.map((t) => h('li', { key: t.id }, tick(t.done, t.text, () => app.act.task(t), t.time && d.clock(t.time)), iconBtn('x', `Remove ${t.text}`, () => app.act.removeTask(t))))),
    list.length < 3 && form(({ text }) => app.act.addTask({ text, top: true, day }), h('div.with-button', input(list.length ? 'And next' : 'The one thing that matters most', 'text', { required: true }), submit('Add', { class: 'q' }))));
}

export function habitsCard(app, day = app.world().today) {
  const w = app.world(), list = habits(w);
  return card({ key: 'habits', icon: 'habits', title: 'Habits', sub: `${list.filter((x) => x.on(day)).length} of ${list.length} done`, page: 'habits' },
    h('div.habits', list.map((x, i) => { const on = x.on(day), c = HABIT_COLOURS[x.colour ?? i % 8]; return h('button', { type: 'button', key: x.id, 'aria-pressed': on, style: { '--c': c }, onclick: () => app.act.habit(x, day) }, ring(on ? 1 : 0, icon(on ? 'tick' : x.icon), { size: 46, colour: c }), h('span', h('b', x.name), h('small', icon('fire'), days(streak(w, x))))); })));
}

function drawClock(el, now) {
  const t = new Date(now), turn = { h: t.getHours() % 12 * 30 + t.getMinutes() / 2, m: t.getMinutes() * 6, s: t.getSeconds() * 6 };
  for (const hand of el.querySelectorAll('[data-hand]')) hand.setAttribute('transform', `rotate(${turn[hand.dataset.hand]} 50 50)`);
}
const clockFace = () => h('svg.clock', { viewBox: '0 0 100 100', role: 'img', 'aria-label': 'Clock', 'data-live': '', live: drawClock }, h('circle', { cx: 50, cy: 50, r: 46, fill: '#fff', stroke: 'var(--pink)', 'stroke-width': 5 }),
  Array.from({ length: 12 }, (_, i) => h('path', { d: `M50 9v${i % 3 ? 4 : 8}`, transform: `rotate(${i * 30} 50 50)`, stroke: 'var(--soft)', 'stroke-width': i % 3 ? 1.5 : 3, 'stroke-linecap': 'round' })),
  [['h', 'M50 52V29', 5, 'var(--ink)'], ['m', 'M50 53V18', 3.5, 'var(--ink)'], ['s', 'M50 58V15', 1.8, 'var(--rose)']].map(([hand, path, wide, colour]) => h('path', { 'data-hand': hand, d: path, stroke: colour, 'stroke-width': wide, 'stroke-linecap': 'round' })), h('circle', { cx: 50, cy: 50, r: 3.5, fill: 'var(--rose)' }));
const timeText = (el, now) => { el.textContent = new Date(now).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }); };

export function calendarCard(app) {
  const w = app.world(), { today } = w, month = app.ui.month ?? d.monthOf(today), first = `${month}-01`;
  const move = (n) => () => { app.ui.month = d.addMonths(month, n); app.redraw(); };
  return h('section.card', { key: 'cal', 'aria-label': 'Clock and calendar' },
    h('div.side.apart', h('div.grow', h('p.soft', d.formatDay(today, { weekday: 'long' })), h('p.big', d.formatDay(today, { day: 'numeric', month: 'long' })), h('p.time', { 'data-live': '', live: timeText })), clockFace()),
    h('div.month-nav', iconBtn('left', 'Previous month', move(-1)), h('b', d.formatDay(first, { month: 'long', year: 'numeric' })), iconBtn('right', 'Next month', move(1))),
    h('div.month', ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => h('span.head', x)), Array.from({ length: (d.weekday(first) + 6) % 7 }, () => h('span')),
      Array.from({ length: d.daysInMonth(month) }, (_, i) => { const day = d.addDays(first, i), kinds = [...new Set(eventsOn(w, day).map(kindOf))].slice(0, 3);
        return h('button', { type: 'button', class: day === today && 'now', 'aria-label': `${d.formatDay(day)}${kinds.length ? ', has events' : ''}`, onclick: () => app.openSheet('day', { day }) }, i + 1, kinds.length > 0 && h('em', kinds.map((k) => h('u', { style: { '--c': EVENT_KINDS[k][1] } })))); })));
}
export const kindOf = (e) => (e.source === 'own' ? (EVENT_KINDS[e.kind] ? e.kind : 'event') : e.source);
export const eventRow = (app, e, day) => h('li', { key: `${e.source}-${e.id ?? e.title}-${day}` }, h('span.date', h('b', d.dayOfMonth(day)), d.formatDay(day, { month: 'short' })),
  h('span.grow', h('b', e.title), h('small', [e.inDays === 0 ? 'Today' : e.inDays === 1 ? 'Tomorrow' : e.inDays && `In ${e.inDays} days`, e.time && d.clock(e.time), EVENT_KINDS[kindOf(e)][0]].filter(Boolean).join(', '))),
  e.source === 'own' && iconBtn('x', `Remove ${e.title}`, () => app.act.save('events', e.id, null, { undo: 'Event removed.' })));

export function comingCard(app) {
  const list = comingUp(app.world(), 14, 6);
  return card({ key: 'coming', icon: 'month', title: 'Coming up', sub: 'The next two weeks', page: 'month' }, list.length ? h('ul.list', list.map((e) => eventRow(app, e, e.day))) : empty('Nothing planned yet.'), h('details', h('summary', 'Add something'), eventForm(app)));
}

export function fastCard(app) {
  const w = app.world(), fast = currentFast(w), day = fast ? fastDay(fast.start) : w.today, { settings } = w, last = fasts(w)[0];
  const gentle = isGentleDay(w, day) ? h('div.stack', h('p.hint', `Your period is close or here, so this fast is ${GENTLE_HOURS} hours. Long fasts can feel harder now, and a shorter one counts in full.`), btn(`Use my usual ${settings.fastGoal} hours`, () => app.act.settings({ softOff: day }), { quiet: true }))
    : settings.softOff === day && nearPeriod(w, day) && btn(`Back to a gentler ${GENTLE_HOURS} hours`, () => app.act.settings({ softOff: null }), { quiet: true });
  if (!fast) {
    const eat = eatingWindow(w, w.today);
    return card({ key: 'fast', icon: 'clock', title: 'Eating window', sub: `${d.clock(eat.opens)} to ${d.clock(eat.closes)}`, tone: 'lilac', page: 'fitness' }, gentle, h('p', last ? `Your last fast was ${last.hours.toFixed(1)} hours.` : 'Start the timer after your last bite.'), btn('Start my fast', () => app.act.startFast()), h('details', h('summary', 'I started earlier'), startedForm('Started', (at) => app.act.startFast(at))));
  }
  if (fast.forgotten) {
    return card({ key: 'fast', icon: 'clock', title: 'Did you stop fasting?', sub: `Your timer has been on for ${Math.floor(fast.hours)} hours`, tone: 'lilac', page: 'fitness' },
      h('p', 'If you’re still fasting, it’s time to eat. If you feel dizzy, shaky or faint, eat now and get help if it doesn’t pass. Already ate? Tell me when.'), startedForm('I ate at', (at) => app.act.endFast(at)), btn('Don’t save this fast', app.act.dropFast, { quiet: true }));
  }
  const reached = fast.msLeft <= 0, goalMs = fast.goal * 3_600_000;
  return card({ key: 'fast', icon: 'clock', title: 'Fasting', sub: `Your ${fast.goal}:${24 - fast.goal} fast`, tone: 'lilac', page: 'fitness' }, gentle,
    h('div.side', ring(fast.hours / fast.goal, [h('b.big', { 'data-live': '', live: (el, now) => { el.textContent = d.hoursAndMinutes(now - fast.start); } }), h('small', { 'data-live': '', live: (el, now) => { const left = fast.start + goalMs - now; el.textContent = left > 0 ? `${d.hoursAndMinutes(left + 59_999)} to go` : 'Goal reached'; } })], { size: 142, colour: reached ? '#3E9F6E' : '#8A6FD6' }),
      h('div.grow.stack', h('h3', fast.stage.name), h('p', fast.stage.about), fast.next && h('small', `Next: ${fast.next.name.toLowerCase()} at ${d.clock(d.localTime(fast.start + fast.next.from * 3_600_000))}`))),
    btn(reached ? 'End my fast' : 'End my fast early', () => app.act.endFast(), { quiet: !reached }), h('details', h('summary', 'I started at another time'), startedForm('Started', (at) => app.act.startFast(at))));
}

export function weightCard(app) {
  const w = app.world(), { settings, today } = w, p = weightProgress(w), goal = settings.goalWeight, toGo = p && goal ? p.now - goal : 0;
  const box = field('Today’s weight (kg)', dayFacts(w, today).weight, (v) => app.act.day({ weight: v }), { type: 'number', min: 25, max: 350 });
  if (!p) return card({ key: 'weight', icon: 'scale', title: 'My weight', sub: 'Only if you want to track it', tone: 'mint', page: 'fitness' }, box);
  return card({ key: 'weight', icon: 'scale', title: 'My weight', sub: goal ? `${p.start} kg to ${goal} kg` : `Started at ${p.start} kg`, tone: 'mint', page: 'fitness' },
    h('div.side', ring(p.part, [h('b.big', p.now), h('small', 'kg')], { colour: '#3E9F6E' }), h('div.grow.stack', h('p', goal ? (p.part >= 1 ? 'You reached your goal.' : `${Math.abs(toGo).toFixed(1)} kg to your goal.`) : `${weights(w).length} entries so far.`), box)));
}

export function mealsCard(app) {
  const w = app.world(), eat = eatingWindow(w, w.today), names = { open: 'Opens the window', snack: 'In between', close: 'Last meal' };
  return card({ key: 'meals', icon: 'meals', title: 'Meals', sub: `${d.clock(eat.opens)} to ${d.clock(eat.closes)}`, tone: 'butter', page: 'meals' }, h('ul.list', mealsOn(w, w.today).map((m) => h('li', { key: m.slot }, tick(m.eaten, m.meal.name, () => app.act.flipIn('ate', m.slot), names[m.slot])))));
}

export function cycleCard(app) {
  const w = app.world(), c = cycleOn(w, w.today);
  if (!c) return card({ key: 'cycle', icon: 'cycle', title: 'Cycle', sub: 'Add your last period to begin', tone: 'pink', page: 'cycle' }, field('Last period started', w.settings.lastPeriod, (v) => app.act.settings({ lastPeriod: v }), { type: 'date', max: w.today, min: '2020-01-01' }));
  const phase = PHASES[c.phase], left = d.daysBetween(w.today, c.next);
  return card({ key: 'cycle', icon: 'cycle', title: c.late ? 'Period may be late' : `${phase.name} phase`, sub: c.late ? `By ${days(c.late)}, by the estimate` : phase.line, tone: 'pink', page: 'cycle' },
    h('div.side', ring(c.n / c.length, [h('small', 'Day'), h('b.big', c.n)], { colour: phase.colour }), h('div.grow.stack', h('small', 'Next period, estimated'), h('b', d.formatDay(c.next, { day: 'numeric', month: 'long' })), left > 0 && h('small', `In ${days(left)}`))), h('small', 'These are estimates. Don’t use them as birth control.'));
}

export function moneyCard(app) {
  const w = app.world(), m = monthMoney(w, d.monthOf(w.today)), cash = (n) => formatMoney(n, w.settings.currency);
  return card({ key: 'money', icon: 'money', title: 'Money', sub: d.formatDay(w.today, { month: 'long', year: 'numeric' }), tone: 'mint', page: 'money' }, h('div.side', ring(m.income ? m.spent / m.income : 0, [h('small', 'Spent'), h('b', cash(m.spent))], { colour: '#3E9F6E' }),
    h('div.grow.stack', h('small', 'Income'), h('b', cash(m.income)), h('small', 'Left after bills'), h('b', { class: m.left < 0 && 'bad' }, cash(m.left)))));
}

export function sharesCard(app) {
  const p = portfolio(app.world()), rows = p.rows.filter((r) => r.value).sort((a, b) => b.value - a.value);
  return card({ key: 'shares', icon: 'insights', title: 'My shares', sub: 'At the prices you typed', tone: 'lilac', page: 'money' }, rows.length ? [Object.entries(p.totals).map(([currency, t]) => { const gain = t.value - t.cost; return h('div.side.apart', h('p.big', formatMoney(t.value, currency)), h('b', { class: gain < 0 ? 'bad' : 'good' }, `${gain < 0 ? '' : '+'}${formatMoney(gain, currency)}`)); }),
    h('div.shares', { 'aria-hidden': 'true' }, rows.map((r, i) => h('i', { style: { '--n': r.value, '--c': HABIT_COLOURS[i % 8] } }))), h('small', `Biggest: ${rows.slice(0, 3).map((r) => r.ticker).join(', ')}`)] : empty('Add your shares on the Money page.'));
}

export function choresCard(app) {
  const due = chores(app.world()).filter((c) => c.left <= 0 || c.done);
  return card({ key: 'clean', icon: 'homecare', title: 'Around the house', sub: due.length ? `${due.filter((c) => c.done).length} of ${due.length} done` : 'All fresh', page: 'homecare' }, due.length ? due.slice(0, 5).map((c) => tick(c.done, c.name, () => app.act.chore(c))) : empty('Nothing due today.'));
}

export function goalsCard(app) {
  const open = items(app.world(), 'goals').filter((g) => !g.done), part = (g) => { const s = Object.values(g.steps ?? {}); return s.length ? s.filter((x) => x.done).length / s.length : 0; };
  return card({ key: 'goals', icon: 'goals', title: 'Goals', sub: `${open.length} active`, page: 'goals' }, open.length ? h('ul.list', open.slice(0, 4).map((g) => h('li', { key: g.id }, h('span.grow', h('b', g.text), bar(part(g)))))) : empty('Add your first goal for the year.'));
}

export function bakeCard(app) {
  const w = app.world(), [next] = items(w, 'bakes').filter((b) => b.status !== 'baked'), [name, why] = BAKES[+w.today.slice(5, 7) - 1];
  return card({ key: 'bake', icon: 'baking', title: 'Next bake', sub: next ? 'From your list' : `An idea for ${d.formatDay(w.today, { month: 'long' })}`, tone: 'butter', page: 'baking' }, h('p.big', next?.name ?? name), !next && h('p', `${why}.`));
}

export function glowCard(app) {
  const g = glow(app.world(), app.world().today);
  return card({ key: 'glow', icon: 'glowup', title: 'Glow score', sub: 'How the day is adding up', tone: 'lilac' }, h('div.side', ring(g.score / 100, [h('b.big', g.score), h('small', 'of 100')]), h('div.grow.stack', g.parts.map(([name, v]) => h('div.part', h('span', name), bar(v))))));
}

export function verseCard(app) {
  const w = app.world(), plan = planDay(w.today), day = dayFacts(w, w.today);
  return card({ key: 'verse', icon: 'faith', title: 'God first', sub: plan.rest ? 'A day to rest or catch up' : `Day ${plan.n + 1} of 365`, tone: 'pink', page: 'faith' }, plan.passages.length > 0 && h('p.verse', plan.passages.map((p) => p.title).join(', ')), tick(day.read, 'Quiet time', () => app.act.flip('read'), 'Read today’s passages'), tick(day.pray, 'Prayed', () => app.act.flip('pray')));
}

export function dailyCard(app) {
  const w = app.world(), tab = app.ui.tab.daily ?? 'aff', at = app.ui.affirmation ?? d.daysBetween('2026-12-01', w.today), text = AFFIRMATIONS[((at % AFFIRMATIONS.length) + AFFIRMATIONS.length) % AFFIRMATIONS.length], plan = planDay(w.today);
  return h('section.card.daily.butter', { key: 'daily', 'aria-label': 'For today' }, seg([['aff', 'Daily affirmation'], ['verse', 'Today’s reading']], tab, (id) => { app.ui.tab.daily = id; app.redraw(); }),
    tab === 'aff' ? [h('div.words', { key: `aff-${at}` }, h('p.hand', text)), h('div.row', btn('Another one', () => { app.ui.affirmation = at + 1; app.redraw(); }, { quiet: true }), h('div.grow', tick(dayFacts(w, w.today).aff, 'I said it out loud', () => app.act.flip('aff'))))]
      : h('div.words', { key: 'verse' }, h('p.hand', plan.rest ? 'Rest, or catch up' : plan.passages.map((p) => p.title).join(', ')), h('a', { href: '#faith' }, 'Open Bible and prayer')));
}

export function stepsCard(app) {
  const w = app.world(), { today } = w, n = dayFacts(w, today).steps, goal = goalOn(w, 'stepGoal', today);
  return card({ key: 'steps', icon: 'shoe', title: 'Steps', sub: `${goal.toLocaleString('en-GB')} a day`, tone: 'mint', page: 'fitness' }, h('div.middle', ring(n / goal, [icon('shoe'), h('b.big', n.toLocaleString('en-GB')), h('small', n >= goal ? 'Goal reached' : `${(goal - n).toLocaleString('en-GB')} to go`)], { size: 150 })),
    h('div.days7', d.weekOf(today).map((x) => h('div', { class: x === today && 'now' }, h('i', { style: { '--p': percent(dayFacts(w, x).steps / goalOn(w, 'stepGoal', x)) } }), dayLetter(x)))),
    h('div.side', h('span.grow', h('small', `${d.weekOf(today).filter((x) => reachedSteps(w, x)).length} of ${w.settings.stepDays} full days this week`)), h('div.grow', field('Steps today', n || undefined, (v) => app.act.day({ steps: v }), { type: 'number', min: 0, max: 200000, whole: true }))));
}

export function photoCard(app) {
  const w = app.world(), { today } = w, id = dayFacts(w, today).photo, run = streak(w, habit(w, 'snap')), url = app.photos.url(id), pick = (file) => app.act.photo(file, (photo) => app.act.day({ photo }), id);
  const next = [3, 7, 14, 30, 60, 100, 180, 365].find((n) => n > run);
  return card({ key: 'snap', icon: 'photo', title: 'Photo check-in', sub: 'One picture a day', tone: 'pink', right: h('div.side', h('span', { class: run ? 'flame' : 'flame off' }, icon('fire')), h('b.big', run)) },
    filePicker(id ? [url ? h('img', { src: url, alt: 'Today’s photo' }) : h('span', 'Opening…'), h('span', 'Change')] : [icon('photo'), h('b', 'Add today’s photo'), h('small', 'A face, a plate, a sky. Anything.')], pick, { cls: id ? 'frame has' : 'frame' }),
    h('div.days7', d.weekOf(today).map((x) => { const u = app.photos.url(dayFacts(w, x).photo); return h('div', { class: x === today && 'now' }, h('i', u && h('img', { src: u, alt: '' })), dayLetter(x)); })), next && h('small', run ? `${days(next - run)} to a ${next}-day streak.` : 'Start a streak today.'));
}

export function bookCard(app) {
  const pace = monthPace(app.world());
  if (!pace) return card({ key: 'book', icon: 'reading', title: 'Book of the month', page: 'reading' }, empty('No book for this month.'));
  const { book, total, read, perDay, left } = pace;
  return card({ key: 'book', icon: 'reading', title: 'Book of the month', sub: d.formatDay(`${book.month}-01`, { month: 'long' }), page: 'reading' }, h('div.book', h('div.cover', { style: { '--c': book.colour } }, h('span', book.title), h('small', book.author)),
    h('div.stack', h('h3', book.title), h('small', book.author), total > 0 && [bar(read / total), h('p', left ? `${perDay} pages a day finishes it this month.` : 'Finished. Well done.')], h('a.btn', { href: '#reading' }, 'Open'))));
}
