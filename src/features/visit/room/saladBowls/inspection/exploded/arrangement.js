import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import { aboutY, deg, variation } from './inventory.js';
const { clamp, lerp, smoothstep: s } = MathUtils;
const { cos, sin, min, max, abs, PI } = Math;

// Author in a shallow, camera-facing plane with distinct depth for every
// ingredient. The basis is fixed in the bowl and never follows a drag.
const rotation = (x, y, z) => new Quaternion().setFromEuler(new Euler(x * deg, y * deg, z * deg, 'ZXY'));
const heights = [
  [0.56, 530],
  [0.67, 477],
  [0.83, 453],
  [1.08, 423],
  [1.32, 404],
  [1.56, 378],
  [1.87, 354],
  [2.38, 339],
  [3.4, 327],
];
function height(r) {
  if (r <= heights[0][0]) return 295 / r;
  for (let i = 1; i < heights.length; i++) {
    const [b, t] = heights[i],
      [a, f] = heights[i - 1];
    if (r <= b) return lerp(f, t, (r - a) / (b - a));
  }
  return heights.at(-1)[1];
}
export function composition(aspect) {
  const h = height(aspect) + 19 * s(aspect, 0.78, 1.59) + 23 * (1 - s(aspect, 0.7, 1.09)),
    w = aspect * h;
  const narrow = 1 - s(aspect, 0.69, 1.37),
    wide = s(aspect, 1.74, 2.86);
  const pitch = (lerp(7.6, 5.2, wide) - 3.7 * narrow) * deg;
  const basis = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -pitch);
  const distance = max(1130, 1.43 * w, 2.36 * h) + narrow * 344;
  const bottom = 58 + 0.061 * (h - 334) - 5 * wide - 15 * narrow;
  const mid = h * 0.5 - bottom;
  const top = h - bottom - 11;
  const axis = new Vector3(0, 22, 0);
  function point(x, v, z) {
    // Compensate perspective at the framing view. Targets are still 3D.
    const ratio = 1 - z / distance;
    return new Vector3(x * ratio, mid + (v - mid) * ratio, z).applyQuaternion(basis).add(axis);
  }
  return { aspect, h, w, pitch, basis, point, distance, top, mid, bottom, narrow, wide, focus: point(0, mid, 0) };
}

// Positions within each cluster have their own rhythm and depth. The
// broad side lobes are kept clear of the two centre eggs in projection.
const nuts = [
  [-31, 23, 28, 69, -17, -19],
  [31, 31, -11, 54, 20, 23],
  [7, -32, 7, 66, 19, 51],
  [-66, -17, -8, 42, 35, -24],
  [55, -17, 20, 31, -20, 74],
  [-12, 61, -8, 57, -36, 13],
];
const tomatoes = [
  [-51, 27, 6, 57, -18, -34],
  [12, 61, -14, 51, 24, 29],
  [34, -50, 14, 64, 17, 16],
  [1, 2, 46, 63, -17, -16],
  [-25, -58, -28, -51, -18, -22],
  [61, 7, -2, 49, -19, 21],
  [-73, -27, 25, -39, 26, 22],
];
const cheese = [
  [-50, 34, -14],
  [-5, 60, 7],
  [47, 44, -29],
  [69, -4, 28],
  [20, 2, 42],
  [-67, -25, 21],
  [-24, -55, -24],
  [27, -46, 7],
  [-27, -7, -32],
];
function chooseHeroes(food) {
  const pick = (family, rank) => {
    const [p] = food.ingredients[family].filter((a) => !a.lower && !a.fold).sort((a, b) => rank(b) - rank(a));
    p.featured = true;
  };
  if (food.type === 'rampon') {
    pick('lardon', (p) => (p.wet.length ? 500 + p.wet[0].radius * 30000 + p.size.length() : -1));
    pick('greens', (p) =>
      p.wet.length ? 500 + p.wet[0].radius * 35000 + p.center.z * 0.46 - Math.abs(p.center.x) * 0.26 : -1,
    );
  } else pick('greens', (p) => (p.kind === 'radicchio' ? p.size.length() + p.center.z * 0.16 : 0));
}
function turnBead(p, pose) {
  if (!p.wet.length) return pose;
  const normal = new Vector3(0, 1, 0).applyQuaternion(p.wet[0].mesh.quaternion).applyQuaternion(pose);
  const aim = new Vector3(-0.22, 0.395, 0.889).normalize();
  return pose.premultiply(new Quaternion().setFromUnitVectors(normal, aim));
}
function cluster(p, len, frame, food) {
  const { narrow, wide, top, w, point, basis } = frame;
  const { slot, seed, family } = p;
  const one = family === 'egg',
    nut = family === 'walnut',
    red = family === 'cherry',
    meat = family === 'lardon';
  const phone = 1 - s(frame.aspect, 0.69, 1.28);

  const expand = 1 + 0.49 * wide;
  const rnd = (k) => variation(seed, k) - 0.5;
  const tilt = rnd(8);
  let x, v, z, q, m;
  if (one) {
    const sign = slot === 0 ? -1 : 1;
    m = 1.685 - 0.067 * narrow + 0.048 * wide;
    x = sign * (46 - 3 * phone + 10 * wide);
    v = 198 + (frame.h - 380) * 0.212 - sign * 9;
    z = slot ? 94 : 120;
    q = rotation(slot ? 46 : 69, slot ? -24 : 19, slot ? -40 : 34);
  } else {
    const side = nut || red ? -1 : 1;
    const factor = 0.985 - 0.091 * narrow;
    const half = (red ? 86 : nut ? 76 : meat ? 88 : 80) * factor;
    const center = side * min(w * ((meat ? 0.41 : 0.414) - (food.variant === 1 ? 0.01 : 0)) - half * expand, 344);
    const depth = side < 0 ? -28 : -2;
    const shift = (side < 0 ? 0 : 0.303) * narrow;
    const vv =
      top - (meat ? 94 : nut ? 77 : red ? 78 : 89) * factor + 5 - shift * (frame.h - 366) - (side === 1 ? 3 : 0);
    let u, y, t;
    if (nut) {
      const a = nuts[slot];
      [u, y, t] = a;
      m = 2 * factor;
      const [, , , , invert, full, small] = p.seat;
      const [, , , pitch, yaw, roll] = food.quality ? full : small;
      // Unwind the placement embedded in the accepted walnut geometry.
      const inv = new Quaternion().setFromEuler(new Euler(pitch, yaw, roll + (invert ? PI : 0), 'YXZ')).invert();
      q = rotation(a[3] + tilt * 13, a[4], a[5] + rnd(3) * 24)
        .multiply(inv)
        .multiply(p.rot);
    } else if (red) {
      const i = slot + (len === 6 && slot >= 1 ? 1 : 0);
      const a = tomatoes[i];
      [u, y, t] = a;
      m = 1.68 * factor;
      q = rotation(a[3] + tilt * 8, a[4] + rnd(5) * 24, a[5]);
    } else if (meat) {
      // Use the original footprint and layer to comb the pile open.
      const c = p.center;
      u = (c.x - 32) * 2.06 + 25 * rnd(2);
      y = (c.y - 37.5) * 2.84 + 31 * rnd(4) - 0.297 * u;
      t = (c.z + 8) * 2.84 + 57 * rnd(1);
      if (p.wet.length) {
        t = 78 + 12 * rnd(2);
        y *= 0.65;
        u *= 0.65;
      }
      m = 1.718 * factor;
      q = rotation(54 + 44 * rnd(12), rnd(11) * 51, -54 + 130 * rnd(10));
      if (p.featured) {
        t = 118;
        u = -6;
        y = 2;
        q = turnBead(p, rotation(67, -6, 59));
        m = 1.94 * factor;
      }
    } else {
      [u, y, t] = cheese[slot];
      m = 1.865 * factor;
      q = p.rot.clone().premultiply(rotation(29 + 42 * rnd(2), 46 * rnd(7), 57 * rnd(4)));
    }
    x = center + (u + 3 * rnd(3)) * factor * expand + (meat ? 3 : 0);
    v = vv + (y + rnd(5) * 4) * factor;
    z = depth + t * factor;
  }
  p.goal = point(x, v, z);
  p.qGoal = q.premultiply(basis);
  p.enlarge = m;
}

// Lower outline of the floating toppings, in nominal screen millimetres.
// Each leaf is fitted under the lobes above *its own* interval. This
// preserves air around a bright cut without flattening the entire canopy.
function ceiling(food, frame) {
  const limits = new Float32Array(1024).fill(360);
  const inverse = frame.basis.clone().invert(),
    v = new Vector3();
  for (const p of food.solids) {
    const offset = p.goal.clone();
    offset.y -= 22;
    offset.applyQuaternion(inverse);
    const q = inverse.clone().multiply(p.qGoal);
    const attr = p.mesh.geometry.attributes.position;
    for (let j = 0; j < attr.count; j += max(1, Math.floor(attr.count / 460))) {
      v.fromBufferAttribute(attr, j)
        .sub(p.local)
        .multiplyScalar(p.enlarge * 1000)
        .applyQuaternion(q)
        .add(offset);
      const z = 1 - v.z / frame.distance;
      const x = Math.round(v.x / z) + 512,
        y = frame.mid + (v.y - frame.mid) / z;
      if (y < limits[x]) limits[x] = y;
    }
  }
  const rail = limits.slice();
  for (let i = 0; i < limits.length; i++) {
    for (let j = max(0, i - 14); j < min(i + 15, limits.length); j++) rail[i] = min(rail[i], limits[j] - 25.5);
  }
  return rail;
}

export function leafTargets(food, frame) {
  const rail = ceiling(food, frame);
  const { leaves } = food;
  const { w, narrow, wide, point, basis } = frame;
  const extent = Math.min(0.38 * w, 359);
  const green = food.type === 'rampon';
  // Small attached drops are a useful, repeatable focus point.
  const front = leaves.filter((p) => p.wet.length);
  for (const p of leaves) {
    const { center, seed, kind, lower } = p;
    const q = (k) => variation(seed, k) - 0.5;
    const violet = kind === 'radicchio';

    const u = clamp(Math.tanh(center.x * 0.0167) / 0.82, -1, 1);
    const hot = front.includes(p) && !lower;
    const bands = green ? [-0.91, -0.63, -0.21, 0.15, 0.54, 0.87] : [-0.92, -0.69, -0.34, -0.07, 0.27, 0.63, 0.87];
    const lobe = bands.reduce((nearest, v) => (abs(u - nearest) > abs(u - v) ? v : nearest));
    const edge = s(abs(u), 0.71, 0.96);
    const tail = q(15) > 0.325 && !lower;
    const weight = tail ? 0.18 : lower ? 0.94 : 0.753;
    const outer = clamp(lerp(u, lobe, weight) + q(2) * (tail ? 0.152 : 0.067), -1.03, 1.03);
    const area = extent - (green ? 34 : 21);
    const x = p.featured ? -0.255 * area : outer * area;
    const curl = sin(8 * outer + 1.1);
    const y = 109 - 31 * edge + curl * 25 + (center.y - 21) * 0.48 + (tail ? 81 : lower ? 20 : 35) * q(7);
    const frontEdge = 92 - 32 * s(abs(x), 38, 84) * (1 - s(abs(x), 95, 144));
    const z = p.featured
      ? 185
      : lower
        ? -45 + center.z * 0.62
        : clamp(
            center.z * 1.24 + (center.y - 21) * 1.364 + 30 * q(6) + (hot ? 14 : violet ? 38 : 0),
            -60,
            frontEdge,
          );
    p.qGoal = rotation((green ? 39 : 53) + 76 * q(3), 57 * q(5), q(4) * 62 + u * 45)
      .multiply(p.rot)
      .premultiply(basis);
    if (p.featured) {
      p.qGoal = green
        ? turnBead(p, p.qGoal.premultiply(basis.clone().invert())).premultiply(basis)
        : rotation(58, 7, -18).multiply(aboutY(0.65)).premultiply(basis);
    }
    p.enlarge = lower ? 0.998 : (green ? 1.45 : 1.6) - 0.065 * narrow + 0.05 * wide;
    // Keep the rim clear at centre, and let individual side leaves trail
    // away from it. Use the actual curled tips, not the size of the root.
    const part = new Vector3();
    const vertices = p.mesh.geometry.attributes.position;
    const ratio = 1 - z / frame.distance;
    const lowerBound =
      73 - 9 * narrow - (21 - 8 * narrow) * s(abs(x), 102, 149) + 6 * sin(0.059 * x) - 4 * cos(0.041 * x + 0.33);
    const cap = 144 + 30 * narrow + 39 * s(abs(x), 78, 132) + 8 * cos(x * 0.061);
    const reference = basis.clone().invert();
    function silhouette() {
      let lo = -Infinity,
        hi = Infinity;
      const orientation = reference.clone().multiply(p.qGoal);
      for (let j = 0; j < vertices.count; j += max(1, Math.floor(vertices.count / 380))) {
        part
          .fromBufferAttribute(vertices, j)
          .sub(p.local)
          .multiplyScalar(p.enlarge * 1000)
          .applyQuaternion(orientation);
        lo = max(lo, lowerBound - (part.y + (part.z * (lowerBound - frame.mid)) / frame.distance) / ratio);
        const jx = Math.round((x * ratio + part.x) / (ratio - part.z / frame.distance)) + 512;
        const upperBound = min(cap, rail[clamp(jx, 0, 1023)]);
        hi = min(hi, upperBound - (part.y + (part.z * (upperBound - frame.mid)) / frame.distance) / ratio);
      }
      return { lo, hi };
    }
    let range = silhouette();
    if (range.hi < range.lo) {
      const q0 = p.qGoal.clone();
      let best = q0;
      for (const roll of [-31, 36, 70, -71]) {
        p.qGoal = rotation(p.featured ? 0 : -12, 0, roll).multiply(q0);
        const next = silhouette();
        if (next.hi - next.lo > range.hi - range.lo) {
          range = next;
          best = p.qGoal;
        }
        if (range.hi >= range.lo) break;
      }
      p.qGoal = best;
    }
    if (range.lo > range.hi + 2) {
      p.enlarge *= max(0.86, 1 - 0.012 * (range.lo - range.hi));
      range = silhouette();
    }
    const slack = max(0, range.hi - range.lo);
    const v =
      min(range.lo, range.hi + 1) +
      slack * (0.5 + 0.491 * Math.tanh((y - (range.hi + range.lo) * 0.5) / max(7, slack * 0.324)));
    p.goal = point(x, v, z);
    // A trailing blade may be well beyond the bowl in plan. Keep its
    // real underside above the rim even there, with room for the flutter.
    const n = new Vector3(0, 1, 0).applyQuaternion(p.qGoal.clone().invert());
    let floor = Infinity;
    for (let j = 0; j < vertices.count; j++)
      floor = min(floor, part.fromBufferAttribute(vertices, j).sub(p.local).dot(n));
    p.goal.y = max(p.goal.y, 61 - floor * 1000 * p.enlarge);
  }
}
export function arrange(food, aspect) {
  const frame = composition(aspect);
  chooseHeroes(food);
  for (const p of food.solids) cluster(p, food.ingredients[p.family].length, frame, food);
  return frame;
}
