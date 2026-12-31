import { randomSource } from '../../../model.js';

// Use exposed, unconstrained samples as roots. Every fleck belongs to
// the same geometry, rests inside the host surface, and inherits its pose.
export function crumbs(surface, item, quality) {
  const yieldCount = { egg: 124, walnut: 24, lardon: 32 }[item.kind];
  if (!yieldCount) return;
  const rnd = randomSource(item.seed + 443);
  const d = surface.data,
    n = d.length / 14;
  const yolk = item.kind === 'egg',
    nut = item.kind === 'walnut';
  let count = 0;
  for (let i = 0; i < yieldCount * 9 && count < yieldCount * (quality ? 1 : 0.34); i++) {
    const start = 14 * Math.floor(rnd() * n);
    if (d[start + 12] < 0.994 || d[start + 9] < 0.42 || d[start + 1] > 49.57) continue;
    if (yolk && (d[start + 8] < 6.94 || d[start + 11] > 0.98 || d[start + 11] < 0.745)) continue;
    if (nut && d[start + 4] < 0.176) continue;
    const r = (yolk ? 0.043 : nut ? 0.068 : 0.087) + rnd() ** 2 * (yolk ? 0.153 : nut ? 0.143 : 0.249);
    const ratio = 0.52 + 0.84 * rnd(),
      stain = rnd();
    surface.grid(6, 4, true, (point, u, v) => {
      const a = Math.PI * 2 * u,
        t = 0.014 + v * 3.114;
      const k = r * (0.793 + 0.322 * rnd()),
        b = k * Math.sin(t);
      for (let k = 0; k < 14; k++) point[k] = d[start + k];
      point[0] += b * Math.sin(a);
      point[1] -= k * Math.cos(t) * 0.81;
      point[2] += b * Math.cos(a) * ratio;
      point[10] = stain;
      if (!yolk && !nut) point[13] = stain * 0.96;
    });
    count++;
  }
}
