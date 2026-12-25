import * as THREE from 'three';
import { randomSource, tau, rounded } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { pile } from '../tropical/pile.js';
import { clementine } from './fruit.js';
import { ink } from './materials.js';

const knot = 0.09, centre = 0.021;
const pole = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

// A stretched net is the envelope of the fruit and two crimped ends.
// Clip rays against tangent planes once per packing, including for the
// flexible paper tag. UV longitudes meet at the two clips.
function envelope(fruit) {
  const planes = [];
  for (let i = 0; i < 28; i++) {
    const a = i * tau / 28;
    for (let k = -11; k <= 11; k++) {
      const b = k * Math.PI / 24;
      const x = Math.sin(a) * Math.cos(b), y = Math.cos(a) * Math.cos(b), z = Math.sin(b);
      let h = knot * Math.abs(z) + y * centre + 0.002;
      for (const p of fruit) {
        const t = p.axis.x * x + p.axis.y * y + p.axis.z * z;
        const extent = Math.sqrt(p.r ** 2 + p.stretch * t * t);
        h = Math.max(h, p.x * x + p.y * y + p.z * z + extent + 0.001);
      }
      planes.push({ x, y, z, h });
    }
  }
  return (x, y, z, dx, dy) => {
    let r = Infinity;
    for (const p of planes) {
      const d = dx * p.x + dy * p.y;
      if (d > 0.0001) r = Math.min(r, (p.h - p.x * x - p.y * y - p.z * z) / d);
    }
    return r;
  };
}

function makeBag(seed, bend) {
  const fruit = pile(randomSource(seed), {
    cols: 3, rows: 3, layers: [1, 0.65], width: 0.164, depth: 0.171,
    floor: -0.026, r: 0.0277, length: 0.92, pitch: 1.64, relax: 72, gather: 0.031,
  });
  for (const p of fruit) p.rotation.multiply(pole);
  const reach = envelope(fruit);
  const net = shape('Filet rouge à mailles losangées', (add, far) => {
    add(null, far ? 28 : 56, far ? 20 : 44, (u, v) => {
      const x = Math.sin(tau * u), y = Math.cos(tau * u), z = -knot * Math.cos(Math.PI * v);
      const r = v === 0 || v === 1 ? 0.002 : reach(0, centre, z, x, y);
      return [r * x, r * y + centre, z, u, v];
    }, true, true);
  });
  const tag = shape('Étiquette Alix Bio', (add) => {
    // A strip holds the paper outside the fruit. Keep its print legible
    // by bending the full width together rather than embossing each letter.
    const height = (v) => {
      const x = bend * (1 - v), z = 0.013 + 0.064 * v;
      return Math.max(...[-0.017, 0, 0.017].map((t) => reach(x + t, 0, z, 0, 1))) + 0.003;
    };
    add(ink.tag, 2, 10, (u, v) => [
      (u - 0.5) * 0.034 + bend * (1 - v), height(v), 0.013 + 0.064 * v, u, v,
    ], true);
    add(ink.seal, 1, 8, (u, v) => {
      const z = 0.077 + v * 0.013;
      return [(u - 0.5) * 0.01, v === 0 ? height(1) : v === 1 ? centre + 0.002 : reach(0, 0, z, 0, 1) + 0.001, z, u, v];
    }, true);
  });
  return { fruit, net, tag };
}
const bags = [makeBag(709, -0.017), makeBag(744, 0.009), makeBag(721, 0.026)];
export const bagSizes = bags.map((bag) => bag.fruit.length);

export function netBag(model, m, random, variant = 0) {
  const { fruit, net, tag } = bags[variant];
  for (const p of fruit) clementine(model, m, random, 'calabria', p, p.y > 0);
  model.put(net, m.net, [0, 0, 0]);
  for (const z of [-knot, knot]) {
    model.put(rounded, m.tie, [0, centre, z], [0.006, 0.006, 0.004]);
    model.box(m.pin, [0, centre, z], [0.007, 0.0066, 0.0017]);
  }
  model.put(tag, m.paper, [0, 0, 0]);
}

export function alixCrate(model, m, random) {
  const knots = [[-1, -1, 3.103, 0], [1, -1, 0.035, 1], [-1, 0, -0.046, 2],
    [1, 0, 3.164, 0], [-1, 1, 0.046, 1], [1, 1, 3.12, 2]];
  for (const [side, row, yaw, variant] of knots) {
    netBag(model.child([side * 0.089, 0.0535, row * 0.182], [0, yaw, 0]), m, random, variant);
  }
}
