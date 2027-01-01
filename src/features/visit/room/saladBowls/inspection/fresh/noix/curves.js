import { veins, exterior } from './landmarks.js';
const { floor, min, max, ceil, sqrt } = Math;
const spans = (path, closed = false) => {
  const result = [];
  const points = path.length;
  const at = (i) => (closed ? path[(i + points) % points] : path[min(points - 1, max(0, i))]);
  for (let k = 0; k < (closed ? points : points - 1); k++) {
    const a = at(k - 1),
      b = at(k),
      c = at(k + 1),
      d = at(k + 2);
    function cubic(j, t) {
      const v = b[j],
        w = c[j];
      return v + 0.5 * t * (w - a[j] + t * (2 * a[j] - 5 * v + 4 * w - d[j] + t * (3 * (v - w) + d[j] - a[j])));
    }
    const pieces = closed ? 4 : 6;
    let x = b[0],
      z = b[1];
    for (let i = 1; i <= pieces; i++) {
      const X = cubic(0, i / pieces),
        Z = cubic(1, i / pieces);
      const dx = X - x,
        dz = Z - z;
      result.push({ x, z, X, Z, dx, dz, inv: 1 / (dx * dx + dz * dz) });
      x = X;
      z = Z;
    }
  }
  return result;
};

export function rim(path) {
  const edges = spans(path, true);
  return (x, z) => {
    let d2 = 9999,
      inside = false;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i],
        dx = x - e.x,
        dz = z - e.z;
      if (e.z > z !== e.Z > z && dx < (e.dx * dz) / e.dz) inside = !inside;
      const t = min(1, max(0, (dx * e.dx + dz * e.dz) * e.inv));
      d2 = min(d2, (dx - t * e.dx) ** 2 + (dz - t * e.dz) ** 2);
    }
    return (inside ? 1 : -1) * sqrt(d2);
  };
}

// Two charts of distance to branching curves. Each chart drives the
// carved folds and a finer vascular line within them at the same location.
export function distances(N, path, reach = 1.86) {
  const step = 32 / N,
    H = N / 2 - 0.5;
  const field = new Float32Array(N * N).fill(reach * reach);
  for (const [weight, ...points] of path) {
    const norm = 1 / (weight * weight);
    for (const e of spans(points)) {
      const pad = reach * weight;
      const x0 = max(0, ceil(H + (min(e.x, e.X) - pad) / step)),
        x1 = min(N - 1, floor(H + (max(e.x, e.X) + pad) / step));
      const z0 = max(0, ceil(H + (min(e.z, e.Z) - pad) / step)),
        z1 = min(N - 1, floor(H + (max(e.z, e.Z) + pad) / step));
      for (let j = z0; j <= z1; j++) {
        const dz = (j - H) * step - e.z;
        for (let i = x0; i <= x1; i++) {
          const dx = (i - H) * step - e.x;
          const t = min(1, max(0, (dx * e.dx + dz * e.dz) * e.inv));
          const v = ((dx - e.dx * t) ** 2 + (dz - e.dz * t) ** 2) * norm;
          const index = j * N + i;
          if (v < field[index]) field[index] = v;
        }
      }
    }
  }
  for (let j = 0; j < field.length; j++) field[j] = sqrt(field[j]);
  return field;
}

export function lookup(field, N, x, z) {
  const half = N / 2 - 0.5,
    scale = N / 32;
  const u = max(0, min(N - 1.001, half + scale * x)),
    v = max(0, min(N - 1.001, half + scale * z));
  const iu = floor(u),
    iv = floor(v),
    a = u - iu,
    b = v - iv,
    k = iu + iv * N;
  return (field[k] * (1 - a) + field[k + 1] * a) * (1 - b) + (field[k + N] * (1 - a) + field[k + 1 + N] * a) * b;
}

let charts;
export function fines() {
  return (charts ??= { size: 512, inner: distances(512, veins), outer: distances(512, exterior) });
}
