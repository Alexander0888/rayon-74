import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { ink, surface } from './materials.js';

const { abs, max, min, sin, cos, sqrt } = Math;

// A pinched waist and a pointed nose interrupt the longitudinal ribs.
const pod = shape('Arachide en coque', (add, far) => {
  add(null, far ? 5 : 10, far ? 4 : 10, (u, v) => {
    const t = 2 * v - 1, a = tau * u;
    const shell = sqrt(max(0, 1 - t ** 4)) * (1 - 0.21 * Math.exp(-17 * (t + 0.071) ** 2));
    const ridge = 0.039 * sin(8 * a + v * 3) + 0.017 * sin(4 * a - v * 2);
    const r = shell * (0.97 + ridge - 0.066 * t);
    return [r * sin(a) + 0.19 * t * t, t, r * cos(a) + 0.12 * t,
      ...surface('shell', u, v, 1.05 + ridge - 0.28 * abs(t) ** 6)];
  }, false, true);
});

const halfWidth = 0.081, halfLength = 0.134;
function pouch(x, z) {
  const fold = max(0, 1 - abs(x) ** 6) * max(0, 1 - (abs(z) / 0.927) ** 8);
  const crease = (sin(29 * x + 15 * z) + 0.51 * sin(54 * z - 27 * x)) * (0.2 + 0.67 * abs(x * z));
  return 0.033 * sqrt(fold) + 0.0021 * crease;
}

const film = shape('Film soudé', (add, far) => {
  for (const s of [-1, 1]) {
    add(null, far ? 10 : 24, far ? 12 : 36, (u, v) => {
      const x = u * 2 - 1, z = v * 2 - 1;
      const offset = sin(z * 47 + x * 11) * 0.00075;
      const y = max(0.00022, pouch(x, z)) * s + offset;
      return [halfWidth * x, y, z * halfLength, u, v];
    }, s > 0);
    add(null, far ? 5 : 16, far ? 2 : 12, (u, v) => {
      const x = u * 2 - 1, z = (0.92 + v * 0.08) * s;
      const y = 0.0012 + sin(z * 47 + x * 11) * 0.00075 + 0.00052 * cos(31.4 * v);
      return [halfWidth * x, y, z * halfLength, u, v];
    }, s > 0);
  }
});

function band(type, height) {
  return shape('Sachet • ' + type, (add, far) => {
    add(ink[type], far ? 6 : 22, far ? 4 : 14, (u, v) => {
      const x = (u * 2 - 1) * 0.827, z = -0.779 + v * height;
      return [halfWidth * x, pouch(x, z) - 0.0009, halfLength * z, u, v];
    }, true);
  });
}
const green = band('green', 0.758), black = band('black', 0.603);

// A pair of shells fills each small patch. Interleave the pairs across
// three layers, alternately pointing along and across the sealed edge.
// Follow the pillow profile so the last kernels do not pierce the seam.
function fill(seed) {
  const random = randomSource(seed);
  const axis = new THREE.Vector3(0, 1, 0);
  const shells = [];
  for (let k = -1; k <= 1; k++) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      const along = random() < 0.5;
      const yaw = (along ? 0 : Math.PI / 2) + (random() - 0.5) * 0.73;
      for (const side of [-1, 1]) {
        const x = (i - 1.5) * 0.034 + side * 0.00845 * cos(yaw) + (random() - 0.5) * 0.0021;
        const z = (j - 2.5) * 0.034 - side * 0.00845 * sin(yaw) + (random() - 0.5) * 0.0021;
        const l = 0.0151 + random() * 0.0022, r = 0.0078 + random() * 0.00083;
        const pitch = Math.PI / 2 + (random() - 0.5) * 0.38;
        const a = yaw + (random() - 0.5) * 0.275;
        const edgeX = (abs(x) + r + (l - r) * abs(sin(a))) / halfWidth;
        const edgeZ = (abs(z) + r + (l - r) * abs(cos(a))) / halfLength;
        const limit = min(0.0177, pouch(edgeX, edgeZ) - r - 0.003);
        if (limit < 0.0138 && k !== 0) continue;
        const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, a, 0, 'YXZ'));
        rotation.multiply(new THREE.Quaternion().setFromAxisAngle(axis, random() * tau));
        shells.push({ x, y: k * limit + 0.0013 * (random() - 0.5), z, rotation, l, r });
      }
    }
  }
  return shells;
}
const packets = [fill(7283), fill(25570)];

export function packet(model, m, random, organic) {
  for (const p of packets[random() < 0.5 ? 0 : 1]) {
    const tone = new THREE.Color(0xffe1b7).lerp(new THREE.Color(0xfffcef), random()).multiplyScalar(1.03 + 0.48 * random());
    model.put(pod, m.flesh, [p.x, p.y, p.z], [p.r, p.l, p.r], p.rotation, tone);
  }
  model.put(organic ? green : black, m.paper, [0, 0, 0]);
  model.put(film, m.film, [0, 0, 0]);
}

export function peanutCrate(model, m, random, organic) {
  for (const layer of [0, 1]) {
    for (const z of [-0.136, 0.136]) {
      for (const x of [-0.088, 0.088]) {
        const yaw = (random() - 0.5) * 0.088 + (z < 0 && random() < 0.5 ? Math.PI : 0);
        const bag = model.child([x, 0.0605 + layer * 0.067, z], [0, yaw, 0]);
        packet(bag, m, random, organic);
      }
    }
  }
}
