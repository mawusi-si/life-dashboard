import { avatar } from '../art/animals.js';
import { icon } from '../art/icons.js';
import { scene } from '../art/scenes.js';
import { VIBES } from '../art/vibes.js';
import { GREETINGS, partOfDay, RESET, STICKY_COLOURS } from '../content/words.js';
import { pet } from '../home/cards.js';
import { FIRST_SHOWN, shownWidgets } from '../home/widgets.js';
import { daysBetween, formatDay, mondayOf, weekday } from '../rules/dates.js';
import { dayFacts, drankEnough, knownDays, walked } from '../rules/days.js';
import { level, xpOn } from '../rules/progress.js';
import { taskLists } from '../rules/tasks.js';
import { all, items } from '../rules/world.js';
import { h } from '../ui/dom.js';
import { bar, btn, iconBtn } from '../ui/parts.js';

const AWAY_DAYS = 4;

// [id, name, icon, done, what a tap does]
function checks(app) {
  const w = app.world(), { today } = w, day = dayFacts(w, today), { act } = app;
  return [
    ['Slept', 'bed', day.sleep > 0, () => app.openSheet('sleep')], ['Up', 'alarm', day.wake, () => act.flip('wake')], ['Read', 'faith', day.read, () => act.flip('read')],
    ['Walked', 'shoe', walked(w, today), () => act.flip('walk')], ['Water', 'drop', drankEnough(w, today), () => act.oneMoreGlass()], ['Mood', 'smile', !!day.mood, () => app.openSheet('mood')],
  ];
}

// A new greeting on every visit and every part of the day. Tapping it gives another.
function greeting(app) {
  const part = partOfDay(new Date().getHours()), list = GREETINGS[part], { ui } = app;
  if (ui.hello?.part !== part) ui.hello = { part, n: Math.floor(Math.random() * list.length) };
  return list[ui.hello.n % list.length].map((text) => text.replace('{n}', app.world().settings.name));
}

// Null when the picture is a drawn scene, or a painting that isn't installed here.
function painting(app, id) {
  const p = app.texts.paintings().find((x) => x.id === id);
  return p ? h('img.pic', { src: `/img/paintings/${p.id}.jpg`, alt: `${p.title}, by ${p.artist}` }) : null;
}

function hero(app, list) {
  const w = app.world(), { settings } = w, done = list.filter(([, , on]) => on).length, [title, line] = greeting(app), url = app.photos.url(settings.hero);
  return h('section.hero', settings.hero ? url && h('img.pic', { src: url, alt: 'My photo', style: { '--at': settings.heroAt ?? '50%' } }) : painting(app, settings.pic) ?? scene(settings.pic ?? VIBES[settings.vibe]?.scene),
    h('div.say', h('p', `${formatDay(w.today, { weekday: 'long', day: 'numeric', month: 'long' })}${done ? `, ${done} of ${list.length} done` : ''}`), h('button.hello', { type: 'button', key: title, title: 'Another greeting', onclick: () => { app.ui.hello.n++; app.redraw(); } }, h('h1', title), h('span.hand', line))),
    h('button.change', { type: 'button', 'aria-label': 'Change picture', onclick: () => app.openSheet('hero') }, icon('photo'), h('span', 'Change picture')),
    h('div.walker', { style: { '--x': `${14 + done / list.length * 70}%` } }, pet(app, dayFacts(w, w.today).mood, level(w).n)));
}

function backCard(app) {
  const w = app.world(), { today } = w, last = knownDays(w).filter((day) => day < today && xpOn(w, day) > 0).pop(), away = last ? daysBetween(last, today) : 0;
  if (away < AWAY_DAYS || xpOn(w, today) > 0 || w.settings.backOff === today) return null;
  return h('section.card.back', { key: 'back' }, h('header', icon('smile'), h('div.grow', h('h2', `Welcome back, ${w.settings.name}`), h('small', `It’s been ${away} days`)), iconBtn('x', 'Close', () => app.act.settings({ backOff: today }))), h('p', 'Nothing to catch up on. One small thing is enough for today.'),
    h('div.row', btn('Quiet time', () => app.act.flip('read')), btn('A glass of water', () => app.act.oneMoreGlass(), { quiet: true }), btn('Log my mood', () => app.openSheet('mood'), { quiet: true })));
}

function sundayStrip(app) {
  const { today } = app.world(), done = Object.values(all(app.world(), 'weeks')[mondayOf(today)]?.reset ?? {}).filter(Boolean).length;
  if (weekday(today) !== 0 || done >= RESET.length) return null;
  return h('button.card.strip.call', { type: 'button', key: 'sunday', onclick: () => app.openSheet('reset') }, icon('week'), h('span.grow', h('b', 'Sunday reset: plan your week'), h('small', done ? `${done} of ${RESET.length} done` : 'Look back, pick a focus, then rest')), icon('right'));
}

// From Christmas to the end of January, once there is a year worth looking back on.
function wrappedStrip(app) {
  const w = app.world(), md = w.today.slice(5), year = +w.today.slice(0, 4) - (md <= '01-31' ? 1 : 0);
  if (!(md >= '12-25' || md <= '01-31') || knownDays(w).filter((day) => day.startsWith(`${year}-`) && xpOn(w, day) > 0).length < 14) return null;
  return h('a.card.strip.call', { key: 'wrapped', href: '#wrapped' }, icon('gift'), h('b.grow', `Your ${year} Wrapped is ready`), icon('right'));
}

function stickies(app) {
  const list = items(app.world(), 'things').filter((t) => t.page === 'notes' && t.stick !== undefined).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return list.length > 0 && h('div.stickies', { key: 'stickies' }, list.map((t) => h('div.sticky', { key: t.id, style: { '--c': STICKY_COLOURS[t.stick] ?? STICKY_COLOURS[0] } }, h('p', t.title), iconBtn('x', 'Take off Home', () => app.act.save('things', t.id, { stick: null }, { undo: 'Taken off Home. It’s still in Notes.' })))));
}

export function homePage(app) {
  const w = app.world(), { ui } = app, l = level(w), list = checks(app), late = taskLists(w).overdue.length, shown = shownWidgets(w.settings);
  return [hero(app, list),
    h('a.level', { href: '#insights' }, avatar(w.settings.av, l.n), h('span.grow', h('b', `Level ${l.n}: ${l.name}`), bar((l.xp - l.from) / (l.to - l.from)), h('small', `${l.xp.toLocaleString('en-GB')} XP, ${(l.to - l.xp).toLocaleString('en-GB')} to level ${l.n + 1}`))),
    h('div.checks', list.map(([name, picture, on, tap]) => h('button', { type: 'button', 'aria-pressed': !!on, onclick: tap }, h('span.dot', icon(on ? 'tick' : picture)), name))),
    h('div.wrap', backCard(app), wrappedStrip(app), sundayStrip(app), stickies(app), late > 0 && h('div.card.strip', { key: 'late' }, h('b.grow', `${late} unfinished task${late === 1 ? '' : 's'} from earlier`), btn('Bring to today', app.act.bringTasks, { quiet: true })),
      h('div.cols', { key: 'cards' }, shown.slice(0, ui.homeAll ? undefined : FIRST_SHOWN).map((x) => x.draw(app))),
      h('div.wrap.row.center', { key: 'end' }, shown.length > FIRST_SHOWN && btn(ui.homeAll ? 'Show less' : `Show ${shown.length - FIRST_SHOWN} more`, () => { ui.homeAll = !ui.homeAll; app.redraw(); }), btn([icon('pencil'), 'Edit my Home'], () => app.open('edit'), { quiet: true })))];
}
