import { cutCherry } from './fresh/cherry.js';
import { slicedEgg } from './fresh/egg.js';
import { settleLeaves } from './fresh/canopy.js';
import { dressedPiece } from './fresh/recipe.js';
import { crumbs } from './crumbs.js';
import { lowLeaves } from './bedding.js';
import { addDrops } from './drops.js';
import * as T from 'three';
import { surface as kind } from '../foodGeometry.js';
import { insideRadius, lidClearance } from '../dimensions.js';
import { sampler, Surface } from './grid.js';
import { capturePattern } from './pattern.js';

const { sin, cos, abs, pow, exp, max, min, PI, sqrt } = Math;
const tau = PI * 2;
const smooth = T.MathUtils.smoothstep;
const up = new T.Vector3(0, 1, 0);

function limit(p) {
  p[1] = T.MathUtils.clamp(p[1], 8.41, 1000 * lidClearance() - 0.09);
  const r = Math.hypot(p[0], p[2]),
    maxR = 1000 * insideRadius(p[1] / 1000) - 0.34;
  if (r > maxR) {
    p[0] *= maxR / r;
    p[2] *= maxR / r;
  }
}

function displace(p, n, d) {
  p[0] += n.x * d;
  p[1] += n.y * d;
  p[2] += n.z * d;
}

function egg(surface, sample, patch, n, f, quality, origin) {
  // A soft outside edge and a porous centre with particles of different
  // sizes. The cut and the junction are surfaces of the same half.
  const rings = quality ? 3 : 2;
  surface.grid(48 * rings, 19 * (rings + 1), true, (p, u, v) => {
    sample(p, u, v);
    const a = tau * u,
      j = v * 19;
    const x = p[6],
      z = p[7];
    const edge = smooth(j, 13.06, 14.0);
    p[8] = kind.white + edge;
    if (j > 13) {
      const level = n.x * (p[0] - origin.x) + n.y * (p[1] - origin.y) + n.z * (p[2] - origin.z);
      displace(p, n, edge * (0.092 - level) * 0.91);
      const crumb = sin(32 * x + f * 0.1 + cos(26 * z)) * sin(28 * z + 1.8 * cos(22 * x));
      const cleft = exp(-pow(7 * sin(8 * z + 3 * x + sin(11 * x + f)), 2)) * (0.5 + 0.5 * sin(9 * x + f));
      const noise = 0.043 * sin(56 * x + 4 * z + f) + 0.055 * cos(45 * z - f + 5 * sin(a));
      displace(
        p,
        n,
        p[12] * edge * min(1, (19 - j) * 2) * (0.153 * crumb + noise - 0.283 * cleft + 0.049 * cos(17 * a)),
      );
      p[13] = cleft;
    } else if (j > 9) {
      displace(p, n, 0.014 * sin(105 * x + 69 * z + f) * sin(((j - 9) * PI) / 4) * p[12]);
    }
  });
}

function tomato(surface, juice, sample, patch, n, item, f, quality) {
  const rings = quality ? 3 : 2;
  const offset = f * 0.371;
  const face = (p, u, v, wet) => {
    sample(p, u, v);
    const j = v * 20,
      a = tau * u,
      r = Math.hypot(p[6], p[7]);
    const chamber = smooth(j, 12.22, 14.1) * (1 - smooth(j, 15.5, 18.42));
    const pulse = sin(a * 9 + offset + cos(r * 21)) + cos(17 * a + offset + r * 8);
    if (wet) {
      // A shallow meniscus above each seed, thinner next to the septum.
      const lobe = 1 - exp(-pow(5.2 * p[6], 2));
      const currents = sin(5 * a + offset + 4 * r) + 0.55 * sin(13 * a + offset - 5 * r);
      const film = (0.846 + 0.036 * pulse + 0.059 * currents) * chamber * (0.22 + 0.78 * lobe);
      displace(p, n, film * 0.612 * p[12] - 0.008);
      p[13] = chamber * lobe;
    } else if (j >= 9) {
      const cut = (0.049 * sin(21 * a + f) + 0.023 * sin(44 * a + f)) * smooth(r, 0.65, 0.94);
      const depth = (1.47 + 0.18 * pulse) * chamber * (item.cutUp ? 1 : 0.38);
      displace(p, n, (cut - depth) * p[12]);
      p[13] = chamber;
    }
    p[8] = j < 9.4 ? kind.tomato : kind.juice;
  };
  surface.grid(40 * rings, 20 * rings, true, (p, u, v) => face(p, u, v, false));
  juice.grid(40 * rings, 6 * rings, true, (p, u, v) => face(p, u, (12 + v * 6) / 20, true), false);
}

function solid(pattern, part, quality, fresh) {
  if (fresh && ['walnut', 'lardon'].includes(part.item.kind)) return dressedPiece(pattern, part);
  const { item, patches } = part;
  const f = item.seed % 193;
  const surface = new Surface(),
    juice = new Surface();
  if (fresh && item.kind === 'cherry' && item.cutUp) {
    cutCherry(surface, juice, sampler(pattern, patches[0]), item, quality);
    return { surface, juice };
  }
  const n = up.clone().applyEuler(new T.Euler(...item.rotation, 'YXZ'));
  const axis = new T.Vector3();
  const origin = new T.Vector3(...item.position).multiplyScalar(1000);
  for (const [i, patch] of patches.entries()) {
    const sample = sampler(pattern, patch);
    if (item.kind === 'egg') {
      if (fresh) slicedEgg(surface, sample, item, quality);
      else egg(surface, sample, patch, n, f, quality, origin);
      continue;
    }
    if (item.kind === 'cherry' && i === 0) {
      tomato(surface, juice, sample, patch, n, item, f, quality);
      continue;
    }
    const curd = item.kind === 'mozzarella',
      nut = item.kind === 'walnut',
      seed = item.kind === 'cherry';
    const detail = quality ? (curd ? 4 : 3) : 2;
    surface.grid(patch.cols * detail, patch.rows * detail, true, (p, u, v) => {
      sample(p, u, v);
      const a = u * tau,
        t = v * PI;
      const free = p[12] * Math.sin(t);
      if (seed) {
        // Keep each seed's anchor, azimuth and length. Vary its immersion.
        const depth = 0.166 + 0.99 * (0.5 + 0.5 * sin(i * 17.19 + f));
        const tilt = sin(2 * i + f * 0.3) * 0.37;
        const length = (1.04 - 0.18 * v) * (0.8 + 0.2 * sin(PI * v));
        const pitch = depth * length + tilt * cos(t) + 0.091 * sin(3 * a + 0.65) * sin(t);
        displace(p, n, -p[12] * max(0.066, pitch) * (item.cutUp ? 1 : 0.39));
        p[13] = depth;
        return;
      }
      axis.set(p[0], p[1], p[2]).sub(origin).normalize();
      if (curd) {
        const pinch = sin(4 * a + 1.7 * sin(3 * t + f) + 3.1 * t + f);
        const knots = exp(-pow(4 * sin(3 * a + 5 * t + f + 1.4 * sin(a * 2 + f)), 2)) * (0.21 + 0.79 * v);
        const thread = exp(-pow(5 * sin(19 * t + 2.4 * sin(2 * a + t) + f), 2));
        displace(p, axis, free * (0.167 * pinch - 0.39 * knots - 0.073 * thread + 0.065 * sin(11 * a + 4 * t)));
        p[13] = knots;
      } else if (nut) {
        const wrinkle = pow(0.5 + 0.5 * cos(7 * a + 3.55 * sin(t * 2.7 + (item.seed % 112) * 0.41) + 2.2 * t), 9);
        const vein = pow(0.5 + 0.5 * sin(17 * t + 3.8 * sin(2 * a + f) + a), 6);
        displace(p, axis, free * (0.095 - 0.37 * wrinkle - 0.3 * vein + 0.115 * sin(13 * a + 8 * t + f)));
        p[13] = min(1, wrinkle + 0.67 * vein);
      } else {
        const rough =
          0.193 * sin(a * 9 + cos(15 * t + f) * 4) + 0.147 * sin(23 * t + a * 4 + f) + 0.119 * cos(5 * a + 21 * t);
        displace(p, axis, free * (rough - 0.031));
        p[13] = smooth(p[4] / max(0.001, p[3]), 0.19, 0.54);
      }
    });
  }
  crumbs(surface, item, quality);
  return { surface, juice };
}

function vegetable(pattern, part, quality, blades) {
  let petiole;
  const { item, patches } = part;
  const f = item.seed % 349;
  const geometry = new Surface();
  const bottom = item.kind === 'fold' || item.position[1] < 0.028;
  for (const [k, patch] of patches.entries()) {
    const sample = sampler(pattern, patch);
    const stem = patch.wrap,
      lamb = item.kind === 'rosette',
      rib = item.kind === 'rib';
    const bridge =
      stem && k > 0 && lamb && !patches[k + 1]?.wrap && patches[k + 1] ? sampler(pattern, patches[k + 1]) : null;
    const joint = new Float64Array(14);
    const detail = bottom ? (quality ? 2 : 1) : quality ? 3 : 2;
    const rows = patch.rows * detail,
      cols = patch.cols * detail;
    const faceStart = geometry.indices.length;
    const start = geometry.grid(cols, rows, stem, (p, u, v) => {
      sample(p, u, v);
      if (stem && lamb) {
        // Furrow on the inside of the petiole. The stalk tapers into
        // the soft blade rather than ending in a straight hard cap.
        const angle = u * tau;
        const pulse = 0.056 * sin(5 * angle + v * 2 + f) - 0.24 * exp(-pow(4 * sin(angle + f), 2));
        p[1] += pulse * sin(PI * v);
        if (bridge && v > 0.29) {
          bridge(joint, 0.5, Math.acos(1 - 0.84 * v) / PI);
          const t = smooth(v, 0.29, 1) * 0.949;
          for (let dim = 0; dim < 3; dim++) p[dim] += t * (joint[dim] - p[dim]);
          p[1] -= 0.059 * t;
        }
        p[6] = u;
        p[7] = v;
        p[13] = 0.5 + 0.5 * sin(5 * angle + v * 2 + f);
      }
      if (!stem) {
        const a = u * 2 - 1,
          t = p[7];
        const wave = sin(t * 37 + f + 2.8 * a) + 0.41 * sin(t * 63 + 21 * a - f);
        const rim = pow(abs(a), 5);
        const vein = exp(-pow(18 * a, 2));
        const cut = pow(abs(v * 2 - 1), 4);
        if (item.kind === 'fold') {
          const factor = a * a + (2 * v - 1) ** 2;
          p[1] -= min(2, factor * 1.1);
          p[8] = kind.greens;
        } else {
          const spine = (rib ? 0.39 : 0.265) * vein * (1 - t * 0.64);
          const flex = lamb ? Math.sin(v * PI) : 1;
          const frill = lamb ? 0.38 : rib ? 0.15 : 0.49;
          p[1] +=
            flex *
            (frill * rim * wave + spine + 0.092 * sin(t * 31 + a * 11 + f) + 0.082 * cos(t * 9 - a * 31 + f));
          p[0] += flex * rim * wave * 0.155;
          if (!lamb) p[2] += 0.44 * cut * sin(23 * a + f);
          p[13] = rim;
        }
      }
      limit(p);
    });
    if (blades) {
      if (stem) petiole = { start, cols, rows };
      else blades.push({ geometry, start, cols, rows, faceStart, faceEnd: geometry.indices.length, petiole });
    }
    // The lamina is closed on its reverse, including every cut edge.
    if (!stem) geometry.blade(start, cols, rows, rib ? 0.62 : lamb ? 0.239 : 0.191);
  }
  return geometry;
}

function matFor(item) {
  const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...item.rotation, 'YXZ'));
  return m.setPosition(...item.position);
}

function partNode(group, part, geometry, material, coat, film, fresh = false) {
  const rest = matFor(part.item),
    inv = rest.clone().invert();
  const smoothing =
    { mozzarella: fresh ? 10 : 4, lardon: 2, walnut: 1, cherry: 2, rosette: 1 }[part.item.kind] || 0;
  const mesh = new T.Mesh(geometry.finish(inv, smoothing), material);
  // The contact mask preserves original planes at points of support.
  // Give pale cheese and the curved albumen a continuous shading normal
  // even on those planes. The knife edge stays sharp.
  if (fresh && ['mozzarella', 'egg'].includes(part.item.kind)) {
    const curd = part.item.kind === 'mozzarella';
    const { position, normal, form } = mesh.geometry.attributes;
    const p = new T.Vector3(),
      n = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      if (!curd && p.y >= -0.00031) continue;
      n.fromBufferAttribute(normal, i);
      const f = curd ? 0.25 + 0.26 * (1 - form.getZ(i)) : 0.57 * (1 - smooth(p.y, -0.0024, -0.00031));
      if (!curd) p.z *= 0.774;
      p.normalize();
      if (n.dot(p) > 0.27) {
        n.lerp(p, f).normalize();
        normal.setXYZ(i, n.x, n.y, n.z);
      }
    }
  }
  mesh.name = part.key;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(rest);
  if (coat?.data.length) {
    const gel = new T.Mesh(coat.finish(inv), film);
    gel.name = part.key + '/gel';
    gel.renderOrder = 1;
    mesh.add(gel);
  }
  group.node.add(mesh);
  const record = { key: part.key, item: part.item, mesh, rest, support: part.support };
  group.parts.push(record);
  return record;
}

// Yield between patches on a cold load. No work is done until a single real
// packaging ID is selected. The caller owns and cleans the partial tree.
export async function populateFood(piece, root, materials, { quality = true, fresh = false, checkpoint } = {}) {
  const pattern = capturePattern(piece, fresh);
  const { recipe } = pattern;
  const groups = {};
  const records = new Map();
  const groupFor = (name) => {
    if (!groups[name]) {
      const node = new T.Group();
      node.name = piece.id + '/' + name;
      root.add(node);
      groups[name] = { node, parts: [] };
    }
    return groups[name];
  };
  const count = recipe.items.length;
  const served = new Map();
  if (fresh) {
    const blades = [];
    for (const section of pattern.sections) {
      if (section.index < count) continue;
      served.set(section, vegetable(pattern, section, quality, blades));
      if (checkpoint) await checkpoint();
    }
    settleLeaves(blades);
  }
  for (const part of [...pattern.sections, ...pattern.supports]) {
    const { item, index } = part;
    const leaf = item.kind === 'fold' || index >= count;
    if (!leaf) {
      part.support = item.support >= 0 ? pattern.sections[item.support].key : piece.id + '/leaf-seat/' + index;
    }
    const group = groupFor(leaf ? 'greens' : item.kind);
    const { surface, juice } = leaf
      ? { surface: served.get(part) ?? vegetable(pattern, part, quality) }
      : solid(pattern, part, quality, fresh);
    const record = partNode(group, part, surface, materials.flesh, juice, materials.gel, fresh);
    records.set(part.key, record);
    if (checkpoint) await checkpoint();
  }
  for (const [i, { sheet, item }] of lowLeaves(recipe).entries()) {
    const key = piece.id + '/greens/lower/' + i;
    records.set(key, partNode(groupFor('greens'), { key, item }, sheet, materials.flesh));
  }
  root.updateMatrixWorld(true);
  const food = { recipe, groups, records };
  food.drops = materials.wet ? addDrops(food, materials.wet, fresh) : [];
  return food;
}
