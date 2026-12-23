import { plane, tau } from '../../model.js';
import { dot, loop, patch, print, skin, variation } from './surfaces.js';

const { sin, cos, abs, pow, sqrt } = Math;
// One outer leaf wraps the shaft, then opens into a shallow V at its tip.
// Its photo runs continuously from the white cut end to the blue-green fan.
const shanks = [-1, 1].map((side) => patch(12, 20, (u, v) => {
  const opening = Math.min(1, Math.max(0, (v - 0.456) * 4.15));
  const fan = opening * opening * (3 - 2 * opening);
  const a = (u - 0.5) * tau * (1 - fan * 0.69);
  const r = 1.027 - 0.112 * v + 0.049 * cos(7 * v);
  const x = sin(a) * r + 0.247 * sin(5.43 * v) + side * 1.92 * fan * (v - 0.526) * 2.71;
  const y = cos(a) * r * (1 - fan * 0.568) + fan * v * 2.47;
  return [x, y, -v, 0.5 + 0.49 * sin(a), v, 0.78 + 0.215 * cos(a)];
}));
const blade = patch(6, 10, (u, v) => {
  const w = 2 * u - 1;
  const fork = 0.62 + 0.34 * sin(2.37 * v) + 0.074 * v;
  const cup = (sqrt(w * w + 0.01) - 0.13) * (0.58 - 0.44 * v);
  return [w * fork + 0.37 * v * v, cup + 0.19 * sin(3 * v), -v + w * 0.023,
    u, v, 0.86 + abs(w) * 0.13 + v * 0.066];
});
const tag = patch(5, 4, (u, v) => [u - 0.5, -0.23 * (u - 0.5) ** 2 + v * 0.16, 0.5 - v]);

export function leeks(crate, paint, m, bio, rand) {
  for (let row = 0; row < 3; row++) {
    const count = 9 - row % 2;
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * 0.0389;
      const y = 0.074 + row * 0.037 + rand() * 0.008;
      const z = 0.264 + (rand() - 0.5) * 0.057;
      const yaw = x * 0.39 + (rand() - 0.5) * (row === 2 ? 0.365 : 0.096);
      const root = crate.child([x, y, z], [0.022 + rand() * 0.042, yaw, rand() * 0.31 - 0.16, 'YXZ']);
      const r = (0.0162 + rand() * 0.0041) * (bio ? 0.94 : 1);
      const len = 0.23 + rand() * 0.101;
      const face = (i + row) % 2;
      const tint = variation(rand, 0xfffcf8, 0.145, 0.651 + 0.154 * row);
      paint.skin(root, shanks[face], skin.leek + face, [0, 0, 0], [r, r, 0.513 + 0.064 * rand()], undefined, tint);
      paint.skin(root, dot, skin.cut, [0, 0, 0.0003], [r * 1.05, r * 1.05, 1], undefined, 0xfff5d3);
      root.put(loop, m.cream, [0, 0, 0], [r * 1.04, r * 1.04, r * 1.04]);
      // The white shaft opens into a fan of overlapping cut blades.
      for (let k = 0; k < 3; k++) {
        const side = k % 2 ? 1 : -1;
        const angle = 0.044 + 0.062 * k + 0.198 * rand();
        const extent = 0.531 + 0.056 * rand() - len - 0.014 * (k % 2);
        const w = 0.014 + 0.005 * rand();
        const shade = variation(rand, k % 2 ? 0xd3ecc8 : 0xc8dedc, 0.23, 0.717 + row * 0.172);
        paint.skin(root, blade, skin.fan + (k + i) % 2, [side * 0.005, 0.0032 * k - 0.008, -len + 0.018],
          [w, w, extent + 0.019], [0.052 * k, angle * side + 0.085 * Math.sign(x), side * (0.38 + 0.91 * rand())], shade);
      }
      if (bio) {
        root.put(loop, m.cream, [0.0041, 0, -0.183], [r * 0.97, r * 0.98, 0.061]);
        if (row === 2 && (i % 2 === 0 || i === 5)) {
          paint.goods(root, tag, print.bio, [0.007, r + 0.0002, -0.179], [0.025, 0.025, 0.032], [0, -1.24 + rand() * 0.6, -0.31]);
        }
      }
    }
  }
}

// The pale, overlapping sheaths narrow to a neck. The ribbing continues
// into individual cut stalks, with a separate cut surface and fine greens.
const fennel = patch(36, 20, (u, v) => {
  const a = u * tau, b = v * Math.PI;
  const groove = a * 4 + sin(a * 3) * 0.31 + 1.82 * v;
  const profile = 0.599 + 0.567 * cos(b * 0.94);
  const r = (0.378 * v + profile * pow(sin(b), 0.498)) * (1 + 0.061 * cos(groove));
  const stripe = 0.021 * cos(16 * a + v * 5);
  return [sin(a) * r, cos(a) * r, 0.042 - 0.114 * v, 0.5 + 0.416 * sin(a), v,
    0.817 + stripe + 0.144 * cos(a) + 0.067 * cos(groove)];
});
const shoot = patch(12, 6, (u, v) => {
  const a = u * tau, r = (1.11 + 0.92 * pow(1 - v, 2) - 0.11 * v) * (1 + 0.082 * cos(5 * a));
  return [sin(a) * r, cos(a) * r + (v * v - v) * 0.61, -v,
    0.5 + 0.481 * sin(a), v, 0.78 + 0.127 * cos(a) + 0.09 * cos(8 * a - 0.23 * v)];
});

function bulb(root, paint, rand, exposed) {
  const r = 0.045 + rand() * 0.0083;
  const tint = variation(rand, 0xfffdf7, 0.095, exposed ? 1.007 : 0.627);
  paint.skin(root, fennel, skin.fennel, [0, 0, 0], [r, r * 0.888, 1], undefined, tint);
  paint.skin(root, dot, skin.heel, [0, 0, 0.0413], [0.011, 0.0097, 1], undefined, tint);
  const count = exposed ? 5 : 3;
  const phase = rand() * 1.3;
  for (let k = 0; k < count; k++) {
    const a = k * tau / count + phase;
    const radius = 0.0064 + 0.002 * rand();
    const part = root.child([sin(a) * 0.009, cos(a) * 0.008, -0.021],
      [0.105 * cos(a), -sin(a) * 0.114, -a, 'YXZ']);
    const len = 0.077 + 0.041 * rand();
    const hue = variation(rand, k % 2 ? 0xfffff1 : 0xfaffe0, 0.16, exposed ? 1.171 : 0.84);
    paint.skin(part, shoot, skin.stalk, [0, 0, 0], [radius, radius, len], undefined, hue);
    paint.skin(part, dot, skin.heel, [0, 0, -len], [radius, radius, 1], [Math.PI, 0, 0], 0xf2ffb6);
    if (exposed && (k === 0 || k === 3 && rand() < 0.62)) {
      for (const angle of [-0.59, 0.63]) {
        paint.goods(part, plane, print.fronds, [0, 0.011, -len * 0.872], [0.048, 0.065, 1], [-1.29, angle, 0.45 - rand()]);
      }
    }
  }
}

export function fennels(crate, paint, rand) {
  for (let layer = 0; layer < 2; layer++) {
    for (let row = 0; row < 5; row++) for (let i = 0; i < 4; i++) {
      const x = (i - 1.5 + (rand() - 0.5) * 0.252) * 0.085;
      const z = (row - 2 + (rand() - 0.5) * 0.352 + (i % 2 - 0.5) * 0.34) * 0.104;
      // Stagger the shoulders, with the cut ends mostly pointing inwards.
      const yaw = Math.atan2(x + 0.231 * (rand() - 0.5), z * 0.777 + 0.358 * (rand() - 0.5)) + (rand() - 0.5) * 1.55;
      const tilt = layer ? 0.197 + rand() * 0.531 : 0.149;
      const y = 0.089 + 0.074 * layer + (layer ? 0.044 : 0.014) * rand();
      const root = crate.child([x, y, z], [tilt, yaw, 0.68 - 1.36 * rand(), 'YXZ']);
      bulb(root, paint, rand, layer === 1);
    }
  }
  // Three shoulders nest over the junctions of the lower rows. Keep
  // their stems almost horizontal so the neighbouring labels remain clear.
  for (const [x, z, direction] of [[-0.016, -0.16, -1], [0.014, -0.012, 1], [-0.026, 0.157, -1]]) {
    const yaw = direction * (1.21 + rand() * 0.887);
    const root = crate.child([x, 0.245, z], [0.161 + 0.14 * rand(), yaw, rand(), 'YXZ'], [0.93, 0.9, 0.95]);
    bulb(root, paint, rand, true);
  }
}
