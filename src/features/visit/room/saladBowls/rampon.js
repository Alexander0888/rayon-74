import { randomSource, tau } from '../../model.js';
import { blend, surface as skin } from './foodGeometry.js';

const { sin, cos, abs, pow, exp, max, PI } = Math;
const gentle = (x, p) => Math.sign(x) * pow(abs(x), p);

// Curled broken kernels. A deep central furrow separates the two lobes.
// Longitudinal ridges wrinkle towards a pale, snapped end.
export function walnut(g, item) {
  const [w, h, l] = item.size.map((n) => 500 * n),
    f = item.seed % 112;
  const a0 = f * 0.41;
  const broken = f % 3,
    ochre = blend(0x95491c, 0xe5ab64, 0.43 + 0.38 * cos(f));
  g.patch(24, 16, (u, v) => {
    const a = u * tau,
      t = PI * (0.001 + 0.998 * v);
    const s = sin(a),
      c = cos(a),
      z = -cos(t);
    const neck = 0.76 + 0.23 * sin(t * 5.5 + f * 0.63) + 0.07 * sin(11 * t + a0);
    const end = pow(sin(t), broken === 0 ? 0.63 : 0.47);
    const divide = exp(-pow(4.8 * (s + 0.14 * sin(7 * t + a0)), 2));
    const wrinkle = pow(0.5 + 0.5 * cos(7 * a + 3.55 * sin(t * 2.7 + a0) + 2.2 * t), 4);
    const valleys = pow(0.5 + 0.5 * cos(17 * t + 2.5 * a + sin(a * 2) + f), 5);
    const r = end * (1 - 0.23 * wrinkle - 0.14 * valleys);
    const x = (r * gentle(s, 0.78) * (0.9 + 0.23 * neck) + 0.16 * sin(5 * t + f)) * w;
    const y = (r * gentle(c, 0.83) * (1 - 0.58 * divide) * (0.93 + 0.16 * cos(7 * t + f)) + 0.14 * cos(t * 3)) * h;
    const torn =
      (broken === 1 && v > 0.718 + 0.06 * sin(5 * a + f)) ||
      (broken === 2 && v < 0.31 + 0.12 * cos(4 * a + f)) ||
      (f % 3 === 0 && s > 0.39 && z < 0.23 + 0.23 * sin(5 * a + f)) ||
      (f % 2 === 1 && divide > 0.7 && z > 0.35);
    const pale = torn ? 0.946 : 0.33 * pow(0.5 + 0.5 * cos(a * 4 + t * 6 + f), 2);
    const tint = blend(0xb36028, 0xffdf9f, pale);
    tint.lerp(ochre, torn ? 0.035 : 0.58);
    return [
      x,
      y,
      l * (z + 0.066 * r * sin(3 * a + f)),
      tint,
      (1 - 0.61 * divide - 0.26 * wrinkle - 0.2 * valleys) * (1.1 + 0.198 * sin(9 * t + f)),
      skin.walnut,
      s,
      z,
    ];
  });
}

// A twisted, short lardon with a marbled cut and an irregular caramelised
// perimeter. Cross-section and the position of the fat vary along its length.
export function lardon(g, item) {
  const [w, h, l] = item.size.map((n) => 500 * n),
    f = item.seed % 139;
  const meat = blend(0x952637, 0xed797a, 0.46 + 0.43 * sin(f));
  const fat = blend(0xf88773, 0xffd2ac, 0.58 + 0.31 * cos(f));
  g.patch(16, 12, (u, v) => {
    const a = u * tau,
      t = (0.001 + v * 0.998) * PI;
    const s = gentle(sin(a), 0.6),
      c = gentle(cos(a), 0.6),
      z = -gentle(cos(t), 0.59);
    const grain = sin(5 * a + f + sin(7 * t)) + cos(7 * a - 5 * t + f);
    const flake = sin(11 * t + 3 * a + f);
    const r = pow(sin(t), 0.51) * (1 + 0.103 * grain + 0.091 * flake + 0.134 * sin(6 * t + f + a));
    const twist = 0.37 * sin(t * 1.8 + f);
    const x = w * (r * (s * cos(twist) - c * sin(twist)) + 0.19 * sin(3 * t + f));
    const y = h * (r * (c * cos(twist) + s * sin(twist)) + 0.26 * sin(f + 2.3 * t));
    const streak = abs(s * 0.75 + c * 0.17 - 0.38 * sin(z * 3.2 + f) - 0.21);
    const crisp = (abs(c) > 0.72 && abs(s) > 0.74) || abs(z) > 0.94;
    const tint = meat.clone().lerp(fat, exp(-streak * streak * (f % 2 ? 7 : 14)) * 0.97);
    if (crisp) tint.lerp(blend(0x84201d, 0xd36c29, 0.51 + 0.42 * cos(z * 5 + f)), 0.62);
    return [
      x,
      y,
      l * (z + 0.064 * r * cos(4 * a + t + f)),
      tint,
      0.935 + 0.115 * grain + 0.107 * flake,
      skin.lard,
      s,
      z,
    ];
  });
}

const leaves = [0x468622, 0x4e9209, 0x257f1c, 0x88aa22, 0x256216, 0x64ae24, 0x2c7315, 0x216115];

export function rosette(g, item, deform) {
  const rnd = randomSource(item.seed);
  const [width, height, length] = item.size.map((n) => n * 1000);
  const qty = item.blades,
    buried = item.position[1] < 0.028;
  // The short fleshy root and cylindrical leaf stalks share an origin.
  g.patch(
    6,
    3,
    (u, v) => {
      const a = u * tau,
        r = 2.25 - 0.87 * v;
      return [r * sin(a), v * 3.7 - 3, r * cos(a), 0xb6cf5d, 0.82 + 0.15 * cos(a), skin.stalk];
    },
    { deform },
  );
  for (let j = 0; j < qty; j++) {
    const direction = (tau * (j + (rnd() - 0.5) * 0.52)) / qty;
    const dx = sin(direction),
      dz = cos(direction);
    const w = width * (0.78 + 0.39 * rnd()),
      l = length * (0.79 + 0.37 * rnd());
    const f = rnd() * tau,
      lift = (rnd() - 0.15) * 0.54,
      cup = (0.35 + rnd() * 0.65) * height;
    const lean = (rnd() - 0.5) * 0.84,
      sweep = 0.156 * l * sin(f);
    const base = leaves[Math.floor(rnd() * leaves.length)];
    g.patch(
      buried ? 4 : 6,
      3,
      (u, v) => {
        const t = v * 0.42,
          a = u * tau,
          r = 1.46 - v * 0.56;
        const x = sweep * t * t + r * sin(a),
          z = -l * t;
        const y = l * (lift * t + 0.12 * sin(4 * t + f) * max(0, (t - 0.18) / 0.82)) + 0.54 + r * cos(a);
        return [
          x * dz + z * dx,
          y,
          z * dz - x * dx,
          blend(0xc9db7a, base, v * 0.78),
          0.84 + 0.23 * cos(a),
          skin.stalk,
        ];
      },
      { deform, distant: 0 },
    );
    g.patch(
      buried ? 4 : 8,
      buried ? 8 : 12,
      (u, v) => {
        const a = 2 * u - 1;
        const t = 0.5 - 0.5 * cos(v * PI);
        const blade = max(0, (t - 0.14) / 0.86);
        const breadth = pow(max(0.000015, sin(PI * blade)), 0.56) * (0.36 + blade * 1.14);
        const mid = pow(1 - abs(a), 4);
        const ripple = cos(13 * t + f + a * 1.5) * 0.047 + sin(20 * t + f - a * 3) * 0.023;
        const x = a * (w * breadth * (0.49 + ripple) + 1.1 * (1 - t)) + sweep * t * t;
        const z = -t * l;
        const y =
          l * (lift * t + 0.12 * sin(4 * t + f) * blade) +
          cup *
            breadth *
            ((0.35 + 0.69 * sin(f)) * a * a +
              lean * a +
              0.27 * mid +
              0.12 * sin(a * 5 - 17 * t + f) +
              2.25 * ripple * a) +
          0.78 * mid * (1 - t);
        const stem = pow(1 - t, 4);
        const tint = blend(base, 0xc8e367, 0.94 * stem + 0.17 * mid * (1 - t));
        return [
          x * dz + z * dx,
          y,
          z * dz - x * dx,
          tint,
          0.907 + 0.104 * sin(t * 6 + f) + 0.145 * abs(a),
          skin.lamb,
          a,
          t,
        ];
      },
      { wrap: false, deform },
    );
  }
}
