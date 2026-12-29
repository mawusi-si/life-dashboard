// Every stored record is rebuilt from these rules. Unknown fields are refused,
// null or missing fields are dropped, so nothing unexpected reaches the database.
export class Invalid extends Error {}
const bad = (at, why) => { throw new Invalid(`${at}: ${why}`); };

const bool = (v, at) => (typeof v === 'boolean' ? v : bad(at, 'must be true or false'));
const num = (min, max) => (v, at) => (typeof v === 'number' && v >= min && v <= max ? v : bad(at, `must be ${min} to ${max}`));
const int = (min, max) => (v, at) => (Number.isInteger(v) && v >= min && v <= max ? v : bad(at, `must be a whole number, ${min} to ${max}`));
const str = (max) => (v, at) => (typeof v === 'string' && v.length <= max ? v : bad(at, `must be text up to ${max} characters`));
const like = (re, what) => (v, at) => (typeof v === 'string' && re.test(v) ? v : bad(at, `must be ${what}`));
const oneOf = (...xs) => (v, at) => (xs.includes(v) ? v : bad(at, 'is not an allowed choice'));
const list = (item, max) => (v, at) => {
  if (!Array.isArray(v) || v.length > max) bad(at, `must be a list of up to ${max}`);
  return v.map((x, i) => item(x, `${at}[${i}]`));
};
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const obj = (fields) => (v, at) => {
  if (!isObj(v)) bad(at, 'must be an object');
  const out = {};
  for (const k of Object.keys(v)) {
    if (!Object.hasOwn(fields, k)) bad(at, 'has an unknown field');
    if (v[k] !== null && v[k] !== undefined) out[k] = fields[k](v[k], `${at}.${k}`);
  }
  return out;
};
const SAFE_KEY = /^[A-Za-z0-9][A-Za-z0-9 _:.-]{0,39}$/;
const map = (item, max, keyOk = (k) => SAFE_KEY.test(k)) => (v, at) => {
  if (!isObj(v) || Object.keys(v).length > max) bad(at, `must hold up to ${max} entries`);
  const out = Object.create(null);
  for (const k of Object.keys(v)) {
    if (!keyOk(k) || k === '__proto__') bad(at, 'has a bad entry name');
    if (v[k] !== null && v[k] !== undefined) out[k] = item(v[k], `${at}.${k}`);
  }
  return out;
};

export function isDate(s) {
  if (typeof s !== 'string' || !/^20[2-4]\d-\d\d-\d\d$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
const date = (v, at) => (isDate(v) ? v : bad(at, 'must be a date'));
const month = (v, at) => (isMonth(v) ? v : bad(at, 'must be a month'));
const isMonth = (k) => isDate(`${k}-01`);
const isMonday = (k) => isDate(k) && new Date(`${k}T00:00:00Z`).getUTCDay() === 1;
const isId = (k) => /^[a-z0-9-]{1,40}$/.test(k);
const time = like(/^([01]\d|2[0-3]):[0-5]\d$/, 'a time');
const stamp = int(1.5e12, 2.6e12);
const blob = like(/^[a-f0-9]{32}$/, 'a file id');
const id = like(/^[a-z0-9-]{1,40}$/, 'an id');
const link = like(/^https:\/\/[^\s"'<>]{3,500}$/, 'an https link');
const amount = num(0, 1e11), long = str(8000), short = str(200), flags = (n) => map(bool, n);

const KINDS = {
  settings: [(k) => k === 'main', obj({
    ready: bool, name: str(40), theme: oneOf('blush', 'lilac', 'mint', 'butter', 'sky'),
    vibe: oneOf('giraffe', 'ocean', 'lemon', 'flower', 'watercolour', 'tennis'),
    pic: str(20), hero: blob, heroAt: oneOf('15%', '50%', '85%'),
    av: obj({ skin: int(0, 9), hair: oneOf('puff', 'afro', 'braids', 'short', 'wrap', 'long'), colour: int(0, 9) }),
    wake: time, walk: time, sleep: num(4, 12), stepGoal: int(500, 60000), stepDays: int(1, 7), water: num(0.5, 6),
    tennis: int(0, 7), pages: int(1, 500), startWeight: num(25, 350), goalWeight: num(25, 350),
    fastGoal: int(12, 20), eatFrom: time, soft: oneOf('on', 'off'), softOff: date, fastStart: stamp,
    lastPeriod: date, cycleLen: int(20, 45), periodLen: int(2, 10),
    currency: oneOf('GHS', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'ZAR', 'CAD', 'AUD', 'INR'), income: amount, fx: num(0, 1e6),
    cats: map(obj({ name: str(40), budget: amount, order: int(0, 999) }), 40), lock: bool,
    sections: map(obj({ name: str(40), kind: oneOf('list', 'check', 'write'), icon: str(20) }), 30),
    order: list(str(20), 40), hide: flags(40), off: flags(60),
    chal: date, before: blob, after: blob, books: int(1, 500), readNow: id, readSize: int(14, 30),
    word: short, wheel: map(int(1, 10), 12), graceFrom: date, backOff: date,
    bver: oneOf('BSB', 'NIV', 'KJV', 'NKJV', 'NLT', 'ESV', 'AMP'), bapp: oneOf('youversion', 'gateway'),
    // What each goal was from a given day on, so a new goal never rewrites the past.
    goals: obj(Object.fromEntries(['stepGoal', 'water', 'sleep', 'pages', 'fastGoal'].map((f) => [f, map(num(0, 60000), 400, isDate)]))),
  })],
  days: [isDate, obj({
    read: bool, listen: bool, pray: bool, fav: bool, aff: bool, wake: bool, walk: bool, tennis: bool, bed: bool,
    water: int(0, 40), steps: int(0, 200000), sleep: num(0, 24), weight: num(25, 350), energy: int(0, 5), pages: int(0, 5000), focus: int(0, 99),
    mood: oneOf('unwell', 'stressed', 'sad', 'tired', 'okay', 'calm', 'grateful', 'joyful'), moodNote: long,
    flow: oneOf('Light', 'Medium', 'Heavy'), sym: flags(40), points: flags(20), hab: flags(100), ate: flags(10), jobs: flags(200),
    rout: map(flags(60), 60), menu: map(str(40), 10), photo: blob,
    thanks: long, joy: long, answer: long, evening: long, reflect: long, win: long, meals: long,
  })],
  weeks: [isMonday, obj({ focus: short, well: long, letgo: long, next: short, stars: int(0, 5), reset: flags(20), bingo: flags(16) })],
  months: [isMonth, obj({ word: short, goals: long, back: long, market: long })],
  spend: [isId, obj({ date, cat: id, amount, note: short, income: bool })],
  bills: [isId, obj({ name: str(80), amount, day: int(1, 31), cat: id, from: month, to: month, paid: map(amount, 200, isMonth) })],
  jars: [isId, obj({ name: str(80), goal: amount, saved: amount, moves: list(obj({ d: date, a: num(-1e11, 1e11) }), 300) })],
  holdings: [isId, obj({ ticker: like(/^[A-Z0-9.-]{1,12}$/, 'a ticker'), exchange: oneOf('GSE', 'US'), quantity: num(0, 1e10), buy_price: amount, buy_date: date, fees: amount, price: amount, priceDate: date })],
  chores: [isId, obj({ name: str(80), every: int(1, 366), start: date, last: date, prev: date })],
  bakes: [isId, obj({ name: str(80), status: oneOf('want', 'baked'), date, photo: blob, rating: int(0, 5), ingredients: long, method: long, notes: long })],
  todos: [isId, obj({ text: short, due: date, time, top: date, done: date })],
  events: [isId, obj({ title: short, date, end: date, time, kind: oneOf('event', 'appointment', 'birthday', 'tennis', 'trip'), rep: oneOf('week', 'month', 'year') })],
  habits: [isId, obj({ name: str(60), c: int(0, 7), at: stamp })],
  routines: [isId, obj({ name: str(60), order: int(0, 999), steps: map(short, 60) })],
  goals: [isId, obj({ text: short, area: str(20), q: oneOf('Q1', 'Q2', 'Q3', 'Q4'), done: bool, doneOn: date, at: stamp, steps: map(obj({ t: short, done: bool }), 60) })],
  answers: [isId, obj({ text: long })],
  prayers: [isId, obj({ text: str(500), date, answered: date })],
  things: [isId, obj({
    page: id, tab: id, title: str(500), sub: str(500), date, at: stamp, photo: blob, state: int(0, 2), done: bool, body: str(30000),
    stick: int(0, 4), blob, pages: int(0, 50000), place: oneOf('paper', 'apple', 'kindle', 'audio', 'other'), link, shelf: id,
  })],
  fasts: [isId, obj({ start: stamp, end: stamp, goal: int(12, 20) })],
  health: [(k) => ['import', 'live'].includes(k), obj({
    at: date, seen: stamp, steps: map(int(0, 200000), 800, isDate), sleep: map(num(0, 24), 800, isDate),
    weight: map(num(25, 350), 800, isDate), flow: map(oneOf('Light', 'Medium', 'Heavy', 'Logged'), 800, isDate),
  })],
  reading: [isId, obj({ at: int(0, 50000), total: int(0, 50000), typed: int(0, 50000), done: date, read: list(int(0, 50000), 50000) })],
  shop: [isMonday, obj({ got: flags(200), extra: map(short, 100) })],
  gcal: [(k) => k === 'main', obj({ at: date, events: list(obj({ t: short, a: date, z: date, time }), 3000) })],
};

export function checkRecord(kind, key, data) {
  if (!Object.hasOwn(KINDS, kind) || !KINDS[kind][0](key)) bad('record', 'has an unknown address');
  return data === null ? null : KINDS[kind][1](data, kind);
}

const book = obj({ title: str(500), author: str(500), chapters: list(obj({ title: str(500), paras: list(str(200000), 100000) }), 3000) });

// A book is four levels deep. Millions of nested brackets would eat the memory while being
// parsed, so the depth is counted on the raw bytes first.
export function tooDeep(raw, max = 4) {
  let depth = 0, quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quoted) { if (c === 92) i++; else if (c === 34) quoted = false; } else if (c === 34) quoted = true;
    else if (c === 91 || c === 123) { if (++depth > max) return true; } else if (c === 93 || c === 125) depth--;
  }
  return false;
}
export const checkBook = (v) => book(v, 'book');
