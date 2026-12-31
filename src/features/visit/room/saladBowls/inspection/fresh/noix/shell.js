// A single closed envelope from an implicit volume. Build just the cells
// straddling a surface; neighbouring cells share their edges, including at
// the deep clefts and the snapped end of the cotyledon.
import { BufferGeometry, Float32BufferAttribute } from 'three';

const pairs = [];
for (let n = 0; n < 8; n++) for (const bit of [1, 2, 4]) if (!(n & bit)) pairs.push(n, n | bit);
const maskEdges = Array.from({ length: 256 }, (_, n) => {
  const cuts = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const a = pairs[i],
      b = pairs[i + 1];
    if (((n >> a) ^ (n >> b)) & 1) cuts.push(a, b);
  }
  return cuts;
});

// Each cell uses one dual vertex. A checkerboard on a shared face
// would otherwise weld two folds together at a non-manifold edge.
// Resolve the nearest corner to the isosurface, consistently for both cells.
function regularize(d, N, H, step) {
  const zStride = N * H;
  const off = [0, 1, N, N + 1, zStride, zStride + 1, zStride + N, zStride + N + 1];
  function face(i, a, b, pass) {
    const j = i + a,
      k = i + b,
      l = j + b,
      negative = d[i] < 0;
    if (negative === d[j] < 0 || negative === d[k] < 0 || negative !== d[l] < 0) return 0;
    let m = Math.abs(d[i]) < Math.abs(d[j]) ? i : j;
    if (Math.abs(d[k]) < Math.abs(d[m])) m = k;
    if (Math.abs(d[l]) < Math.abs(d[m])) m = l;
    d[m] = (d[m] < 0 ? 1 : -1) * (Math.abs(d[m]) + step * (0.065 + pass * 0.031));
    return 1;
  }
  for (let pass = 0; pass < 10; pass++) {
    let changes = 0;
    for (let i = 0; i < d.length - zStride - N - 1; i++) {
      const sign = d[i] < 0;
      const x = d[i + 1] < 0 !== sign,
        y = d[i + N] < 0 !== sign,
        z = d[i + zStride] < 0 !== sign;
      if (x && y) changes += face(i, 1, N, pass);
      if (y && z) changes += face(i, N, zStride, pass);
      if (z && x) changes += face(i, zStride, 1, pass);
    }
    // An isolated sample or the two opposing tips of a cell are
    // ambiguous even if none of the six faces is a checkerboard.
    for (let i = zStride; i < d.length - zStride - N - 1; i++) {
      const sign = d[i] < 0;
      if (sign === d[i + 1] < 0 && sign === d[i + N] < 0 && sign === d[i + zStride] < 0) continue;
      if (
        sign !== d[i + 1] < 0 &&
        sign !== d[i + N] < 0 &&
        sign !== d[i + zStride] < 0 &&
        sign !== d[i - 1] < 0 &&
        sign !== d[i - N] < 0 &&
        sign !== d[i - zStride] < 0
      ) {
        d[i] = (sign ? 1 : -1) * step * 0.05;
        changes++;
        continue;
      }
      let mask = 0;
      for (let k = 0; k < 8; k++) if (d[i + off[k]] < 0) mask |= 1 << k;
      if (mask > 127) mask = 255 - mask;
      const tip = mask === 126 ? 0 : mask === 66 ? 1 : mask === 36 ? 2 : mask === 24 ? 3 : -1;
      if (tip < 0) continue;
      const a = i + off[tip],
        b = i + off[7 - tip];
      const m = Math.abs(d[a]) < Math.abs(d[b]) ? a : b;
      d[m] = (d[m] < 0 ? 1 : -1) * step * 0.08;
      changes++;
    }
    if (!changes) break;
  }
}

export function shell(field, N, H, step) {
  regularize(field, N, H, step);
  const pos = [],
    indices = [],
    Y = N,
    Z = H * N;
  const id = new Int32Array(field.length).fill(-1);
  const off = [0, 1, Y, Y + 1, Z, Z + 1, Z + Y, Z + Y + 1];
  const vertices = (j, a, b, flip) => {
    const i = id[j],
      u = id[j - a],
      v = id[j - b - a],
      w = id[j - b];
    if (u < 0 || v < 0 || w < 0) throw Error('Walnut surface left its bounds');
    if (flip) indices.push(i, w, v, i, v, u);
    else indices.push(i, u, v, i, v, w);
  };
  for (let z = 0; z < N - 1; z++)
    for (let y = 0; y < H - 1; y++)
      for (let x = 0; x < N - 1; x++) {
        const i = x + y * Y + z * Z;
        let mask = 0;
        for (let b = 0; b < 8; b++) if (field[i + off[b]] < 0) mask |= 1 << b;
        if (mask === 0 || mask === 255) continue;
        let px = 0,
          py = 0,
          pz = 0;
        const edges = maskEdges[mask];
        for (let k = 0; k < edges.length; k += 2) {
          const a = edges[k],
            b = edges[k + 1],
            d = field[i + off[a]];
          const t = d / (d - field[i + off[b]]);
          px += (a & 1) + t * ((a ^ b) & 1);
          py += ((a >> 1) & 1) + t * (((a ^ b) >> 1) & 1);
          pz += (a >> 2) + t * ((a ^ b) >> 2);
        }
        const factor = 2 / edges.length;
        id[i] = pos.length / 3;
        pos.push(
          (x + px * factor - (N - 1) / 2) * step,
          (y + py * factor - (H - 1) / 2) * step,
          (z + pz * factor - (N - 1) / 2) * step,
        );
        const flip = !(mask & 1);
        if (((mask >> 1) ^ mask) & 1) vertices(i, Y, Z, flip);
        if (((mask >> 2) ^ mask) & 1) vertices(i, Z, 1, flip);
        if (((mask >> 4) ^ mask) & 1) vertices(i, 1, Y, flip);
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  return g;
}
