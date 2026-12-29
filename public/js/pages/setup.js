import { avatar, HAIR, HAIR_COLOURS, SKINS } from '../art/animals.js';
import { VIBES } from '../art/vibes.js';
import { level } from '../rules/progress.js';
import { h } from '../ui/dom.js';
import { btn, card, chip, field, filePicker, iconBtn, picker } from '../ui/parts.js';
import { clock, formatDay } from '../rules/dates.js';
import { bedtime } from '../rules/days.js';
import { eatingWindow, GENTLE_HOURS } from '../rules/fasting.js';
import { all } from '../rules/world.js';
import { fileNote, healthCard } from './body.js';
import { securityCards } from './security.js';
import { vibePicker } from './gate.js';
import { pageTop, plural } from './shared.js';

const LOOKS = [['blush', 'Blush', '#C22B66'], ['lilac', 'Lilac', '#7A45C4'], ['mint', 'Mint', '#1F7A56'], ['butter', 'Butter', '#A65A0A'], ['sky', 'Sky', '#2B62B5']];
const HAIR_NAMES = { puff: 'Puff', afro: 'Afro', braids: 'Braids', short: 'Short', wrap: 'Head wrap', long: 'Long' };

const CURRENCIES = ['GHS', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'ZAR', 'CAD', 'AUD', 'INR'], VERSIONS = ['BSB', 'NIV', 'KJV', 'NKJV', 'NLT', 'ESV', 'AMP'];
const OPTIONAL = new Set(['startWeight', 'goalWeight', 'lastPeriod', 'income', 'fx']);

export function setupPage(app) {
  const w = app.world(), { settings: s } = w, av = { skin: 3, hair: 'puff', colour: 0, ...s.av }, set = (change) => app.act.settings({ av: { ...av, ...change } });
  const swatches = (label, colours, now, pick) => [h('h3', label), h('div.colours', colours.map((c, i) => h('button', { type: 'button', style: { '--c': c }, 'aria-pressed': now === i, 'aria-label': `${label} ${i + 1}`, onclick: () => pick(i) })))];
  return [pageTop(app, 'Settings', 'Make it feel like you'), h('div.wrap.stack', h('div.cols',
    card({ key: 'vibe', icon: 'glowup', title: 'Vibe', sub: `${VIBES[s.vibe]?.name ?? 'Giraffe'} is on` }, vibePicker(s.vibe, (vibe) => app.act.settings({ vibe, pic: null }))),
    card({ key: 'me', icon: 'smile', title: 'Me' }, h('div.side', h('div.avatar', avatar(av, level(w).n)), h('div.grow', field('My name', s.name, (v) => v && app.act.settings({ name: v }), { maxlength: 40 }))), h('h3', 'Hair'), h('div.row', HAIR.map((x) => chip(av.hair === x, HAIR_NAMES[x], () => set({ hair: x })))), swatches('Hair colour', HAIR_COLOURS, av.colour, (colour) => set({ colour })), swatches('Skin', SKINS, av.skin, (skin) => set({ skin }))),
    card({ key: 'look', icon: 'style', title: 'Colours', sub: 'On top of your vibe' }, h('div.row', chip(!s.theme, 'From my vibe', () => app.act.settings({ theme: null })), LOOKS.map(([id, name]) => chip(s.theme === id, name, () => app.act.settings({ theme: id }))))),
    goalCards(app)), h('h2.section', { key: 'files' }, 'Other apps'), h('div.cols', { key: 'apps' }, bibleCard(app), calendarCard(app), healthCard(app), tabsCard(app), phoneCard()), h('h2.section', { key: 'safe' }, 'Security and data'), h('p.soft', { key: 'who' }, `Signed in as ${app.user}`), h('div.cols', { key: 'security' }, securityCards(app)))];
}

function goalCards(app) {
  const w = app.world(), { settings: s } = w, { act } = app, eat = eatingWindow(w, w.today), n = (min, max, whole = true) => ({ type: 'number', min, max, whole });
  const plain = (label, name, options) => field(label, s[name], (v) => (v !== null || OPTIONAL.has(name)) && act.settings({ [name]: v }), options), dated = (label, name, options) => field(label, s[name], (v) => v !== null && act.goal(name, v), options);
  return [card({ key: 'mornings', icon: 'alarm', title: 'Mornings and sleep', sub: `Lights out by ${clock(bedtime(w))}`, tone: 'butter' }, h('div.two', plain('Wake up', 'wake', { type: 'time' }), plain('Morning walk', 'walk', { type: 'time' }), dated('Hours of sleep', 'sleep', n(4, 12, false)))),
    card({ key: 'health', icon: 'fitness', title: 'Health goals', sub: 'New goals never change earlier days', tone: 'mint' }, h('div.two', dated('Steps a day', 'stepGoal', n(500, 60000)), plain('Step days a week', 'stepDays', n(1, 7)), dated('Litres of water a day', 'water', n(0.5, 6, false)), plain('Tennis days a week', 'tennis', n(0, 7)), dated('Pages a day', 'pages', n(1, 500)), plain('Starting weight (kg)', 'startWeight', n(25, 350, false)), plain('Goal weight (kg)', 'goalWeight', n(25, 350, false))), h('small', 'Weight is optional. Leave it empty if it doesn’t help you.')),
    card({ key: 'fasting', icon: 'clock', title: 'Fasting', sub: `Today’s eating window: ${clock(eat.opens)} to ${clock(eat.closes)}`, tone: 'lilac' }, h('div.two', dated('Hours of fasting', 'fastGoal', n(12, 20)), plain('First meal at', 'eatFrom', { type: 'time' })), picker('Around my period', s.soft, [['on', `Gentler, ${GENTLE_HOURS} hours`], ['off', 'Same as always']], (soft) => act.settings({ soft })), h('small', 'Gentler days run from three days before your period until it ends. Ask a doctor first if you take regular medicine, have diabetes, are pregnant or breastfeeding, or have had an eating disorder.')),
    card({ key: 'cycle', icon: 'cycle', title: 'Cycle', sub: 'After three logged periods, your own average is used', tone: 'pink' }, h('div.two', plain('Last period started', 'lastPeriod', { type: 'date', min: '2020-01-01', max: w.today }), plain('Usual cycle, in days', 'cycleLen', n(20, 45)), plain('Usual period, in days', 'periodLen', n(2, 10)))),
    card({ key: 'money', icon: 'money', title: 'Money' }, h('div.two', picker('Currency', s.currency, CURRENCIES.map((c) => [c, c]), (currency) => act.settings({ currency })), plain('Income each month', 'income', n(0, 1e9, false)), plain('Cedis to one US dollar', 'fx', n(0.01, 1e6, false))), h('small', 'Changing the currency changes the sign shown. It doesn’t convert amounts.'))];
}
const bibleCard = (app) => { const { bapp, bver } = app.world().settings; return card({ key: 'bible', icon: 'faith', title: 'My Bible app', sub: 'Where the reading links open' }, h('div.two', picker('App', bapp, [['youversion', 'YouVersion'], ['gateway', 'Bible Gateway']], (v) => app.act.settings({ bapp: v })), picker('Version', bver, VERSIONS.map((v) => [v, v]), (v) => app.act.settings({ bver: v })))); };
function calendarCard(app) {
  const saved = all(app.world(), 'gcal').main;
  return card({ key: 'calendar', icon: 'month', title: 'Calendar', sub: saved?.at ? `${plural(saved.events?.length ?? 0, 'event')}, brought in ${formatDay(saved.at)}` : 'Bring in Google, Apple or Outlook events' }, fileNote(app, 'calendar'), h('ol.how', h('li', 'Export your calendar as an .ics file.'), h('li', 'Choose that file here. A newer file replaces the older one.')),
    filePicker('Choose .ics file', app.files.calendar, { cls: 'btn', accept: '.ics,text/calendar' }), h('small', 'In Google Calendar on a computer: Settings, Import and export, Export. Unzip it first.'), saved && h('div.row', chip(false, 'Remove these events', () => app.files.forget('gcal', 'main', 'Calendar events removed.'))));
}
const tabsCard = (app) => { const own = Object.entries(app.world().settings.sections ?? {}); return card({ key: 'tabs', icon: 'section', title: 'My own tabs', sub: 'Birthdays, projects, plants, anything' }, own.length > 0 && h('ul.list', own.map(([id, s]) => h('li', { key: id }, h('a.grow', { href: `#tab-${id}` }, s.name), iconBtn('x', `Remove ${s.name}`, () => app.act.settings({ sections: { [id]: null } }, { undo: 'Tab removed. What you wrote is kept.' }))))), btn('Add a tab', () => app.openSheet('tab'), { quiet: true })); };
const phoneCard = () => card({ key: 'home-screen', icon: 'photo', title: 'On your phone and tablet' }, h('p', 'Sign in on each one. What you save on one shows on the others.'), h('p', 'For an icon, open this page in Safari, tap Share, then Add to Home Screen.'));
