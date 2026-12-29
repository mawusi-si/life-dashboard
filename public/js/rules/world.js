import { localDay } from './dates.js';

const DEFAULTS = {
  name: 'friend', vibe: 'giraffe', wake: '06:00', walk: '06:30', eatFrom: '12:00', soft: 'on',
  stepGoal: 10000, stepDays: 7, water: 3, sleep: 7.5, tennis: 3, pages: 20, fastGoal: 16, books: 12,
  cycleLen: 28, periodLen: 5, currency: 'GHS', bapp: 'youversion', bver: 'BSB',
};
const EMPTY = Object.freeze({});

// One unchanging picture of the saved data at one moment. Every rule takes it as its first
// argument, so rules never read the clock or the network and tests can choose both.
// data is { kind: { key: record } }. shelf is the list of monthly books.
export function makeWorld({ data = {}, now = Date.now(), today = localDay(now), shelf = [] } = {}) {
  return { data, now, today, shelf, settings: { ...DEFAULTS, ...data.settings?.main }, memo: new Map() };
}

// Works something out once per world.
export function once(world, name, work) {
  if (!world.memo.has(name)) world.memo.set(name, work());
  return world.memo.get(name);
}

export const all = (world, kind) => world.data[kind] ?? EMPTY;
export const items = (world, kind) => once(world, `items:${kind}`, () => Object.entries(all(world, kind)).map(([id, r]) => ({ ...r, id })));
