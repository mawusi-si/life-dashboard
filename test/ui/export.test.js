import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { crc32 } from '../../public/js/export/zip.js';
import { everything, filesIn } from '../../public/js/export/everything.js';
import { openZip } from '../../public/js/import/zip.js';

const photo = 'a'.repeat(32), book = 'b'.repeat(32), lost = 'c'.repeat(32);
const data = { days: { '2027-01-01': { photo, thanks: 'é 🦒' } }, things: { x: { blob: book } }, settings: { main: { hero: lost, name: 'Ama' } } };
const getFile = async (id) => { if (id === lost) throw new Error('offline'); return new Blob([id === photo ? new Uint8Array([255, 216, 0, 7]) : '{"title":"T"}'], { type: id === photo ? 'image/jpeg' : 'application/json' }); };

test('crc32 matches the published check value', () => { assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926); });

test('export: every record and file is in the zip, and a missing one is named', async () => {
  assert.deepEqual([...filesIn(data)].sort(), [photo, book, lost]);
  const { parts, missing } = await everything({ data, getFile }), blob = new Blob(parts), zip = await openZip(blob);
  assert.deepEqual(missing, [lost]);
  assert.deepEqual(zip.names.sort(), [`books/${book}.json`, 'entries.json', `photos/${photo}.jpg`]);
  const saved = JSON.parse(await new Response(await zip.stream('entries.json')).text());
  assert.deepEqual(saved.data, data);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'export-')), file = path.join(folder, 'a.zip');
  try {
    fs.writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
    if (fs.existsSync('/usr/bin/unzip')) assert.match(execFileSync('/usr/bin/unzip', ['-t', file]).toString(), /No errors detected/);
  } finally { fs.rmSync(folder, { recursive: true }); }
});
