import { Color } from 'three';
import { surface } from '../../foodGeometry.js';
const { sin, cos, abs, PI, exp, pow, min, max } = Math;
const soft = (n, e) => Math.sign(n) * pow(abs(n), e);
const saturate = (x) => min(1, max(0, x));
const bell = (x, k) => exp(-((x / k) ** 2));

// Local z runs parallel to the butcher's cut. Independent centre lines for
// the layer of fat and its thinner seam continue around curled side walls.
export function lardon(g, item) {
  const [w, h, l] = item.size.map((n) => n * 500);
  const f = item.seed * 0.693;
  const sign = (item.seed % 2) * 2 - 1,
    cooked = 0.51 + 0.408 * cos(3.6 * f);
  const frequency = 2.15 + 0.86 * sin(f),
    slope = 0.103 * cos(2 * f);
  const vein = 0.371 + 0.251 * sin(f * 0.572);
  const thickness = 0.238 + 0.104 * sin(f * 1.638);
  const ratio = 0.281 + 0.719 * pow(0.5 + 0.5 * sin(f * 0.222), 0.6);
  g.patch(
    48,
    50,
    (u, v) => {
      const a = 2 * PI * u,
        t = 2 * v - 1;
      const s = soft(-sin(a), 0.76),
        c = soft(cos(a), 0.336);
      const longitudinal = saturate((abs(t) - 0.871) / 0.129);
      const bevel = 1 - longitudinal ** 2;
      const at = min(1, abs(t) / 0.899);
      const z = Math.sign(t) * at * (1.23 - 0.23 * at * at);
      const cut = pow(abs(z), 12);
      const cap = 1 - 0.039 * pow(abs(z), 24);
      const x = s * cap,
        b = (z * l) / 10;
      const wobble = 0.16 * sin(f + b * 3.97) + 0.121 * sin(2 * f - b * 5.71) + 0.047 * cos(b * 11.2 + f * 2.6);
      const edge = pow(abs(s), 4);
      const seam = sin(f * 1.456 + b * 2.8);
      const crisp = sin(s * 4 + b * 12 + f) + 0.54 * sin(s * 13 + b * 24.16 - f) + 0.27 * cos(s * 23 + b * 34 + f);
      const band = sign * x - 0.141 * wobble - 0.114 * sin(f * 2 + b * 3.25) + 0.045 * sin(c * 1.4 + f);
      const th = max(0.078, thickness + 0.096 * seam + 0.047 * cos(b * 8 + f));
      const fatA = bell(band - vein + wobble * 0.45, th * 1.26) * (0.85 + 0.16 * sin(f + b * 4.2));
      const fatB =
        bell(band + 0.69 + 0.104 * cos(b * 2.5 - f) - 0.124 * sin(b * 3.92 + f), 0.218 + 0.082 * cos(b * 5.5 + f)) *
        ratio;
      const marbling = bell(band - 0.026 + 0.094 * sin(3 * b + f), 0.067) * (0.38 + 0.27 * cos(2.9 * b + f));
      const fat = saturate(fatA + fatB + marbling + 0.062 * crisp + 0.128 * edge);
      const split = bell(abs(x) - 0.877, 0.092) * (0.53 + 0.38 * sin(b * 5 + f));
      const width =
        1 +
        0.094 * cos(b * 5.13 - f) +
        0.017 * crisp +
        0.096 * edge * sin(s * 8 + b * 10.73 + 2 * f) +
        0.046 * edge * cos(s * 12 - b * 29.7 + f) +
        0.081 * z * sin(f);
      const sweep = 0.097 * sin(2.51 * b + f) + 0.038 * sin(4.22 * b - f);
      const xx = w * (x * width + sweep);
      const twist = sign * x * (0.72 * sin(f + b * 2.32) + 0.26 * cos(5.6 * b - f));
      const humps = 1.032 * sin(f + b * frequency) + 0.213 * cos(f + b * 6.86) + 0.108 * sin(f * 2 + b * 11);
      const curl = edge * (0.638 * sin(6.55 * b + s * 1.871 + f) + 0.126 * crisp);
      const bulge =
        0.712 +
        0.27 * fat +
        0.083 * sin(s * 8 + f * 4 + b * 3.3) +
        0.054 * crisp +
        0.079 * cos(b * 3 - s * 4.65) +
        0.071 * edge * cos(s * 15 + b * 16);
      const tissue =
        0.056 * sin(17 * x + 2 * b + f) + 0.032 * cos(x * 27 - 1.9 * z + f) + 0.047 * sin(13 * x + 4 * b - f);
      const yy = h * (humps + twist + curl + bevel * c * (cap * bulge + tissue));
      const zz =
        l *
        (z +
          x * slope +
          0.018 * sin(f + x * 3.42) +
          cut * (0.01 * cos(10 * x + f) * c * bevel + 0.03 * longitudinal * z + 0.009 * sin(x * 21 - f)));
      const toast = saturate(
        0.047 + 0.548 * cooked + 0.34 * edge + 0.093 * sin(b * 5 + s * 2.53 + f) + 0.123 * split - 0.03 * fat,
      );
      return [xx, yy, zz, new Color(toast, fat, longitudinal), 1, surface.lard, x, z];
    },
    { caps: false },
  );
}
