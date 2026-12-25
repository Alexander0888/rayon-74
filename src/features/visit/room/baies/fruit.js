import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { trayFloor } from './packing.js';
import poses from './poses.json' with { type: 'json' };

const { sin, cos, PI, abs, exp, max } = Math;
const origin = [0, 0, 0];

// Rounded, four-lobed shoulders and a shallow, puckered recess at the stalk.
function kaki(a, b) {
  const t = sin(b), r = cos(b);
  const width = r * (1 + 0.061 * t - 0.017 * cos(4 * a + 0.2) + 0.006 * sin(7 * a + t));
  const y = t * (1 - (t > 0 ? 0.095 : 0.031) * exp(-r * r * 21))
    + 0.025 * cos(4 * a) * r * t ** 6;
  return [sin(a) * width, y, cos(a) * width];
}

function fruit(name, tile, profile, detail = 28) {
  return shape(name, (add, far) => {
    const n = far ? 10 : detail;
    add(tile, n, Math.round(n * 0.68), (u, v) => [
      ...profile(tau * u, (v - 0.5) * PI), u, 1 - v, 1.02 - 0.12 * (2 * v - 1) ** 8,
    ], false, true);
  });
}

const persimmon = fruit('Kaki', 9, kaki);
const strawberry = fruit('Fraise', 1, (a, b) => {
  const t = sin(b), r = cos(b) * (0.934 + 0.308 * t) * (1 + 0.027 * sin(3 * a + b));
  return [sin(a) * r + 0.055 * t, t - 0.106 * max(t, 0) ** 8, cos(a) * r];
}, 21);

const quince = fruit('Coing', 10, (a, b) => {
  const t = sin(b);
  const fold = sin(5 * a + 0.49 * t) + 0.47 * sin(3 * a - 2 * t) + 0.21 * sin(11 * a + 5 * t);
  const neck = 0.068 * exp(-(((t - 0.59) / 0.231) ** 2));
  const r = cos(b) * (0.995 - 0.063 * t - neck + (0.028 + 0.047 * t ** 4) * fold);
  return [sin(a) * r + 0.063 * t, t * (1 - 0.12 * abs(t) ** 14) + 0.049 * fold * cos(b) * t ** 3, cos(a) * r];
}, 32);

function fig(a, b) {
  const t = sin(b), top = max(0, t);
  const width = cos(b) * (1 - 0.392 * top ** 1.85) * (1 + 0.027 * sin(9 * a + t));
  return [width * sin(a) + 0.174 * top ** 4, t + 0.577 * top ** 4, width * cos(a)];
}
const purpleFig = fruit('Figue violette', 8, fig, 24);
const greenFig = fruit('Figue verte', 15, fig, 24);

// Four cupped sepals for kaki, a more pointed, serrated rosette for
// strawberry. The blade starts below the shoulder, then curls away from it.
function rosette(kaki) {
  const n = kaki ? 4 : 7;
  return shape(kaki ? 'Calice du kaki' : 'Collerette de fraise', (add, far) => {
    for (let j = 0; j < n; j++) {
      const a = tau * j / n + 0.077 * sin(j * 19);
      const length = (kaki ? 0.59 : 0.87) + 0.058 * sin(j * 13);
      add(11, far ? 3 : 10, far ? 2 : 5, (u, v) => {
        const across = 2 * v - 1;
        const serration = 1 + 0.101 * sin(11 * PI * u + v);
        const width = (kaki ? 0.244 : 0.18) * sin(PI * (0.047 + 0.953 * u)) ** (kaki ? 0.57 : 0.84);
        const side = width * across * serration + 0.029 * u * sin(j * 7);
        const r = length * u;
        const y = 0.892 + (kaki ? 0.117 : 0.081) * sin(PI * u) + 0.034 * abs(across)
          + (kaki ? -0.069 : 0.032) * u + (0.085 + 0.079 * sin(j * 73)) * u ** 4;
        return [r * sin(a) + side * cos(a), y, r * cos(a) - side * sin(a), u, v, 0.718 + 0.356 * u];
      });
    }
    add(13, far ? 5 : 10, 2, (u, v) => {
      const r = v === 1 ? 0 : (kaki ? 0.099 : 0.062) - 0.054 * v;
      return [r * sin(tau * u), 0.88 + Math.min(v * 2, 1) * 0.185, r * cos(tau * u), u, v, 0.76];
    }, false, true);
  });
}
const calyx = rosette(true), blossom = rosette(false);

const figTip = shape('Queue de figue', (add, far) => {
  add(15, far ? 5 : 9, 3, (u, v) => {
    const r = v === 1 ? 0 : 0.148 - v * 0.098;
    const t = Math.min(1, 1.5 * v);
    return [r * sin(tau * u) + 0.157 + t * 0.154, 1.486 + 0.351 * t, r * cos(tau * u),
      u, (1 - v) * 0.31, v === 1 ? 0.44 : 0.92];
  }, false, true);
});
const eye = shape('Œil du coing', (add, far) => {
  add(13, far ? 10 : 20, 3, (u, v) => {
    const a = tau * u, r = v * (0.145 + 0.059 * cos(a * 5));
    return [r * sin(a), -0.891 - r * 0.58, r * cos(a), u, v, 0.3 + 0.32 * v];
  }, false, true);
  add(13, far ? 5 : 8, 2, (u, v) => {
    const r = v === 1 ? 0 : 0.046;
    return [r * sin(tau * u) + 0.047 * v, 0.84 + Math.min(2 * v, 1) * 0.226, r * cos(tau * u), u, v, 0.53];
  }, false, true);
});

const sticker = shape('Pastille Kaki', (add, far) => {
  add(27, far ? 3 : 9, far ? 3 : 9, (u, v) => {
    const point = kaki((u - 0.5) * 0.571, -0.725 + (0.5 - v) * 0.415);
    return [...point.map((p) => p * 1.009), u, v];
  }, true);
}, 8);

function putKaki(model, m, random, packed, badge) {
  const warmth = packed ? 0xffb775 : 0xffe497;
  const tint = new THREE.Color(warmth).lerp(new THREE.Color(0xfffef1), random()).multiplyScalar(0.91 + random() * 0.22);
  model.put(persimmon, m.flesh, origin, undefined, undefined, tint);
  model.put(calyx, m.flesh, origin, undefined, undefined, random() < 0.5 ? 0xc19b63 : 0xe1d593);
  if (badge) model.put(sticker, m.print, origin);
}

// Static rigid-body results in the local frame of the crate (or punnet).
// Each row gives the centre in metres, equatorial and axial radii and the
// quaternion (xyzw). The solver and its collision hulls stay out of the tour.
function placed(model, [x, y, z, r, l, ...rotation]) {
  return model.child([x, y, z], new THREE.Quaternion(...rotation).normalize(), [r, l, r]);
}

export function looseFruit(model, m, spec, random) {
  for (const pose of poses[spec.productId]) {
    const node = placed(model, pose);
    if (spec.type === 'persimmon') {
      putKaki(node, m, random, false, random() < 0.38);
    } else if (spec.type === 'quince') {
      const tint = random() < 0.32 ? 0xc9ed89 : 0xffeeb3;
      node.put(quince, m.flesh, origin, undefined, undefined, tint);
      node.put(eye, m.flesh, origin, undefined, undefined, 0x845942);
    } else {
      node.put(random() < 0.64 ? purpleFig : greenFig, m.flesh, origin);
      node.put(figTip, m.flesh, origin);
    }
  }
}

// Include the calyx when turning a packed fruit upside down.
function rest(rotation, r, l) {
  const v = new THREE.Vector3();
  let bottom = 0;
  for (const geometry of [persimmon, calyx]) {
    const xyz = geometry.attributes.position;
    for (let i = 0; i < xyz.count; i++) {
      v.fromBufferAttribute(xyz, i);
      v.set(v.x * r, v.y * l, v.z * r).applyQuaternion(rotation);
      bottom = Math.min(bottom, v.y);
    }
  }
  return trayFloor - bottom;
}

export function trayFruit(model, m, type, index, random) {
  if (type === 'strawberry') {
    for (const pose of poses['strawberry-' + index]) {
      const node = placed(model, pose);
      const tint = new THREE.Color(0xff9075).lerp(new THREE.Color(0xfffbdf), random()).multiplyScalar(0.72 + 0.4 * random());
      node.put(strawberry, m.flesh, origin, undefined, undefined, tint);
      node.put(blossom, m.flesh, origin, undefined, undefined, 0x9aff5f);
    }
    return;
  }
  for (const x of [-0.039, 0.039]) for (const z of [-0.04, 0.04]) {
    const r = 0.0346 * (0.965 + 0.043 * random()), l = r * 0.94;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * PI, random() * tau, 0, 'YXZ'));
    const node = model.child([x, rest(q, r, l), z], q, [r, l, r]);
    putKaki(node, m, random, true, false);
  }
}
