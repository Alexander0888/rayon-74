import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape } from './surface.js';

const { cos, sin, PI } = Math;

// Dimensions include the flange. The 500 g tray sits lengthwise.
export const trays = {
  kraft: { w: 0.167, d: 0.139, h: 0.056, rise: 0.027, corner: 0.008 },
  veneer: { w: 0.169, d: 0.142, h: 0.055, rise: 0.03, corner: 0.025 },
  green: { w: 0.112, d: 0.263, h: 0.055, rise: 0.025, corner: 0.031 },
  dry: { w: 0.139, d: 0.101, h: 0.044, rise: 0.007, corner: 0.018 },
};

// Return a point on a rounded rectangle. Each quarter consists of the
// straight face and its following bend, starting at the front left.
function wall({ w, d, corner }, side, u, inset = 0) {
  const r = corner - inset * 0.3;
  const x = (side % 2 ? d : w) * 0.5 - r - inset;
  const z = (side % 2 ? w : d) * 0.5 - r - inset;
  const a = Math.max(0, u * 4 - 3) * PI * 0.5;
  const l = x * (Math.min(1, u / 0.75) * 2 - 1) + r * sin(a),
    f = z + r * cos(a);
  if (side === 0) return [l, f];
  if (side === 1) return [f, -l];
  if (side === 2) return [-l, -f];
  return [-f, l];
}

function trayBody(key) {
  const spec = trays[key],
    { h, w, d } = spec;
  const kraft = key === 'kraft',
    green = key === 'green';
  const tile = green ? null : kraft ? 14 : 13;
  const taper = green ? 0.0075 : 0.005;
  return shape(key, (add, far) => {
    add(tile, far ? 32 : 96, 1, (u, v) => {
      const side = Math.min(3, Math.floor(u * 4));
      const [x, z] = wall(spec, side, u * 4 - side, taper);
      return [x * (1 - v), 0, z * (1 - v), 0.5 + (x * (1 - v)) / w, 0.5 + (z * (1 - v)) / d, 0.355];
    });
    for (let side = 0; side < 4; side++) {
      const n = far ? 8 : 24;
      function face(start, end, from, to, offset, columns, ribbed = false) {
        add(tile, columns, ribbed && !far ? 4 : 1, (u, v) => {
          const k = from + v * (to - from);
          const fold = ribbed ? 0.00156 * sin(v * PI) * cos((u * tau * columns) / 2) : 0;
          const [x, z] = wall(spec, side, start + u * (end - start), (1 - k) * taper + offset + fold);
          return [x, k * h, z, u, 1 - v, 0.62 + 0.43 * k];
        });
      }
      if (green || kraft) {
        const ribs = green && !far;
        face(0, 1, 0, 1, 0, ribs ? (side % 2 ? 64 : 40) : n, ribs);
      } else {
        // Three bent bands of thin poplar, with gaps between the slats
        // and daylight underneath the rounded corners.
        const strips = side % 2 ? 2 : 3;
        for (let i = 0; i < strips; i++) {
          const span = 0.75 / strips;
          face(i * span + 0.015, (i + 1) * span - 0.015, 0, 0.83, 0, 2);
        }
        face(0, 1, 0.74, 1, -0.001, n);
        face(0, 1, 0.711, 0.764, -0.0005, n);
      }
      const rim = green ? 0.003 : 0.0018;
      add(tile, n, 1, (u, v) => {
        const [x, z] = wall(spec, side, u, (v - 0.5) * 2 * rim);
        return [x, h, z, u, v, 1.13];
      });
      if (!far) face(0, 1, 0.929, 1, -rim, n);
    }
  });
}

const carton = shape(
  'Champignons Suisses',
  (add) => {
    for (let side = 0; side < 4; side++) {
      add(side % 2 ? 18 : 17, 2, 1, (u, v) => {
        const [x, z] = wall(trays.kraft, side, u * 0.75, 0.005 * (1 - v) - 0.00045);
        return [x, v * trays.kraft.h, z, u, 1 - v, 0.78 + 0.22 * v];
      });
    }
  },
  5,
);

// Form the lid and the adhesive label on the same curved surface.
// The rim pulls the sheet down on all sides, gathering excess at the corners.
function lid({ w, d, h, rise, corner }, u, v) {
  const x = 2 * u - 1,
    z = 2 * v - 1;
  const end = (x * z) ** 4;
  const r = corner * 0.26 * end;
  const tension = Math.pow(Math.max(0, (1 - x ** 6) * (1 - z ** 6)), 0.61);
  const pucker = sin(33 * x + 5 * z) * sin(21 * z - 4 * x) * (0.00053 + 0.0011 * end);
  const y = h + 0.001 + rise * tension + pucker;
  return [x * (w * 0.5 - r), y, z * (d * 0.5 - r)];
}

// Test the tilted cap and stem in tray coordinates. Keep the whole fruit
// under the taut film (and its sticker), including the lower corners.
export function settle(geometry, position, scale, rotation, { w, d, h, rise, corner }) {
  const points = geometry.attributes.position;
  const transform = new THREE.Matrix4().compose(new THREE.Vector3(), rotation, new THREE.Vector3(...scale));
  const p = new THREE.Vector3();
  // A lower course sits farther inside the tray's flared, fluted wall.
  const inset = w < 0.12 ? (position[1] < 0.035 ? 0.0104 : 0.0078) : 0.0067;
  const hx = w / 2 - inset,
    hz = d / 2 - inset;
  let [x, , z] = position;
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i).applyMatrix4(transform);
    const dx = Math.max(0, Math.abs(p.x + x) - hx + corner);
    const dz = Math.max(0, Math.abs(p.z + z) - hz + corner);
    if (dx * dx + dz * dz <= corner * corner) continue;
    const move = 1 - corner / Math.hypot(dx, dz);
    x -= Math.sign(p.x + x) * dx * move;
    z -= Math.sign(p.z + z) * dz * move;
  }
  position[0] = x;
  position[2] = z;
  let floor = 0;
  let top = position[1];
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i).applyMatrix4(transform);
    const u = (2 * (p.x + x)) / w,
      v = (2 * (p.z + z)) / d;
    const edge = Math.max(0, (1 - u ** 6) * (1 - v ** 6));
    const ceiling = h + rise * edge ** 0.61 - corner * 0.37 * (u * v) ** 4;
    floor = Math.max(floor, 0.001 - p.y);
    top = Math.min(top, ceiling - 0.002 - p.y);
  }
  position[1] = Math.max(floor, top);
}

function sheet(spec) {
  return shape('Film', (add, far) => {
    const n = far ? 6 : 20;
    add(null, n, n, (u, v) => lid(spec, u, v), true);
    for (let side = 0; side < 4; side++) {
      add(null, n, far ? 1 : 4, (u, v) => {
        const [x, y, z] = lid(
          spec,
          ...[
            [u, 1],
            [1, 1 - u],
            [1 - u, 0],
            [0, u],
          ][side],
        );
        const flare = (2 * u - 1) ** 6 * sin(v * PI);
        const wrap = 1.013 - 0.085 * (1 - v) + 0.073 * flare;
        return [x * wrap, y * v, z * wrap, u, v];
      });
    }
    if (!far)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          add(
            null,
            8,
            5,
            (u, v) => {
              const s = (u - 0.5) * (1 - v);
              return [
                a * (spec.w * 0.5 - 0.007 + v * 0.017),
                spec.h - 0.012 + 0.019 * s + 0.005 * sin(u * 17 + v),
                b * (spec.d * 0.5 - 0.012 + s * 0.024 + v * 0.016),
                0.91 + 0.09 * u,
                0.96 * v,
              ];
            },
            a * b < 0,
          );
        }
  });
}

const labels = new Map();
function sticker(key, index, variant) {
  const id = index * 3 + variant;
  if (!labels.has(id)) {
    const spec = trays[key],
      dry = key === 'dry';
    const turn = (dry ? -0.5 * PI : 0) + [-0.18, 0.046, 0.156][variant];
    const w = dry ? 0.066 : 0.085,
      d = dry ? 0.046 : 0.067;
    labels.set(
      id,
      shape(
        'Étiquette ' + index,
        (add, far) => {
          add(
            index,
            far ? 2 : 8,
            far ? 2 : 8,
            (u, v) => {
              const x = w * (u - 0.5),
                z = d * (v - 0.5);
              const s = 0.5 + ((variant - 1) * 0.009 + x * cos(turn) - z * sin(turn)) / spec.w;
              const t = 0.524 + (x * sin(turn) + z * cos(turn)) / spec.d;
              const [px, py, pz] = lid(spec, s, t);
              return [px, py + 0.0017, pz, u, v];
            },
            true,
          );
        },
        5,
      ),
    );
  }
  return labels.get(id);
}

const shells = {},
  films = {};
export function wrap(model, m, key, label, random) {
  const shell = (shells[key] ??= trayBody(key));
  const film = (films[key] ??= sheet(trays[key]));
  model.put(shell, key === 'green' ? m.green : m.paper, [0, 0, 0]);
  if (key === 'kraft') model.put(carton, m.print, [0, 0, 0]);
  model.put(film, m.film, [0, 0, 0]);
  if (label != null) model.put(sticker(key, label, Math.floor(random() * 3)), m.print, [0, 0, 0]);
}
