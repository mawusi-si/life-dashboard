import test from 'node:test';
import assert from 'node:assert/strict';
import { healthCollector, readHealthFile } from '../../public/js/import/apple-health.js';
import { ImportProblem } from '../../public/js/import/problem.js';
import { checkRecord } from '../../server/domain/schema.js';
import { makeZip } from '../helpers/make-zip.js';

const TODAY = '2027-03-10';
const rec = (type, value, start, end = start, more = '') => `<Record type="${type}" sourceName="${/watch/.test(more) ? 'Watch' : 'A &gt; phone > x'}" ${more} creationDate="2027-01-01 00:00:00 +0000" startDate="${start}" endDate="${end}" value="${value}"/>\n`;
const steps = (n, start, more) => rec('HKQuantityTypeIdentifierStepCount', n, start, start, more);
const sleep = (from, to, stage = 'AsleepCore', more) => rec('HKCategoryTypeIdentifierSleepAnalysis', `HKCategoryValueSleepAnalysis${stage}`, from, to, more);
const xml = '<?xml version="1.0"?><!DOCTYPE HealthData [<!ELEMENT Record EMPTY>]><HealthData>' + [
  steps(3000, '2027-03-01 08:00:00 +0000'), steps(2500, '2027-03-01 23:59:00 -0500'), steps(4000, '2027-03-01 09:00:00 +0000', 'watch="1"'),
  steps(900, '2025-01-01 09:00:00 +0000'), steps(-5, '2027-03-02 09:00:00 +0000'), steps('NaN', '2027-03-02 09:00:00 +0000'),
  sleep('2027-03-01 22:00:00 +0000', '2027-03-01 23:30:00 +0000'), sleep('2027-03-01 23:30:00 +0000', '2027-03-02 05:00:00 +0000'), sleep('2027-03-02 04:00:00 +0000', '2027-03-02 05:30:00 +0000', 'AsleepREM'),
  sleep('2027-03-01 21:00:00 +0000', '2027-03-02 06:00:00 +0000', 'InBed'),
  rec('HKQuantityTypeIdentifierBodyMass', 154, '2027-03-02 07:00:00 +0000', undefined, 'unit="lb"'), rec('HKQuantityTypeIdentifierBodyMass', 70.2, '2027-03-03 20:00:00 +0000', undefined, 'unit="kg"'), rec('HKQuantityTypeIdentifierBodyMass', 71, '2027-03-03 07:00:00 +0000', undefined, 'unit="kg"'),
  rec('HKCategoryTypeIdentifierMenstrualFlow', 'HKCategoryValueMenstrualFlowLight', '2027-03-05 07:00:00 +0000'), rec('HKCategoryTypeIdentifierMenstrualFlow', 'HKCategoryValueVaginalBleedingHeavy', '2027-03-05 12:00:00 +0000'), rec('HKCategoryTypeIdentifierMenstrualFlow', 'HKCategoryValueMenstrualFlowNone', '2027-03-06 07:00:00 +0000'),
].join('') + '<Workout x="1"/></HealthData>';
const expected = { at: TODAY, steps: { '2027-03-01': 5500 }, sleep: { '2027-03-02': 7.5 }, weight: { '2027-03-02': 69.9, '2027-03-03': 70.2 }, flow: { '2027-03-05': 'Heavy' } };

test('health: larger source, overlaps once, morning days, pounds, latest weight', () => {
  const c = healthCollector(TODAY);
  c.add(xml);
  assert.deepEqual(c.result(), expected);
  assert.ok(checkRecord('health', 'import', c.result()));
});

test('health: the same answer wherever the file is cut', () => {
  for (const size of [1, 7, 8, 9, 64, 333]) {
    const c = healthCollector(TODAY);
    for (let i = 0; i < xml.length; i += size) c.add(xml.slice(i, i + size));
    assert.deepEqual(c.result(), expected, `pieces of ${size}`);
  }
});

test('health: zip or xml, and clear messages', async () => {
  assert.deepEqual(await readHealthFile(makeZip([['apple_health_export/export_cda.xml', '<x/>'], ['apple_health_export/export.xml', xml]]), TODAY), expected);
  assert.deepEqual(await readHealthFile(new Blob([xml]), TODAY), expected);
  await assert.rejects(readHealthFile(new Blob(['<a/>']), TODAY), ImportProblem);
  await assert.rejects(readHealthFile(makeZip([['photo.jpg', 'x']]), TODAY), /export\.zip/);
});

test('health: a long broken record cannot eat the memory or the time', () => {
  const c = healthCollector(TODAY), started = performance.now();
  for (let i = 0; i < 300; i++) c.add(`<Record ${'a'.repeat(20_000)}`);
  c.add(`>${steps(10, '2027-03-01 08:00:00 +0000')}`);
  assert.equal(c.result().steps['2027-03-01'], 10);
  assert.ok(performance.now() - started < 3000);
});
