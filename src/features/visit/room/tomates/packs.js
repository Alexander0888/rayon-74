import * as THREE from 'three';
import { atlasUV, tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import { padron } from './padron.js';
import { panel } from './materials.js';
import { fruitShape } from './produce.js';
import { sticker, wrap } from './wrapping.js';
import { onVine, vineBatch } from './vines.js';
import { settled } from './loose.js';

const { PI, sin, cos, abs, sign } = Math;
const floor = 0.0265;

// Rounded kraft tray, narrow rolled edge, and separate clear wrap. UVs on
// the print follow the crown of the film instead of sitting in a flat plane.
const tray = shape('Barquette kraft', (add, far) => {
  const rim = [[0, 0], [0.929, 0], [1, 1], [0.981, 1], [0.913, 0.048]];
  const edge = (x) => sign(x) * abs(x) ** 0.186;
  add(15, far ? 16 : 40, rim.length - 1, (u, v) => {
    const [r, h] = rim[Math.round(v * (rim.length - 1))];
    return [edge(sin(u * tau)) * 0.5 * r, h, edge(cos(u * tau)) * 0.5 * r, u, v, 0.72 + 0.31 * h];
  }, false, true);
  // Additional samples on the flat liner catch the contact shadows between fruits.
  add(15, far ? 16 : 40, far ? 2 : 7, (u, v) => {
    const x = edge(sin(u * tau)) * 0.4565 * (1 - v);
    const z = edge(cos(u * tau)) * 0.4565 * (1 - v);
    return [x, 0.048, z, x + 0.5, z + 0.5, 0.79];
  }, false, true);
});

const insert = shape('Fond de caisse', (add, far) => {
  add(15, far ? 14 : 36, far ? 16 : 40, (u, v) => [u - 0.5, 1, v - 0.5, u, v], true);
  for (const s of [-1, 1]) {
    add(15, 4, 1, (u, v) => [s * (u - 0.5), v, s * 0.5, u, v, 0.43]);
    add(15, 4, 1, (u, v) => [-s * 0.5, v, s * (u - 0.5), u, v, 0.43]);
  }
});

function box(p, m, w, d, h) {
  p.put(tray, m.flesh, [0, 0, 0], [w, h, d]);
}

function raisedBase(crate, m, half, level) {
  const d = half ? 0.263 : 0.548;
  crate.put(insert, m.flesh, [0, floor, 0], [0.354, level - floor, d], undefined, 0x354876);
}

// Put the lowest point of the rotated skin against its liner. In a
// two-pack the peppers lie on their sides, with their shoulders facing out.
function laid(p, m, type, x, z, radius, length, angles, stem, tint, base = 0.039 * 0.048) {
  const geometry = fruitShape(type, stem);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles));
  const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation.clone().invert());
  const point = new THREE.Vector3(), scale = new THREE.Vector3(radius, length, radius);
  function bottom(mesh) {
    const vertices = mesh.attributes.position;
    let lowest = 0;
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).multiply(scale);
      lowest = Math.min(lowest, normal.dot(point));
    }
    return lowest;
  }
  const y = bottom(geometry);
  const dy = (y - bottom(covered(geometry))) * 1000;
  m.place(p, geometry, [x, base - y, z], scale.toArray(), rotation, tint, [10000, dy]);
}

function trio(p, m, random) {
  for (const [type, x, z, tilt] of [
    ['vert', 0.032, -0.08, 1.22], ['jaune', -0.034, 0, -0.91], ['rougePoivron', 0.03, 0.08, -1.07],
  ]) {
    laid(p, m, type, x, z, 0.0435, 0.044, [tilt, random() * tau, 0], 'trimmed');
  }
}

function courgettes(p, m, flip, random) {
  for (let j = -1; j <= 1; j++) {
    const dir = j ? flip : -flip;
    const r = 0.0235 + 0.0009 * random();
    laid(p, m, 'courgette', j * 0.051, -dir * 0.007, r, 0.101 + 0.005 * random(),
      [dir * PI / 2, (j > 0 ? -1 : 1) * PI / 2 + 0.25 * random(), 0], true, j ? 0x8aac82 : 0x90b373);
  }
}

function aubergines(p, m, flip, random) {
  // Two narrow fruits run lengthwise, a third closes the short end.
  for (const side of [-1, 1]) {
    laid(p, m, 'aubergine', side * 0.039, flip * 0.047, 0.036, 0.069 + 0.003 * random(),
      [-flip * PI / 2, side * PI / 2 + 0.04, 0], true, 0xc4bcd5);
  }
  laid(p, m, 'aubergine', -0.005, -flip * 0.08, 0.039, 0.064,
    [0, PI / 2, -PI / 2, 'ZYX'], true, 0xffb5cb);
}

function largeTrays(crate, m, type, random) {
  const green = type === 'courgettePack', mixed = type === 'trioPack';
  const w = 0.168, d = 0.262, height = mixed ? 0.107 : green ? 0.055 : 0.086;
  const level = mixed ? 0.081 : floor;
  if (mixed) raisedBase(crate, m, false, level);
  const tag = mixed ? sticker(27, -0.135, 0.105, 0.362, 0.291, 'tray', -0.28)
    : sticker(green ? 25 : 26, -0.052, 0.104, 0.376, 0.269, 'tray', green ? 0.052 : -0.036);
  for (let layer = 0; layer < (mixed ? 1 : 2); layer++) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const y = level + layer * height;
      const yaw = (random() - 0.5) * 0.033 + (mixed && a * b < 0 ? PI : 0);
      const p = crate.child([a * 0.088, y, b * 0.137], [0, yaw, 0]);
      box(p, m, w, d, 0.039);
      for (const side of [-1, 1]) {
        p.put(panel(34), m.paper, [0, 0.019, side * 0.128], [0.127, 0.034, 1],
          [-0.238, side > 0 ? 0 : PI, 0, 'YXZ']);
      }
      const flip = a * b * (layer ? 1 : -1);
      if (mixed) trio(p, m, random);
      else if (green) courgettes(p, m, flip, random);
      else aubergines(p, m, flip, random);
      wrap(p, m, w + 0.002, d + 0.002, height, tag);
    }
  }
}

function smallTrays(crate, m, type, random) {
  const extra = type === 'ceriseExtra', piccadilly = type === 'piccadilly';
  const rows = extra ? 2 : 5, depth = extra ? 0.127 : 0.105, w = 0.17;
  const vines = vineBatch();
  const tag = sticker(30, -0.081, -0.008, 0.636, 0.434);
  const h = piccadilly ? 0.079 : 0.071, level = 0.093;
  raisedBase(crate, m, extra, level);
  for (let j = 0; j < rows; j++) for (const side of [-1, 1]) {
    const yaw = (random() - 0.5) * 0.027;
    const p = crate.child([side * 0.088, level, (j + 0.5 - rows / 2) * (depth + 0.004)], [0, yaw, 0]);
    box(p, m, w, depth, 0.002 / 0.048);
    const bunch = [];
    settled(type + ((j + (side > 0 ? 1 : 0)) % 2), (position, scale, pose, stem, correction) => {
      const tint = new THREE.Color(0xff9747).lerp(new THREE.Color(0xffe7b1), random());
      if (!piccadilly && random() < 0.28) tint.setRGB(1.09, 1.5, 0.87);
      m.place(p, fruitShape('cerise', stem), position, scale, pose, tint, correction);
      bunch.push(onVine('cerise', position, scale, pose, stem, correction));
    });
    vines.link(p, bunch, h - 0.003);
    wrap(p, m, w + 0.002, depth + 0.001, h, tag);
    p.put(panel(31), m.paper, [-0.024, 0.022, depth * 0.489], [0.03, 0.039, 1], [-0.095, 0, 0]);
  }
  vines.finish(crate, m, 0.00105);
}

function handle(tile) {
  const strip = shape('Anse en carton', (add) => {
    add(null, 1, 24, (u, v) => {
      const t = (v - 0.5) * PI;
      return [sign(t) * abs(sin(t)) ** 0.81, cos(t) ** 0.55, 0.5 - u, v, u];
    }, true);
  });
  return atlasUV(strip, tile, 6, 7, 0.014, 0.012);
}
const teal = handle(33), kraft = handle(36);

function datterini(crate, m, random) {
  raisedBase(crate, m, true, 0.077);
  for (const row of [-1, 1]) for (let col = -1; col <= 1; col++) {
    const p = crate.child([col * 0.118, 0.077, row * 0.066], [0, (random() - 0.5) * 0.024, 0]);
    box(p, m, 0.115, 0.128, 0.06);
    const green = col !== 0, long = col * row === 1;
    const key = long ? 'datterini' : 'datteriniRound';
    settled(key + (row === 1 ? 1 : 0), (position, scale, pose, stem, correction) => {
      position[1] += 0.06 * 0.048 - 0.002;
      const tint = new THREE.Color(green ? long ? 0xffff87 : 0xb3cd6b : 0xffe893);
      tint.multiplyScalar(0.87 + 0.25 * random());
      m.place(p, fruitShape(green ? 'verte' : 'orange', stem), position, scale, pose, tint, correction);
    });
    if (long) {
      p.put(row < 0 ? teal : kraft, m.paper, [0, 0.052, 0],
        [row < 0 ? 0.0633 : 0.0569, 0.052, row < 0 ? 0.032 : 0.019], [0, row < 0 ? PI / 2 : 0, 0]);
    }
  }
}

function pairs(crate, m, half, random) {
  const rows = half ? 1 : 2;
  raisedBase(crate, m, half, 0.081);
  for (let j = 0; j < rows; j++) for (let i = 0; i < 3; i++) {
    const z = (j + 0.5 - rows / 2) * 0.267;
    const p = crate.child([(i - 1) * 0.116, 0.081, z], [0, (i + j) % 2 * PI + 0.035 * (random() - 0.5), 0]);
    for (const s of [-1, 1]) {
      laid(p, m, s > 0 ? 'vert' : 'rougePoivron', 0, s * 0.054, 0.044, 0.049,
        [s * (1.36 + random() * 0.21), random() * tau, 0], 'trimmed', undefined, 0);
    }
    wrap(p, m, 0.109, 0.252, 0.106, sticker(28, 0, 0.18, 0.52, 0.154, 'duo', 0.093), 'duo');
  }
}

export function packed(crate, m, { type, half }, random) {
  if (type === 'poivronsBio') pairs(crate, m, half, random);
  else if (type === 'padron') {
    raisedBase(crate, m, true, 0.081);
    padron(crate, m, 0.081, random);
  } else if (type === 'datterini') datterini(crate, m, random);
  else if (type.endsWith('Pack')) largeTrays(crate, m, type, random);
  else smallTrays(crate, m, type, random);
}
