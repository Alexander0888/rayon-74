import * as THREE from 'three';
import { tau } from '../../model.js';
import { covered, shape } from './surface.js';
import { settle, trays, wrap } from './trays.js';

const { cos, sin, abs, PI } = Math;

// Morels are hollow, with a deeply pitted surface and a torn, pale annulus.
const morel = shape('Morille', (add, far) => {
  add(
    8,
    far ? 10 : 36,
    far ? 7 : 25,
    (u, v) => {
      const a = tau * u;
      const x = sin(4 * a + 0.91 * sin(5 * PI * v) + 0.483 * sin(a * 3)) ** 2;
      const y = sin(5 * PI * v + cos(a * 2) + 0.74 * sin(7 * a + v * 11)) ** 2;
      const rib = (1 - x * y) ** 4;
      const r =
        (0.746 + 0.156 * cos(v * PI)) *
        (0.278 + 0.697 * sin(v * PI) ** 0.68) *
        (0.727 + 0.32 * rib + 0.073 * cos(3 * a));
      return [r * sin(a) + 0.162 * sin(v * PI), v * 2.51 - 1.02, r * cos(a), u, v, 0.189 + 0.976 * rib];
    },
    false,
    true,
  );
  add(
    7,
    far ? 8 : 16,
    4,
    (u, v) => {
      const a = tau * u,
        r = [0.235, 0.452, 0.47, 0.363, 0.251][Math.round(v * 4)] * (1 + 0.113 * sin(5 * a));
      return [
        r * sin(a),
        [-1.186, -1.332, -1.235, -1.016, -0.89][Math.round(v * 4)],
        r * cos(a),
        u,
        v,
        0.268 + 0.69 * v,
      ];
    },
    false,
    true,
  );
});

// Thin, slightly curled longitudinal slices, with a strip of darker skin.
const bolet = shape('Bolet', (add, far) => {
  const profile = [0.167, 0.434, 0.561, 0.61, 0.478, 0.404, 0.365, 0.394, 0.914, 1, 0.898, 0.676, 0.408, 0.062];
  const n = far ? 7 : profile.length - 1;
  function section(u, v, side) {
    const width = profile[Math.round(v * (profile.length - 1))];
    const a = u * 2 - 1;
    const x = width * a + sin(5 * v) * 0.137,
      z = (v - 0.5) * 2.78 + 0.115 * cos(x * 3 + v);
    const y = 0.117 * side + 0.137 * sin(z * 3) + 0.139 * x * x + 0.041 * cos(7 * x + z);
    return [x, y, z, u, v, 0.96 + 0.108 * cos(v * 8 + x)];
  }
  for (const side of [-1, 1]) {
    add(7, far ? 2 : 6, n, (u, v) => section(u, v, side), side > 0);
    add(3, n, 1, (u, v) => section((side + 1) / 2, u, 2 * v - 1), side > 0);
    add(side > 0 ? 3 : 7, 4, 1, (u, v) => section(u, (side + 1) / 2, 2 * v - 1), side < 0);
  }
});

export function dryPack(model, m, random, morels, hidden = false) {
  const shape = morels ? morel : bolet;
  for (let k = 0; k < 2; k++)
    for (let i = 0; i < 6; i++) {
      const radius = morels ? 0.0158 + random() * 0.0027 : 0.017 + random() * 0.004;
      const x = ((i % 3) - 1) * 0.038 + (random() - 0.5) * 0.009;
      const z = (i < 3 ? -0.018 : 0.018) + (random() - 0.5) * 0.012;
      const y = (morels ? 0.015 : 0.012) + k * 0.0178 + (random() - 0.5) * 0.006;
      const angle = morels ? (random() - 0.5) * 1.78 : (random() - 0.5) * 2.4;
      const tint = new THREE.Color(0xffeace).multiplyScalar((k ? 0.883 : 0.557) + random() * 0.224);
      const geometry = hidden || k === 0 ? covered(shape) : shape;
      const position = [x, y, z],
        scale = [radius, radius, radius];
      const rotation = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          morels ? 1.57 + 0.53 * (random() - 0.5) : 0.51 * (random() - 0.5),
          angle,
          (random() - 0.5) * 0.62,
          'YXZ',
        ),
      );
      settle(geometry, position, scale, rotation, trays.dry);
      model.put(geometry, m.produce, position, scale, rotation, tint);
    }
  wrap(model, m, 'dry', morels ? 15 : 16, random);
}

export function dryMushrooms(top, m, random) {
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + 0.084;
    for (let k = 0; k < (i === 4 || i === 7 ? 1 : 2); k++) {
      const turned = k && (i === 1 || i === 5);
      const r = (turned ? 0.213 : 0.202) + 0.01 * random(),
        theta = a + 0.072 * (random() - 0.5);
      const pack = top.child(
        [r * sin(theta), -0.022 + k * 0.055, r * cos(theta)],
        [
          0.21 * (random() - 0.45),
          a + 0.173 * (random() - 0.5) + (turned ? PI / 2 : 0),
          0.149 * (random() - 0.5),
          'YXZ',
        ],
      );
      dryPack(pack, m, random, i < 4, !k && i !== 4 && i !== 7);
    }
  }
}
