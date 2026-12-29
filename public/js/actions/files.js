import { readHealthFile } from '../import/apple-health.js';
import { readCalendarFile } from '../import/calendar-file.js';
import { ImportProblem } from '../import/problem.js';
import { toast } from '../ui/moments.js';

const REDRAW_EVERY = 8_000_000; // bytes

// Files from other apps. They are read on the device, and only the result is saved.
export function fileActions(app, act) {
  async function bring(name, file, read) {
    if (app.ui.file?.busy) return;
    const say = (text, busy = false, bad = false) => { app.ui.file = { name, text, busy, bad }; app.redraw(); };
    say('Reading your file…', true);
    try { say(await read(say)); } catch (e) { say(e instanceof ImportProblem ? e.message : 'This file couldn’t be read.', false, true); }
  }
  return {
    health: (file) => bring('health', file, async (say) => {
      let shown = 0;
      const data = await readHealthFile(file, app.world().today, (bytes) => { if (bytes - shown > REDRAW_EVERY) { shown = bytes; say(`Reading your file… ${Math.round(bytes / 1e6)} MB so far`, true); } });
      act.edit('health', 'import', () => data);
      return 'Done. Anything you typed yourself was kept.';
    }),
    calendar: (file) => bring('calendar', file, async () => {
      if (file.size > 20_000_000) throw new ImportProblem('This calendar file is too big. Export a single calendar.');
      const { data, skippedRules, unknownZones, tooMany } = readCalendarFile(await file.text(), app.world().today);
      act.edit('gcal', 'main', () => data);
      return [`${data.events.length} ${data.events.length === 1 ? 'event' : 'events'} added.`, skippedRules && `${skippedRules} repeating events used a rule I can’t follow, so only their first date is shown.`, unknownZones.length && `Times in ${unknownZones.slice(0, 3).join(', ')} may be off.`, tooMany && 'There were more, but only the nearest are kept.'].filter(Boolean).join(' ');
    }),
    forget(kind, key, message) { act.save(kind, key, null, { undo: message }); app.ui.file = null; },
    copy: async (text) => { try { await navigator.clipboard.writeText(text); toast('Copied.'); } catch { toast('Couldn’t copy. Select it and copy it yourself.'); } },
  };
}
