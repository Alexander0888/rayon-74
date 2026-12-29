// Rasterize the actual triangles on a 1 mm grid. One pass underneath the
// toppings drapes the salad bed. Several passes from above tint tight folds
// without requiring high-resolution shadows for each repeated container.
const n = 225,
  origin = (n - 1) / 2;

function depths({ positions, full }, dx, dz, below) {
  const field = new Float32Array(n * n);
  field.fill(below ? 52 : 0);
  for (let t = 0; t < full.length; t += 3) {
    const a = 3 * full[t],
      b = 3 * full[t + 1],
      c = 3 * full[t + 2];
    const y = positions[a + 1],
      h = positions[b + 1] - y,
      k = positions[c + 1] - y;
    const x = origin + positions[a] + dx * (y - 30),
      z = origin + positions[a + 2] + dz * (y - 30);
    const u = positions[b] - positions[a] + dx * h,
      v = positions[b + 2] - positions[a + 2] + dz * h;
    const s = positions[c] - positions[a] + dx * k,
      w = positions[c + 2] - positions[a + 2] + dz * k;
    const det = u * w - v * s;
    if (Math.abs(det) < 0.001) continue;
    const x0 = Math.ceil(x + Math.min(0, u, s)),
      x1 = Math.floor(x + Math.max(0, u, s));
    const z0 = Math.ceil(z + Math.min(0, v, w)),
      z1 = Math.floor(z + Math.max(0, v, w));
    for (let j = z0; j <= z1; j++)
      for (let i = x0; i <= x1; i++) {
        const p = ((i - x) * w - (j - z) * s) / det,
          q = ((j - z) * u - (i - x) * v) / det;
        if (p < 0 || q < 0 || p + q > 1) continue;
        const target = j * n + i,
          val = y + p * h + q * k;
        field[target] = below ? Math.min(field[target], val) : Math.max(field[target], val);
      }
  }
  return field;
}

export function drape(g) {
  const bottom = depths(g, 0, 0, true);
  // Bound the slope at the silhouette. A rigid cut can overhang the greens.
  for (let i = n + 1; i < bottom.length - n - 1; i++) {
    bottom[i] = Math.min(
      bottom[i],
      bottom[i - n] + 0.84,
      bottom[i - 1] + 0.84,
      bottom[i - n - 1] + 1.2,
      bottom[i - n + 1] + 1.2,
    );
  }
  for (let i = bottom.length - n - 2; i >= n + 1; i--) {
    bottom[i] = Math.min(
      bottom[i],
      bottom[i + n] + 0.84,
      bottom[i + 1] + 0.84,
      bottom[i + n + 1] + 1.2,
      bottom[i + n - 1] + 1.2,
    );
  }
  return ({ x, z }) => {
    const col = x + origin,
      row = z + origin,
      i = Math.floor(col),
      j = Math.floor(row),
      k = j * n + i;
    const dx = col - i,
      dz = row - j;
    return (
      (bottom[k] * (1 - dx) + bottom[k + 1] * dx) * (1 - dz) +
      (bottom[k + n] * (1 - dx) + bottom[k + n + 1] * dx) * dz
    );
  };
}

export function contactLight(g) {
  const visibility = new Float32Array(g.positions.length / 3);
  const samples = [
    [0, 0],
    [0.85, 0.41],
    [-0.85, -0.41],
    [0.39, -0.87],
    [-0.39, 0.87],
  ];
  let neutral;
  for (const [dx, dz] of samples) {
    const top = depths(g, dx, dz, false);
    neutral ??= top;
    for (let i = 0; i < visibility.length; i++) {
      const y = g.positions[3 * i + 1];
      const col = Math.round(g.positions[3 * i] + dx * (y - 30)) + origin;
      const row = Math.round(g.positions[3 * i + 2] + dz * (y - 30)) + origin;
      const h = top[row * n + col] - y;
      visibility[i] += Math.min(1, Math.max(0, (h - 0.55) / 2.85));
    }
  }
  for (let i = 0; i < visibility.length; i++) {
    const r = Math.hypot(g.positions[3 * i], g.positions[3 * i + 2]);
    const shade = visibility[i] / samples.length;
    const wall = 1 - 0.43 * Math.pow(Math.min(1, r / 82), 7);
    const y = g.positions[3 * i + 1];
    const col = Math.round(g.positions[3 * i]) + origin,
      row = Math.round(g.positions[3 * i + 2]) + origin;
    // Local horizon. Also shadows the uppermost leaf next to a tall cut:
    // a single vertical shadow would only reach leaves directly underneath.
    let total = 0;
    const offset = n * row + col;
    for (const step of [1, n, n + 1, n - 1, -1, -n, 1 - n, -n - 1]) {
      const slope = Math.max(
        0,
        (neutral[offset + step * 3] - y) / 3,
        (neutral[offset + step * 7] - y) / 7,
        (neutral[offset + step * 13] - y) / 13,
      );
      total += slope / (0.92 + slope);
    }
    const gap = total / 8,
      leaf = g.detail[4 * i + 2] <= 5;
    const contact = leaf ? Math.max(0.18, 1 - 0.91 * gap) : 1 - 0.64 * gap;
    g.detail[4 * i + 3] = wall * contact * (1 - 0.89 * shade);
  }
}
