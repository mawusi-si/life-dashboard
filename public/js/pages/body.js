import { icon } from '../art/icons.js';
import { pet, cycleCard, dayLetter, fastCard, moodCard, waterCard, weightCard } from '../home/cards.js';
import { PHASE_CARE, SYMPTOMS } from '../content/glow.js';
import { MOODS, MOOD_COLOURS, PHASES } from '../content/words.js';
import { cycleOn, symptomPattern } from '../rules/cycle.js';
import { clock, dayOfMonth, formatDay, weekOf } from '../rules/dates.js';
import { bedtime, dayFacts, reachedSteps, weights } from '../rules/days.js';
import { fasts } from '../rules/fasting.js';
import { goalOn } from '../rules/goals.js';
import { losingTooFast } from '../rules/weight.js';
import { all } from '../rules/world.js';
import { lineChart, weekBars } from '../ui/charts.js';
import { h } from '../ui/dom.js';
import { card, chip, empty, field, filePicker, iconBtn, more, ring } from '../ui/parts.js';
import { about, cols, dayNav, legend, longDay, monthGrid, monthNav, pageTop, plural } from './shared.js';

const thousands = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 9950 ? 0 : 1)}k` : String(n));
export function fileNote(app, name) { const { file } = app.ui; return file?.name === name && h(file.bad ? 'p.bad' : 'p.good', { role: 'status' }, file.text); }

export function healthCard(app) {
  const saved = all(app.world(), 'health').import, counts = saved && [['steps', 'day of steps', 'days of steps'], ['sleep', 'night of sleep', 'nights of sleep'], ['weight', 'weigh-in'], ['flow', 'period day']].map(([f, one, many]) => [Object.keys(saved[f] ?? {}).length, one, many]).filter(([n]) => n).map((x) => plural(...x));
  return card({ key: 'health', icon: 'heart', title: 'Apple Health', sub: saved?.at ? `Last brought in ${formatDay(saved.at)}` : 'Bring in steps, sleep, weight and cycle' }, fileNote(app, 'health'), counts?.length > 0 && h('p', `So far: ${counts.join(', ')}.`), h('ol.how', h('li', 'On your iPhone, open Health and tap your picture.'), h('li', 'Tap Export All Health Data, then Save to Files.'), h('li', 'Choose that file here.')),
    filePicker('Choose export.zip', app.files.health, { cls: 'btn', accept: '.zip,.xml,application/zip,text/xml' }), h('small', 'The file is read on your device. Only daily totals from the last 400 days are saved, encrypted. What you typed yourself always wins.'), saved && h('div.row', chip(false, 'Remove what was brought in', () => app.files.forget('health', 'import', 'Apple Health data removed.'))));
}

export function fitnessPage(app) {
  const w = app.world(), day = app.day(), d = dayFacts(w, day), { settings } = w, week = weekOf(day), stepGoal = goalOn(w, 'stepGoal', day), set = (change) => app.act.day(change, day), full = week.filter((x) => reachedSteps(w, x)).length, tennis = week.filter((x) => dayFacts(w, x).tennis).length, nights = week.map((x) => dayFacts(w, x).sleep).filter(Boolean), list = fasts(w), kilos = weights(w);
  return [pageTop(app, 'Fitness', 'One steady day at a time', 'joyful'), dayNav(app), about(day, cols(weightCard(app),
    kilos.length > 0 && card({ key: 'line', icon: 'insights', title: 'Weight over time', sub: `${kilos.length} entries` }, losingTooFast(w) && h('p.hint', 'You have been losing more than a kilo a week. Slower is safer and easier to keep. Eat a little more, and talk to a doctor if it carries on.'), lineChart(kilos.slice(-120), { goal: settings.goalWeight, unit: ' kg' })), fastCard(app),
    card({ key: 'steps', icon: 'fitness', title: 'Steps', sub: `${full} of ${settings.stepDays} full days this week` }, h('div.side', ring(d.steps / stepGoal, [h('b', d.steps.toLocaleString('en-GB')), h('small', 'steps')], { size: 118 }), h('div.grow', field('Steps on this day', d.steps || undefined, (steps) => set({ steps }), { type: 'number', min: 0, max: 200000, whole: true }))), weekBars(day, (x) => dayFacts(w, x).steps, stepGoal, thousands), h('small', `Dark bars reached ${stepGoal.toLocaleString('en-GB')}.`)),
    card({ key: 'tennis', icon: 'tennis', title: 'Tennis', sub: `${tennis} of ${settings.tennis} this week`, tone: 'mint' }, h('div.tennis', week.map((x) => { const on = !!dayFacts(w, x).tennis; return h('button', { type: 'button', key: x, 'aria-pressed': on, 'aria-label': `Tennis, ${formatDay(x)}`, disabled: x > w.today, class: x === w.today && 'now', onclick: () => app.act.flip('tennis', x) }, h('small', dayLetter(x)), on ? icon('tennis') : h('b', dayOfMonth(x))); })), settings.tennis > 0 && tennis >= settings.tennis && h('p', 'That’s your tennis for the week.')),
    card({ key: 'sleep', icon: 'bed', title: 'Sleep', sub: nights.length ? `${(nights.reduce((a, b) => a + b) / nights.length).toFixed(1)} hours a night this week` : 'Not logged this week', tone: 'lilac' }, field('Hours slept', d.sleep, (sleep) => set({ sleep }), { type: 'number', min: 0, max: 24, placeholder: '7.5 or 7:30' }), weekBars(day, (x) => dayFacts(w, x).sleep, goalOn(w, 'sleep', day)), h('small', `Lights out by ${clock(bedtime(w))} gives you ${settings.sleep} hours.`)), waterCard(app, day),
    card({ key: 'fasts', icon: 'clock', title: 'My fasts', sub: `${list.length} finished` }, list.length ? h('ul.list', list.slice(0, app.ui.all ? 60 : 7).map((f) => h('li', { key: f.id }, h('span.grow', h('b', `${f.hours.toFixed(1)} hours`), h('small', formatDay(f.day, { weekday: 'short', day: 'numeric', month: 'short' }))), f.full && h('span.pill', 'Full fast'), iconBtn('x', `Remove the fast of ${formatDay(f.day)}`, () => app.act.save('fasts', f.id, null, { undo: 'Fast removed.' }))))) : empty('Finished fasts show here.'), list.length > 7 && !app.ui.all && chip(false, 'Show more', () => { app.ui.all = true; app.redraw(); })),
    card({ key: 'body', icon: 'smile', title: 'Listen to your body', tone: 'butter' }, h('p', 'Fasting stages are approximate and differ from person to person. If you feel dizzy, shaky or faint, stop and eat.'), h('p', 'Don’t fast without asking a doctor if you take regular medicine, have diabetes, are pregnant or breastfeeding, are under 18, or have had an eating disorder.')), healthCard(app)))];
}

function patternCard(app, c) {
  const list = symptomPattern(app.world());
  if (!list.length || !c) return null;
  const near = c.late ? [] : list.filter((s) => s.days.some((n) => Math.abs(n - c.n) <= 1)).map((s) => s.name.toLowerCase());
  return card({ key: 'pattern', icon: 'insights', title: 'Your own pattern', sub: 'Early hints, not rules', tone: 'butter' }, h('p', near.length ? `Around day ${c.n} you have logged ${near.join(', ')} before.` : `Nothing logged around day ${c.n} before.`), more(app, 'pattern', 'Everything logged so far', () => h('ul.list', list.map((s) => h('li', { key: s.name }, h('b.grow', s.name), h('small', `Day ${s.days.join(', ')}`))))), h('small', 'It gets clearer each time you log a day.'));
}
export function cyclePage(app) {
  const w = app.world(), day = app.day(), month = app.month(), d = dayFacts(w, day), c = cycleOn(w, day), phase = c && PHASES[c.phase], care = c && PHASE_CARE[c.phase], pick = (x) => () => { app.ui.month = month; app.ui.day = x; app.redraw(); };
  const cell = (x, n) => { const y = cycleOn(w, x); return h('button', { type: 'button', class: [x === w.today && 'now', x === day && 'picked', y?.guess && 'guess'].filter(Boolean).join(' '), 'aria-label': `${longDay(x)}${y ? `, ${PHASES[y.phase].name}${y.guess ? ', estimated' : ''}` : ''}`, style: y ? { '--c': PHASES[y.phase].colour } : {}, onclick: pick(x) }, n, dayFacts(w, x).flow && h('s')); };
  const mood = (x, n) => { const m = dayFacts(w, x).mood; return h('button', { type: 'button', class: [x === w.today && 'now', x === day && 'picked'].filter(Boolean).join(' '), 'aria-label': `${longDay(x)}${m ? `, ${MOODS[m]}` : ''}`, style: m ? { '--c': MOOD_COLOURS[m] } : {}, onclick: pick(x) }, m ? pet(app, m) : n); };
  return [pageTop(app, 'Cycle and mood', 'Know what your body is doing, and be gentle with it', d.mood ?? 'calm'), dayNav(app), about(day, cols(cycleCard(app),
    c && card({ key: 'expect', icon: 'smile', title: 'What to expect', sub: c.late ? 'Cycles can shift with stress, travel or illness' : `${phase.name} phase, day ${c.n}${c.guess ? ', estimated' : ''}`, tone: 'lilac' }, c.late ? h('p', 'Log your period when it comes. If a late period is unusual for you, a pharmacist or doctor can help.') : [h('p', care.expect), h('p', h('b', 'Movement. '), care.move), h('p', h('b', 'Care. '), care.care)]), patternCard(app, c),
    card({ key: 'log', icon: 'drop', title: 'Log this day', sub: longDay(day), tone: 'pink' }, h('div.row', ['Light', 'Medium', 'Heavy'].map((x) => chip(d.flow === x, `${x} flow`, () => app.act.day({ flow: d.flow === x ? null : x }, day)))), d.flow === 'Logged' && h('small', 'A period day from Apple Health.'), h('h3', 'Symptoms'), h('div.row', SYMPTOMS.map((x) => chip(d.sym?.[x], x, () => app.act.flipIn('sym', x, day))))), moodCard(app, day, { note: true }),
    card({ key: 'calendar', icon: 'month', title: 'Cycle calendar', sub: 'Pale days are estimates' }, monthNav(app), monthGrid(month, cell, 'tinted'), legend(Object.values(PHASES).map((x) => [x.name, x.colour])), h('small', 'These are estimates. Don’t use them as birth control.')),
    card({ key: 'moods', icon: 'smile', title: 'Mood calendar' }, monthNav(app), monthGrid(month, mood, 'tinted'))))];
}
