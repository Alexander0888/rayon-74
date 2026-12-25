import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { sticker, wrap } from './wrapping.js';
import { settled } from './loose.js';
import { fruitShape } from './produce.js';

const { sin, cos, PI } = Math;

// A cut, ribbed stalk and a tapered heart under overlapping bracts.
const heart = shape('Fond d’artichaut', (add) => {
  const profile = [[0, -1.8], [0.265, -1.8], [0.292, -0.94], [0.658, -0.63],
    [0.796, -0.17], [0.696, 0.397], [0.318, 0.872], [0, 0.951]];
  add(11, 24, profile.length - 1, (u, v) => {
    const [radius, y] = profile[Math.round(v * (profile.length - 1))];
    const r = radius * (1 + 0.042 * sin(u * tau * 10));
    return [r * sin(u * tau), y, r * cos(u * tau), 0.47 * u, 1 - v, y < -0.86 ? 1 : 0.58];
  }, false, true);
});

const bract = shape('Écaille d’artichaut', (add) => {
  add(11, 8, 9, (u, v) => {
    const s = u * 2 - 1;
    const arc = sin(v * PI);
    const width = (1 - v) ** 0.44 * (0.32 + 0.296 * arc);
    const raised = 0.022 * Math.exp(-s * s * 41);
    const radius = 0.69 + 0.302 * arc - 0.167 * s * s - 0.103 * v + raised;
    return [s * width, 1.514 * v - 0.77, radius, 0.515 + 0.47 * u, 1 - v, 0.32 + 0.75 * v - 0.26 * s * s];
  });
});

function artichoke(crate, m, s, base) {
  const parts = [[heart, new THREE.Matrix4(), 0xf1edaa]];
  for (let k = 0; k < 19; k++) {
    const t = k / 18, w = 1.02 - 0.553 * t ** 2;
    const transform = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(0.042 - 0.518 * t, k * 2.4 + s, 0, 'YXZ'),
    );
    transform.scale(new THREE.Vector3(w, 0.73 - 0.108 * t, w));
    transform.setPosition(0, 0.76 * t - 0.278, 0);
    parts.push([bract, transform, [0xf9ff9e, 0xe8fac4, 0xffea9d][k % 3]]);
  }
  // The lowest scale, not the middle of the heart, touches the liner.
  const pose = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, 0.122 * s, -1.36, 'YXZ'));
  pose.scale(new THREE.Vector3(0.047, 0.055, 0.047));
  let bottom = 0;
  const point = new THREE.Vector3();
  for (const [geometry, matrix] of parts) {
    matrix.premultiply(pose);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      bottom = Math.min(bottom, point.fromBufferAttribute(points, i).applyMatrix4(matrix).y);
    }
  }
  const head = crate.child([0.115, base - bottom, s * 0.063]);
  for (const [geometry, matrix, tint] of parts) {
    const part = head.child([0, 0, 0]);
    part.matrix.multiply(matrix);
    part.put(geometry, m.flesh, [0, 0, 0], undefined, undefined, tint);
  }
}

export function padron(crate, m, level, random) {
  const tag = sticker(32, -0.012, 0.031, 0.485, 0.524, 'bag', -0.086);
  for (const s of [-1, 1]) {
    const p = crate.child([-0.083, level, s * 0.064], [0, s * 0.024, 0]);
    settled(s < 0 ? 'padron0' : 'padron1', (position, scale, pose, stem, correction) => {
      const colour = new THREE.Color(0xdfff82).multiplyScalar(1.12 + random() * 0.33);
      m.place(p, fruitShape('padron', stem), position, scale, pose, colour, correction);
    });
    wrap(p, m, 0.182, 0.121, 0.071, tag, 'bag');
    artichoke(crate, m, s, level);
  }
}
