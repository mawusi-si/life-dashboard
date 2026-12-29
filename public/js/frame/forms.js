import { EVENT_KINDS, STICKY_COLOURS } from '../content/words.js';
import { parseNumber } from '../rules/numbers.js';
import { categories } from '../rules/money.js';
import { newId } from '../actions/index.js';
import { h } from '../ui/dom.js';
import { choice, form, input, numberInput, submit } from '../ui/parts.js';
import { toast } from '../ui/moments.js';

// Forms used on more than one page. They close an open sheet when they are done.
const finish = (app, text) => { if (app.ui.sheet) app.closeSheet(); toast(text); };

export const eventForm = (app, day = app.world().today) => form(({ title, date, time, kind, rep }) => {
  app.act.save('events', newId(), { title, date, kind, ...(time ? { time } : {}), ...(rep ? { rep } : {}) });
  finish(app, 'Added to your calendar.');
}, input('What', 'title', { required: true }), h('div.two', input('Date', 'date', { type: 'date', required: true, value: day, min: '2020-01-01', max: '2049-12-31' }), input('Time', 'time', { type: 'time' }),
  choice('Type', 'kind', ['event', 'appointment', 'birthday', 'tennis', 'trip'].map((k) => [k, EVENT_KINDS[k][0]])), choice('Repeats', 'rep', [['', 'Once'], ['week', 'Every week'], ['month', 'Every month'], ['year', 'Every year']])), submit('Add to calendar'));

export const taskForm = (app, day = app.world().today) => form(({ text, when, due, time }) => {
  if (!app.act.addTask({ text, when, due, time, day, top: when === 'top' })) return false;
  finish(app, 'Task added.');
  return true;
}, input('New task', 'text', { required: true }), h('div.two', choice('When', 'when', [['today', day === app.world().today ? 'Today' : 'This day'], ['top', 'Top 3'], ['some', 'Someday']]), input('Or by date', 'due', { type: 'date', min: '2020-01-01', max: '2049-12-31' }), input('Time, if it has one', 'time', { type: 'time' })), submit('Add task'));

export function spendForm(app) {
  const world = app.world(), options = Object.entries(categories(world)).sort(([, a], [, b]) => a.order - b.order).map(([id, c]) => [id, c.name]);
  return form(({ amount, cat, note, date }) => {
    const n = parseNumber(amount);
    if (!(n > 0 && n <= 1e11)) { toast('Type an amount above zero.'); return false; }
    app.act.save('spend', newId(), { amount: Math.round(n * 100) / 100, date, ...(note ? { note } : {}), ...(cat === '+income' ? { income: true } : { cat }) });
    finish(app, cat === '+income' ? 'Income added.' : 'Spending added.');
    return true;
  }, h('div.two', numberInput(`Amount (${world.settings.currency})`, 'amount', { required: true }), choice('For', 'cat', [...options, ['+income', 'Extra income']]), input('Note', 'note'), input('Date', 'date', { type: 'date', required: true, value: world.today, min: '2020-01-01', max: '2049-12-31' })), submit('Add'));
}

export const noteForm = (app) => form(({ title, sub }) => {
  app.act.save('things', newId(), { page: 'notes', tab: 'note', title, at: Date.now(), ...(sub ? { sub } : {}) });
  finish(app, 'Note saved.');
}, input('Title', 'title', { required: true }), input('Note', 'sub', { maxlength: 500 }), submit('Add note'));

export const stickyForm = (app) => form(({ title, colour }) => {
  app.act.save('things', newId(), { page: 'notes', tab: 'note', title, stick: Number(colour), at: Date.now() });
  finish(app, 'Stuck on your Home.');
}, h('label', 'Your note', h('textarea', { name: 'title', required: true, maxlength: 300, rows: 3 })), h('fieldset.swatches', h('legend', 'Colour'), STICKY_COLOURS.map((c, i) => h('label', { style: { '--c': c } }, h('input', { type: 'radio', name: 'colour', value: i, checked: i === 0, 'aria-label': `Colour ${i + 1}` }), h('span')))), submit('Stick it on Home'));

export const startedForm = (label, done) => form(({ at }) => done(new Date(at).getTime()), h('div.with-button', input(label, 'at', { type: 'datetime-local', required: true }), submit('Save', { class: 'q' })));
