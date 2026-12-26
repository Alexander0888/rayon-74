import * as THREE from 'three';
import { Model } from '../../model.js';
import { atlasBatch } from '../fourM/surface.js';
import { bayWidth, bayX, run } from './layout.js';

// Profiles run from the point of support to the top of the closed package.
// Each knot is [height, diameter, print height, local shade]. A fresh strip
// at an edge keeps the foil, closure and sleeve normals independent.
const rim = -1, cap = -2;
const profiles = {
  pot: {
    body: [[0, 0.706, 0, 0.54], [0.027, 0.75, 0.018, 0.9], [0.083, 0.765, 0.078],
      [0.911, 0.926, 0.955], [0.949, 0.924, 1, 0.83]],
    seal: [[0.949, 0.924], [0.952, 0.991], [0.978, 1], [1, 0.978]],
  },
  latte: {
    body: [[0, 0.719, 0, 0.55], [0.04, 0.76, 0.03], [0.83, 0.933, 0.986], [0.859, 0.93, 1, 0.63]],
    seal: [[0.859, 0.93], [0.865, 1], [0.914, 1], [0.92, 0.96], [0.936, 0.952], [0.985, 0.945], [1, 0.904]],
  },
  bottle: {
    body: [[0, 0.881, 0, 0.55], [0.029, 0.977, 0.01], [0.079, 1, 0.065],
      [0.365, 0.993, 0.38], [0.56, 0.901, 0.596], [0.734, 0.932, 0.787],
      [0.813, 0.784, 0.892], [0.895, 0.548, 0.975], [0.928, 0.532, 1, 0.78]],
    seal: [[0.928, 0.532], [0.935, 0.631], [0.946, 0.631], [0.95, 0.603], [0.956, 0.628],
      [0.99, 0.628], [1, 0.591]],
  },
  milk: {
    body: [[0, 0.867, 0, 0.55], [0.031, 0.99, 0.025], [0.082, 1, 0.067],
      [0.625, 1, 0.83], [0.659, 0.996, 0.89], [0.737, 0.985, 0.945],
      [0.811, 0.845, 0.976], [0.892, 0.572, 0.992], [0.926, 0.484, 1]],
    seal: [[0.926, 0.484], [0.93, 0.57], [0.943, 0.57], [0.95, 0.54], [0.958, 0.565],
      [0.989, 0.565], [1, 0.538]],
  },
  jar: {
    body: [[0, 0.781, 0, 0.54], [0.044, 0.938, 0.042], [0.154, 1, 0.153],
      [0.517, 0.988, 0.548], [0.87, 0.807, 0.946], [0.935, 0.781, 1, 0.72]],
    seal: [[0.935, 0.781], [0.947, 0.89], [0.985, 0.89], [1, 0.847]],
  },
  can: {
    body: [[0, 0.854, 0, 0.67], [0.046, 1, 0.025], [0.91, 1, 0.975], [0.966, 0.86, 1]],
    seal: [[0.966, 0.86], [0.973, 0.93], [1, 0.93]],
  },
  pack: {
    corner: 0.038,
    body: [[0, 0.976, 0, 0.63], [0.026, 1, 0.03], [0.969, 1, 0.968], [1, 0.976, 1]],
  },
  tub: {
    corner: 0.295,
    body: [[0, 0.851, 0, 0.58], [0.055, 0.883, 0.03], [0.875, 0.956, 1]],
    seal: [[0.875, 0.956], [0.886, 1], [0.955, 1], [1, 0.974]],
  },
  carton: {
    corner: 0.058,
    body: [[0, 0.963, 0, 0.54], [0.024, 1, 0.019], [0.835, 1, 0.964], [0.861, 0.985, 1]],
    shoulder: [[0.861, 0.985], [0.903, 0.766]],
    seal: [[0.903, 0.445], [0.92, 0.52], [0.973, 0.52], [1, 0.47]],
  },
};

// Project the 1× label onto each half of the curved wall. On a carton,
// a separate patch per face keeps the type legible around the corner.
function contour(corner, fine) {
  const faces = [];
  for (let i = 0; i < (corner ? 4 : 2); i++) {
    const start = i * Math.PI / (corner ? 2 : 1);
    const n = corner ? (fine ? 5 : 1) : (fine ? 10 : 4);
    const points = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const angle = corner ? (n === 1 ? Math.PI / 4 : (1 - Math.min(k, n - k) / 2) * Math.PI / 4) :
        Math.abs(t - 0.5) * Math.PI;
      const inset = corner && fine ? corner : corner ? 0 : 1;
      const u = (t < 0.5 ? -1 : 1) * (1 - inset + inset * Math.sin(angle));
      const v = 1 - inset + inset * Math.cos(angle);
      points.push([(u * Math.cos(start) + v * Math.sin(start)) / 2,
        (v * Math.cos(start) - u * Math.sin(start)) / 2, 0.5 + 0.5 * u]);
    }
    faces.push(points);
  }
  return faces;
}

function container(kind, fine, profile = profiles[kind]) {
  const { corner, body, shoulder, seal } = profile;
  const outline = profile.outline ?? contour(corner, fine);
  const pos = [], uv = [], colors = [], indices = [];
  function vertex(x, y, z, u, v, light) {
    pos.push(x, y, z);
    uv.push(u, v);
    colors.push(light, light, light);
    return pos.length / 3 - 1;
  }
  function strip(path, ink, faces = outline) {
    const knots = fine ? path : simplified(path, path === body, kind);
    for (const face of faces) {
      for (const [j, [y, diameter, v, shade = 1]] of knots.entries()) {
        for (const [i, [x, z, u]] of face.entries()) {
          const lit = (0.63 + 0.37 * Math.abs(2 * z)) * shade;
          const d = vertex(x * diameter, y, z * diameter, ink ?? u, v ?? 0.5, lit);
          if (i && j) {
            const a = d - face.length - 1;
            indices.push(a, a + 1, d - 1, d - 1, a + 1, d);
          }
        }
      }
    }
  }
  function end([y, size], ink, bottom = false, faces = outline) {
    const edge = faces.flatMap((face) => face.slice(0, -1)).map(([x, z]) =>
      vertex(x * size, y, z * size, ink ?? x + 0.5, 0.5 - z, bottom ? 0.32 : 0.89));
    if (bottom) edge.reverse();
    for (let i = 2; i < edge.length; i++) indices.push(edge[0], edge[i - 1], edge[i]);
  }
  const lid = ['pot', 'pack', 'tub'].includes(kind) ? undefined : cap;
  const closure = kind === 'carton' ? contour(null, fine) : outline;
  strip(body);
  end(body[0], rim, true);
  if (shoulder) strip(shoulder, rim);
  if (kind === 'carton') end(shoulder.at(-1), rim);
  if (seal) strip(seal, lid ?? rim, closure);
  end((seal ?? body).at(-1), lid, false, closure);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.name = 'Crèmerie • ' + kind;
  return geometry;
}

// Retain the outermost ring even when dropping the small moulding details.
// A taper from the foot straight to the neck would narrow a distant bottle.
function simplified(path, body, kind) {
  const first = path[0], last = path.at(-1);
  const width = Math.max(...path.map(([, radius]) => radius));
  if (body && ['bottle', 'milk', 'jar', 'can'].includes(kind)) {
    const shoulder = path.at(-3);
    return [first, [shoulder[0], width, shoulder[2]], last];
  }
  if (body && width < 1) return [first, last];
  return [[first[0], width, first[2], first[3]], [last[0], width, last[2]]];
}

const forms = Object.fromEntries(Object.keys(profiles).map((kind) =>
  [kind, { front: container(kind, true), rear: container(kind, false) }]));

// In the next aisle, use closed six-sided sections. Drop the subpixel
// lip and cap ridges, keeping both the taper and the full footprint.
const hex = [-1, 1].map((s) => [
  [-s * 0.5, 0, 0], [-s * 0.28, s * 0.5, 0.22],
  [s * 0.28, s * 0.5, 0.78], [s * 0.5, 0, 1],
]);
const distantPot = container('pot', true, { outline: hex, body: [[0, 0.75, 0, 0.76], [1, 1, 1]] });
const distantDrink = container('bottle', true, {
  outline: hex, body: [[0, 1, 0, 0.8], [0.74, 1, 0.82], [1, 0.53, 1]],
});
function small(kind) {
  if (profiles[kind].corner) return forms.pack.rear;
  return kind === 'bottle' || kind === 'milk' ? distantDrink : distantPot;
}

const caps = {
  4: 0xab6732, 5: 0x1f4ea6, 6: 0x191819, 7: 0x841b1d, 8: 0x82ab18, 9: 0xa4dded, 10: 0x144193,
  11: 0x842029, 13: 0xba6621, 14: 0x57361f, 23: 0x562720, 31: 0x387cc8, 37: 0x2f2e32, 38: 0xc52829,
  39: 0xe51a34, 52: 0xffda48, 54: 0x292726, 59: 0xaca89f, 60: 0xaca89f, 63: 0x632727, 70: 0x234d9a,
  71: 0xbd0014, 72: 0x06865b, 121: 0xe1b352, 253: 0xc21d27, 254: 0x4a2d23, 255: 0xcf9432,
};

function batch(level, lanes, x0, material) {
  const model = new Model();
  const atlas = atlasBatch();
  for (const { x, y, z, h, w, d, kind, cell } of lanes) {
    const shape = level === 'distant' ? small(kind) : forms[kind][level];
    atlas.put(model, shape, material, cell, [x - x0, y - 1.08, z], [w, h, d], undefined, caps[cell] ?? 0xf6f1e8);
  }
  atlas.finish();
  return model.finish(level === 'front' ? 'Emballages détaillés' : 'Emballages', false);
}

export function fillDairy(root, lanes, material) {
  // Cull by cabinet, not by brand. Only the exposed layer and the glass
  // ends need fine geometry. Keep every stack in the same place at distance.
  for (let index = 0; index < 3; index++) {
    const x0 = run * (index - 1);
    const front = [], rear = [];
    for (const lane of lanes) {
      if (Math.floor(lane.bay / 3) !== index) continue;
      const { x, y, z, h, pitch, length, layers } = lane;
      const end = Math.abs(x) > bayX(8) + bayWidth / 2 - 0.18;
      for (let i = 0; i < length; i++) {
        for (let k = 0; k < layers; k++) {
          const target = !i || end ? front : rear;
          target.push({ ...lane, y: y + h * k, z: z - pitch * i });
        }
      }
    }
    const detail = new THREE.LOD();
    detail.position.set(x0, 1.08, 0);
    const display = new THREE.Group();
    display.add(batch('front', front, x0, material), batch('rear', rear, x0, material));
    const simple = batch('distant', [...front, ...rear], x0, material);
    simple.visible = false;
    detail.addLevel(display, 0);
    detail.addLevel(simple, 4.85, 0.05);
    root.add(detail);
  }
}
