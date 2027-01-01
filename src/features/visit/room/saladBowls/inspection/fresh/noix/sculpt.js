import { Float32BufferAttribute, MathUtils } from 'three';
import { shell } from './shell.js';
import { fines, lookup, rim } from './curves.js';
import { split, fan, folded } from './landmarks.js';

const { abs, sin, cos, exp, min, max, hypot } = Math;
const { smoothstep: s, clamp } = MathUtils;
const bell = (x, z) => exp(-x * x - z * z);
const union = (a, b, d) => min(a, b) - max(0, d - abs(a - b)) ** 2 / (4 * d);
const distToWing = [rim(split), rim(fan), rim(folded)];

// Shape a folded, fleshy cotyledon between two distinct surfaces. The
// broken neck projects out of a depression; the far face has a solid keel.
function column(x, z, index) {
  const f = 2.74 * index + 1.8;
  const X =
    x +
    0.285 * sin(z * 0.651 + f + x * 0.13) +
    0.16 * cos(x * 1.16 + f + z * 0.41) +
    0.065 * sin(2.7 * z - 1.6 * x + f);
  const Z =
    z + 0.329 * cos(x * 0.56 - z * 0.38 + f) + 0.122 * sin(z * 1.2 - x * 0.925) + 0.043 * sin(1.93 * z + x * 2.41);
  const m = abs(X);
  const outline = distToWing[index % 3](X, Z);
  if (outline < -3.7) return null;
  const { size, inner, outer } = fines();
  const line = lookup(inner, size, X, Z),
    back = lookup(outer, size, X, Z);
  const d = 0.27 + 0.63 * s(hypot(X, Z + 2.67), 1.36, 8.51);
  const seam = d * exp(-(line * line) * 2.2);
  const crease = d * exp(-(line * line) * 13.4);
  const under = exp(-(back * back) * 2.64);
  const radial = sin(0.48 * Z + f + 0.32 * X) * cos(0.61 * X + f);
  const fringe =
    0.087 * sin(1.36 * X + 1.16 * Z + f) +
    0.069 * sin(1.97 * Z + f + 0.441 * X) +
    0.038 * cos(4.26 * X - 3.37 * Z + f);
  const hollow = bell(X / 6.94, (Z + 2.81) / 6.67);
  const left = bell((X + 8.96) / 2.67, (Z + 1.3) / 7.1);
  const right = bell((X - 9.28) / 2.69, (Z + 1.91) / 6.56);
  const toes = bell((m - 5.7) / 3.36, (Z - 6.81) / 3.42);
  const neck = bell((m - 7.73) / 4.24, (Z + 8.32) / 3.18);
  const shoulder = bell((m - 7.12) / 3.61, (Z + 0.29) / 3.21);
  const vein = bell((m - 5.63 - 0.15 * sin(Z * 0.55)) / 1.38, (Z + 3.54) / 5.2);
  const root = bell((X - 0.41) / 1.87, (Z + 2.53) / 1.21);
  const trench = bell((X - 0.52 - 0.156 * Z) / 1.58, (Z - 1.84) / 3.47);
  const roll = bell((m - 8.18 - 0.58 * sin(0.54 * Z + f)) / 2.06, (Z - 0.17) / 5.93);
  const notch = bell((m - 8.56 - 0.41 * sin(Z * 0.76 + f)) / 2.9, (Z - 2.34 - 0.298 * sin(1.24 * X)) / 0.981);
  const temple = bell((m - 6.77 - 0.5 * cos(Z * 0.44 + f)) / 1.33, (Z + 6.41) / 4.5);
  const close = index % 3 === 2;
  const south = bell((m - 6.27 + 0.37 * cos(0.78 * Z)) / 2.51, (Z - 8.57 - 0.17 * X) / 1.66);
  const north = bell((m - 9.64 - 0.22 * cos(0.965 * Z)) / 2.01, (Z + 8.32 + 0.07 * X) / 1.75);
  const pinch = bell((m - 6.667) / 2.85, (Z - 5.36 - 0.122 * X - 0.51 * sin(0.82 * X + f)) / 0.81);
  const buckle = bell((m - 10.14 - 0.505 * sin(0.73 * Z + f)) / 1.33, (Z + 0.35) / 4.91);
  const relief =
    0.619 * radial +
    fringe +
    0.263 * sin(0.94 * X - 0.67 * Z + f) +
    1.84 * roll -
    1.783 * notch +
    1.112 * south +
    1.378 * north -
    1.27 * pinch -
    0.414 * buckle +
    0.65 * bell((m - 5.96) / 2.66, (Z + 9.75) / 2.17) -
    0.69 * temple;
  const top =
    2.51 +
    1.003 * (left + right) +
    2.83 * toes +
    1.996 * neck +
    0.598 * shoulder -
    3.058 * hollow -
    1.024 * vein -
    1.017 * trench -
    0.35 * root -
    (0.173 + 0.116 * sin(0.97 * X + f)) * seam -
    0.066 * crease +
    relief;
  const rib = bell((X - 0.5 * cos(0.47 * Z + f)) / 1.73, (Z - 0.31) / 7.84);
  const nub = bell((m - 3.41) / 3.45, (Z + 5.64) / 3.52);
  const part = bell((m - 3.16 - 0.413 * sin(Z * 0.46 + f)) / 1.1, (Z - 2.18) / 4.46);
  const flute = bell((m - 8.88 + 0.41 * sin(0.65 * Z + f)) / 3.54, (Z - 4.49 + 0.83 * cos(0.93 * X)) / 0.694);
  const strap = bell((m - 4.9 - 0.52 * sin(Z * 0.731 + f)) / 1.264, (Z + 2.5) / 5.67);
  const bulb = bell((m - 9.78) / 2.06, (Z - 4.84) / 3.87);
  const bottom =
    -3.632 -
    (close ? 3.41 : 2.425) * rib -
    2.42 * nub -
    1.41 * toes -
    (close ? 2 : 1.12) * (left + right) +
    2.38 * part +
    1.39 * under +
    0.86 * radial -
    fringe +
    1.21 * notch -
    1.19 * shoulder +
    1.03 * pinch +
    0.86 * buckle +
    1.16 * strap -
    1.62 * bulb -
    0.72 * north +
    (close ? 1.66 * flute + 0.72 * notch : 0);
  const up = 3.39 + 0.675 * sin(0.724 * X + f) + 0.296 * radial - 0.26 * crease;
  const rimDepth = max(0, 1 - outline / up) ** 2;
  const cap = max(0.81, 0.5 * (top - bottom));
  return {
    X,
    Z,
    roll,
    notch,
    temple,
    cap,
    mid: (top + bottom) * 0.5,
    rimDepth,
    seam,
    crease,
    under,
    hollow,
    vein,
    root,
    trench,
    part,
  };
}

// An irregular wedge left after the woody partition pulled away.
// Its torn, alabaster cut has a thin rolled skin below the break.
function scar(x, y, z, index) {
  const a = index % 2 ? 1 : -1;
  const t = clamp((y + 0.97) / 3.2, 0, 1);
  const v = z + 5.86 + t * 0.47;
  const u = x + a * (0.24 * v + 0.22 * y + 0.19 * cos(1.21 * t));
  const r = (index % 3 === 1 ? 2.09 : 2.75) - 0.341 * t + 0.32 * sin(v * 0.883 + 0.3 * y) + 0.21 * cos(x * 1.38);
  const sides =
    hypot(u * (0.958 - 0.109 * sin(v) + 0.085 * v), v * (index % 3 === 1 ? 0.727 : 0.94)) -
    r +
    0.136 * cos(1.9 * x - 2.6 * z + 0.46 * y);
  const rise = index % 3 === 1 ? 0.376 : -0.12;
  const face =
    y -
    2.163 -
    a * 0.164 * x +
    rise * (z + 5.33) +
    0.267 * sin(x * 1.899 + 0.581 * z) -
    0.172 * sin(2.66 * z + x * 2.25) +
    0.09 * sin(6.7 * x - 3.75 * z) +
    0.056 * cos(4.5 * z + 4.1 * x) +
    0.42 * bell((x - a) / 0.91, (v + 0.65) / 1.72);
  return { sides, face, sd: max(sides, face, -y - 3.01) };
}
function chipAt(x, y, z, index) {
  const odd = index % 3 === 1;
  const e =
    0.142 * sin(3.56 * x + 1.83 * z - 0.757 * y) +
    0.085 * cos(1.87 * z - 3.36 * y - 2.1 * x) +
    0.072 * cos(5.81 * z + 2.87 * x + 2.22 * y);
  const a = odd ? -0.53 : 0.68;
  const k = odd
    ? min(-x - 13.56 + 0.45 * y + 0.095 * z, -z + 2.3 - 0.26 * x)
    : min(-x - 12.79 + 0.34 * y + 0.259 * z, z - 5.33 + 0.062 * x);
  const stop = odd
    ? min(z - 12.65 + 0.671 * y - 0.06 * x, -x - 0.6)
    : min(z - 11.51 + 0.34 * y + 0.052 * x, x - 1.1);
  const toe = odd
    ? min(x - 13.21 + 0.347 * y + 0.06 * z, -z - 3.53)
    : min(x - 12.64 + 0.476 * y + 0.068 * z, z - 4.69);
  return (
    max(min(k, -2.16 + a * z), stop, toe) +
    e +
    0.32 * sin(x * 1.57 + z * 0.78 + y * 0.6) +
    0.16 * cos(2.92 * y + 2.4 * z)
  );
}
// Keep a lobe on the far side of a real, irregular break. The exposed
// flesh runs all the way around the edge, including the underside.
function fracture(x, y, z, cut) {
  if (!cut) return -4;
  const slip =
    0.35 * sin(0.71 * z - 1.42 * x + 0.68 * y) +
    0.207 * cos(1.56 * z + 2.042 * y - 0.41 * x) +
    0.143 * sin(3.7 * z - 1.82 * y + 3.13 * x);
  const grain = 0.095 * sin(5.14 * y + 0.86 * z - 2.18 * x) + 0.08 * cos(4.1 * z + 3.57 * x + 1.88 * y);
  switch (cut) {
    case 1:
      return max(x + 3.47 + 0.081 * z - 0.307 * y, z - 5.57 - 0.128 * x + 0.38 * y) + slip + grain;
    case 2:
      return max(3.07 - x - 0.1 * z - 0.441 * y, 0.33 - z - 0.29 * x - 0.31 * y) + slip + grain;
    case 3:
      return max(x + 6.51 + 0.088 * z + 0.28 * y, z + 0.96 + 0.103 * x + 0.226 * y) + slip + grain;
    default:
      throw new RangeError('Unsupported walnut fracture');
  }
}

function skin(x, y, z, c, index, cut) {
  let value = c.cap * 0.45 * (c.rimDepth + ((y - c.mid) / c.cap) ** 2 - 1);
  if (abs(x) < 5.4 && z < -1 && z > -11) value = union(value, scar(x, y, z, index).sd, 1.44);
  if (value < 0.71) value = max(value, chipAt(x, y, z, index), fracture(x, y, z, cut));
  return value;
}

export function sculpt(index = 0, step = 0.32, cut = 0) {
  const N = Math.ceil(32 / step),
    H = Math.ceil(19 / step),
    stride = N * H;
  const field = new Float32Array(stride * N).fill(6);
  for (let k = 0; k < N; k++)
    for (let i = 0; i < N; i++) {
      const x = (i - (N - 1) / 2) * step,
        z = (k - (N - 1) / 2) * step;
      const c = column(x, z, index);
      if (c === null || (cut && fracture(x, 0, z, cut) > 5.23)) continue;
      for (let j = 0; j < H; j++) {
        const y = (j - (H - 1) / 2) * step;
        field[i + N * j + stride * k] = skin(x, y, z, c, index, cut);
      }
    }
  const g = shell(field, N, H, step);
  const { position: p } = g.attributes;
  // chart carries the two vein coordinates, face and relief; patina
  // distinguishes a snapped cut, its attachment and the two recesses.
  const chart = new Float32Array(p.count * 4),
    patina = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      c = column(x, z, index);
    const { face, sides } = scar(x, y, z, index);
    const broken = s(face, -0.377, -0.058) * (1 - s(sides, -0.165, 0.127)) * s(y, 0.24, 0.91);
    const chip = max(broken, s(chipAt(x, y, z, index), -0.33, -0.078), s(fracture(x, y, z, cut), -0.41, -0.061));
    const inside = s(y - c.mid, -0.77, 0.77);
    const base = s(y, -0.78, 0.59) * (1 - s(sides, 0.18, 1.09));
    const seam = inside * (0.784 * c.seam + 0.216 * c.crease) + (1 - inside) * c.under;
    const pit = min(1, c.hollow * 0.612 + c.root * 0.697 + 0.27 * c.trench);
    const ridge = inside * c.vein + (1 - inside) * c.part;
    const cavity = min(1, inside * pit + 0.42 * seam + 0.187 * ridge);
    const fold = inside * (0.155 * c.roll + 0.24 * c.notch + 0.45 * c.temple);
    // The edible lip of each lobe curls back towards the axis.
    const curl = s(y, -0.57, 4.65);
    const sector = s(abs(x), 2.7, 10.5);
    const tilt = 1.213 + 0.66 * cos(z * 0.615 + x * 0.25 + index);
    const spine = index % 3 === 2;
    const tuck = spine ? 1.166 * s(-y, 1.42, 6) * s(abs(x), 3.2, 10.3) : 0;
    const bend = spine ? 0.98 * s(abs(x), 5.25, 12.6) : 0.42 * curl;
    const bendZ = 1.26 * curl * s(z, 5.97, 11);
    p.setXYZ(
      i,
      x - Math.sign(x) * (curl * sector * tilt + tuck) + 0.35 * sin(z * 0.632 + 0.19 * y),
      y - bend + 0.063 * sin(2.65 * x - 2.74 * z) + 0.032 * sin(5.38 * x + 1.17 * z),
      z - bendZ + 0.33 * sin(0.42 * x + y * 0.221),
    );
    chart.set([c.X / 32 + 0.5, c.Z / 32 + 0.5, inside, seam], i * 4);
    patina.set([chip, base, min(1, cavity + fold), pit], i * 4);
  }
  g.setAttribute('chart', new Float32BufferAttribute(chart, 4));
  g.setAttribute('patina', new Float32BufferAttribute(patina, 4));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
