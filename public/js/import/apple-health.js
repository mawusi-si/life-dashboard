import { addDays } from '../rules/dates.js';
import { ImportProblem } from './problem.js';
import { chunksOf } from './stream.js';
import { openZip } from './zip.js';

const DAYS_KEPT = 400, TAIL = 4000, POUND = 0.45359237, EVENING_MS = 6 * 3_600_000;
const FLOW = { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy', Unspecified: 'Medium' };
const RECORD = /<Record (?:[^">]|"[^"]*")*>/y;
const read = (record, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(record)?.[1] ?? '';

// "2027-01-04 22:10:00 +0000": the clock time where the person was. Kept as written, never moved to another zone.
const wallMs = (text) => { const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)/.exec(text); return m ? Date.parse(`${m[1]}T${m[2]}Z`) : NaN; };
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

function covered(intervals) {
  let total = 0, until = -Infinity;
  for (const [from, to] of intervals.sort((a, b) => a[0] - b[0])) { total += Math.max(0, to - Math.max(from, until)); until = Math.max(until, to); }
  return total;
}

// Fed one piece of the export at a time, because these files can be several gigabytes.
export function healthCollector(today) {
  const oldest = addDays(today, -DAYS_KEPT), steps = new Map(), sleep = new Map(), weight = new Map(), flow = new Map();
  const inRange = (day) => day >= oldest && day <= today;
  const nested = (map, day, source, make) => { const d = map.get(day) ?? new Map(); map.set(day, d); if (!d.has(source)) d.set(source, make()); return d; };
  let rest = '', found = 0;

  function take(record) {
    const type = read(record, 'type'), source = read(record, 'sourceName'), value = read(record, 'value'), startText = read(record, 'startDate'), start = wallMs(startText);
    if (Number.isNaN(start)) return;
    if (type === 'HKQuantityTypeIdentifierStepCount') {
      const day = dayOf(start), n = Number(value);
      if (inRange(day) && n > 0 && n < 200_000) { const d = nested(steps, day, source, () => 0); d.set(source, d.get(source) + n); found++; }
    } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis' && value.includes('SleepAnalysisAsleep')) {
      const end = wallMs(read(record, 'endDate'));
      if (!(end > start) || end - start > 86_400_000) return;
      const day = dayOf(end + EVENING_MS); // sleep after 6 pm belongs to the next morning
      if (inRange(day)) { nested(sleep, day, source, () => []).get(source).push([start, end]); found++; }
    } else if (type === 'HKQuantityTypeIdentifierBodyMass') {
      const day = dayOf(start), kg = Number(value) * (read(record, 'unit') === 'lb' ? POUND : 1);
      if (inRange(day) && kg >= 25 && kg <= 350 && !(weight.get(day)?.at > start)) { weight.set(day, { at: start, kg: Math.round(kg * 10) / 10 }); found++; }
    } else if (type === 'HKCategoryTypeIdentifierMenstrualFlow') {
      const level = FLOW[/(Light|Medium|Heavy|Unspecified)$/.exec(value)?.[1]], day = dayOf(start), rank = Object.keys(FLOW);
      if (level && inRange(day) && !(rank.indexOf(flow.get(day)) > rank.indexOf(level))) { flow.set(day, level); found++; }
    }
  }

  return {
    add(text) {
      const seen = rest + text;
      let i = 0;
      for (;;) {
        const start = seen.indexOf('<Record ', i);
        if (start < 0) { rest = seen.slice(Math.max(i, seen.length - 7)); return; } // may end in half of "<Record "
        RECORD.lastIndex = start;
        const record = RECORD.exec(seen);
        if (record) { take(record[0]); i = RECORD.lastIndex; continue; }
        if (seen.length - start < TAIL) { rest = seen.slice(start); return; } // the next piece finishes it
        i = start + 8; // far too long to be a real one
      }
    },
    result() {
      if (!found) throw new ImportProblem('No steps, sleep, weight or period days from the last 400 days were found.');
      // A phone and a watch count the same walk, so the larger one is used, never the sum.
      const best = (map, size) => Object.fromEntries([...map].map(([day, d]) => [day, Math.max(...[...d.values()].map(size))]));
      return {
        at: today, steps: best(steps, Math.round), sleep: best(sleep, (list) => Math.min(24, Math.round(covered(list) / 360_000) / 10)),
        weight: Object.fromEntries([...weight].map(([d, w]) => [d, w.kg])), flow: Object.fromEntries(flow),
      };
    },
  };
}

export async function readHealthFile(file, today, onProgress = () => {}) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer()), zipped = head[0] === 0x50 && head[1] === 0x4b;
  let source = file;
  if (zipped) {
    const zip = await openZip(file), name = zip.names.find((n) => /(^|\/)[^/]+\.xml$/.test(n) && !/_cda\.xml$/.test(n));
    if (!name) throw new ImportProblem('Choose the export.zip file that the Health app made.');
    source = await zip.stream(name);
  } else source = file.stream();
  const collector = healthCollector(today), decoder = new TextDecoder();
  let bytes = 0;
  try {
    for await (const chunk of chunksOf(source)) { collector.add(decoder.decode(chunk, { stream: true })); onProgress(bytes += chunk.length); }
  } catch (e) { throw e instanceof ImportProblem ? e : new ImportProblem('This file is damaged. Try exporting it again.'); }
  return collector.result();
}
