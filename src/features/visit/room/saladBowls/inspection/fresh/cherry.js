import { Euler, Vector3, MathUtils } from 'three';
import { randomSource } from '../../../../model.js';
import { surface as kind } from '../../foodGeometry.js';
const { sin, cos, min, max, exp, PI, abs } = Math;
const tau = 2 * PI,
  rise = MathUtils.smoothstep,
  gaussian = (v) => exp(-v * v);

// Use the rim of the actual shelf tomato. Inside it, an irregular junction
// branches into 3 or 4 ribs. A lower layer contains individual attached
// seeds. A second wet surface rises slightly over each one.
export function cutCherry(surface, juice, sample, item, quality) {
  const turn = new Euler(...item.rotation, 'YXZ');
  const X = new Vector3(1, 0, 0).applyEuler(turn);
  const Y = new Vector3(0, 1, 0).applyEuler(turn);
  const Z = new Vector3(0, 0, 1).applyEuler(turn);
  const origin = new Vector3(...item.position).multiplyScalar(1000);
  const point = new Vector3();
  const radius = item.size[0] * 500,
    cols = quality ? 160 : 120;
  const bottom = quality ? 36 : 27,
    levels = quality ? 66 : 44;
  const random = randomSource(item.seed);
  const fx = item.seed % 29,
    offset = random() * tau;
  const count = radius >= 14.94 ? 4 : 3 + (item.seed % 2);
  const outer = new Float64Array(14);
  const warp = (a) => a + 0.081 * sin(2 * a + fx) + 0.034 * sin(4 * a + fx * 0.43) + offset;
  const seeds = [];
  for (let j = 0; j < count; j++) {
    const n = (count === 4 ? 3 : 4) + Math.floor(random() * 2);
    for (let i = 0; i < n; i++) {
      const at = ((j + 0.125 + (0.75 * (i + 0.5 + (random() - 0.5) * 0.52)) / n) * tau) / count;
      let a = at - offset;
      for (let m = 0; m < 7; m++) a += at - warp(a);
      const radial = 0.461 + random() * 0.162 + 0.046 * sin(i * 4 + fx);
      const x = sin(a) * radial * radius,
        z = cos(a) * radial * item.size[2] * 500;
      const pitch = (random() - 0.5) * 0.974;
      const deep = 0.265 + random() * 0.721;
      seeds.push({
        a,
        pitch,
        x,
        z,
        deep,
        len: 0.921 + 0.477 * random(),
        width: 0.469 + 0.386 * random(),
        lean: (random() - 0.5) * 0.5,
      });
    }
  }
  const rim = [];
  for (let i = 0; i < cols; i++) {
    sample(outer, i / cols, 0.45);
    point.fromArray(outer).sub(origin);
    rim.push([point.dot(X), point.dot(Y), point.dot(Z)]);
  }
  function write(p, x, y, z) {
    point.copy(origin).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z);
    point.toArray(p);
  }
  function face(p, u, r, i, wet) {
    const a = u * tau;
    const [rx, ry, rz] = rim[i];
    const x = rx * r,
      z = rz * r;
    const d = r * sin((warp(a) + 0.078 * sin(4 * r + fx + 2 * a)) * count * 0.5);
    const gap = (abs(d) * 2) / count;
    const arc = sin(a * 3 + fx) + 0.61 * cos(a * 7 + fx) + 0.29 * sin(13 * a + 1.63 * fx);
    const rind = 0.796 + 0.021 * arc;
    const pith = 0.18 + 0.036 * sin(4 * a + fx) + 0.011 * arc;
    const width = 0.064 + 0.026 * cos(8 * r + fx + a) + 0.019 * sin(a * 6 + 2.31 * fx);
    const lip = gap - width;
    const inside = min(rind - r, r - pith, lip);
    const tissue = rise(r, 0.072, 0.303) * (1 - rise(r, rind - 0.177, rind + 0.092));
    const channel = rise(inside, -0.064, 0.12) * tissue;
    const pulse = 0.039 * sin(x * 1.626 + fx) * cos(z * 1.93) + 0.024 * cos(a * 15 + r * 14 + fx);
    const pericarp = 0.102 + pulse + 0.045 * sin(a * 5 + fx + r * 7.81) + 0.03 * arc;
    const edge = rise(r, 0.948, 1);
    let fluid = 0;
    let coat = 0,
      cord = 0;
    for (const seed of seeds) {
      const dx = seed.x - x,
        dz = seed.z - z;
      const rr = dx * dx + dz * dz;
      if (rr > 42.25) continue;
      const nx = dx * cos(seed.a + seed.pitch) - dz * sin(seed.a + seed.pitch);
      const along = dx * sin(seed.a + seed.pitch) + dz * cos(seed.a + seed.pitch);
      const k = exp(-0.52 * nx * nx - 0.201 * along * along);
      fluid += k * (1.23 - seed.deep * 0.7);
      coat = max(coat, k);
      const neck = nx + 0.167 * along * sin(seed.a * 2 + fx) + 0.192 * sin(along * 1.73);
      const flesh =
        gaussian(neck / max(0.24, 0.487 + 0.084 * along)) * rise(along, -0.4, 1.58) * (1 - rise(along, 3.8, 6.4));
      cord = max(cord, flesh);
    }
    const mantle = max(channel, coat * 0.973);
    const septum = 1 - rise(lip, -0.073, 0.084);
    const pit = 0.151 * gaussian((r - 0.061) * 8);
    const slight = pericarp * (1 - 0.61 * tissue) - pit;
    const cavity = (2.07 * mantle + 0.19 * fluid) * (1 - 0.52 * cord);
    const rimHeight = ry + (0.036 * sin(29 * a + fx) + 0.023 * sin(a * 53 + fx));
    const meniscus =
      -0.294 +
      0.189 * gaussian((inside - 0.018) * 13.1) +
      0.102 * channel +
      0.392 * fluid +
      0.141 * cord +
      0.062 * sin(z * 1.22 + x * 0.49 + fx) +
      0.042 * sin(x * 2.31 - z * 0.221);
    const y = wet ? slight * (1 - mantle) + meniscus * mantle - 0.019 : slight - cavity;
    write(p, x, y + (rimHeight - y) * edge, z);
    p[3] = septum;
    p[4] = tissue;
    p[5] = cord;
    p[6] = x / radius;
    p[7] = z / radius;
    p[8] = kind.juice;
    p[9] = 0.996;
    p[10] = u;
    p[11] = r;
    p[12] = fluid;
    p[13] = wet ? rise(mantle, 0.035, 0.77) : mantle;
  }
  surface.grid(cols, bottom + levels, true, (p, u, v, i, j) => {
    if (j < bottom) sample(p, u, (0.45 * j) / bottom);
    else face(p, u, max(0.00012, 1 - (j - bottom) / levels), i, false);
  });
  juice.grid(cols, levels, true, (p, u, v, i) => face(p, u, 0.88 - 0.814 * v, i, true), false);
  for (const s of seeds) {
    const { a, lean, len, width, pitch, deep } = s;
    const ang = a + pitch;
    surface.grid(quality ? 14 : 10, quality ? 12 : 9, true, (p, u, v) => {
      const t = (0.001 + v * 0.998) * PI,
        r = sin(t) ** 0.72;
      const neck = 0.39 + 0.63 * rise(v, 0.09, 0.657);
      const phase = tau * u;
      const axial = -cos(t);
      const side = sin(phase) * width * neck * r + 0.14 * sin(t * 2);
      const forward = len * (axial - 0.313 * (1 - rise(v, 0.19, 0.655)));
      const x = s.x + side * cos(ang) + forward * sin(ang);
      const z = s.z - side * sin(ang) + forward * cos(ang);
      const y = -deep - 0.53 + lean * axial + 0.457 * r * neck * cos(phase) + 0.164 * axial;
      write(p, x, y, z);
      p[3] = s.deep;
      p[4] = s.width;
      p[5] = neck;
      p[6] = sin(phase);
      p[7] = axial;
      p[8] = kind.seed;
      p[9] = 0.981;
      p[10] = u;
      p[11] = v;
      p[12] = 1;
      p[13] = deep;
    });
  }
}
