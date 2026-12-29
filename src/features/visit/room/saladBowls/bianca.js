import { randomSource, tau } from '../../model.js';
import { blend, surface as skin } from './foodGeometry.js';

const { sin, cos, exp, pow, PI } = Math;
const span = (item) => item.size.map((n) => n * 1000);

// A single egg profile for both dishes. The yolk is displaced towards
// the broader pole. A fine raised edge and small crumbs break the cut.
export function halfEgg(g, item) {
  const [w, h, l] = span(item),
    seed = item.seed % 173;
  const radius = w * 0.348;
  g.patch(48, 19, (u, v, i, j) => {
    const a = tau * u,
      x = sin(a),
      z = cos(a);
    const rx = w * 0.5 * x * (1 - 0.122 * z + 0.018 * cos(3 * a)),
      rz = l * 0.5 * z * (1 - 0.017 * cos(4 * a));
    if (j < 9) {
      const t = (0.004 + j / 8) * 1.534;
      return [rx * sin(t), -h * cos(t), rz * sin(t), 0xfaf2db, 0.66 + 0.34 * sin(t), skin.white];
    }
    const grain = 0.39 * sin(7 * a + seed) + 0.24 * cos(12 * a + seed * 0.1) + 0.15 * cos(17 * a);
    const r = radius + grain * 0.46,
      center = -l * 0.078;
    const yolkX = r * x,
      yolkZ = r * z + center;
    if (j < 14) {
      const q = [0.008, 0.055, 0.46, 0.899, 1][j - 9];
      return [
        rx + (yolkX - rx) * q,
        [-0.245, 0.018, 0.13, 0.085, -0.035][j - 9],
        rz + (yolkZ - rz) * q,
        j === 13 ? 0xffe7b5 : 0xf4f3ec,
        1,
        skin.white,
        (rx + (yolkX - rx) * q) / 20,
        (rz + (yolkZ - rz) * q) / 24,
      ];
    }
    const f = [0.985, 0.942, 0.795, 0.54, 0.25, 0.001][j - 14];
    const y = 0.07 + (j === 14 ? -0.18 : 0.13) * f + f * 0.28 * sin(seed + 13 * a + j * 1.8);
    return [
      yolkX * f,
      y,
      center + (yolkZ - center) * f,
      blend(0xff9302, 0xffb820, 0.25 + 0.29 * f + 0.14 * cos(a * 2 + j)),
      0.97 + 0.083 * grain,
      skin.yolk,
      x * f,
      z * f,
    ];
  });
}

export function mozzarella(g, item) {
  const [w, h, l] = span(item),
    f = item.seed % 87;
  // Fold the stretched skin into a soft knot. Folds tighten around one
  // puckered end, leaving an uninterrupted, moist cheek on the other.
  g.patch(24, 16, (u, v) => {
    const a = u * tau,
      t = (0.019 + 0.962 * v) * PI;
    const c = -cos(t),
      s = sin(t);
    const pleat = cos(4 * a + 4.3 * t + f + sin(a * 2 + f) * 2.11);
    const fold = pow(0.5 + 0.5 * pleat, 4) * (0.34 + 0.53 * v);
    const pinch = pow(v, 3) * (0.43 + 0.43 * cos(a * 3 + f + t)) * s * s * 0.18;
    const cleft = exp(-pow((s * cos(a) + 0.42 * c + 0.14 * sin(3 * c + f)) / 0.12, 2)) * (0.52 + 0.48 * c);
    const r =
      pow(s, 0.93) *
      (1 +
        0.048 * sin(3 * a + f + t) +
        0.064 * sin(2 * a - f + t * 2) +
        0.025 * sin(5 * a + 5 * t + f) +
        0.018 * cos(10 * a + 2 * t) -
        0.124 * fold -
        0.093 * cleft);
    const y = c * (1 - pinch - 0.086 * cleft * s * s) - 0.044 * fold * s * s + 0.025 * sin(4 * a + t * 3) * s * s;
    return [
      w * 0.5 * (r * sin(a) + 0.15 * c),
      h * 0.5 * y,
      l * 0.5 * (r * cos(a) + 0.088 * sin(2 * t + f)),
      blend(0xfffbe8, 0xffdc9b, fold * 0.6 + 0.3 * pinch),
      0.96 + 0.034 * c - 0.25 * fold - 0.67 * pinch - 0.127 * cleft,
      skin.curd,
      r * sin(a) + 0.09 * c,
      c + 0.24 * r * cos(a),
    ];
  });
}

function tomatoFrame(a, f) {
  const x = sin(a),
    z = cos(a);
  const scale = 1 + 0.034 * sin(a * 2 + f) + 0.019 * cos(3 * a - f) + 0.011 * sin(5 * a);
  // The lighter placenta tapers into a septum on either side.
  const septum = exp(-pow(5.6 * sin(a + f * 0.04 + 0.12 * sin(a)), 2));
  const core = 0.238 + 0.023 * sin(3 * a + f) + 0.022 * cos(7 * a) + (0.391 + 0.139 * sin(a + f)) * septum;
  return { x: x * scale, z: z * scale, core, septum };
}

export function cherry(g, item) {
  const [w, h, l] = span(item),
    f = item.seed % 29,
    random = randomSource(item.seed);
  const red = blend(0xc60610, 0xf01516, random());
  const rind = blend(0xf4332b, 0xeb1620, random());
  g.patch(40, 20, (u, v, i, j) => {
    const a = u * tau;
    const { x, z, core, septum } = tomatoFrame(a, f);
    if (j <= 8) {
      const t = j * 0.193 + 0.004,
        s = sin(t);
      const dent = exp(-s * s * 23);
      return [
        x * w * 0.5 * s,
        -h * cos(t) + dent * 1.15,
        z * l * 0.5 * s,
        j === 0 ? 0xa04e16 : red,
        0.86 + 0.105 * s + 0.06 * sin(a * 3 + f),
        skin.tomato,
        x * s,
        z * s,
      ];
    }
    // Sloping translucent pericarp, wet locules, the two ribs, then the heart.
    const r0 = 0.785 + 0.035 * sin(4 * a - f) + 0.018 * sin(7 * a);
    const rim = Math.min(core, r0 - 0.048);
    const r = [
      0.997,
      0.975,
      0.93,
      r0 + 0.045,
      r0,
      r0 - (r0 - rim) * 0.17,
      rim + (r0 - rim) * 0.48,
      rim + 0.022,
      rim,
      rim * 0.84,
      0.135,
      0.0001,
    ][j - 9];
    const y = [-0.065, 0.04, 0.086, -0.035, -0.25, -0.44, -0.38, -0.31, -0.21, -0.115, 0.025, 0.016][j - 9];
    let color = rind;
    if (j === 9) color = red;
    if (j === 10) color = 0xc90b19;
    if (j === 13) color = 0xe21916;
    if (j > 13 && j < 17) color = blend(0xa60111, 0xf71816, 0.26 + sin(a * 5 + f) * 0.18 + 0.35 * septum);
    if (j >= 17) color = blend(0xfe3526, 0xff9258, 0.13 + 0.43 * (1 - r) + 0.19 * sin(a * 3 + f));
    return [
      x * w * 0.5 * r,
      y + 0.057 * sin(9 * a + j) * r,
      z * l * 0.5 * r,
      color,
      0.983 + 0.056 * cos(11 * a + f) * r,
      skin.juice,
      sin(a + 0.04 * f) * r,
      cos(a + 0.04 * f) * r,
    ];
  });
  // Each seed has a narrow attachment on the central pith and a rounded
  // end under the gel. Do not replace the face of overturned halves.
  for (const sign of [0, 1]) {
    const count = 5 + Math.floor(random() * 3);
    for (let k = 0; k < count; k++) {
      const a = sign * PI + 0.41 + ((PI - 0.82) * (k + 0.5 + random() * 0.71 - 0.355)) / count - 0.04 * f;
      const { core } = tomatoFrame(a, f);
      const len = 3.25 + random() * 1.8,
        thick = 0.76 + random() * 0.56,
        c = Math.max(0.333, core + 0.061) + random() * 0.103;
      const x0 = w * 0.5 * c * sin(a),
        z0 = l * 0.5 * c * cos(a);
      const tilt = a + (random() - 0.5) * 0.67;
      const gold = blend(0xfa6a10, 0xffb543, random());
      g.patch(
        6,
        4,
        (u, v) => {
          const t = 0.005 + v * (PI - 0.01),
            p = (u + 0.06) * tau;
          const z = -cos(t) * len * 0.5;
          const b = sin(t) * (0.84 - 0.36 * cos(t));
          const x = sin(p) * b * thick * 0.68;
          return [
            x0 + cos(tilt) * x + sin(tilt) * z,
            -0.336 + b * cos(p) * 0.36 - 0.025 * cos(t),
            z0 + cos(tilt) * z - sin(tilt) * x,
            blend(0xc12310, gold, 0.52 - 0.43 * cos(t)),
            0.77 + 0.09 * cos(p),
            skin.seed,
          ];
        },
        { medium: 2, distant: 0 },
      );
    }
  }
}
