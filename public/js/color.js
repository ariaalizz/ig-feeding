// reads the light in a photo, then builds a lookup table that moves it to a tone.
// everything happens in lab because "same white" is easy to say there.

const size = 33;
const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
});

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const bump = (v, center, width) => Math.exp(-(((v - center) / width) ** 2));
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1] || 0;

const squash = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const unsquash = (t) => (t > 0.206893 ? t ** 3 : (t - 16 / 116) / 7.787);
const encode = (v) => {
  if (v <= 0) return 0;
  if (v >= 1) return 255;
  return 255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v);
};

export function to_lab(r, g, b) {
  const lr = linear[r], lg = linear[g], lb = linear[b];
  const x = squash((0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.9505);
  const y = squash(0.2126 * lr + 0.7152 * lg + 0.0722 * lb);
  const z = squash((0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function to_rgb(l, a, b) {
  const fy = (l + 16) / 116;
  const x = 0.9505 * unsquash(fy + a / 500);
  const y = unsquash(fy);
  const z = 1.089 * unsquash(fy - b / 200);
  return [
    encode(3.2406 * x - 1.5372 * y - 0.4986 * z),
    encode(-0.9689 * x + 1.8758 * y + 0.0415 * z),
    encode(0.0557 * x - 0.204 * y + 1.057 * z),
  ];
}

// the background is whatever is bright and not very colorful. `sure` says how
// much of the photo agrees, so a beach doesn't get bleached like a white desk.
export function read_light(data) {
  const pixels = [];
  for (let i = 0; i < data.length; i += 4) pixels.push(to_lab(data[i], data[i + 1], data[i + 2]));

  const light = pixels.map((p) => p[0]).sort((a, b) => a - b);
  const at = (part) => light[Math.floor(part * (light.length - 1))];
  const dark = at(0.01);

  const bright = pixels.filter((p) => p[0] >= at(0.6) && Math.hypot(p[1], p[2]) < 38);
  if (bright.length < pixels.length * 0.04) return { paper: at(0.8), a: 0, b: 0, dark, sure: 0 };

  const paper = median(bright.map((p) => p[0]));
  const a = median(bright.map((p) => p[1]));
  const b = median(bright.map((p) => p[2]));
  const same = pixels.filter((p) => {
    const k = p[0] / paper;
    return k > 0.7 && Math.hypot(p[1] - a * k, p[2] - b * k) < 9;
  });
  return { paper, a, b, dark, sure: smooth(0.12, 0.42, same.length / pixels.length) };
}

function curve(l, light, tone, target) {
  const dark = Math.min(light.dark, 28, light.paper - 20);
  if (l <= dark) return tone.black * Math.max(0, l) / Math.max(1, dark);
  if (l >= light.paper) {
    return target + (100 - target) * 0.9 * (l - light.paper) / Math.max(1, 100 - light.paper);
  }
  let t = (l - dark) / (light.paper - dark);
  // flattens uneven shadows close to the background
  t += (tone.clean / 100) * 0.75 * light.sure * t ** 4 * (1 - t);
  t += (tone.contrast / 100) * 0.55 * t * (1 - t) * (2 * t - 1);
  return tone.black + (target - tone.black) * t;
}

export function make_table(light, tone, own) {
  const table = new Float32Array(size ** 3 * 3);
  const mix = own.mix / 100;
  const tint = Math.hypot(light.a, light.b);
  // a strong blue is probably sky, so only part of it goes away
  const fix = light.sure * (light.b < 0 && tint > 22 ? 22 / tint : 1);
  const target = clamp(tone.light, light.paper - 14, light.paper + 10 + 38 * light.sure);

  let n = 0;
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) for (let k = 0; k < size; k++) {
    const from = [i, j, k].map((v) => Math.round(v * 255 / (size - 1)));
    let [l, a, b] = to_lab(...from);

    const share = Math.min(1.1, l / light.paper) * fix;
    a -= light.a * share;
    b -= light.b * share;

    l = curve(l, light, tone, target);
    l += own.light * 0.6 * Math.sin(Math.PI * clamp(l / 100, 0, 1)) ** 0.7;
    l = clamp(l, 0, 100);

    const chroma = Math.hypot(a, b);
    const hue = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    // skin keeps more color than the rest, greens keep a bit less
    let keep = (tone.color / 100) * (1 + 0.45 * bump(hue, 48, 26) - 0.25 * bump(hue, 125, 35));
    keep *= 1 + own.color / 100;
    keep *= 1 - (tone.clean / 100) * smooth(66, 86, l) * (1 - smooth(6, 18, chroma));

    const warmth = tone.warmth * smooth(0, 60, l);
    const to = to_rgb(l, a * keep + warmth * 0.12, b * keep + warmth * 0.5);
    for (let c = 0; c < 3; c++) table[n++] = from[c] + (to[c] - from[c]) * mix;
  }
  return table;
}

// trilinear lookup, plus half a level of noise so skies don't band
export function apply_table(data, table) {
  const row = 3, col = size * 3, slab = size * size * 3;
  const scale = (size - 1) / 255;
  let seed = 1;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] * scale, g = data[i + 1] * scale, b = data[i + 2] * scale;
    const ri = Math.min(size - 2, r | 0), gi = Math.min(size - 2, g | 0), bi = Math.min(size - 2, b | 0);
    const x = r - ri, y = g - gi, z = b - bi;
    const at = ri * slab + gi * col + bi * row;
    seed = seed * 16807 % 2147483647;
    const noise = seed / 2147483647 - 0.5;
    for (let c = 0; c < 3; c++) {
      const p = at + c;
      const near = (table[p] * (1 - z) + table[p + row] * z) * (1 - y)
        + (table[p + col] * (1 - z) + table[p + col + row] * z) * y;
      const far = (table[p + slab] * (1 - z) + table[p + slab + row] * z) * (1 - y)
        + (table[p + slab + col] * (1 - z) + table[p + slab + col + row] * z) * y;
      data[i + c] = near * (1 - x) + far * x + noise;
    }
  }
}
