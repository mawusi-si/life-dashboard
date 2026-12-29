import { newId } from '../actions/index.js';
import { amountOf } from '../actions/life.js';
import { spendForm } from '../frame/forms.js';
import { HABIT_COLOURS } from '../content/words.js';
import { formatDay, monthOf } from '../rules/dates.js';
import { categories, monthMoney, portfolio } from '../rules/money.js';
import { formatMoney } from '../rules/numbers.js';
import { all, items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { bar, btn, card, choice, chip, empty, field, form, iconBtn, input, more, numberInput, percent, submit, tick } from '../ui/parts.js';
import { about, cols, monthName, monthNav, pageTop, wide } from './shared.js';

const LOG_SHOWN = 8, colour = (i) => HABIT_COLOURS[i % HABIT_COLOURS.length];

function budgetCard(app, m, cash) {
  const { settings } = app.world(), own = m.byCategory.filter((c) => c.id);
  const row = (c) => h('div.part', { key: c.id ?? 'none' }, h('span', c.name), c.budget > 0 && bar(c.spent / c.budget, c.spent > c.budget ? '#B0233A' : undefined), h('small', { class: c.budget > 0 && c.spent > c.budget && 'bad' }, c.budget > 0 ? `${cash(c.spent)} of ${cash(c.budget)}` : c.spent ? `${cash(c.spent)}, no limit` : 'Nothing yet'));
  return card({ key: 'budget', icon: 'money', title: 'Budget', sub: settings.lock ? 'Locked, so it can’t change by accident' : 'Set a limit for each part' }, h('div.stack.parts', m.byCategory.map(row)), settings.lock ? btn('Unlock my budget', () => app.act.settings({ lock: false }), { quiet: true })
    : more(app, 'budget', 'Set my amounts', () => [own.map((c) => h('div.with-button', { key: c.id }, field(c.name, c.budget, (n) => app.life.budget(c.id, n), { type: 'number', min: 0, max: 1e9, placeholder: 'No limit' }), iconBtn('x', `Remove ${c.name}`, () => app.life.dropCategory(c.id)))), form(({ name }) => app.life.addCategory(name), h('div.with-button', input('New category', 'name', { required: true, maxlength: 40 }), submit('Add', { class: 'q' }))), btn('Lock these amounts', () => app.act.settings({ lock: true }))]));
}
function whereCard(m, month, cash) {
  const used = m.byCategory.filter((c) => c.spent > 0);
  let at = 0;
  const parts = used.map((c, i) => { const from = at; at += c.spent / m.spent * 100; return `${colour(i)} ${from.toFixed(1)}% ${at.toFixed(1)}%`; });
  return card({ key: 'where', icon: 'insights', title: 'Where it went', sub: monthName(month) }, used.length ? h('div.side', h('div.pie', { style: { '--parts': parts.join(', ') } }, h('b', cash(m.spent))), h('ul.list.grow', used.map((c, i) => h('li', { key: c.id }, h('u.dot', { style: { '--c': colour(i) } }), h('span.grow', c.name), h('b', `${Math.round(c.spent / m.spent * 100)}%`))))) : empty('Your first expense starts this chart.'));
}
function billsCard(app, m, month, cash) {
  const cats = Object.entries(categories(app.world())).sort(([, a], [, b]) => a.order - b.order).map(([id, c]) => [id, c.name]), DAY = { type: 'number', min: 1, max: 31, whole: true };
  const add = ({ name, amount, day, cat }) => { const n = amountOf(amount), due = n === null ? null : amountOf(day, { most: 31 }); if (due === null) return false; app.act.save('bills', newId(), { name, amount: n, day: Math.round(due), cat, from: month }); return true; };
  const row = (b) => [h('li', { key: b.id }, tick(b.paid, b.name, () => app.life.payBill(b, month), `${cash(b.amount)}, due ${formatDay(b.due)}`), iconBtn('pencil', `Change ${b.name}`, () => { app.ui.edit = app.ui.edit === b.id ? null : b.id; app.redraw(); }), iconBtn('x', `Remove ${b.name}`, () => app.life.endBill(b, month))),
    app.ui.edit === b.id && h('li', { key: `${b.id}-edit` }, h('div.two.grow', field('Amount', all(app.world(), 'bills')[b.id].amount, (amount) => app.act.save('bills', b.id, { amount }), { type: 'number', min: 0, max: 1e9 }), field('Due on day', b.day, (day) => app.act.save('bills', b.id, { day }), DAY)))];
  return card({ key: 'bills', icon: 'tasks', title: 'Monthly bills', sub: 'Tick each one when it’s paid', tone: 'butter' }, m.bills.length ? h('ul.list', m.bills.map(row)) : empty('No bills this month.'), more(app, 'bill', 'Add a bill', () => form(add, input('Bill', 'name', { required: true }), h('div.two', numberInput('Amount', 'amount', { required: true }), numberInput('Due on day', 'day', { required: true, inputmode: 'numeric' })), choice('Category', 'cat', cats), submit('Add bill'))));
}
function jarsCard(app, cash) {
  const add = ({ name, goal }) => { const n = amountOf(goal); if (n === null) return false; app.act.save('jars', newId(), { name, goal: n, saved: 0 }); return true; }, amount = (label) => numberInput(label, 'amount', { required: true });
  const jar = (j) => h('div.jar', { key: j.id }, h('div.glass', { style: { '--p': percent((j.saved ?? 0) / (j.goal || 1)) }, 'aria-hidden': 'true' }), h('div.stack', h('div.side', h('b.grow', j.name), iconBtn('x', `Remove ${j.name}`, () => app.act.save('jars', j.id, null, { undo: 'Jar removed.' }))), h('small', `${cash(j.saved ?? 0)} of ${cash(j.goal ?? 0)}`),
    form((v) => app.life.jar(j, v.amount, 1), h('div.with-button', amount('Put in'), submit('Add', { class: 'q', 'aria-label': `Put money in ${j.name}` }))), more(app, `jar-${j.id}`, 'Take some out', () => form((v) => app.life.jar(j, v.amount, -1), h('div.with-button', amount('Take out'), submit('Take', { class: 'q' }))))));
  return card({ key: 'jars', icon: 'star', title: 'Savings jars', sub: 'Watch them fill', tone: 'mint' }, items(app.world(), 'jars').map(jar), more(app, 'jar', 'New jar', () => form(add, h('div.two', input('Saving for', 'name', { required: true }), numberInput('Goal', 'goal', { required: true })), submit('Add jar'))));
}
function logCard(app, month, cash) {
  const w = app.world(), known = categories(w), list = items(w, 'spend').filter((e) => e.date && monthOf(e.date) === month).sort((a, b) => b.date.localeCompare(a.date)), shown = app.ui.all ? list : list.slice(0, LOG_SHOWN);
  return card({ key: 'log', icon: 'notes', title: 'Money log', sub: monthName(month, true) }, list.length ? h('ul.list', shown.map((e) => h('li', { key: e.id }, h('span.grow', h('b', e.income ? 'Extra income' : known[e.cat]?.name ?? 'No category'), h('small', [formatDay(e.date), e.note].filter(Boolean).join(', '))), h('b', { class: e.income && 'good' }, `${e.income ? '+' : ''}${cash(e.amount)}`), iconBtn('x', `Remove ${cash(e.amount)} from ${formatDay(e.date)}`, () => app.act.save('spend', e.id, null, { undo: 'Entry removed.' }))))) : empty('Nothing logged this month.'), list.length > shown.length && btn(`Show all ${list.length}`, () => { app.ui.all = true; app.redraw(); }, { quiet: true }));
}

const MARKETS = { GSE: 'Ghana Stock Exchange', US: 'US market' };
function sharesCard(app) {
  const w = app.world(), p = portfolio(w), gain = (value, cost, currency) => h('b', { class: value < cost ? 'bad' : 'good' }, `${value < cost ? '' : '+'}${formatMoney(value - cost, currency)}`), valued = p.rows.filter((r) => r.value);
  const row = (r, i) => { const key = `${r.exchange}:${r.ticker}`, open = app.ui.edit === key, lots = items(w, 'holdings').filter((x) => x.ticker === r.ticker && x.exchange === r.exchange).sort((a, b) => (b.buy_date ?? '').localeCompare(a.buy_date ?? ''));
    return [h('li', { key }, h('u.dot', { style: { '--c': colour(i) } }), h('span.grow', h('b', r.ticker), h('small', `${r.quantity.toLocaleString('en-GB')} shares${r.price === null ? ', no price yet' : ` at ${formatMoney(r.price, r.currency)}${r.priceDate ? `, ${formatDay(r.priceDate)}` : ''}`}`)), r.value !== null && h('span.end', formatMoney(r.value, r.currency), h('br'), gain(r.value, r.cost, r.currency)), iconBtn(open ? 'x' : 'right', `${open ? 'Close' : 'See'} purchases of ${r.ticker}`, () => { app.ui.edit = open ? null : key; app.redraw(); })),
      open && h('li', { key: `${key}-lots` }, h('div.grow.stack', h('small', `Average cost with fees: ${formatMoney(r.cost / (r.quantity || 1), r.currency)}`), lots.map((x) => h('div.side', { key: x.id }, h('small.grow', `${x.buy_date ? formatDay(x.buy_date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'No date'}: ${x.quantity} at ${formatMoney(x.buy_price ?? 0, r.currency)}`), iconBtn('x', `Remove the purchase of ${x.quantity} ${r.ticker}`, () => app.act.save('holdings', x.id, null, { undo: 'Purchase removed.' })))), form((v) => app.life.price(lots, v.price), h('div.with-button', numberInput('Type a newer price', 'price', { required: true }), submit('Save', { class: 'q' })))))]; };
  return card({ key: 'portfolio', icon: 'insights', title: 'Portfolio', sub: 'At the prices you type, before dividends', tone: 'lilac' }, Object.entries(p.totals).map(([currency, t]) => h('div.side.apart', { key: currency }, h('div', h('small', currency === 'GHS' ? MARKETS.GSE : MARKETS.US), h('p.big', formatMoney(t.value, currency)), h('small', `You put in ${formatMoney(t.cost, currency)} with fees`)), h('p.end', gain(t.value, t.cost, currency), t.cost > 0 && h('small', ` ${((t.value / t.cost - 1) * 100).toFixed(1)}%`)))),
    p.together !== null && h('small', `Together about ${formatMoney(p.together, 'GHS')} at ${w.settings.fx} cedis to the dollar.`), valued.length > 0 && h('div.shares', { 'aria-hidden': 'true' }, valued.map((r) => h('i', { style: { '--n': r.value, '--c': colour(p.rows.indexOf(r)) } }))), p.rows.length ? h('ul.list', p.rows.map(row)) : empty('Add what you own to see how it’s doing.'),
    more(app, 'shares', 'Add shares', () => form(app.life.shares, choice('Market', 'exchange', Object.entries(MARKETS)), h('div.two', input('Ticker', 'ticker', { required: true, placeholder: 'MTNGH', maxlength: 12 }), numberInput('How many', 'quantity', { required: true }), numberInput('Price paid for each', 'buy_price', { required: true }), input('Date bought', 'buy_date', { type: 'date', min: '1990-01-01', max: w.today }), numberInput('Fees', 'fees')), submit('Add shares'))), field('Cedis to one US dollar', w.settings.fx, (fx) => app.act.settings({ fx }), { type: 'number', min: 0.01, max: 1e6 }));
}

export function moneyPage(app) {
  const w = app.world(), month = app.month(), m = monthMoney(w, month), cash = (n) => formatMoney(n, w.settings.currency), saved = all(w, 'months')[month] ?? {};
  const tiles = [['Income', m.income], ['Spent', m.spent], ['Bills to pay', m.owing], ...(m.saved ? [['Put in jars', m.saved]] : []), ['Left', m.left]];
  return [pageTop(app, 'Money', 'Know where it goes, then help it grow', 'calm'), about(month, wide(monthNav(app), h('div.tiles', tiles.map(([name, n]) => h('div.card', { key: name }, h('small', name), h('p.big', { class: name === 'Left' && n < 0 && 'bad' }, cash(n)))))),
    cols(card({ key: 'add', icon: 'plus', title: 'Add money in or out', tone: 'pink' }, spendForm(app)), budgetCard(app, m, cash), whereCard(m, month, cash), billsCard(app, m, month, cash), jarsCard(app, cash), logCard(app, month, cash), card({ key: 'income', icon: 'money', title: 'Monthly income', sub: 'What usually comes in' }, field('Income each month', w.settings.income, (income) => app.act.settings({ income }), { type: 'number', min: 0, max: 1e9 }))),
    wide(h('h2.section', 'My shares')), cols(sharesCard(app), card({ key: 'notes', icon: 'journal', title: 'My market notes', sub: monthName(month, true) }, field('What I read and what I think', saved.market, (market) => app.act.save('months', month, { market }), { rows: 6 }), h('small', 'For your own thinking. This app doesn’t give financial advice, and shares can lose value.'))))];
}
