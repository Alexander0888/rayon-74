import * as THREE from 'three';
import { tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import { specimen } from './produce.js';
import { packets, decode } from './recipe.js';
import { fillPile } from './loose.js';
import rests from './rests.json' with { type: 'json' };
import harvest from './harvest.json' with { type: 'json' };

const { min, max, sin, cos, PI } = Math;

// Columns, rows, layers, approximate packed height, thread, artwork.
// The long white garlic sleeves run across the crate instead of down it.
export const netStock = {
  pdtBio: [2, 1, 2, 0.099, 0xdda94d, 9],
  jauneBio: [2, 2, 2, 0.085, 0xe9b870, 18],
  rougeBio: [2, 2, 2, 0.085, 0xf3c479, 18],
  filetOrange: [2, 1, 2, 0.098, 0xff7900, 10],
  ailBio: [2, 4, 3, 0.052, 0xfffaf4, 11],
  ailFilet: [2, 4, 3, 0.052, 0xf8f4e5, 12],
  echaloteBio: [3, 3, 2, 0.081, 0xe31919, 13],
  echalote: [3, 3, 2, 0.081, 0xed1e21, 14],
  sunions: [3, 3, 2, 0.083, 0xffa10c, 15],
  filetRouge: [5, 2, 2, 0.068, 0xb70e1c, 16],
  filetBlanc: [5, 2, 2, 0.068, 0xfffdf3, 17],
};

const cache = new Map();
const segments = 20, rows = 22;

// Look at the packed produce from different directions around the long
// axis. Each silhouette is a taut line stretched from clip to clip over the
// highest points. Intersect those lines to form the actual net, including
// the hollows between sleeves. The envelope is shared by all copies.
function envelope(type) {
  const [tile, , , , , , chain] = packets[type];
  const geometry = specimen(tile);

  const points = [], bounds = new THREE.Box3();
  const turn = new THREE.Euler(chain ? PI / 2 : 0, 0, 0);
  for (const pose of harvest[type]) {
    const { center, rotation, scale } = decode(pose);
    for (const { attributes: { position } } of [geometry, covered(geometry)]) {
      for (let i = 0; i < position.count; i++) {
        const point = new THREE.Vector3().fromBufferAttribute(position, i)
          .multiply(scale).applyQuaternion(rotation).add(center).applyEuler(turn);
        points.push(point);
        bounds.expandByPoint(point);
      }
    }
  }
  const origin = bounds.getCenter(new THREE.Vector3());
  const half = bounds.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const end = max(half.z + (chain ? 0.008 : 0.012), half.z / 0.873);
  for (const p of points) p.sub(origin);
  const planes = Array.from({ length: segments }, (_, k) => {
    const a = tau * k / segments, x = sin(a), y = cos(a);
    const levels = new Float32Array(rows + 1);
    levels[0] = levels[rows] = 0.0032;
    for (const p of points) {
      const i = min(rows - 2, max(1, Math.floor((0.5 + p.z / (2 * end)) * rows)));
      const support = x * p.x + y * p.y + 0.0013;
      levels[i] = max(levels[i], support);
      levels[i + 1] = max(levels[i + 1], support);
    }
    // Upper convex chain in the (length, radial support) plane.
    const hull = [];
    for (let i = 0; i <= rows; i++) {
      while (hull.length >= 2) {
        const a = hull.at(-2), b = hull.at(-1);
        if ((levels[b] - levels[a]) * (i - b) > (levels[i] - levels[b]) * (b - a)) break;
        hull.pop();
      }
      hull.push(i);
    }
    for (let i = 1; i < hull.length; i++) {
      const a = hull[i - 1], b = hull[i];
      for (let j = a + 1; j < b; j++) levels[j] = levels[a] + (levels[b] - levels[a]) * ((j - a) / (b - a));
    }
    return { x, y, levels };
  });
  function radius(a, v) {
    const x = sin(a), y = cos(a);
    const t = v * rows, i = min(rows - 1, Math.floor(t));
    let r = Infinity;
    for (const p of planes) {
      const n = p.x * x + p.y * y;
      if (n <= 0) continue;
      const h = p.levels[i] + (p.levels[i + 1] - p.levels[i]) * (t - i);
      r = min(r, h / n);
    }
    return r;
  }
  return { origin, turn, end, surface: tension(points, radius, end, segments, rows) };
}

// The sampled curves are chords, so a fold or root can still poke through
// between samples. At a fixed depth, the two triangles in a quad form two
// straight spans. Resolve each point in the two neighbouring radial axes
// and tighten the bound for just those four corners, at both LODs.
function tension(points, radius, end, n, m) {
  const step = tau / n, stride = n * (m + 1);
  const ring = Array.from({ length: stride }, (_, k) => radius(k % n * step, Math.floor(k / n) / m));
  const expansion = new Float32Array(stride).fill(1);
  for (const p of points) {
    const u = (Math.atan2(p.x, p.y) + tau) / step;
    const v = (0.5 + p.z / (2 * end)) * m;
    const t = u % 1, f = v % 1;
    const i = Math.floor(u) % n, j = Math.floor(v) * n;
    const a = j + i, b = j + (i + 1) % n;
    const r = (Math.hypot(p.x, p.y) + 0.0005) / sin(step);
    const x = r * sin((1 - t) * step), y = r * sin(t * step);
    const scale = x * (1 - f) * ring[b] >= y * f * ring[a + n]
      ? (x + y * ring[a] / ring[b]) / ((1 - f) * ring[a] + f * ring[a + n])
      : (y + x * ring[b + n] / ring[a + n]) / ((1 - f) * ring[b] + f * ring[b + n]);
    if (scale > 1) for (const k of [a, b, a + n, b + n]) expansion[k] = max(expansion[k], scale);
  }
  for (let i = 0; i < ring.length; i++) ring[i] *= expansion[i];
  return (angle, v, extra = 0) => {
    const u = (angle + tau) / step, t = u % 1;
    const i = Math.floor(u) % n, j = min(m - 1, Math.floor(v * m)), f = v * m - j;
    const a = j * n + i, b = j * n + (i + 1) % n;
    const r = ((1 - t) * ring[a] + t * ring[b]) * (1 - f)
      + ((1 - t) * ring[a + n] + t * ring[b + n]) * f;
    return [sin(angle) * (r + extra), cos(angle) * (r + extra), end * (2 * v - 1)];
  };
}

function bundle(type) {
  if (cache.has(type)) return cache.get(type);
  const profile = envelope(type);
  const { origin, turn, end } = profile;
  const [, , , , , tag] = netStock[type];
  const sleeve = packets[type][6];
  const fine = (tag >= 15 && tag < 18) || sleeve;
  const stitches = fine ? 56 : type === 'filetOrange' ? 41 : 38;
  // Keep the tension and points of support identical at every distance.
  const net = shape('Filet • ' + type, (add) => {
    add(null, segments, rows, (u, v) =>
      [...profile.surface(tau * u, v), u * stitches, v * (fine ? 33 : 18)], true, true);
    for (const s of [-1, 1]) {
      add(null, 8, 2, (u, v) => {
        const a = tau * u;
        const r = 0.0032 + 0.0025 * v * (1 + 0.35 * sin(4 * a));
        return [r * sin(a), r * cos(a), s * (end + v * 0.004), u * 10, v];
      });
    }
  });
  const labels = [-2, -1, 1].map((column) => printBand(tag, profile, column, sleeve));
  const pack = { net, labels, turn, origin, end };
  cache.set(type, pack);
  return pack;
}

// Share the underlying net's folds, clipping the narrow ends of the band
// to one panel. The printed face stays outside the thread at every angle.
function printBand(tile, profile, column, sleeve) {
  return shape('Bandeau • ' + tile, (add) => {
    const wide = tile === 15 || sleeve;
    const from = 3, to = sleeve ? rows - 3 : rows - 5;
    const width = wide ? 5 : 3;
    const tex = (v) => tile === 18 ? 0.352 + 0.648 * v : v;
    function point(u, row, n) {
      const a = tau * (column + 0.5 + (u - 0.5) * n) / segments;
      return profile.surface(a, row / rows, 0.00048);
    }
    add(tile, width, to - from, (u, v) =>
      [...point(u, from + v * (to - from), width), u, tex(v)], true);
    add(tile, 1, from, (u, v) => [...point(u, from * v, 1), u, tex(0.014), 0.86], true);
    if (wide) add(tile, 1, rows - to, (u, v) =>
      [...point(u, to + (rows - to) * v, 1), u, tex(0.014), 0.86], true);
  }, 5);
}

export function fillNets(model, m, spec, random) {
  const { type, half } = spec;
  const [cols, count, layers, height, thread] = netStock[type];
  const pack = bundle(type);
  const sideways = type === 'ailBio' || type === 'ailFilet';
  const dx = 0.352 / cols, dz = (half ? 0.27 : 0.544) / count;
  for (let row = 0; row < count; row++) for (let col = 0; col < cols; col++) {
    const x = (col + 0.5 - cols / 2) * dx, z = (row + 0.5 - count / 2) * dz;

    for (let layer = 0; layer < layers; layer++) {
      const top = layer === layers - 1;
      const tag = pack.labels[Math.floor(random() * 3)];
      const yaw = (sideways ? PI / 2 : 0) + (random() - 0.5) * (sideways || cols === 5 ? 0.117 : 0.52);
      const tilt = (random() - 0.5) * (sideways ? 0.08 : 0.135);
      const roll = (random() - 0.5) * (cols === 5 ? 0.94 : 0.42);
      const extent = new THREE.Box3();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, roll, 'YXZ'));
      const p = new THREE.Vector3();
      for (const shape of top ? [pack.net, tag] : [pack.net]) {
        const attr = shape.attributes.position;
        for (let i = 0; i < attr.count; i++) extent.expandByPoint(p.fromBufferAttribute(attr, i).applyQuaternion(q));
      }
      const size = extent.getSize(p);
      const scale = [(dx - 0.002) / size.x, height * (0.93 + random() * 0.091) / size.y, (dz - 0.002) / size.z];
      const cx = (extent.max.x + extent.min.x) * 0.5, cz = (extent.max.z + extent.min.z) * 0.5;
      const index = (row * cols + col) * layers + layer;
      const y = rests[type][index] / 1e6;
      const unit = model.child([x - cx * scale[0], y, z - cz * scale[2]],
        undefined, scale).child([0, 0, 0], q);
      const inner = unit.child(pack.origin.clone().negate().toArray(), pack.turn.toArray());
      fillPile(inner, m, type, random, packets[type][0], !top);
      unit.put(pack.net, m.net, [0, 0, 0], undefined, undefined, thread);
      if (top) unit.put(tag, m.paper, [0, 0, 0]);
      for (const side of [-1, 1]) {
        unit.box(m.pin, [0, 0, side * pack.end], [0.0072, 0.0073, 0.0032]);
      }
    }
  }
}
