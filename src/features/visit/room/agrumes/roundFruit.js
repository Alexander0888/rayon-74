import { MathUtils } from 'three';
import { tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import { surface } from '../clementines/materials.js';

const { PI, abs, sin, cos, exp, max, min } = Math;

// First four UV bands belong to lemons and cédrats. These bands select
// the orange or green peel field, its relief and how it reflects light.
const band = {
  navel: 10, orangePremium: 10, orangeFilet: 10,
  navelBio: 12, navelFeuilles: 12, tarocco: 14, moro: 14,
  chocolat: 16, grapefruit: 18, lime: 20, limeFilet: 20, bergamote: 22,
};
const profiles = new Map();

export function roundProfile(type, p) {
  const variant = Math.round(p.r * 100000) % 2;
  const key = type + variant;
  if (!profiles.has(key)) {
    const group = band[type];
    profiles.set(key, {
      type, key, band: group, phase: 0.73 * group + variant * 2.76,
      navel: group <= 12 || group === 16,
      lime: group === 20, bergamot: group === 22, pink: group === 18,
      grain: group === 22 ? 1.49 : group === 12 || group === 14 ? 1.03 : 0.67,
    });
  }
  return profiles.get(key);
}

// The longitudinal folds deepen near the stem. Leave a tiny rolled rim
// around a Navel's open blossom end, a shallow pit on the other oranges
// and a tapered, off-centre button on the limes.
export function roundPoint(profile, a, v) {
  const { navel, lime, pink, bergamot, grain, phase } = profile;
  const latitude = PI * (v - 0.5), t = sin(latitude), r = cos(latitude), rr = r * r;
  const fold = cos(8 * a + phase + 2 * t) + 0.49 * sin(13 * a - phase - t);
  const shoulder = max(0, t) ** 8, end = max(0, -t) ** 9;
  const dimple = max(0, fold) ** 2;
  const waviness = 0.008 * sin(3 * a + 3 * t + phase) + 0.005 * cos(5 * a - 5 * t)
    + 0.004 * sin(9 * a + 7 * t + phase) + 0.003 * cos(6 * a - 11 * t);
  const taper = lime ? 0.165 * t ** 4 : bergamot ? 0.132 * shoulder + 0.024 * t : pink ? 0.038 * t * t : 0;
  const radius = r * (0.998 + grain * waviness - taper - 0.019 * dimple * (shoulder + end));
  const pit = (bergamot ? 0.038 : 0.069) * exp(-rr * 29);
  const scar = lime ? 0.085 * exp(-rr * 5.5) * (1 - exp(-rr * 44))
    : navel ? 0.126 * exp(-rr * 112) - 0.019 * exp(-(((rr - 0.027) * 44) ** 2))
      : 0.044 * exp(-rr * 48);
  const dip = t > 0 ? pit : scar;
  const y = t * (1 - dip - r * (0.032 * shoulder + 0.022 * end) * dimple);
  const bend = (lime ? 0.061 : 0.025) * end - (bergamot ? 0.062 : 0.013) * shoulder;
  return [radius * sin(a) + bend * cos(phase), y, radius * cos(a) + bend * sin(phase)];
}

function pigment(mesh, { type, pink, lime, bergamot, navel, phase }) {
  const { position, uv, color } = mesh.attributes;
  for (let i = 0; i < position.count && uv.getX(i) > 1; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const angle = tau * uv.getX(i);
    const stem = max(0, y), tip = max(0, -y);
    const facing = x * cos(phase) + z * sin(phase);
    const patch = sin(5 * x + 4 * y + phase) * cos(5 * z - 3 * y);
    const blush = min(1, max(0, 0.12 + 0.82 * facing - 0.21 * y + 0.24 * patch));
    const fold = max(0, cos(8 * angle + phase + 2 * y)) ** 5;
    const light = 1.02 - 0.22 * stem ** 10 - 0.12 * fold * abs(y) ** 8;
    let r = 1, g = 1, b = 1;
    if (pink || type === 'moro' || type === 'tarocco') {
      // Rose cheek on a golden grapefruit. Blood oranges have a smaller
      // copper-red flush, a little stronger on Moro than on Tarocco.
      const amount = pink ? blush : blush ** 2 * (type === 'moro' ? 0.81 : 0.48);
      g -= 0.57 * amount;
      b += (pink ? 1.1 : 0.64) * amount;
    } else if (lime || bergamot) {
      const ripe = MathUtils.smoothstep(blush + 0.13 * patch, 0.21, 0.91);
      r += 1.34 * ripe + 0.36 * patch - 0.36 * stem ** 4;
      g += 0.39 * ripe + 0.107 * patch - 0.19 * stem ** 9;
      b += 0.21 * patch;
    } else if (type === 'chocolat') {
      r += 0.39 * blush + 0.15 * patch - 0.17 * stem ** 4;
      g += 0.11 * patch - 0.14 * blush;
    } else {
      r -= 0.18 * stem ** 6;
      g += 0.26 * blush + 0.13 * patch - 0.13 * tip ** 3;
    }
    const scar = max(0, 1 - uv.getY(i) / 0.072);
    const shade = light * (1 - (navel ? 0.75 : 0.32) * scar ** 3);
    color.setXYZ(i, r * shade, g * shade, b * shade);
  }
}

const bodies = new Map();
export function roundBody(profile, full) {
  const key = profile.key + full;
  if (bodies.has(key)) return bodies.get(key);
  const { phase, lime, bergamot, navel, pink } = profile;
  const mesh = shape('Écorce • ' + profile.key, (add, far) => {
    const cols = full ? (far ? 16 : lime ? 30 : 36) : (far ? 9 : 16);
    const rows = full ? (far ? 12 : 24) : (far ? 6 : 10);
    add(null, cols, rows, (u, v) => {
      // An extra ring near each pole keeps a tiny blossom scar from
      // spreading across the shoulder when detail drops in the aisle.
      const t = full ? v - (far ? 0.065 : 0.026) * sin(tau * v) : v;
      return [...roundPoint(profile, tau * u, t), profile.band + u, t];
    }, false, true);
    if (!full) return;
    // A short woody stem inside a folded cup. The ring follows the
    // shoulder, including the bend on the neck of a bergamot.
    const bend = bergamot ? -0.062 : -0.013;
    const x = bend * cos(phase), z = bend * sin(phase);
    const root = bergamot ? 0.962 : 0.931;
    const width = pink ? 0.068 : lime ? 0.1 : 0.091;
    add(null, far ? 7 : 20, far ? 1 : 3, (u, v) => {
      const a = u * tau, leaf = cos(5 * a + phase);
      const r = width * (1 - v) * (1 + 0.17 * leaf);
      return [x + r * sin(a), root + 0.014 + 0.017 * v - 0.007 * leaf * (1 - v),
        z + r * cos(a), ...surface('stem', u, v, 0.42 + 0.55 * v)];
    }, false, true);
    if (!far) add(null, 12, 3, (u, v) => {
      const a = tau * u, ring = Math.round(v * 3);
      const r = width * [0.52, 0.48, 0.36, 0][ring] * (1 + 0.063 * sin(5 * a + phase));
      const y = min(0.998, root + [-0.006, 0.042, 0.045, 0.043][ring]);
      const light = [0.26, 0.2, 0.78, 0.59][ring];
      return [x + r * sin(a), y, z + r * cos(a), ...surface('kraft', u, v, light)];
    }, false, true);
    if (!far && navel) add(null, 16, 2, (u, v) => {
      const a = u * tau, r = 0.075 * (1 - v) * (1 + 0.23 * cos(5 * a + phase));
      return [0.025 * cos(phase) + r * sin(a), -0.9 + 0.016 * v, 0.025 * sin(phase) + r * cos(a),
        ...surface('kraft', u, v, 0.31 - 0.18 * v)];
    }, true, true);
  });
  pigment(mesh, profile);
  pigment(covered(mesh), profile);
  bodies.set(key, mesh);
  return mesh;
}
