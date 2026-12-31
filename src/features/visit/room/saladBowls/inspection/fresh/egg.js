import { Euler, Vector3, MathUtils } from 'three';
import { surface as kind } from '../../foodGeometry.js';
const { sin, cos, hypot, exp, min, max, PI } = Math;
const ease = MathUtils.smoothstep,
  gauss = (t) => exp(-t * t);

// One cut surface with a continuous, thin albumen return. Keep the entire
// contact zone at the underside exactly on its measured shelf triangles.
export function slicedEgg(sheet, sample, item, quality) {
  const f = (item.seed % 347) * 0.723;
  const turn = new Euler(...item.rotation, 'YXZ');
  const X = new Vector3(1, 0, 0).applyEuler(turn);
  const Y = new Vector3(0, 1, 0).applyEuler(turn);
  const Z = new Vector3(0, 0, 1).applyEuler(turn);
  const origin = new Vector3(...item.position).multiplyScalar(1000);
  const radius = item.size[0] * 348;
  const bias = item.size[2] * -78;
  const centreX = 0.874 * sin(f * 4.31),
    centreZ = bias + 0.85 * cos(2.21 * f);
  const lobe = 0.917 + 0.043 * sin(f * 1.56);
  const v = new Vector3();
  const rings = quality ? 114 : 69;
  const bottom = quality ? 32 : 24;
  const white = quality ? 20 : 15;
  sheet.grid(quality ? 192 : 144, bottom + white + rings, true, (p, u, unused, i, row) => {
    const r = row - bottom - white;
    const j =
      row < bottom
        ? (8 * row) / bottom
        : row < bottom + white
          ? 8 + (5 * (row - bottom)) / white
          : 13 + (6 * r) / rings;
    sample(p, u, j / 19);
    if (j < 7.33) return;
    const a = u * 2 * PI;
    const free = p[12];
    const face = ease(j, 7.34, 9.95) * free;
    const edge = ease(j, 11.52, 13.17);
    const yolk = ease(j, 13.14, 13.95);
    const cuts = gauss(8.7 * sin(4 * a + f)) * 0.77 + gauss(7 * sin(8 * a + 1.77 * f)) * 0.27;
    const nick = gauss(12 * sin(3 * a + f)) * max(0, sin(5 * a + f));
    const grain = 0.116 * sin(11 * a + f) + 0.068 * cos(27 * a + 6.7 * f) + 0.038 * sin(49 * a + f * 1.761);
    const margin = 0.204 * sin(7 * a + 0.22 * f) + 0.166 * sin(3 * a + f) + 0.041 * sin(24 * a + f) - 0.448 * nick;
    const sc = sin(a),
      cc = cos(a);
    const oldX = p[0] - origin.x,
      oldY = p[1] - origin.y,
      oldZ = p[2] - origin.z;
    const y = Y.x * oldX + Y.y * oldY + Y.z * oldZ;
    let x = X.x * oldX + X.y * oldY + X.z * oldZ;
    let z = Z.x * oldX + Z.y * oldY + Z.z * oldZ;
    if (j < 13) {
      const shift = ease(j, 9.47, 13);
      const swell = margin * ease(j, 7.52, 9.15);
      x += shift * centreX + sc * (swell * (1 - shift) + (radius * (lobe - 0.977) + grain - 0.159 * cuts) * shift);
      z +=
        shift * (centreZ - bias) +
        cc * (swell * (1 - shift) + (radius * (lobe - 0.959) + grain - 0.172 * cuts) * shift);
    } else {
      const t = 1 - r / rings;
      const edgeWidth =
        radius * (lobe + 0.014 * sin(2 * a + f) + 0.006 * cos(4 * a - f)) +
        grain +
        t * 0.194 * sin(a * 5 + f) -
        0.214 * cuts;
      x = centreX + edgeWidth * sc * t;
      z = centreZ + edgeWidth * cc * t * 1.008;
    }
    const sx = (x - centreX) / radius,
      sz = (z - centreZ) / radius;
    const d = hypot(sx, sz);
    const plane =
      0.072 +
      0.039 * sin(x * 0.614 + f + sin(0.25 * z)) +
      0.039 * cos(z * 0.54 + x * 0.08) +
      0.081 * sin(2.4 * sz + 1.51 * sx);
    const drag = 0.023 * sin(2.97 * x + 1.62 * z + f) + 0.011 * sin(9.7 * x + 5.34 * z);
    const albumen = plane + drag - 0.081 * edge - 0.106 * nick * (1 - ease(j, 10.3, 11.27));
    const line = x * 0.75 + z * 0.662;
    const crack =
      gauss(9 * (sin(z * 0.479 + 0.34 * sin(x * 0.611 + f) + f) + 0.21 * sin(1.73 * x + f))) * ease(d, 0.42, 0.86);
    const pit = gauss(2.44 * hypot(sx - 0.21 * cos(f), sz + 0.158 * sin(f)));
    const ridge =
      sin(x * 1.82 + 0.81 * sin(3 * z + f)) * 0.032 +
      sin(z * 3.72 + 0.78 * cos(x * 6.75)) * cos(x * 4.87 + f) * 0.079;
    const slice = 0.11 * gauss(3 * sin(0.643 * line + f)) * (0.4 + 0.6 * cos(x * 0.35 + f));
    const broken = 0.179 * sin(13 * a + f) * ease(d, 0.665, 0.92) - 0.273 * cuts * ease(d, 0.631, 0.94);
    const crumb =
      plane +
      0.061 +
      0.112 * sin(sx * 4.23 + f) * sin(3.62 * sz) +
      0.044 * sin(2.56 * line) +
      ridge +
      slice +
      broken -
      0.368 * crack -
      0.234 * pit +
      0.107 * cos(2.8 * d + f);
    const h = j < 9.82 ? y + face * (albumen - y) * ease(j, 9, 10.25) : albumen * (1 - yolk) + crumb * yolk;
    const depth = h - 0.103 * gauss((j - 13.49) * 1.35);
    v.copy(origin).addScaledVector(X, x).addScaledVector(Y, depth).addScaledVector(Z, z);
    p[0] += (v.x - p[0]) * free;
    p[1] += (v.y - p[1]) * free;
    p[2] += (v.z - p[2]) * free;
    p[6] = sx;
    p[7] = sz;
    p[8] = kind.white + ease(j, 13.112, 13.835);
    p[11] = j / 19;
    p[13] = min(1, crack * 0.78 + 0.29 * pit + 0.25 * cuts * edge);
  });
}
