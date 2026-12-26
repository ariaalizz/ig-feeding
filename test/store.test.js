import test from 'node:test';
import assert from 'node:assert/strict';
import { rename } from '../public/js/store.js';

test('old spanish settings still load', () => {
  assert.deepEqual(rename({ luz: 91, limpio: 80, color: 62 }), { light: 91, clean: 80, color: 62 });
  assert.deepEqual(rename({ light: 5, mix: 100 }), { light: 5, mix: 100 });
});
