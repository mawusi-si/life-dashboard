import { newId } from '../actions/index.js';
import { AREAS, GUIDE, QUESTIONS, WHEEL } from '../content/life.js';
import { pet } from '../home/cards.js';
import { daysBetween, formatDay } from '../rules/dates.js';
import { dayFacts } from '../rules/days.js';
import { all, items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { addRow, bar, btn, card, choice, chip, empty, field, form, iconBtn, input, more, submit, tick } from '../ui/parts.js';
import { thingsOn } from './lists.js';
import { about, cols, dayNav, longDay, pageTop, photoBox, wide } from './shared.js';

const QUARTERS = { Q1: 'End of March', Q2: 'End of June', Q3: 'End of September', Q4: 'End of December' };
const ENTRY = ['thanks', 'joy', 'answer', 'evening', 'reflect', 'win'], ENTRIES_SHOWN = 12;

function goalCard(app, g) {
  const steps = Object.entries(g.steps ?? {}).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })), save = (change, options) => app.act.save('goals', g.id, change, options), next = `s${Math.max(0, ...steps.map(([id]) => Number(id.slice(1)) || 0)) + 1}`, done = steps.filter(([, s]) => s.done).length;
  return card({ key: g.id, icon: 'goals', title: g.text, sub: [g.area, QUARTERS[g.q]].filter(Boolean).join(', '), tone: g.done ? 'mint' : undefined, right: iconBtn('x', `Remove ${g.text}`, () => save(null, { undo: 'Goal removed.' })) }, bar(g.done ? 1 : steps.length ? done / steps.length : 0),
    steps.length > 0 && h('ul.list', steps.map(([id, s]) => h('li', { key: id }, tick(s.done, s.t, () => save({ steps: { [id]: { done: !s.done } } })), iconBtn('x', `Remove ${s.t}`, () => save({ steps: { [id]: null } }, { undo: 'Step removed.' }))))), !g.done && addRow(({ text }) => { save({ steps: { [next]: { t: text } } }); }, 'Next step'), btn(g.done ? 'Reopen' : 'I did it', () => save(g.done ? { done: null, doneOn: null } : { done: true, doneOn: app.world().today }), { quiet: !!g.done }));
}
function wheelCard(app) {
  const saved = app.world().settings.wheel ?? {}, at = (i, v) => { const a = i / WHEEL.length * 2 * Math.PI - Math.PI / 2; return [50 + Math.cos(a) * v * 3.6, 50 + Math.sin(a) * v * 3.6].map((n) => n.toFixed(1)); }, shape = (value) => `M${WHEEL.map((name, i) => at(i, value(name)).join(' ')).join('L')}z`;
  return card({ key: 'wheel', icon: 'insights', title: 'Wheel of life', sub: 'Rate each area from 1 to 10', tone: 'lilac' }, h('svg.wheel', { viewBox: '-8 0 116 100', 'aria-hidden': 'true' }, [2, 4, 6, 8, 10].map((v) => h('path.ring-line', { d: shape(() => v) })), h('path.shape', { d: shape((name) => saved[name] ?? 1) }), WHEEL.map((name, i) => { const [x, y] = at(i, 12.2); return h('text', { x, y: Number(y) + 1.5, 'text-anchor': 'middle' }, name); })),
    WHEEL.map((name) => h('label.slide', { key: name }, h('span', name), h('input', { type: 'range', min: 1, max: 10, value: String(saved[name] ?? 1), onchange: (e) => app.act.settings({ wheel: { [name]: Number(e.currentTarget.value) } }) }), h('b', saved[name] ?? '–'))));
}
export function goalsPage(app) {
  const w = app.world(), quarter = app.ui.tab.goals ?? 'All', goals = items(w, 'goals').filter((g) => quarter === 'All' || g.q === quarter).sort((a, b) => !!a.done - !!b.done || (b.at ?? 0) - (a.at ?? 0)), week = Math.floor(daysBetween('2024-01-01', w.today) / 7) % GUIDE.length, [id, part, question] = GUIDE.find(([x]) => x === app.ui.tab.guide) ?? GUIDE[week], year = w.today.slice(0, 4);
  const add = ({ text, area, q }) => { app.act.save('goals', newId(), { text, area, at: Date.now(), ...(q ? { q } : {}) }); }, dream = ({ text }) => { app.act.save('things', newId(), { page: 'vision', tab: 'dream', title: text, at: Date.now() }); };
  return [pageTop(app, 'Goals and vision', 'Dream big, then take one step', 'grateful'), wide(card({ key: 'vision', icon: 'photo', title: 'Vision board', sub: 'Pictures and words for the life you’re building', tone: 'pink' }, h('div.vision', thingsOn(w, 'vision', 'dream').map((t) => h('figure', { key: t.id }, photoBox(app, t.photo, (photo) => app.act.save('things', t.id, { photo }), 'Add a picture'), h('figcaption', h('b.grow', t.title), iconBtn('x', `Remove ${t.title}`, () => app.act.remove('things', t, 'Dream removed.')))))), addRow(dream, `A dream for ${year}`)),
    h('div.row', ['All', ...Object.keys(QUARTERS)].map((x) => chip(quarter === x, x, () => { app.ui.tab.goals = x; app.redraw(); })))),
  cols(goals.map((g) => goalCard(app, g)), card({ key: 'new', icon: 'plus', title: 'New goal', tone: 'mint' }, form(add, input('Goal', 'text', { required: true }), h('div.two', choice('Area', 'area', AREAS.map((x) => [x, x])), choice('By', 'q', [['', 'Any time'], ...Object.entries(QUARTERS)])), submit('Add goal'))), wheelCard(app),
    card({ key: `guide-${id}`, icon: 'journal', title: question, sub: part, tone: 'butter' }, field('My thoughts', all(w, 'answers')[id]?.text, (text) => app.act.save('answers', id, text ? { text } : null), { rows: 5 }), more(app, 'guide', `All ${GUIDE.length} questions`, () => h('ul.list', GUIDE.map(([x, group, q]) => h('li', { key: x }, h('span.grow', h('b', q), h('small', all(w, 'answers')[x]?.text ? `${group}, answered` : group)), iconBtn('right', `Open: ${q}`, () => { app.ui.tab.guide = x; app.redraw(); })))))))];
}

export function journalPage(app) {
  const w = app.world(), day = app.day(), d = dayFacts(w, day), question = QUESTIONS[Math.abs(daysBetween('2024-01-01', day)) % QUESTIONS.length], past = Object.entries(all(w, 'days')).filter(([, x]) => ENTRY.some((f) => x[f])).sort(([a], [b]) => b.localeCompare(a)), shown = app.ui.all ? past.slice(0, 400) : past.slice(0, ENTRIES_SHOWN), area = (label, name) => field(label, d[name], (v) => app.act.day({ [name]: v }, day), { rows: 4 });
  return [pageTop(app, 'Journal', 'Dear diary', d.mood ?? 'calm'), dayNav(app), about(day, cols(card({ key: 'morning', icon: 'today', title: 'Morning', sub: 'Start with thanks', tone: 'butter' }, area('I’m grateful for', 'thanks'), area('Little joys', 'joy')), card({ key: 'question', icon: 'smile', title: question, sub: 'Question of the day', tone: 'pink' }, area('My answer', 'answer')), card({ key: 'evening', icon: 'cycle', title: 'Evening', sub: 'Empty your mind before bed', tone: 'lilac' }, area('Before I sleep', 'evening')),
    card({ key: 'photo', icon: 'photo', title: 'Photo of the day', sub: longDay(day) }, photoBox(app, d.photo, (photo) => app.act.day({ photo }, day), 'Photo of the day')))),
  wide(card({ key: 'past', icon: 'notes', title: 'Past entries', sub: `${past.length} so far` }, past.length ? h('ul.list', shown.map(([x, e]) => h('li', { key: x }, e.mood && h('span.face', pet(app, e.mood)), h('button.grow.entry', { type: 'button', onclick: () => app.openDay(x, 'journal') }, h('b', formatDay(x, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })), h('small', String(ENTRY.map((f) => e[f]).find(Boolean)).slice(0, 80)))))) : empty('Your entries will gather here.'), past.length > shown.length && !app.ui.all && btn('Show all', () => { app.ui.all = true; app.redraw(); }, { quiet: true })))];
}
