import test from 'node:test';
import assert from 'node:assert/strict';
import { apply_table, make_table, read_light, to_lab } from '../public/js/color.js';

const tone = { light: 91, black: 8, contrast: 25, color: 62, warmth: 0, clean: 80 };
const own = { mix: 100, light: 0, color: 0 };

// a white desk with something dark on it, under a given light
function desk(r, g, b) {
  const data = new Uint8ClampedArray(4 * 400);
  for (let i = 0; i < 400; i++) {
    const v = i < 100 ? 25 : 235;
    data.set([v * r, v * g, v * b, 255], i * 4);
  }
  return data;
}

const lights = {
  'warm lamp': [0.85, 0.7, 0.47],
  'cold window': [0.55, 0.65, 0.78],
  'green tube light': [0.65, 0.72, 0.55],
  'plain daylight': [1, 1, 1],
};

for (const [name, light] of Object.entries(lights)) {
  test(`${name}: the desk ends up white`, () => {
    const data = desk(...light);
    apply_table(data, make_table(read_light(data), tone, own));
    const [l, a, b] = to_lab(...data.slice(4 * 300, 4 * 300 + 3));
    assert.ok(Math.abs(l - 91) < 3, `light is ${l}`);
    assert.ok(Math.hypot(a, b) < 3, `tint is ${a}, ${b}`);
  });
}

test('strength 0 leaves the photo alone', () => {
  const data = desk(0.8, 0.7, 0.5);
  const before = data.slice();
  apply_table(data, make_table(read_light(data), tone, { ...own, mix: 0 }));
  assert.ok(data.every((v, i) => Math.abs(v - before[i]) <= 1));
});
