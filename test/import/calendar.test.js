import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readCalendarFile } from '../../public/js/import/calendar-file.js';
import { ImportProblem } from '../../public/js/import/problem.js';
import { checkRecord } from '../../server/domain/schema.js';

const TODAY = '2027-03-10', zone = process.env.TZ;
before(() => { process.env.TZ = 'Africa/Accra'; });
after(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });

const file = (...events) => `BEGIN:VCALENDAR\r\n${events.map((e) => `BEGIN:VEVENT\r\n${e.join('\r\n')}\r\nEND:VEVENT\r\n`).join('')}END:VCALENDAR\r\n`;
const read = (...events) => readCalendarFile(file(...events), TODAY).data.events;
const days = (...lines) => read(lines).map((e) => e.a);

test('calendar: single, all-day, folded lines and escaped text', () => {
  assert.deepEqual(read(['SUMMARY:Lunch\\, then', '  walk\\; home', 'DTSTART:20270312T120000Z', 'DTEND:20270312T130000Z', 'BEGIN:VALARM', 'SUMMARY:no', 'DTSTART:19990101', 'END:VALARM']), [{ t: 'Lunch, then walk; home', a: '2027-03-12', z: '2027-03-12', time: '12:00' }]);
  assert.deepEqual(read(['SUMMARY:Trip', 'DTSTART;VALUE=DATE:20270312', 'DTEND;VALUE=DATE:20270315']), [{ t: 'Trip', a: '2027-03-12', z: '2027-03-14' }]);
  assert.equal(read(['SUMMARY:Party', 'DTSTART:20270312T210000Z', 'DTEND:20270313T000000Z'])[0].z, '2027-03-12', 'ending at midnight is not the next day');
  assert.equal(read(['SUMMARY:Night', 'DTSTART:20270312T210000Z', 'DURATION:PT6H'])[0].z, '2027-03-13');
});

test('calendar: time zones, on both sides of a clock change', () => {
  const e = read(['SUMMARY:Call', 'DTSTART;TZID=America/New_York:20270312T200000', 'RRULE:FREQ=DAILY;COUNT=3']);
  assert.deepEqual(e.map((x) => [x.a, x.time]), [['2027-03-13', '01:00'], ['2027-03-14', '01:00'], ['2027-03-15', '00:00']]);
  const odd = readCalendarFile(file(['DTSTART;TZID="Made Up Time":20270312T090000']), TODAY);
  assert.deepEqual([odd.data.events[0].time, odd.unknownZones], ['09:00', ['Made Up Time']]);
});

test('calendar: repeating rules', () => {
  assert.deepEqual(days('DTSTART;VALUE=DATE:20270301', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4'), ['2027-03-01', '2027-03-03', '2027-03-08', '2027-03-10']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:20270303', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=3'), ['2027-03-03', '2027-03-15', '2027-03-17']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:20270131', 'RRULE:FREQ=MONTHLY;COUNT=3'), ['2027-01-31', '2027-03-31', '2027-05-31']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:20270226', 'RRULE:FREQ=MONTHLY;BYDAY=-1FR;COUNT=3'), ['2027-02-26', '2027-03-26', '2027-04-30']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:20270309', 'RRULE:FREQ=MONTHLY;BYDAY=2TU;COUNT=2'), ['2027-03-09', '2027-04-13']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:19950401', 'RRULE:FREQ=YEARLY'), ['2027-04-01', '2028-04-01']);
  assert.deepEqual(days('DTSTART;VALUE=DATE:20240229', 'RRULE:FREQ=YEARLY'), ['2028-02-29']);
  assert.deepEqual(days('DTSTART:20270308T200000Z', 'RRULE:FREQ=DAILY;UNTIL=20270310T200000Z'), ['2027-03-08', '2027-03-09', '2027-03-10']);
  assert.deepEqual(days('DTSTART:20270308T200000Z', 'RRULE:FREQ=DAILY;UNTIL=20270310T195900Z'), ['2027-03-08', '2027-03-09']);
});

test('calendar: removed, moved and cancelled dates', () => {
  const series = ['UID:s', 'SUMMARY:Class', 'DTSTART:20270308T100000Z', 'RRULE:FREQ=DAILY;COUNT=4', 'EXDATE:20270309T100000Z'];
  const change = ['UID:s', 'SUMMARY:Class, moved', 'RECURRENCE-ID:20270310T100000Z', 'DTSTART:20270320T150000Z'], gone = ['UID:s', 'RECURRENCE-ID:20270311T100000Z', 'DTSTART:20270311T100000Z', 'STATUS:CANCELLED'];
  assert.deepEqual(read(series, change, gone).map((e) => [e.t, e.a]), [['Class', '2027-03-08'], ['Class, moved', '2027-03-20']]);
});

test('calendar: rules it cannot follow are reported, not guessed', () => {
  const r = readCalendarFile(file(['DTSTART;VALUE=DATE:20270312', 'RRULE:FREQ=MONTHLY;BYDAY=MO;BYSETPOS=1'], ['DTSTART;VALUE=DATE:20270313', 'RRULE:FREQ=HOURLY'], ['DTSTART;VALUE=DATE:20270314', 'RRULE:FREQ=DAILY;UNTIL=soon'], ['DTSTART;VALUE=DATE:20270315', 'RRULE:FREQ=DAILY;COUNT=x']), TODAY);
  assert.deepEqual([r.data.events.length, r.skippedRules], [4, 4]);
});

test('calendar: hostile or broken files end quickly with something the server accepts', () => {
  const started = performance.now();
  const bad = [['DTSTART:20279999'], ['DTSTART:'], ['DTSTART;VALUE=DATE:20270312', 'RRULE:FREQ=DAILY;INTERVAL=0'], ['DTSTART;VALUE=DATE:20270312', 'RRULE:FREQ=DAILY;INTERVAL=x'], ['DTSTART;VALUE=DATE:00010101', 'RRULE:FREQ=DAILY'], ['DTSTART;VALUE=DATE:20270312', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=99'], [`SUMMARY:${'x'.repeat(5000)}`, 'DTSTART;VALUE=DATE:20270312']];
  const flood = Array.from({ length: 200 }, () => ['DTSTART;VALUE=DATE:20270101', 'RRULE:FREQ=DAILY']);
  const { data, tooMany } = readCalendarFile(file(...bad, ...flood), TODAY);
  assert.equal(tooMany, true);
  assert.ok(checkRecord('gcal', 'main', data));
  assert.ok(performance.now() - started < 5000);
  assert.throws(() => readCalendarFile('<html>', TODAY), ImportProblem);
});
