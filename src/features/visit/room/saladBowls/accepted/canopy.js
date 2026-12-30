// Separate overlapping blades before computing their normals or attaching
// water. All coordinates are still in the undecomposed bowl frame (mm).
const pitch = 14,
  density = 3,
  size = 544,
  half = size / 2;
const { min, max, hypot, ceil, floor } = Math;

function visit(blade, read) {
  const { geometry, faceStart, faceEnd, start } = blade;
  const { data: d, indices: idx } = geometry;
  for (let f = faceStart; f < faceEnd; f += 3) {
    const a = idx[f],
      b = idx[f + 1],
      c = idx[f + 2];
    const A = a * pitch,
      B = b * pitch,
      C = c * pitch;
    const x = d[A],
      y = d[A + 1],
      z = d[A + 2],
      ux = d[B] - x,
      uz = d[B + 2] - z,
      vx = d[C] - x,
      vz = d[C + 2] - z;
    const det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-8) continue;
    const x0 = ceil((x + min(0, ux, vx)) * density),
      x1 = floor((x + max(0, ux, vx)) * density);
    const z0 = ceil((z + min(0, uz, vz)) * density),
      z1 = floor((z + max(0, uz, vz)) * density);
    const dy = d[B + 1] - y,
      hy = d[C + 1] - y;
    for (let j = z0; j <= z1; j++) {
      const dz = j / density - z,
        k = (j + half) * size + half;
      for (let i = x0; i <= x1; i++) {
        const dx = i / density - x,
          u = (dx * vz - dz * vx) / det,
          v = (dz * ux - dx * uz) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        read(i + k, y + u * dy + v * hy, a - start, b - start, c - start);
      }
    }
  }
}

function bend(blade, move) {
  const { geometry, start, cols, rows, petiole } = blade;
  const d = geometry.data,
    w = cols + 1,
    n = move.length;
  const height = (i, offset) => d[pitch * (i + start) + offset];
  function pass(i, j) {
    const dist = hypot(height(i, 0) - height(j, 0), height(i, 2) - height(j, 2));
    move[i] = max(move[i], move[j] - 0.488 * dist);
  }
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < n; i++) {
      if (i % w) pass(i, i - 1);
      if (i >= w) pass(i, i - w);
    }
    for (let i = n - 1; i >= 0; i--) {
      if (i % w !== cols) pass(i, i + 1);
      if (i + w < n) pass(i, i + w);
    }
  }
  for (let k = 0; k < 4; k++) {
    const prev = move.slice();
    for (let i = 0; i < n; i++) {
      move[i] = max(
        move[i],
        0.25 *
          (prev[i % w ? i - 1 : i] +
            prev[i % w !== cols ? i + 1 : i] +
            prev[i >= w ? i - w : i] +
            prev[i + w < n ? i + w : i]) +
          0.012,
      );
    }
  }
  const press = (index, delta) => {
    const j = index * pitch + 1;
    d[j] = max(8.415, d[j] - delta);
  };
  for (let i = 0; i < n; i++) {
    press(start + i, move[i]);
    press(start + i + n, move[i]);
  }
  // Keep each petiole connected to its own blade even under a folded edge.
  if (!petiole) return;
  for (let j = 0; j <= petiole.rows; j++) {
    const v = j / petiole.rows,
      row = (Math.acos(1 - 0.84 * v) * rows) / Math.PI;
    const k = floor(row) * w + floor(cols / 2),
      f = row - floor(row);
    const dy = (move[k] * (1 - f) + move[k + w] * f) * Math.min(1, v * 2.6);
    for (let i = 0; i < petiole.cols; i++) press(petiole.start + j * petiole.cols + i, dy);
  }
}

export function settleLeaves(blades) {
  const ceiling = new Float32Array(size * size);
  ceiling.fill(100);
  for (const b of blades) {
    const { geometry, start, cols, rows } = b;
    b.n = (cols + 1) * (rows + 1);
    const h = [];
    for (let k = 0; k < b.n; k += 3) h.push(geometry.data[(start + k) * pitch + 1]);
    h.sort((a, b) => a - b);
    b.rank = h[floor(h.length * 0.89)] * 0.65 + h[floor(h.length * 0.61)] * 0.35;
  }
  blades.sort((a, b) => b.rank - a.rank);
  for (const b of blades) {
    if (b.rank < 17) continue;
    const delta = new Float32Array(b.n);
    let worst = 0;
    visit(b, (key, y, a, c, d) => {
      const slip = y + (b.petiole ? 0.587 : 0.823) - ceiling[key];
      if (slip <= 0) return;
      worst = max(slip, worst);
      delta[a] = max(delta[a], slip);
      delta[c] = max(delta[c], slip);
      delta[d] = max(delta[d], slip);
    });
    if (worst > 0) bend(b, delta);
    visit(b, (key, y) => {
      if (y > 14) ceiling[key] = min(ceiling[key], y);
    });
  }
}
