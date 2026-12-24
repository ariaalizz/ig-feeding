import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, makeLut, applyLut, toLab } from '../public/js/color.js';

const tone = { luz: 91, negro: 8, contraste: 25, color: 62, temp: 0, limpio: 80 };
const own = { mix: 100, luz: 0, color: 0 };

// Mesa clara con un objeto oscuro, vista con distintas luces.
function scene(r, g, b) {
  const d = new Uint8ClampedArray(4 * 400);
  for (let i = 0; i < 400; i++) {
    const v = i < 100 ? 25 : 235;
    d.set([v * r, v * g, v * b, 255], i * 4);
  }
  return d;
}

for (const [name, light] of Object.entries({ cálida: [0.85, 0.7, 0.47], fría: [0.55, 0.65, 0.78], verdosa: [0.65, 0.72, 0.55], neutra: [1, 1, 1] })) {
  test(`luz ${name}: el fondo termina blanco y neutro`, () => {
    const d = scene(...light);
    applyLut(d, makeLut(analyze(d), tone, own));
    const [L, a, b] = toLab(...d.slice(4 * 300, 4 * 300 + 3));
    assert.ok(Math.abs(L - 91) < 3, `luz ${L}`);
    assert.ok(Math.hypot(a, b) < 3, `tinte ${a} ${b}`);
  });
}

test('con fuerza 0 la foto no cambia', () => {
  const d = scene(0.8, 0.7, 0.5), before = d.slice();
  applyLut(d, makeLut(analyze(d), tone, { ...own, mix: 0 }));
  assert.ok(d.every((v, i) => Math.abs(v - before[i]) <= 1));
});
