import { undoOf } from '../data/merge.js';
import { party, toast, xpPop } from '../ui/moments.js';
import { addDays } from '../rules/dates.js';
import { dayFacts, glassGoal } from '../rules/days.js';
import { currentFast, finishedFast } from '../rules/fasting.js';
import { tickChore } from '../rules/chores.js';
import { level, totalXp } from '../rules/progress.js';
import { changeGoal } from '../rules/goals.js';
import { canAddTop, taskLists } from '../rules/tasks.js';
import { all } from '../rules/world.js';
import { avatar } from '../art/animals.js';

export const newId = () => crypto.randomUUID();
const UNDO_MS = 9000; // a little longer than the Undo button is shown
const DAY_FLAGS = new Set(['wake', 'read', 'walk', 'bed']);

// Everything a tap can do to saved data. Pages call these and never touch the store.
export function createActions(app) {
  const act = {
    // Runs some saving and shows the XP it earned.
    reward(work) {
      const before = app.world(), was = level(before);
      work();
      const after = app.world(), gained = totalXp(after) - totalXp(before), now = level(after);
      if (gained > 0) xpPop(gained);
      if (now.n > was.n) party(`Level ${now.n}: ${now.name}`, avatar(after.settings.av, now.n));
    },
    // undo is the message shown with an Undo button.
    save(kind, key, change, { undo } = {}) {
      const old = all(app.world(), kind)[key];
      act.reward(() => app.store.change(kind, key, change));
      if (undo) toast(undo, () => app.store.change(kind, key, undoOf(old, change)));
    },
    // For changes that depend on the newest copy: change gets the record and returns the new one.
    edit: (kind, key, change) => act.reward(() => app.store.edit(kind, key, change)),
    // Photos and book files go for good only when Undo was not used.
    remove(kind, item, undo) {
      act.save(kind, item.id, null, { undo });
      const files = [item.photo, item.blob].filter(Boolean);
      if (files.length) setTimeout(() => { if (app.store && !all(app.world(), kind)[item.id]) files.forEach(app.photos.remove); }, UNDO_MS);
    },
    settings: (change, options) => act.save('settings', 'main', change, options),
    day(change, day = app.world().today, options) {
      if (day > app.world().today) { toast('That day hasn’t come yet. You can tick it when it does.'); return; }
      act.save('days', day, change, options);
    },
    flip: (name, day = app.world().today) => act.day({ [name]: !all(app.world(), 'days')[day]?.[name] }, day),
    flipIn: (group, id, day = app.world().today) => act.day({ [group]: { [id]: !all(app.world(), 'days')[day]?.[group]?.[id] } }, day),
    mood(mood, day = app.world().today) { act.day({ mood: dayFacts(app.world(), day).mood === mood ? null : mood }, day); },

    // Tapping the last full glass empties it again.
    glass(n, day = app.world().today) { const have = dayFacts(app.world(), day).water ?? 0; act.day({ water: Math.max(0, Math.min(40, n === have ? n - 1 : n)) }, day); },
    oneMoreGlass: (day = app.world().today) => act.day({ water: Math.min(40, (dayFacts(app.world(), day).water ?? 0) + 1) }, day),

    habit(h, day = app.world().today) {
      if (h.own) act.flipIn('hab', h.id, day);
      else if (DAY_FLAGS.has(h.id)) act.flip(h.id, day);
      else if (h.id === 'water') { const goal = glassGoal(app.world(), day); act.day({ water: h.on(day) ? 0 : goal }, day, { undo: h.on(day) ? 'Water set to zero.' : `Water set to ${goal} glasses.` }); } else if (h.id === 'pages') toast('This ticks itself when you reach your page goal.');
      else app.openSheet(h.id);
    },

    addTask({ text, when = 'today', due, time, top = false, day = app.world().today }) {
      const id = newId();
      if (top && !canAddTop(app.world(), day)) { toast('Your Top 3 is full. Finish or remove one first.'); return false; }
      act.save('todos', id, { text, ...(due ? { due } : when === 'today' && !top ? { due: day } : {}), ...(time ? { time } : {}), ...(top ? { top: day } : {}) });
      return true;
    },
    task(t) { act.save('todos', t.id, { done: t.done ? null : app.world().today }); },
    promote(t) {
      const { today } = app.world();
      if (!canAddTop(app.world(), today)) { toast('Your Top 3 is full. Finish or remove one first.'); return; }
      act.save('todos', t.id, { top: today }, { undo: 'Added to today’s Top 3.' });
    },
    // A new goal never rewrites earlier days, so its history is replaced as a whole.
    goal(field, value) {
      const world = app.world(), facts = dayFacts(world, world.today);
      const achieved = { stepGoal: facts.steps, water: (facts.water ?? 0) / 2, sleep: facts.sleep, pages: facts.pages, fastGoal: 0 }[field] ?? 0;
      const { waits } = changeGoal(world, field, value, achieved);
      app.store.edit('settings', 'main', (s) => ({ ...s, ...changeGoal({ ...world, settings: { ...world.settings, ...s } }, field, value, achieved).settings }));
      if (waits) toast('You already met today’s goal, so the new one starts tomorrow.');
    },

    startFocus(minutes) { app.ui.focus = { end: Date.now() + minutes * 60_000, minutes }; app.redraw(); },
    stopFocus() { app.ui.focus = null; app.redraw(); },
    checkFocus(now) {
      if (!app.ui.focus || now < app.ui.focus.end) return;
      app.ui.focus = null;
      const { today } = app.world();
      act.day({ focus: Math.min(99, (all(app.world(), 'days')[today]?.focus ?? 0) + 1) });
      party('Focus session done. Take a breath.');
    },
    removeTask(t) { act.save('todos', t.id, null, { undo: 'Task removed.' }); },
    bringTasks() {
      const { today } = app.world(), late = taskLists(app.world()).overdue;
      late.forEach((t) => app.store.change('todos', t.id, { due: today }));
      toast(late.length === 1 ? 'Moved to today.' : `${late.length} tasks moved to today.`, () => late.forEach((t) => app.store.change('todos', t.id, { due: t.due })));
    },
    chore(c) { act.save('chores', c.id, tickChore(c, app.world().today)); act.day({ jobs: { [c.id]: c.last !== app.world().today || null } }); },

    startFast(at = Date.now()) {
      const now = Date.now();
      if (!(at <= now) || now - at > 72 * 3_600_000) { toast('Choose a time in the last three days.'); return false; }
      act.settings({ fastStart: Math.round(at) });
      return true;
    },
    endFast(at = Date.now()) {
      const world = app.world(), fast = currentFast(world);
      if (!fast) return false;
      if (at < fast.start || at > Date.now()) { toast('Choose a time after your fast began and before now.'); return false; }
      const saved = finishedFast(fast, Math.round(at)), id = newId();
      if (saved) act.save('fasts', id, saved);
      app.store.change('settings', 'main', { fastStart: null });
      toast(saved ? `Fast saved: ${((saved.end - saved.start) / 3_600_000).toFixed(1)} hours.` : 'Under 15 minutes, so it wasn’t saved.', () => { if (saved) app.store.change('fasts', id, null); app.store.change('settings', 'main', { fastStart: fast.start }); });
      return true;
    },
    dropFast() { const { fastStart } = app.world().settings; act.settings({ fastStart: null }); toast('Fast not saved.', () => act.settings({ fastStart })); },

    // The old photo is deleted only once the new one is safely saved.
    async photo(file, save, old) {
      toast('Saving your photo…');
      try {
        save(await app.photos.add(file));
        await app.store.saveNow();
        if (!app.store.unsaved) { toast('Photo saved.'); if (old) app.photos.remove(old); }
      } catch (e) { toast(e.message); }
    },
    yesterday: () => addDays(app.world().today, -1),
  };
  return act;
}
