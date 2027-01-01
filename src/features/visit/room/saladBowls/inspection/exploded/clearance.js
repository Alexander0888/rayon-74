import { Vector3, MathUtils } from 'three';
const { min, max, hypot, abs, sqrt } = Math;
const { lerp, smoothstep: s, smootherstep: e } = MathUtils;
const up = new Vector3(0, 1, 0);
export const release = 0.378;
const nodes = 42;
const cushion = 3.6;

// A support may carry several other pieces. Topological order is taken
// from the actual records, augmented by the free edges of neighbouring cuts.
function stack(entries) {
  const order = [];
  const visited = new Set();
  const visit = (p) => {
    if (visited.has(p) || p.family === 'greens') return;
    visited.add(p);
    p.on.forEach(visit);
    order.push(p);
  };
  entries.forEach(visit);
  for (const [index, p] of order.entries()) {
    let rise = max(34, 57 - p.lo);
    for (const q of p.on) if (q.family !== 'greens') rise = max(rise, q.rise + 4, q.hi + q.rise + 1.6 - p.lo);
    const near = order
      .slice(0, index)
      .filter((q) => hypot(p.center.x - q.center.x, p.center.z - q.center.z) < p.r + q.r + cushion);
    // Fit horizontal envelopes into non-overlapping altitude bands.
    near.sort((a, b) => a.lo + a.rise - b.lo - b.rise);
    for (const q of near) {
      if (p.hi + rise + 1.3 < q.lo + q.rise) break;
      if (p.lo + rise < q.hi + q.rise + 1.3) rise = q.hi + q.rise + 1.3 - p.lo;
    }
    p.rise = rise;
    p.gate = p.center.clone().addScaledVector(up, rise);
    p.delay = 0.057 * (1 - s(rise, 31, 159));
    p.weight = p.family === 'egg' ? 0.26 : p.family === 'lardon' ? 1 : 0.63;
  }
}

// Lateral travel starts only after the last bottom cleared the rolled lip.
// Whenever heights overlap, preserve a separating plane throughout this
// straight part. On leaving the bands every piece owns a full bounding ball.
function openGate(list) {
  const rules = [];
  for (const p of list) {
    const { x, z } = p.center;
    const ramp = p.family === 'egg';
    p.gate.x = x * (ramp ? 0.74 : 1.37) + (ramp ? 0.66 : 0.46) * p.goal.x;
    p.gate.z = z * 1.16 + 0.54 * p.goal.z + (ramp ? 26 : 0);
    for (const q of list) {
      if (p.id <= q.id) continue;
      const space = p.r + q.r + cushion + 2;
      const dy = p.gate.y - q.gate.y;
      const across = p.lo + p.rise < q.hi + q.rise + 0.8 && q.lo + q.rise < p.hi + p.rise + 0.8;
      if (!across && abs(dy) > space) continue;
      const dx = x - q.center.x,
        dz = z - q.center.z,
        n = hypot(dx, dz);
      rules.push({
        p,
        q,
        across,
        dx: dx / n,
        dz: dz / n,
        space: across ? space : sqrt(max(0, space * space - dy * dy)),
      });
    }
  }
  for (let k = 0; k < 96; k++) {
    let worst = 0;
    for (const { p, q, across, dx, dz, space } of rules) {
      const a = p.gate,
        b = q.gate;
      let ux = a.x - b.x,
        uz = a.z - b.z;
      const d = across ? ux * dx + uz * dz : hypot(ux, uz);
      if (d >= space) continue;
      if (across || d < 1e-8) {
        ux = dx;
        uz = dz;
      } else {
        ux /= d;
        uz /= d;
      }
      worst = max(worst, space - d);
      const amount = (space - d) / (p.weight + q.weight);
      a.x += amount * ux * p.weight;
      a.z += amount * uz * p.weight;
      b.x -= amount * ux * q.weight;
      b.z -= amount * uz * q.weight;
    }
    if (worst < 0.0005) break;
  }
}

const push = new Vector3();
function separate(list, frame, limit) {
  for (let k = 0; k < limit; k++) {
    let worst = 0;
    for (let i = 1; i < list.length; i++) {
      const p = list[i],
        a = p.path[frame];
      for (let j = 0; j < i; j++) {
        const q = list[j],
          b = q.path[frame];
        const required = p.rad[frame] + q.rad[frame] + cushion;
        if (abs(a.x - b.x) > required || abs(a.y - b.y) > required) continue;
        const d = a.distanceToSquared(b);
        if (d >= required * required) continue;
        const overlap = required - sqrt(d);
        worst = max(worst, overlap);
        push.subVectors(a, b).multiplyScalar(overlap / (max(0.00001, sqrt(d)) * (p.weight + q.weight)));
        a.addScaledVector(push, p.weight);
        b.addScaledVector(push, -q.weight);
      }
    }
    if (worst < 0.001) break;
  }
}
export function swell(p, u) {
  return 1 + (p.enlarge - 1) * e(u, 0.008, 0.806 + p.delay * 1.15);
}
const arch = (p) => (p.family === 'egg' ? 15 : p.family === 'lardon' ? 11 : 21);
export const carry = (t) => 78 * s(t, 0.076, 0.64);

export function routes(list) {
  stack(list);
  openGate(list);
  for (const p of list) {
    p.path = Array.from({ length: nodes + 1 }, () => new Vector3());
    p.rad = Float64Array.from(p.path, (_, i) => p.r * swell(p, i / nodes));
    p.path[nodes].copy(p.goal);
  }
  separate(list, nodes, 96);
  for (const p of list) {
    const finish = p.path[nodes];
    for (let i = 0; i < nodes; i++) {
      const t = i / nodes,
        u = s(t, 0.016 + p.delay * 0.8, 0.964 + 0.45 * p.delay);
      const drift = carry(lerp(release, 1, t));
      const a = p.path[i].copy(p.gate);
      a.y += drift;
      a.lerp(finish, u);
      a.y += Math.sin(u * Math.PI) * arch(p);
      a.x += Math.sin(u * Math.PI) * Math.sin(p.offset) * 8;
      a.z += Math.sin(u * Math.PI) * Math.cos(p.offset) * 10;
    }
  }
  // Smooth neighbouring knots between projections to avoid contact chatter.
  const avg = new Vector3();
  for (let pass = 0; pass < 16; pass++) {
    for (let i = 1; i < nodes; i++) {
      for (const p of list)
        if (pass) {
          const a = p.path;
          avg.addVectors(a[i - 1], a[i + 1]).multiplyScalar(0.5);
          a[i].lerp(avg, pass < 12 ? 0.57 : 0.23);
        }
      separate(list, i, pass === 15 ? 36 : 5);
    }
  }
  for (const p of list) p.goal.copy(p.path[nodes]);
}

export function glide(p, t, out) {
  if (t <= release) {
    const shift = e(t, 0.206, release),
      dy = p.rise * s(t, p.delay, 0.206);
    out.lerpVectors(p.center, p.gate, shift);
    out.y = p.center.y + dy + carry(t);
  } else {
    const a = p.path,
      k = (nodes * (t - release)) / (1 - release);
    const i = min(nodes - 1, Math.floor(k)),
      f = k - i;
    const h = f * f,
      g = h * f;
    out
      .copy(a[max(0, i - 1)])
      .multiplyScalar(-0.5 * f + h - 0.5 * g)
      .addScaledVector(a[i], 1 - 2.5 * h + 1.5 * g)
      .addScaledVector(a[i + 1], 0.5 * f + 2 * h - 1.5 * g)
      .addScaledVector(a[min(nodes, i + 2)], -0.5 * h + 0.5 * g);
  }
  return out;
}
