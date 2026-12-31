import { Color } from 'three';
import { surface } from '../../foodGeometry.js';

const { sin, cos, pow, exp, PI, abs, max, min } = Math;
const soft = (n, e) => Math.sign(n) * pow(abs(n), e);
const crease = (n, scale) => exp(-((n / scale) ** 2));

// A shelled half seen from its outer face. The two full cotyledons join at
// a narrow core. Radiating furrows run from that core over each shoulder.
// The three colour channels transport depth, exposed pith and fine seams.
function wing(g, item, side, broken) {
  const [w, h, l] = item.size.map((v) => 500 * v);
  const seed = (item.seed % 283) * 0.71;
  const phase = seed + 2.46 * side;
  const mid = 0.469 + 0.017 * cos(phase);
  const grooves = [-0.675, -0.264, 0.186, 0.616].map((z, i) => ({
    z: z + 0.057 * sin(phase + 2.19 * i),
    slope: (i - 1.57) * 0.092 + 0.064 * cos(i * 2.94 + phase),
    strength: 0.716 + 0.267 * cos(i * 3.29 + phase),
    arc: sin(phase + i * 2.69),
  }));
  const fissureSide = item.seed % 2 ? 1 : -1;
  const rows = broken ? 46 : 78,
    cols = broken ? 38 : 56;
  g.patch(cols, rows, (u, v) => {
    const a = u * PI * 2,
      t = PI * (0.001 + 0.998 * v);
    const axial = -cos(t),
      top = cos(a),
      out = -sin(a) * side;
    const girth = pow(sin(t), 0.716);
    const q = out * girth;
    const z = axial + 0.055 * girth * sin(a * 2.0 + phase) * cos(axial * 4.6 + phase);
    let pressure = 0,
      sulcus = 0,
      vein = 0;
    for (const b of grooves) {
      const arc = 0.057 * sin(q * 4.32 + b.arc * 2.8 + top * 0.78) + 0.025 * sin(q * 8.36 + phase);
      const d = axial - b.z - b.slope * (q + 0.24) - arc;
      const k = (0.804 + 0.196 * cos(2.24 * a + 2.1 * b.arc + phase)) * b.strength;
      const taper = max(0.12, 1.0 - 0.24 * abs(q) + 0.12 * top);
      pressure += k * crease(d, 0.124 * taper);
      sulcus += k * crease(d, 0.049 * taper);
      vein += k * crease(d - 0.008 * sin(a * 13 + phase), 0.017 * taper);
    }
    const pleat = sin(a * 2.0 + 1.44 * axial + phase * 0.24) + 0.37 * sin(a * 3 + 5.4 * axial + phase);
    const inside = crease(out + 0.328 + 0.22 * cos(7 * axial + seed), 0.22) * max(0, top);
    const fork =
      crease(out - 0.64 + 0.108 * sin(7 * axial + phase), 0.128) *
      max(0, top) *
      (0.54 + 0.44 * sin(6 * axial + phase));
    const kink =
      0.7 * sin(9 * a + 5 * axial + phase) +
      0.35 * sin(7 * a - 21 * axial + phase) +
      0.46 * cos(13 * a + 12 * axial);
    const lobes =
      1 - 0.186 * pressure - 0.188 * sulcus - 0.072 * vein - 0.135 * inside - 0.166 * fork + 0.014 * kink;
    const trunk = 0.061 * sin(2.68 * axial + seed) - 0.074 * axial;
    const shoulder = 1 + 0.063 * sin(phase + axial * 6.01) + 0.095 * sin(3.9 * axial + 0.59 + phase * 0.28);
    const shift = 0.052 * cos(4.7 * axial + phase) + 0.075 * axial - 0.154 * axial ** 4;
    const crack = broken ? axial * fissureSide : -2;
    const chipped = crack > 0.472 + 0.104 * sin(4 * a + phase) + 0.064 * sin(9 * a + seed);
    const breadth = broken ? 0.948 : 0.508;
    const x =
      w * (trunk + side * ((broken ? 0 : mid) + shift + soft(out, 0.887) * breadth * girth * lobes * shoulder));
    const y =
      h *
      (-0.076 +
        0.123 * cos(4.26 * axial + seed) +
        0.058 * pleat * girth +
        (top > 0 ? 1.04 : 0.774) * soft(top, 0.87) * girth * lobes * (1 - 0.128 * abs(q)) -
        0.035 * q);
    let length = z + 0.025 * sin(7 * axial + phase) * girth + 0.058 * side * sin(seed);
    if (broken) {
      length = length * 0.864 + fissureSide * 0.157;
      if (crack > 0.565) length = fissureSide * (0.647 + (1 - crack) * 0.058 + 0.062 * kink);
    }
    const fold = min(1, 0.48 * pressure + 0.446 * sulcus + 0.41 * inside + 0.49 * fork + 0.28 * max(0, -out - 0.2));
    return [
      x,
      y,
      l * length,
      new Color(fold, chipped ? 1 : 0, min(1, vein + 0.26 * sulcus)),
      1,
      surface.walnut,
      q,
      axial,
    ];
  });
}

function heart(g, item) {
  const [w, h, l] = item.size.map((v) => v * 500);
  const seed = item.seed % 238;
  g.patch(32, 45, (u, v) => {
    const a = u * 2 * PI,
      t = (0.001 + 0.998 * v) * PI,
      c = cos(a);
    const z = -cos(t);
    const r = pow(sin(t), 0.67) * (0.74 + 0.134 * sin(10 * z + seed) + 0.133 * sin(4 * a + z * 11));
    const seam = pow(0.5 + 0.5 * sin(6 * a + sin(7 * z + seed)), 6);
    const stem = max(0, z - 0.56);
    return [
      w * (0.026 * sin(z * 7 + seed) - 0.046 * z - 0.294 * r * sin(a)),
      h * (-0.15 + 0.205 * z + 0.139 * sin(z * 3.7 + seed) + 0.684 * r * c * (1 - 0.12 * seam)),
      l * (0.152 + 0.871 * z + 0.024 * r * cos(a * 3)),
      new Color(0.63 + 0.23 * seam, max(0.024, stem * 1.7), seam * 0.79),
      1,
      surface.walnut,
      0.22 * sin(a),
      z,
    ];
  });
}

export function walnut(g, item) {
  const broken = item.fragment;
  if (!broken) heart(g, item);
  wing(g, item, 1, broken);
  if (!broken) wing(g, item, -1, false);
}
