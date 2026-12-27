import { MathUtils } from 'three';
import { tau } from '../../model.js';
import { shape, covered } from '../champignons/surface.js';
import { surface } from '../clementines/materials.js';

const { PI, cos, sin, abs, exp, floor } = Math;

// Meridian from the stylar scar to the stem. Keeping the glandular tip
// inside the packing envelope lets the fruit fit under the existing net.
// Columns are radius, height and the radial adjustment for a short nipple.
const contour = [
  [0, -1, 0], [0.077, -0.99, 0.008], [0.148, -0.926, 0.006],
  [0.19, -0.849, 0.017], [0.222, -0.805, 0.054], [0.332, -0.78, 0.104],
  [0.467, -0.726, 0.082], [0.642, -0.644, 0.043], [0.777, -0.536, 0.021],
  [0.872, -0.412, 0.012], [0.943, -0.268, 0], [0.985, -0.115, 0],
  [0.996, 0.037, 0], [0.973, 0.192, 0], [0.92, 0.345, 0],
  [0.834, 0.486, 0], [0.716, 0.609, 0], [0.578, 0.71, 0.026],
  [0.46, 0.794, 0.054], [0.354, 0.848, 0.037], [0.263, 0.885, 0.019],
  [0.187, 0.926, -0.006], [0.128, 0.942, 0], [0.069, 0.939, 0], [0, 0.934, 0],
];

const profiles = new Map();
export function lemonProfile(type, p) {
  const long = type === 'citronFeuilles', organic = type === 'citronBio', coarse = type === 'cedrat';
  // Use the actual size, independent of the draw order or the crate pose.
  const variant = Math.round(p.r * 100000) % 3;
  const key = type + variant;
  if (!profiles.has(key)) profiles.set(key, {
    key, phase: variant * 2.13,
    collar: (long ? 0.01 : organic ? 0.14 : coarse ? 0.32 : 0.28) + 0.22 * variant,
    grain: (coarse ? 2.46 : organic ? 1.37 : long ? 1.07 : 0.87),
    // The ordinary citrus atlas occupies [0, 1]. Each extra band maps to
    // the same seamless pore field, with a different relief and hue.
    band: coarse ? 8 : organic ? 6 : long ? 4 : 2,
  });
  return profiles.get(key);
}

// Smooth the profile through the control rings for both the mesh and
// the curved sticker. The two ends stay closed at the same coordinates.
function meridian(t, channel) {
  const last = contour.length - 1;
  const i = Math.min(floor(t), last - 1);
  const f = t - i;
  const a = contour[Math.max(0, i - 1)][channel], b = contour[i][channel];
  const c = contour[i + 1][channel], d = contour[Math.min(last, i + 2)][channel];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

export function lemonPoint(profile, a, v) {
  const { phase, collar, grain } = profile;
  const t = v * (contour.length - 1);
  const y = meridian(t, 1), r = meridian(t, 0) + collar * meridian(t, 2);
  const tip = Math.max(-y, 0) ** 5, base = Math.max(y, 0) ** 5;
  const ridge = cos(7 * a + y * 2 + phase) + 0.46 * sin(11 * a + 3 * y);
  const swell = 0.009 * sin(3 * a + 4 * y + phase) + 0.006 * sin(6 * a - 5 * y)
    + 0.004 * cos(9 * a + y * 11 + phase) + 0.006 * sin(3 * a - 9 * y);
  const radius = r * (1 + swell * grain + (0.037 * tip + 0.054 * base) * ridge);
  const bend = 0.084 * tip - 0.03 * base;
  return [radius * sin(a) + bend * cos(phase), y + 0.029 * ridge * r * (base + tip),
    radius * cos(a) + bend * sin(phase)];
}

function colourPeel(mesh, profile) {
  const { position, uv, color } = mesh.attributes;
  const { band, phase } = profile;
  for (let i = 0; i < position.count && uv.getX(i) > 1; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const speckle = sin(x * 5 + y * 3 + phase) * cos(y * 6 - z * 4) * 0.5 + 0.5;
    const blush = (0.5 + 0.43 * sin(x * 2 + z * 2 + phase)) * (0.47 + 0.53 * speckle);
    const green = Math.max(0, -y) ** 5 * (band === 2 ? 0.32 : 0.68)
      + (band === 6 ? 0.68 : 0.2) * blush * Math.max(0, y + 0.29) ** 2;
    const scar = MathUtils.smoothstep(-y, 0.99, 1);
    const crease = exp(-(((y + 0.817) * 36) ** 2));
    const light = 1.018 - 0.16 * crease - 0.72 * scar - 0.58 * Math.max(y, 0) ** 15;
    color.setXYZ(i, light * (1 - green), light * (0.828 + 0.19 * speckle - 0.21 * green),
      light * (0.84 + 0.46 * blush));
  }
}

const bodies = new Map();
export function lemonBody(profile, full) {
  const key = profile.key + full;
  if (bodies.has(key)) return bodies.get(key);
  const mesh = shape('Écorce • ' + profile.key, (add, far) => {
    const cols = full ? (far ? 12 : 36) : (far ? 8 : 16);
    const rows = full ? (far ? 12 : 30) : (far ? 6 : 12);
    add(null, cols, rows, (u, v) => [
      ...lemonPoint(profile, u * tau, v), profile.band + u, v - 0.046 * sin(v * tau),
    ], false, true);
    if (!full) return;
    // A compact olive-green calyx surrounds a cork-coloured stem scar.
    add(null, far ? 8 : 20, far ? 1 : 3, (u, v) => {
      const a = u * tau, r = (1 - v) * (0.105 + 0.015 * cos(5 * a + 0.37));
      return [r * sin(a), 0.932 + 0.038 * sin(1.9 * v), r * cos(a),
        ...surface('stem', u, v, 0.48 + 0.6 * v)];
    }, false, true);
    if (!far) add(null, 10, 2, (u, v) => {
      const r = v === 1 ? 0 : 0.054 - v * 0.02;
      return [r * sin(tau * u), v === 0 ? 0.951 : 0.992, r * cos(tau * u),
        ...surface('kraft', u, v, 0.24 + 0.59 * v)];
    }, false, true);
  });
  colourPeel(mesh, profile);
  colourPeel(covered(mesh), profile);
  bodies.set(key, mesh);
  return mesh;
}
