import * as THREE from 'three';
import { tau } from '../../model.js';
import { end, floor, patchwork, putHarvest, side } from './mesh.js';

const { sin, cos, abs, PI, max, pow, exp, tanh } = Math;
const { smoothstep } = THREE.MathUtils;
const colour = (value) => new THREE.Color(value);
const cream = colour(0xe4ebad),
  ivory = colour(0xf4ecc5),
  stem = colour(0xb89b71);

// Outside to heart. Count, spread, tip height, half-width, inwards curl.
// Each leaf unrolls from the stem around the younger leaves it protects.
const butter = [
  [5, 1.12, 0.69, 0.743, 0.12],
  [6, 0.936, 0.851, 0.76, 0.271],
  [5, 0.735, 0.923, 0.658, 0.823],
  [5, 0.573, 0.951, 0.499, 1.09],
  [4, 0.419, 1.015, 0.401, 1.19],
  [3, 0.313, 0.965, 0.329, 1.22],
];
const curly = [
  [6, 1.031, 0.74, 0.508, 0.014],
  [6, 0.809, 0.945, 0.649, 0.243],
  [5, 0.64, 0.98, 0.562, 0.31],
  [5, 0.46, 0.979, 0.43, 0.42],
  [4, 0.311, 0.997, 0.314, 0.68],
  [4, 0.17, 1, 0.215, 0.84],
];

const kinds = {
  butter: { name: 'Salades pommées', layers: butter, outer: colour(0x589c26), heart: colour(0xaaca5f) },
  batavia: { name: 'Batavias', layers: curly, outer: colour(0x7fba23), heart: colour(0xbdda4b) },
  oakleaf: { name: 'Feuilles de chêne rouges' },
};

// The outer blades flex where they meet a neighbour or the plastic lip.
// Preserve the rim, the price-card clip and the 40 × 60 cm editor cell.
export function bend(value, limit, margin = 0.018) {
  const over = value - limit + margin;
  return over > 0 ? value - over + margin * tanh(over / margin) : value;
}

export function confine(x, y, z) {
  const clear = smoothstep(y, 0.132, 0.162);
  const lip = side + clear * 0.012;
  const back = end - 0.069 * smoothstep(y, 0.086, 0.14) * (1 - smoothstep(abs(x + 0.073), 0.073, 0.096));
  return [bend(-bend(-x, lip), lip), max(floor, y), bend(-bend(-z, back), end + 0.014 * clear)];
}

export function veinUV(tile, u, v) {
  return [(tile % 2) * 0.5 + 0.006 + 0.488 * u, Math.floor(tile / 2) * 0.5 + 0.006 + 0.488 * v];
}

function plant(x, z, tilt, incline, upside, height) {
  return (a, b, c, color, tile, u, v) => {
    const lift = upside ? height - b : b;
    const spread = 0.094 + 0.016 * smoothstep(lift, 0.066, 0.129);
    const dx = bend(-bend(-a - (lift - 0.07) * tilt, spread), spread);
    const dz = bend(-bend(-c - (lift - 0.07) * incline, spread), spread);
    const y = bend(floor + lift - a * tilt - c * incline, 0.211, 0.022);
    return [...confine(x + dx, y, z + dz), color, ...veinUV(tile, u, v)];
  };
}

function cut(mesh, transform, radius) {
  const c = new THREE.Color();
  mesh.grid(
    18,
    6,
    (u, v) => {
      const a = tau * u,
        r = radius * (1 + 0.051 * cos(5 * a) + 0.062 * sin(3 * a));
      const span = Math.min(1, v * 1.82);
      const y = v < 0.55 ? 0.0011 * (1 - span) : (v - 0.55) * 0.067;
      c.copy(stem)
        .lerp(ivory, 0.61 - 0.19 * cos(span * 19))
        .lerp(cream, smoothstep(v, 0.55, 1));
      return transform(sin(a) * span * r, y, cos(a) * span * r, c, 0, 0.16 + 0.13 * u, 0.4 + 0.23 * v);
    },
    { closed: true },
  );
}

function head(mesh, type, pos, w, h, random) {
  const { layers, outer, heart } = kinds[type];
  const upside = type === 'batavia';
  const ruffle = upside ? 0.932 : 0.538;
  const hue = random(),
    spin = random() * tau,
    color = new THREE.Color();
  const ribColor = upside ? cream : heart;
  cut(mesh, pos, 0.0081 + random() * 0.0042);
  for (const [k, [count, spread, rise, breadth, curl]] of layers.entries()) {
    const inner = k / (layers.length - 1);
    for (let j = 0; j < count; j++) {
      const angle = spin + k * 2.4 + (tau * (j + 0.27 * (random() - 0.5))) / count;
      const dx = sin(angle),
        dz = cos(angle),
        phase = random() * tau;
      const stretch = spread * w * (0.89 + 0.245 * random());
      const tip = rise * h * (0.912 + 0.163 * random());
      const size = breadth * w * (0.89 + 0.22 * random());
      const twist = (random() - 0.5) * 0.394;
      const base = outer.clone().lerp(heart, inner ** 2 * (0.56 + 0.42 * hue));
      const tile = upside ? 2 : (j + k) % 2;
      const tint = 0.84 + 0.29 * random();
      const wide = k < 3;
      const fold = 0.27 + 0.624 * random();
      mesh.grid(
        wide ? 20 : 14,
        wide ? 22 : 14,
        (u, s) => {
          const v = 0.5 - 0.5 * cos(PI * s);
          const q = 2 * u - 1,
            edge = abs(q),
            t = sin(PI * v);
          const border = 0.71 * edge ** 3 + 0.85 * v ** 3;
          const lobe = sin(22.6 * v + phase + 1.3 * q);
          const ripple =
            0.61 * sin(q * 4.1 + phase + v * 7) + 0.295 * sin(9 * q - 9 * v + phase) + 0.16 * cos(21 * v + 3 * q);
          const vein = exp(-q * q * (21 + 85 * v));
          const outline = 1 + (upside ? 0.132 : 0.071) * lobe * edge;
          const width = size * (0.14 * (1 - v) + pow(max(0, sin(PI * v ** 1.32)), 0.439) * outline);
          const across = width * q;
          const path = v + width * (border * ruffle * ripple - 0.91 * edge * edge) * v * 0.59;
          const arch = sin(path * (upside ? 1.534 : 1.55 + 1.127 * curl));
          const radial =
            0.003 * (1 - v) + stretch * (arch - 0.459 * curl * path ** 3) - width * q * q * (upside ? 0.27 : 0.12);
          const ridge = width * (0.072 * vein + ripple * 0.061 * ruffle + 0.043 * cos(phase + q * 5 + v * 11));
          const offset =
            radial + ridge + twist * across * v + width * border * ripple * ruffle * v * (upside ? 0.43 : 0.21);
          let midrib = sin(path * (1.521 + (1 - inner) * 0.604 * fold));
          if (upside) midrib = 0.64 * (1 - cos(path * 1.44)) + 0.36 * path;
          const curlUp = upside ? 0.414 : 0.078;
          let height =
            0.009 +
            tip * midrib +
            width * (q * q * curlUp - 0.055 * vein + twist * q) +
            width * 0.219 * ruffle * (border + 0.27) * ripple * v +
            t * 0.0051 * sin(phase + v * 6 + q * 2);
          if (!upside && k < 2) height += 0.008 * v;
          if (upside) height -= 0.01 * t * vein;
          const lateral = across + stretch * (0.211 * sin(phase + v * 4) * v + twist * t * 0.37);
          color.copy(base);
          const fade = upside ? 0.854 * (1 - smoothstep(v, 0.079, 0.636)) : 0.127 * (1 - v);
          color.lerp(cream, fade).lerp(ribColor, upside ? 0.81 * vein * (1 - v) : 0.39 * vein * (1 - v));
          color.multiplyScalar(tint * (0.847 + 0.387 * v + 0.08 * ripple + 0.059 * q));
          return pos(dx * offset + dz * lateral, height, dz * offset - dx * lateral, color, tile, u, v);
        },
        { step: 2 },
      );
    }
  }
}

// Oakleaf fans are loose and asymmetrical.
function fan(mesh, pos, width, height, random) {
  const base = colour(0x7f9f32),
    edge = colour(0x742936);
  const pigment = new THREE.Color();
  const spin = tau * random();
  const count = 32;
  for (let i = 0; i < count; i++) {
    const depth = i / count;
    const angle = spin + 2.39996 * i + random() * 0.67;
    const dx = sin(angle),
      dz = cos(angle);
    const phase = random() * tau,
      tilt = (random() - 0.5) * 1.08;
    const reach = width * (1.37 - depth * 1.18) * (0.878 + 0.254 * random());
    const rise = height * (0.73 + 0.279 * random() + depth * 0.212);
    const span = width * (0.597 - depth * 0.213) * (0.822 + 0.347 * random());
    const roll = 0.49 + random() * 0.46;
    const redness = 0.748 + 0.282 * random() - depth ** 4 * 0.225;
    const tint = 0.928 + 0.617 * random();
    const curl = random() - 0.5;
    mesh.grid(
      12,
      24,
      (u, s) => {
        const q = 2 * u - 1,
          v = 0.5 - 0.5 * cos(PI * s),
          margin = abs(q);
        const wave = sin(phase + 24 * v + 1.43 * q) * 0.68 + cos(13 * v - q * 2.1) * 0.32;
        const hem = sin(phase + 11 * q + 3 * v) * 0.56 + cos(19 * q - v * 5.3) * 0.44;
        const rough = 0.71 * wave + 0.29 * hem;
        const bend = sin(PI * v);
        // Deeper rounded notches along the lower two thirds of the blade.
        const lobe = pow(0.5 + 0.498 * sin(28 * v + 2 * q + 0.55 * phase), 0.55);
        const divided = 0.547 + 0.553 * lobe;
        const w = span * (0.068 * (1 - v) + pow(sin(PI * v ** 1.62), 0.52) * divided);
        const lateral = w * q + width * curl * v * (0.574 + 0.223 * sin(phase + v * 6));
        const frill = 1.049 * (margin ** 2 + v * v * 0.76);
        const radius =
          0.003 + reach * v * (1.36 - 0.36 * v) + w * (0.26 * rough * frill - 0.238 * q * q + 0.37 * tilt * q);
        const arc = (1.537 + 0.393 * roll) * v;
        const rim = w * (0.673 * rough * frill + q * tilt + margin * margin * 0.37);
        const y = 0.012 + rise * sin(arc) + rim + bend * 0.011 * sin(8 * v + phase);
        const exposed = smoothstep(v + margin * 0.198 + 0.165 * wave, 0.364, 0.941);
        pigment.copy(base).lerp(edge, exposed * redness);
        pigment.multiplyScalar(tint * (0.692 + v * 0.719 + 0.158 * rough));
        return pos(dx * radius + dz * lateral, y, dz * radius - dx * lateral, pigment, 0, u, v);
      },
      { step: 2 },
    );
  }
}

// Narrow wavy margins of the outer leaves turn back towards the cut.
// The ruffled fringe is most visible around the sides of the Batavia.
function skirt(mesh, pos, random, batavia, w, h) {
  const count = batavia ? 9 : 5;
  const phase = tau * random(),
    pigment = colour(batavia ? 0x85be28 : 0x569922);
  const rim = colour(batavia ? 0xbeeb49 : 0x7abc28);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const angle = phase + (tau * (i + random() * 0.43)) / count;
    const breadth = (batavia ? 0.501 : 0.787) + 0.14 * random();
    const length = w * (1.094 + 0.179 * random());
    const colourShift = 0.83 + 0.34 * random();
    const drop = batavia ? 0.599 + 0.174 * random() : 0.436 + 0.273 * random();
    mesh.grid(
      batavia ? 28 : 18,
      10,
      (u, v) => {
        const q = u * 2 - 1,
          e = abs(q);
        const t = v * (1 - 0.185 * e ** 3);
        const wrinkle = 0.62 * sin(14 * q + 5 * t + angle) + 0.276 * sin(22 * q - phase) + 0.32 * cos(12 * t - 7 * q);
        const scallop = 0.58 * sin(q * 32 + 3 * angle) + 0.26 * sin(q * 19 - angle) + 0.17 * cos(q * 44 - 4);
        const theta = angle + q * breadth * (0.56 + 0.46 * t) + 0.088 * t * wrinkle;
        const r = 0.025 + (length - 0.025) * sin(t * 1.517) + 0.012 * wrinkle * t + 0.006 * scallop * t ** 4;
        const y =
          h * (0.216 + (drop - 0.216) * sin(t * 1.875)) +
          (batavia ? -1 : 1) * (0.017 * wrinkle * t + 0.009 * scallop * t ** 4 + 0.019 * q * q * t);
        c.copy(pigment)
          .lerp(rim, 0.68 * v)
          .multiplyScalar(colourShift * (0.71 + 0.48 * t + 0.162 * wrinkle));
        return pos(r * sin(theta), y, r * cos(theta), c, i % 2, u, 0.16 + 0.84 * v);
      },
      { step: 2 },
    );
  }
}

export function lettuceCrate(model, m, type, random) {
  const mesh = patchwork(kinds[type].name);
  const upside = type === 'batavia';
  for (let row = 0; row < 3; row++)
    for (const sign of [-1, 1]) {
      const x = 0.089 * sign + 0.013 * (random() - 0.5);
      const z = (row - 1) * 0.176 + 0.017 * (random() - 0.5);
      const height = 0.128 + 0.022 * random() + (upside ? 0.012 : 0);
      const tilt = (upside ? 0.99 : 0.74) * (random() - 0.5),
        incline = 0.816 * (random() - 0.5);
      const pos = plant(x, z, tilt, incline, upside, height);
      const width = 0.092 + 0.014 * random();
      if (type === 'oakleaf') {
        cut(mesh, pos, 0.012);
        fan(mesh, pos, width, height, random);
      } else {
        head(mesh, type, pos, width, height, random);
        skirt(mesh, pos, random, upside, width, height);
      }
    }
  putHarvest(model, [mesh, m.leaf]);
}
