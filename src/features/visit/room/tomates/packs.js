import * as THREE from 'three';
import { atlasUV, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { panel } from './materials.js';
import { fruitShape } from './produce.js';
import { settled } from './loose.js';

const { PI, sin, cos, abs, sign } = Math;
const floor = 0.0265;

// Rounded kraft tray, narrow rolled edge, and separate clear wrap. UVs on
// the print follow the crown of the film instead of sitting in a flat plane.
const tray = shape('Barquette kraft', (add, far) => {
  const rim = [[0, 0], [0.929, 0], [1, 1], [0.981, 1], [0.913, 0.048], [0, 0.048]];
  add(15, far ? 16 : 40, rim.length - 1, (u, v) => {
    const [r, h] = rim[Math.round(v * (rim.length - 1))];
    const edge = (x) => sign(x) * abs(x) ** 0.186;
    return [edge(sin(u * tau)) * 0.5 * r, h, edge(cos(u * tau)) * 0.5 * r, u, v, 0.84];
  }, false, true);
});

function roof(x, z) {
  const edge = Math.max(abs(x), abs(z)) * 2;
  return 1 - 0.023 * edge ** 3 - 0.48 * edge ** 24;
}
const foil = shape('Film tendu', (add, far) => {
  add(null, far ? 9 : 22, far ? 9 : 22, (u, v) => {
    const x = u - 0.5, z = v - 0.5, corners = (4 * x * z) ** 4;
    const fold = 0.017 * sin(65 * u - 42 * v) * corners;
    return [x * (1 - 0.057 * corners), roof(x, z) + fold, z * (1 - 0.057 * corners)];
  }, true);
  for (const s of [-1, 1]) {
    add(null, 10, 1, (u, v) => [s * (u - 0.5), 0.489 * v, s * (0.469 + v * 0.031)]);
    add(null, 10, 1, (u, v) => [-s * (0.474 + v * 0.026), 0.489 * v, s * (u - 0.5)]);
  }
});
const prints = new Map();
function sticker(tile, x, z, w, d) {
  if (!prints.has(tile)) {
    const geo = shape('Étiquette sur film', (add) => {
      add(null, 8, 5, (u, v) => {
        const a = x + (u - 0.5) * w, b = z + (v - 0.5) * d;
        return [a, roof(a, b) + 0.006, b, u, 1 - v];
      }, true);
    });
    prints.set(tile, atlasUV(geo, tile, 6, 7, 0.009, 0.012));
  }
  return prints.get(tile);
}

function box(p, m, w, d, h) {
  p.put(tray, m.flesh, [0, 0, 0], [w, h, d]);
}
function wrap(p, m, w, d, h, tag) {
  p.put(foil, m.film, [0, 0, 0], [w, h, d]);
  if (tag) p.put(tag, m.paper, [0, 0, 0], [w, h, d]);
}

function raisedBase(crate, m, half, level) {
  const d = half ? 0.263 : 0.548;
  crate.box(m.base, [0, (floor + level) / 2, 0], [0.354, level - floor, d]);
}

// Put the lowest point of the rotated skin against its liner. In a
// two-pack the peppers lie on their sides, with their shoulders facing out.
function laid(p, m, type, x, z, radius, length, angles, stem, tint, base = 0.0019) {
  const geometry = fruitShape(type, stem);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles));
  const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation.clone().invert());
  const point = new THREE.Vector3(), scale = new THREE.Vector3(radius, length, radius);
  const vertices = geometry.attributes.position;
  let bottom = 0;
  for (let i = 0; i < vertices.count; i++) {
    point.fromBufferAttribute(vertices, i).multiply(scale);
    bottom = Math.min(bottom, normal.dot(point));
  }
  p.put(geometry, m.flesh, [x, base - bottom, z], scale.toArray(), rotation, tint);
}

function trio(p, m, random) {
  for (const [type, x, z, a] of [
    ['vert', -0.032, -0.075, -0.4], ['jaune', 0.034, -0.002, 0.81], ['rougePoivron', -0.026, 0.074, -1.41],
  ]) {
    laid(p, m, type, x, z, 0.043, 0.046, [a, random() * tau, 0.51, 'YXZ'], false);
  }
}

function largeTrays(crate, m, type, random) {
  const green = type === 'courgettePack', mixed = type === 'trioPack';
  const w = 0.168, d = 0.262, height = mixed ? 0.106 : green ? 0.062 : 0.084;
  const level = mixed ? 0.081 : floor;
  if (mixed) raisedBase(crate, m, false, level);
  const tag = sticker(mixed ? 27 : green ? 25 : 26, 0.034, 0.085, 0.39, 0.221);
  for (let layer = 0; layer < (mixed ? 1 : 2); layer++) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const y = level + layer * height;
      const yaw = (random() - 0.5) * 0.037 + (mixed && a * b < 0 ? PI : 0);
      const p = crate.child([a * 0.088, y, b * 0.137], [0, yaw, 0]);
      box(p, m, w, d, 0.039);
      for (const side of [-1, 1]) {
        p.put(panel(34), m.paper, [0, 0.019, side * 0.128], [0.127, 0.034, 1],
          [-0.238, side > 0 ? 0 : PI, 0, 'YXZ']);
      }
      if (mixed) trio(p, m, random);
      else {
        const n = green ? 3 : 2;
        for (let j = 0; j < n; j++) {
          const fruit = green ? 'courgette' : 'aubergine';
          const r = green ? 0.0247 : 0.0373;
          const x = (j - (n - 1) / 2) * (green ? 0.051 : 0.076);
          const flip = (j + layer) % 2 ? 1 : -1;
          laid(p, m, fruit, x - 0.001, flip * (green ? -0.007 : -0.008), r, green ? 0.107 : 0.094,
            [flip * PI / 2, 0, 0], true, green ? 0x96bc6b : 0xeccdee);
        }
      }
      wrap(p, m, w, d, height, tag);
    }
  }
}

function smallTrays(crate, m, type, random) {
  const extra = type === 'ceriseExtra', piccadilly = type === 'piccadilly';
  const rows = extra ? 2 : 5, depth = extra ? 0.127 : 0.105, w = 0.17;
  const tag = sticker(30, -0.064, -0.082, 0.611, 0.509);
  const h = piccadilly ? 0.079 : 0.071, level = 0.093;
  raisedBase(crate, m, extra, level);
  for (let j = 0; j < rows; j++) for (const side of [-1, 1]) {
    const yaw = (random() - 0.5) * 0.024 + (random() < 0.21 ? PI : 0);
    const p = crate.child([side * 0.088, level, (j + 0.5 - rows / 2) * (depth + 0.004)], [0, yaw, 0]);
    box(p, m, w, depth, 0.043);
    settled(type + ((j + (side > 0 ? 1 : 0)) % 2), (position, scale, pose, stem) => {
      const tint = new THREE.Color(0xff9747).lerp(new THREE.Color(0xffe7b1), random());
      if (!piccadilly && random() < 0.28) tint.setRGB(1.09, 1.5, 0.87);
      p.put(fruitShape('cerise', stem), m.flesh, position, scale, pose, tint);
    });
    wrap(p, m, w + 0.004, depth, h, tag);
    p.put(panel(31), m.paper, [-0.024, 0.025, depth * 0.494], [0.033, 0.044, 1], [-0.095, 0, 0]);
  }
}

const handle = shape('Anse en carton', (add) => {
  add(null, 1, 18, (u, v) => {
    const t = (v - 0.5) * PI;
    return [u - 0.5, cos(t) ** 0.54, sign(t) * abs(sin(t)) ** 0.61, u, 1 - v];
  }, true);
});
atlasUV(handle, 33, 6, 7, 0.018, 0.02);

function datterini(crate, m, random) {
  raisedBase(crate, m, true, 0.077);
  for (const row of [-1, 1]) for (let col = -1; col <= 1; col++) {
    const p = crate.child([col * 0.118, 0.077, row * 0.066], [0, (random() - 0.5) * 0.036, 0]);
    box(p, m, 0.115, 0.128, 0.064);
    const green = col !== 0, long = col * row === 1;
    const key = long ? 'datterini' : 'datteriniRound';
    settled(key + (row === 1 ? 1 : 0), (position, scale, pose, stem) => {
      const tint = new THREE.Color(green ? long ? 0xffff87 : 0xb3cd6b : 0xffe893);
      tint.multiplyScalar(0.87 + 0.25 * random());
      p.put(fruitShape(green ? 'verte' : 'orange', stem), m.flesh, position, scale, pose, tint);
    });
    if (long) {
      p.put(handle, m.paper, [0, 0.052, 0], [0.032, 0.059, 0.065]);
      p.put(panel(37), m.paper, [0, 0.1118, 0], [0.032, 0.023, 1], [-PI / 2, 0, 0]);
    }
  }
}

function pairs(crate, m, half, random) {
  const rows = half ? 1 : 2;
  raisedBase(crate, m, half, 0.081);
  for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) {
    const z = (j + 0.5 - rows / 2) * 0.267;
    const p = crate.child([(i - 1) * 0.116, 0.081, z], [0, (i + j) % 2 * PI + 0.055 * (random() - 0.5), 0]);
    for (const s of [-1, 1]) {
      laid(p, m, s > 0 ? 'vert' : 'rougePoivron', 0, s * 0.053, 0.044, 0.049,
        [s * PI / 2, 0, random(), 'YXZ'], false, undefined, 0.0004);
    }
    wrap(p, m, 0.111, 0.244, 0.103, sticker(28, 0, 0.144, 0.52, 0.162));
  }
}

const bract = shape('Écaille d’artichaut', (add, far) => {
  add(14, far ? 3 : 7, far ? 4 : 9, (u, v) => {
    const s = u * 2 - 1;
    return [s * (0.12 + 0.36 * sin(v * PI) ** 0.66), 1.91 * v - 0.77,
      0.523 + 0.393 * sin(PI * v) - 0.107 * s * s + 0.128 * v, u, v, 0.53 + 0.58 * v];
  });
});

function padron(crate, m, random) {
  raisedBase(crate, m, true, 0.081);
  for (const s of [-1, 1]) {
    const p = crate.child([-0.075, 0.081, s * 0.064], [0, s * 0.058, 0]);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
      p.put(fruitShape('padron'), m.flesh, [(i - 2.5) * 0.029, 0.014 + j * 0.026, 0],
        [0.013, 0.045, 0.013], [i % 2 ? 1.57 : -1.57, random() * 0.2 - 0.1, 0, 'YXZ'], 0xdeff7e);
    }
    wrap(p, m, 0.188, 0.115, 0.067, sticker(32, 0.061, 0, 0.454, 0.512));
  }
  for (const s of [-1, 1]) {
    const art = crate.child([0.105, 0.137, s * 0.063], [-0.8, 0.41 * s, 0, 'YXZ'], [0.056, 0.061, 0.056]);
    art.put(fruitShape('verte', false), m.flesh, [0, 0, 0], [0.68, 0.76, 0.68], undefined, 0xb7b07c);
    for (let k = 0; k < 19; k++) {
      const q = k / 19;
      art.put(bract, m.flesh, [0, 0.57 * q - 0.21, 0], [1 - q * 0.37, 0.7, 1 - 0.37 * q],
        [0.056 - q * 0.49, k * 2.4, 0, 'YXZ'], k % 2 ? 0xeab977 : 0xf0fc96);
    }
    art.put(fruitShape('courgette', false), m.flesh, [0, -0.78, 0], [0.205, 0.345, 0.205]);
  }
}

export function packed(crate, m, { type, half }, random) {
  if (type === 'poivronsBio') pairs(crate, m, half, random);
  else if (type === 'padron') padron(crate, m, random);
  else if (type === 'datterini') datterini(crate, m, random);
  else if (type.endsWith('Pack')) largeTrays(crate, m, type, random);
  else smallTrays(crate, m, type, random);
}
