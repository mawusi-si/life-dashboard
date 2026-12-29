import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRecord, checkBook, isDate, Invalid } from '../../server/domain/schema.js';
import { cleanJpeg } from '../../server/domain/jpeg.js';

const refuses = (kind, key, data) => assert.throws(() => checkRecord(kind, key, data), Invalid, `${kind}/${key} ${JSON.stringify(data)}`);

test('dates: real calendar days only', () => {
  for (const ok of ['2027-01-01', '2028-02-29']) assert.ok(isDate(ok));
  for (const bad of ['2027-02-29', '2027-13-01', '2027-1-1', '1999-01-01', '2027-01-01T00', '', null, 5]) assert.ok(!isDate(bad), String(bad));
});

test('records: known fields are kept, empty ones dropped', () => {
  assert.deepEqual({ ...checkRecord('days', '2027-01-01', { water: 3, mood: 'calm', win: undefined, sleep: null }) }, { water: 3, mood: 'calm' });
  assert.equal(checkRecord('days', '2027-01-01', null), null);
});

test('records: unknown kinds, keys and fields are refused', () => {
  refuses('nope', 'main', {});
  refuses('__proto__', 'main', {});
  refuses('constructor', 'main', {});
  refuses('days', '2027-02-30', {});
  refuses('weeks', '2027-01-01', {});              // a Friday
  refuses('todos', '../x', { text: 'a' });
  refuses('settings', 'other', {});
  refuses('days', '2027-01-01', { evil: 1 });
  refuses('days', '2027-01-01', JSON.parse('{"__proto__":{"x":1}}'));
  refuses('days', '2027-01-01', { sym: JSON.parse('{"__proto__":true}') });
  refuses('days', '2027-01-01', []);
  refuses('days', '2027-01-01', 'text');
});

test('records: values stay in range', () => {
  refuses('days', '2027-01-01', { water: -1 });
  refuses('days', '2027-01-01', { water: 1.5 });
  refuses('days', '2027-01-01', { sleep: Infinity });
  refuses('days', '2027-01-01', { sleep: NaN });
  refuses('days', '2027-01-01', { thanks: 'x'.repeat(8001) });
  refuses('settings', 'main', { fastGoal: 30 });
  refuses('settings', 'main', { hero: 'http://evil' });
  refuses('things', 'a1', { link: 'javascript:alert(1)' });
  refuses('things', 'a1', { link: 'http://plain.example' });
  assert.equal(checkRecord('things', 'a1', { link: 'https://books.apple.com/x' }).link, 'https://books.apple.com/x');
});

test('settings: goals keep their start days', () => {
  const s = checkRecord('settings', 'main', { goals: { water: { '2027-01-01': 3 } } });
  assert.equal(s.goals.water['2027-01-01'], 3);
  refuses('settings', 'main', { goals: { water: { soon: 3 } } });
});

test('books: only titles and text', () => {
  const book = { title: 'A', author: 'B', chapters: [{ title: 'One', paras: ['<b>x</b>'] }] };
  assert.deepEqual(checkBook(book), book);
  assert.throws(() => checkBook({ ...book, html: 'x' }), Invalid);
});

const segment = (type, text) => { const b = Buffer.from(text), h = Buffer.from([0xff, type, 0, 0]); h.writeUInt16BE(b.length + 2, 2); return Buffer.concat([h, b]); };
test('jpeg: location and comments are removed, picture data stays', () => {
  const picture = Buffer.concat([Buffer.from([0xff, 0xd8]), segment(0xe0, 'JFIF'), segment(0xe1, 'Exif GPS 5.6N'), segment(0xfe, 'comment'), segment(0xdb, 'table'), segment(0xda, 'scan'), Buffer.from([1, 0xff, 0x00, 2, 0xff, 0xd0, 3]),
    segment(0xe1, 'late GPS'), segment(0xda, 'scan2'), Buffer.from([4, 0xff, 0xd9]), Buffer.from('second picture GPS')]);
  const out = cleanJpeg(picture).toString('latin1');
  assert.ok(!out.includes('GPS') && !out.includes('comment'));
  assert.ok(out.includes('JFIF') && out.includes('table') && out.includes('scan') && out.includes('scan2'));
  assert.ok(out.endsWith('\x04\xff\xd9'));
  assert.ok(out.includes('\x01\xff\x00\x02\xff\xd0\x03'));
});

test('jpeg: anything else is refused', () => {
  for (const bad of ['', '<svg onload=x>', 'GIF89a']) assert.throws(() => cleanJpeg(Buffer.from(bad)), Invalid);
  assert.throws(() => cleanJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1])), Invalid);
  assert.throws(() => cleanJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0, 0])), Invalid);
});
