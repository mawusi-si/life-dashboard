import assert from 'node:assert/strict';
import test from 'node:test';
import { useEverything } from '../helpers/fake-app.js';

test('every control on year works for a new person', async () => { assert.ok(await useEverything('year', () => ({})) > 365); });
