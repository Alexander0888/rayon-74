import { Matrix4, Vector3 } from 'three';

const { min, max, hypot, abs, round } = Math;


// Screen positions are computed once for the established composition,
// not followed at the frequency of the very small bobbing motion.
export function callouts({ camera, motion }, w, h, dims, projection) {
  const names = Object.keys(dims),
    clouds = {},
    cells = new Set(),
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
      cells.add(round(x / 5) + 8192 * round(y / 5));
      if (group) clouds[group].push([x, y]);
    }
  }
  for (const p of motion.data.all) if (!p.fold) scan(p.mesh, p.family);
  const occupied = [];
  function costs(x, y, a, b) {
    if (x - a < 13 || x + a > w - 13 || y - b < 8 || y + b > h - 9) return true;
    if (y > 0.7 * h && abs(x - w * 0.5) < min(0.32 * w, h * 0.35) + a) return true;
    if (occupied.some((c) => abs(c.x - x) < c.a + a + 19 && abs(c.y - y) < c.b + b + 16)) return true;
    for (let j = round((y - b - 17) / 5); j <= round((y + b + 17) / 5); j++)
      for (let i = round((x - a - 17) / 5); i <= round((x + a + 17) / 5); i++)
        if (cells.has(i + 8192 * j)) return true;
    return false;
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
    const size = dims[k],
      a = size.width * 0.5,
      b = size.height * 0.5;
    const pins = [
      [max(a + 18, (L + R) * 0.5 - 37), B + b + 36],
      [min(w - a - 18, (L + R) * 0.5 + 25), B + b + 41],
      [(L + R) * 0.5, T - b - 37],
      [max(a + 17, L + 0.14 * (R - L)), B + b + 37],
    ];
    let [aimX, aimY] = pins[n];
    if (n === 3) {
      aimX = w * 0.16;
      aimY = h * 0.83;
    }
    if (n === 2) {
      aimX = w * 0.5;
      aimY = max(b + 15, aimY);
    }
    let x,
      y,
      best = Infinity;
    for (let i = 0; i < 32; i++) {
      const radius = i * 10,
        N = i ? 24 : 1;
      let found = false;
      for (let j = 0; j < N; j++) {
        const px = round(aimX + radius * Math.cos((j * 2 * Math.PI) / N)),
          py = round(aimY + radius * Math.sin((j * 2 * Math.PI) / N));
        if (costs(px, py, a, b)) continue;
        const score = hypot(px - aimX, py - aimY) + 0.08 * hypot((L + R) * 0.5 - px, (T + B) * 0.5 - py);
        if (score < best) {
          best = score;
          x = px;
          y = py;
          found = true;
        }
      }
      if (found) break;
    }
    if (!Number.isFinite(x)) return null;
    occupied.push({ x, y, a, b });
    let point,
      dist = Infinity;
    for (const q of cloud) {
      const dx = q[0] - x,
        dy = q[1] - y,
        d = hypot(dx, dy);
      if (d < dist) {
        dist = d;
        point = q;
      }
    }
    const dx = point[0] - x,
      dy = point[1] - y;
    const fraction = min(a / max(0.01, abs(dx)), b / max(0.01, abs(dy)));
    spots[k] = {
      x,
      y,
      from: [x + dx * fraction, y + dy * fraction],
      to: [point[0] - (7 * dx) / dist, point[1] - (7 * dy) / dist],
    };
  }
  return spots;
}
