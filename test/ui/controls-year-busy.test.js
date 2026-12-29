import assert from 'node:assert/strict';
import test from 'node:test';
import { full, useEverything } from '../helpers/fake-app.js';

test('every control on year works for a busy person', async () => { assert.ok(await useEverything('year', full) > 365); });
