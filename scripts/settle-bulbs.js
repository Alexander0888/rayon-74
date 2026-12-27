// Run offline after changing a skin profile. The tour only reads poses,
// it never has to settle a pile while the visitor waits.
import * as THREE from 'three';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { randomSource } from '../src/features/visit/model.js';
import { positions } from '../src/features/visit/room/bulbes/layout.js';
import { specimen } from '../src/features/visit/room/bulbes/produce.js';
import { decode, looseSkins, packets } from '../src/features/visit/room/bulbes/recipe.js';
import { sheetHeight, tray } from '../src/features/visit/room/bulbes/tray.js';
import { isLooseOnion, onion } from '../src/features/visit/room/bulbes/onions.js';

const file = new URL('../src/features/visit/room/bulbes/harvest.json', import.meta.url);
const rests = new URL('../src/features/visit/room/bulbes/rests.json', import.meta.url);
const { abs, ceil, floor, min, max, round } = Math;
const step = 0.003;
const stride = 128;
const offset = (x, z) => (z + 96) * stride + x + 64;
const base = 0.0265;

// The minimum height of a new triangle above a stationary one occurs
// at a vertex of their projected intersection: an original vertex or a
// crossing between edges. Coordinates here are in the local crate frame.
function over(p, a, b, c) {
  const dx = p.x - a.x, dz = p.z - a.z;
  const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
  if (abs(area) < 1e-16) return null;
  const u = (dx * (c.z - a.z) - dz * (c.x - a.x)) / area;
  const v = (dz * (b.x - a.x) - dx * (b.z - a.z)) / area;
  return u >= -1e-9 && v >= -1e-9 && u + v <= 1.000000001
    ? a.y + u * (b.y - a.y) + v * (c.y - a.y) : null;
}

function contact(a, b, height) {
  for (let i = 0; i < 3; ++i) {
    const p = a[i], q = a[(i + 1) % 3];
    const up = over(p, b[0], b[1], b[2]), down = over(b[i], a[0], a[1], a[2]);
    if (up !== null) height = max(height, up - p.y);
    if (down !== null) height = max(height, b[i].y - down);
    const dx = q.x - p.x, dz = q.z - p.z;
    for (let j = 0; j < 3; ++j) {
      const r = b[j], s = b[(j + 1) % 3];
      const ex = s.x - r.x, ez = s.z - r.z;
      const det = dx * ez - dz * ex;
      if (abs(det) < 1e-16) continue;
      const u = ((r.x - p.x) * ez - (r.z - p.z) * ex) / det;
      const v = ((r.x - p.x) * dz - (r.z - p.z) * dx) / det;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) height = max(height, r.y - p.y + v * (s.y - r.y) - u * (q.y - p.y));
    }
  }
  return height;
}

function triangles(verts, faces, x, z) {
  const points = verts.map((p) => new THREE.Vector3(p.x + x, p.y, p.z + z));
  const result = [];
  for (let i = 0; i < faces.length; i += 3) {
    const v = [points[faces[i]], points[faces[i + 1]], points[faces[i + 2]]];
    const bounds = new THREE.Box3().setFromPoints(v);
    result.push({ v, bounds, points });
  }
  return result;
}

function supports() {
  const bins = new Map();
  const cell = (n) => floor(n / 0.008);
  function cells({ min, max }, use) {
    for (let j = cell(min.z); j <= cell(max.z); j++) {
      for (let i = cell(min.x); i <= cell(max.x); i++) use(j * 64 + i);
    }
  }
  return {
    drop(mesh) {
      let y = base - min(...mesh[0].points.map((p) => p.y));
      for (const a of mesh) {
        const lo = a.bounds.min, hi = a.bounds.max;
        cells(a.bounds, (key) => {
          const bin = bins.get(key);
          if (!bin || bin.top < lo.y + y) return;
          for (const b of bin.list) {
            const { min, max } = b.bounds;
            if (max.y < lo.y + y || max.x < lo.x || max.z < lo.z || min.x > hi.x || min.z > hi.z) continue;
            y = contact(a.v, b.v, y);
          }
        });
      }
      return y;
    },
    append(mesh, y) {
      for (const p of mesh[0].points) p.y += y;
      for (const tri of mesh) {
        tri.bounds.min.y += y;
        tri.bounds.max.y += y;
        cells(tri.bounds, (key) => {
          if (!bins.has(key)) bins.set(key, { top: 0, list: [] });
          const bin = bins.get(key);
          bin.top = max(bin.top, tri.bounds.max.y);
          bin.list.push(tri);
        });
      }
    },
  };
}

// A coarser, disposable grid is enough to choose promising pockets.
// Only the exact surfaces above decide the final support height.
function stamp(verts, faces) {
  const grid = new Map();
  for (let i = 0; i < faces.length; i += 3) {
    const a = verts[faces[i]], b = verts[faces[i + 1]], c = verts[faces[i + 2]];
    for (let x = ceil(min(a.x, b.x, c.x) / step); x <= floor(max(a.x, b.x, c.x) / step); x++) {
      for (let z = ceil(min(a.z, b.z, c.z) / step); z <= floor(max(a.z, b.z, c.z) / step); z++) {
        const y = over({ x: x * step, z: z * step }, a, b, c);
        if (y === null) continue;
        const k = x + stride * z;
        if (!grid.has(k)) grid.set(k, { k, bottom: y, top: y });
        const p = grid.get(k);
        p.bottom = min(p.bottom, y);
        p.top = max(p.top, y);
      }
    }
  }
  return [...grid.values()].sort((a, b) => a.bottom - b.bottom);
}

// Mean radius (m), length ratio, desired crown in metres.
const varieties = {
  racletteVrac: [0.025, 1.29, 0.195], chairFerme: [0.027, 1.35, 0.197],
  farineuse: [0.028, 1.31, 0.196], patateDouce: [0.037, 2.17, 0.218],
  oignonRouge: [0.03, 0.98, 0.203], oignonJaune: [0.029, 1.01, 0.196],
  ailSec: [0.027, 0.943, 0.188], ailFrais: [0.029, 1.01, 0.207],
};

function sizeAndAngles(tile, radius, length, random) {
  const r = radius * (0.83 + random() * 0.33);
  const dims = [r, r * length * (0.856 + 0.31 * random()), r * (0.891 + 0.16 * random())];
  const tilt = tile === 9 ? 0.83 + random() * 1.11 : tile < 4 ?
    1.57 + (random() - 0.5) * (tile === 3 ? 0.61 : 2) : Math.acos(2 * random() - 1);
  const yaw = tile === 3 ? (random() - 0.5) * 2 + Math.PI * round(random()) : random() * 6.28;
  return [...dims.map((n) => round(n * 1e5)), ...[tilt, yaw, 6.28 * random()].map((n) => round(n * 1e3))];
}

function settle(spec, saved) {
  const packet = packets[spec.id];
  const punnet = spec.id.startsWith('tray');
  const [tile, w, d, depth, radius, length, chain] = packet ?? [
    looseSkins[spec.type], 0.175, spec.half ? 0.136 : 0.272,
    varieties[spec.type][2], ...varieties[spec.type].slice(0, 2),
  ];
  const height = packet ? base + depth : depth;
  const random = randomSource(72201 + 983 * (packet ? spec.seed : positions.indexOf(spec)));
  const pile = [], surface = supports(), grid = new Float64Array(stride * 192).fill(base);
  let misses = 0;
  const attempts = punnet ? 72 : packet ? 32 : 14;
  const gapBonus = punnet ? 0.046 : 0;
  while (saved ? pile.length < saved.length : chain ? pile.length < chain : misses < attempts) {
    const shape = isLooseOnion(spec.type) ? onion(spec.type, pile.length) : specimen(tile);
    const faces = shape.index.array, pos = shape.attributes.position;
    const pose = saved ? saved[pile.length] : sizeAndAngles(tile, radius, length, random);
    const { scale, rotation } = decode(pose);
    const verts = Array.from({ length: pos.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(pos, i).multiply(scale).applyQuaternion(rotation));
    const bounds = new THREE.Box3().setFromPoints(verts);
    const lo = bounds.min, hi = bounds.max;
    function underFilm(i, j, y) {
      if (!punnet || y + hi.y < base + tray.rim - 0.001) return true;
      return verts.every((p) => y + p.y + 0.001 <= base +
        sheetHeight(0.5 + (p.x + i * step) / tray.width, 0.5 + (p.z + j * step) / tray.depth));
    }
    let [, , , , , , x, z] = pose, pixels;
    if (chain && !saved) {
      // Thread a single sleeve along its axis. It lies flat in the crate.
      x = round(random() * 2 - 1);
      z = round(random() * 2 - 1);
    } else if (!saved) {
      pixels = stamp(verts, faces);
      const x0 = ceil((-w - lo.x) / step), x1 = floor((w - hi.x) / step);
      const z0 = ceil((-d - lo.z) / step), z1 = floor((d - hi.z) / step);
      if (x1 < x0 || z1 < z0) { misses++; continue; }
      let best = Infinity;
      function attempt(i, j) {
        if (i < x0 || i > x1 || j < z0 || j > z1) return;
        const key = offset(i, j);
        const edge = (i * step / w) ** 2 + (j * step / d) ** 2;
        // Seat the outside row first in the small cardboard trays.
        const bank = punnet ? -0.014 * edge : packet ? 0.002 * random()
          : 0.016 * edge - 0.012 * j * step / d;
        let y = base - lo.y, free = 0;
        for (const p of pixels) {
          const support = grid[key + p.k];
          y = max(y, support - p.bottom);
          if (punnet && support === base) free++;
          if (y + bank >= best + gapBonus) return;
        }
        // Prefer a pocket covering exposed cardboard over a taller stack.
        const score = y + bank - gapBonus * free / pixels.length;
        if (score >= best || !underFilm(i, j, y)) return;
        best = score;
        x = i;
        z = j;
      }
      for (let n = 0; n < (punnet ? 182 : 108); n++) {
        attempt(round(x0 + random() * (x1 - x0)), round(z0 + random() * (z1 - z0)));
      }
      if (!Number.isFinite(best)) { misses++; continue; }
      for (const n of [4, 2, 1]) for (let i = 0; i < 12; i++) {
        attempt(x + round(n * Math.cos(i * 2.4)), z + round(n * Math.sin(i * 2.4)));
      }
    }
    if (!chain && (x * step + lo.x < -w || x * step + hi.x > w || z * step + lo.z < -d || z * step + hi.z > d)) {
      throw new Error('Outside crate: ' + spec.id);
    }
    const mesh = triangles(verts, faces, x * step, z * step);
    const y = surface.drop(mesh);
    if (!underFilm(x, z, y)) {
      if (saved) throw new Error('Potato against the film: ' + spec.id);
      misses++;
      continue;
    }
    if (saved) {
      if (abs(pose[8] * 1e-6 - y) > 0.0000011) throw new Error('Contact lost: ' + spec.id + ' / ' + pile.length);
    } else {
      const cap = chain ? Infinity : packet ? height : height - 0.017 * ((x * step / w) ** 2 + (z * step / d) ** 2);
      if (y + hi.y > (tile === 9 ? min(0.231, cap + 0.019) : cap)) { misses++; continue; }
      misses = 0;
      pose.push(x, z, ceil(y * 1e6));
      const key = offset(x, z);
      for (const p of pixels ?? []) grid[key + p.k] = max(grid[key + p.k], y + p.top);
    }
    surface.append(mesh, pose[8] / 1e6);
    pile.push(pose);
  }
  return pile;
}

export function checkPiles(saved) {
  const crates = positions.filter((spec) => varieties[spec.type]);
  // Chosen for even coverage under the film and different arrangements at the corners.
  const trays = { trayA: 243, trayB: 106, trayC: 311 };
  for (const [i, id] of Object.keys(packets).entries()) crates.push({ id, seed: trays[id] ?? 121 + 13 * i });
  const harvest = {};
  for (const spec of crates) {
    if (saved && !saved[spec.id]?.length) throw new Error('Missing pile: ' + spec.id);
    harvest[spec.id] = settle(spec, saved?.[spec.id]);
  }
  return harvest;
}

// The sleeves, unlike the rectangular cartons, cannot be stacked by
// bounding box alone. Bake the contact of each individual pair of warped
// surfaces. The x/z positions and rotations stay procedural in the tour.
export async function checkStacks(check = true) {
  const { makeBulbCrate } = await import('../src/features/visit/room/bulbes/display.js');
  const { bulbMaterials } = await import('../src/features/visit/room/bulbes/materials.js');
  const { netStock } = await import('../src/features/visit/room/bulbes/nets.js');
  const stock = {
    textures: {}, material: (args) => new THREE.MeshStandardMaterial(args),
    paint: (color) => new THREE.MeshStandardMaterial({ color }),
  };
  const map = new THREE.Texture();
  const m = bulbMaterials(stock, { skins: map, slates: map, packs: map, onions: new THREE.Texture() });
  const result = {};
  for (const spec of positions) {
    const { type } = spec;
    const layers = netStock[type]?.[2] ?? (type === 'sacFamille' ? 1 : 2);
    if (!(type in netStock || type.startsWith('sac'))) continue;
    const crate = makeBulbCrate(spec, m);
    const heights = [];
    crate.traverseVisible((node) => {
      if (!node.geometry?.name.match(/^(Filet|Sac en papier) • /)) return;
      const pos = node.geometry.attributes.position;
      const mat = new THREE.Matrix4();
      let surface;
      for (let i = 0; i < node.count; i++) {
        if (i % layers === 0) surface = supports();
        node.getMatrixAt(i, mat);
        const placed = mat.elements[13];
        mat.elements[13] = 0;
        const verts = Array.from({ length: pos.count }, (_, k) =>
          new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(mat));
        const mesh = triangles(verts, node.geometry.index.array, 0, 0);
        const y = surface.drop(mesh);
        if (check && abs(placed - y) > 0.0000011) throw new Error('Package contact: ' + type + ' / ' + i);
        heights.push(ceil(y * 1e6));
        if ((i + 1) % layers) surface.append(mesh, heights[i] / 1e6);
      }
    });
    if (!heights.length) throw new Error('Missing packages: ' + type);
    result[type] = heights;
  }
  if (!check) writeFileSync(rests, JSON.stringify(result).replaceAll('],"', '],\n"') + '\n');
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const check = process.argv.includes('--check');
  const harvest = checkPiles(check ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
  if (!check) writeFileSync(file, JSON.stringify(harvest).replaceAll('],[', '],\n[') + '\n');
  console.log(Object.entries(harvest).map(([id, p]) => [id, p.length]));
  const stacks = await checkStacks(check);
  console.log(Object.values(harvest).flat().length, 'poses,', Object.values(stacks).flat().length, 'packages');
}
