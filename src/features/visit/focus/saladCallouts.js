import { Matrix4, Vector3 } from 'three';

const { min, max, hypot, abs, round } = Math;

// Screen positions are computed once for the established composition,
// not followed at the frequency of the very small bobbing motion.
export function callouts({ camera, motion }, w, h, dims, projection) {
  const names = Object.keys(dims),
    clouds = {},
    cells = new Map(),
    point = new Vector3();
  const project = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const m = new Matrix4();
  for (const k of names) clouds[k] = [];
  function scan(mesh, group) {
    if (!mesh.visible || !mesh.isMesh) return;
    const p = mesh.geometry.attributes.position;
    m.multiplyMatrices(project, mesh.matrixWorld);
    const stride = max(1, Math.floor(p.count / (group === 'greens' ? 86 : 634)));
    for (let i = 0; i < p.count; i += stride) {
      point.fromBufferAttribute(p, i).applyMatrix4(m);
      const x = (1 + point.x) * 0.5 * w,
        y = (1 - point.y) * 0.5 * projection.height - projection.top;
      const cell = round(x / 5) + 8192 * round(y / 5);
      // A mixed cell is never a clear approach to just one ingredient.
      cells.set(cell, cells.has(cell) && cells.get(cell) !== group ? null : group);
      if (group) clouds[group].push([x, y]);
    }
  }
  for (const p of motion.data.all) if (!p.fold) scan(p.mesh, p.family);
  const occupied = [];
  function costs(x, y, a, b) {
    if (x - a < 13 || x + a > w - 13 || y - b < 8 || y + b > h - 9) return true;
    if (y > 0.7 * h && abs(x - w * 0.5) < min(0.32 * w, h * 0.35) + a) return true;
    if (occupied.some((c) => abs(c.x - x) < c.a + a + 19 && abs(c.y - y) < c.b + b + 16)) return true;
    for (let j = round((y - b - 12) / 5); j <= round((y + b + 12) / 5); j++)
      for (let i = round((x - a - 12) / 5); i <= round((x + a + 12) / 5); i++)
        if (cells.has(i + 8192 * j)) return true;
    return false;
  }
  // Validate the whole leader before accepting a button. Its samples
  // become obstacles for later buttons and leaders on the same grid.
  function leader(k, x, y, a, b) {
    let dx, dy, best = Infinity;
    for (const [u, v] of clouds[k]) {
      const d = (u - x) ** 2 + (v - y) ** 2;
      if (d < best) {
        best = d;
        dx = u - x;
        dy = v - y;
      }
    }
    if (!Number.isFinite(best)) return null;
    const length = Math.sqrt(best);
    const start = min(a / max(0.01, abs(dx)), b / max(0.01, abs(dy)));
    const end = 1 - 7 / length;
    if ((end - start) * length < 10) return null;
    const at = (t) => [x + t * dx, y + t * dy];
    const steps = Math.ceil((end - start) * length / 3);
    const path = [];
    for (let i = 0; i <= steps; i++) {
      const [u, v] = at(start + (end - start) * i / steps);
      if (u < 5 || u > w - 5 || v < 5 || v > h - 5) return null;
      if (occupied.some((c) => abs(c.x - u) < c.a + 6 && abs(c.y - v) < c.b + 6)) return null;
      const cell = round(u / 5) + 8192 * round(v / 5);
      for (let row = -2; row <= 2; row++) {
        for (let j = -2; j <= 2; j++) {
          const near = cell + row * 8192 + j;
          if (cells.has(near) && cells.get(near) !== k) return null;
        }
      }
      path.push(cell);
    }
    return { from: at(start), to: at(end), path };
  }

  const spots = {};
  for (const [n, k] of names.entries()) {
    const cloud = clouds[k];
    let L = Infinity,
      T = Infinity,
      R = -Infinity,
      B = -Infinity;
    for (const [x, y] of cloud) {
      L = min(L, x);
      T = min(T, y);
      R = max(R, x);
      B = max(B, y);
    }
    if (!cloud.length) return null;
    const size = dims[k],
      a = size.width * 0.5,
      b = size.height * 0.5;
    const [aimX, aimY] = [
      [max(a + 18, L - a * 0.3), B + b + 28],
      [min(w - a - 18, R + a * 0.3), B + b + 28],
      [w * 0.5, max(b + 15, T - b - 37)],
      [w * 0.16, h * 0.83],
    ][n];
    let chosen, best = Infinity;
    // Search the outer flanks first. Equal arc spacing also tests narrow
    // gaps far from the preferred location without moving any ingredients.
    const step = 10;
    for (let i = 0; i <= 42; i++) {
      const radius = step * i;
      const N = i ? 4 * Math.ceil(Math.PI * i / 2) : 1;
      for (let j = 0; j < N; j++) {
        const px = round(aimX + radius * Math.cos((j * 2 * Math.PI) / N)),
          py = round(aimY + radius * Math.sin((j * 2 * Math.PI) / N));
        if (costs(px, py, a, b)) continue;
        const score = hypot(px - aimX, py - aimY) + 0.08 * hypot((L + R) * 0.5 - px, (T + B) * 0.5 - py);
        if (score >= best) continue;
        const line = leader(k, px, py, a, b);
        if (!line) continue;
        best = score;
        chosen = { x: px, y: py, ...line };
      }
      if (chosen) break;
    }
    if (!chosen) return null;
    const { x, y, from, to, path } = chosen;
    occupied.push({ x, y, a, b });
    for (const cell of path) cells.set(cell, null);
    spots[k] = { x, y, from, to };
  }
  return spots;
}
