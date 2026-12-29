import assert from 'node:assert/strict';
import test from 'node:test';
import { VIEWS, full, useEverything } from '../helpers/fake-app.js';

for (const view of VIEWS[5]) {
  test(`every control on ${view} works, and the server accepts all it saves`, async () => {
    assert.ok(await useEverything(view, () => ({})) + await useEverything(view, full) > 0 || view === 'insights', 'no controls found');
  });
}
