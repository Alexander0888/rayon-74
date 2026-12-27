import * as THREE from 'three';
import { dew } from '../galaxy/landmarks.js';
import { surface } from './route.js';

const { smoothstep, clamp } = THREE.MathUtils;
const { abs, sin, cos, exp, PI } = Math;
const bell = x => exp(-x * x);

// Centres, semi-axes, raised wax lip and recessed core, all in mm.
// The pass lies between overlapping lenticels of different ages. There
// is no channel cut along the path, even at the lowest point.
const pores = [
  [1.57, -6.22, .164, .128, .027, .039],
  [2.27, -6.024, .084, .076, .014, .035],
  [2.105, -5.94, .045, .061, .008, .023],
  [1.928, -5.85, .092, .079, .016, .037],
  [1.32, -5.38, .515, .397, .072, .066],
  [2.586, -5.685, .398, .299, .054, .07],
  [2.614, -5.007, .428, .592, .084, .079],
  [1.471, -4.73, .291, .46, .087, .057],
  [2.034, -4.903, .044, .066, .012, .025],
  [2.296, -4.443, .215, .257, .077, .061],
  [1.397, -4.145, .297, .23, .052, .065],
  [1.696, -3.845, .085, .091, .015, .043],
  [2.173, -3.76, .124, .077, .028, .059],
];

function bands(start, ...ranges) {
  const values = [start];
  for (const [end, count] of ranges) {
    for (let i = 1; i <= count; i++) values.push(start + (end - start) * i / count);
    start = end;
  }
  return values;
}

// Three nested sampling densities, one closed peel. Share border
// indices with the parent lattice so even a grazing ray cannot see
// light between detail levels. No moving tiles or per-frame subdivision.
export function* growPeel(size, detailed = true) {
  const west = 40 * (-PI - dew.angle), south = -13.45 * dew.row;
  const columns = bands(west, [-4, 72], [5, 18], [west + PI * 80, 94]);
  const rows = bands(south, [-9, 60], [5, 28], [south + 13.45 * 15, 105]);
  const coast = { x: 72, y: 60, w: 18, h: 28, factor: 10 };
  coast.inset = { x: 104, y: 52, w: 32, h: 56, factor: 7 };
  coast.inset.inset = { x: 42, y: 63, w: 133, h: 252, factor: 2 };
  let length = columns.length * rows.length;
  for (let patch = detailed && coast; patch; patch = patch.inset) {
    length += (patch.w * patch.factor + 1) * (patch.h * patch.factor + 1);
  }
  const xyz = new Float32Array(length * 3), chart = new Float32Array(length * 4);
  const indices = new Uint32Array(length * 6);
  const light = new Uint8Array(length).fill(255);
  const normals = new Float32Array(length * 3);
  let k = 0, vertices = 0;

  function point(u, v) {
    const p = surface(u, v, size);
    let height = 0, stain = 0;
    if (u > -4 && u < 5 && v > -9 && v < 5) {
      const fade = Math.min(1, u + 4, 5 - u, v + 9, 5 - v);
      height = fade * (.0051 * sin(u * 6.14 + sin(v * 5.9)) * cos(v * 7.33 - u) +
        .0032 * cos(14.1 * u + 1.26 * sin(v * 11.)) + .0026 * sin(v * 22.31 + u * 14.8));
      if (u > 1.2 && u < 2.8 && v > -6.4 && v < -3.6) {
        const blend = smoothstep(Math.min(u - 1.2, 2.8 - u, v + 6.4, -3.6 - v), 0, .165);
        const grain = .54 * sin(76.8 * u + 1.4 * cos(39. * v)) * sin(v * 66.6 + u * 36.) +
          .33 * cos(91. * v + u * 6.) * sin(61.9 * u) + .13 * sin(155. * u - v * 102.);
        const x = u + .012 * sin(v * 23.7 + 1.54 * sin(u * 17.2)) + .0042 * grain;
        const y = v + .021 * sin(u * 16.7 + cos(26.3 * v)) - .0061 * grain;
        let relief = .0045 * grain + .0056 * sin(x * 52.61 - y * 17.3) * cos(23.6 * y);
        for (let j = 0; j < pores.length; j++) {
          const pore = pores[j];
          const dx = (x - pore[0]) / pore[2], dy = (y - pore[1]) / pore[3];
          if (abs(dx) > 1.64 || abs(dy) > 1.64) continue;
          const radius = Math.sqrt(dx * dx + dy * dy);
          const rim = bell((radius - 1) * (pore[2] > .2 ? 5.1 : 3.55));
          const wear = .91 + .21 * sin(8.03 * u + 15.2 * v + j) + .117 * grain;
          relief += pore[4] * rim * wear - pore[5] * bell(radius * 1.93);
          stain = Math.max(stain, 1 - smoothstep(radius, .25, 1.02));
        }
        height += relief * blend;
        stain *= blend;
      }
      // Outward normal of the local shoulder. Limit the actual displacement
      // to a tenth of a millimetre, including any overlapping wax formations.
      height = clamp(height, -.095, .1);
      const a = -.38 + .019 * u, b = .251 + .021 * v;
      p.x += height * a;
      p.y += height * b;
      p.z += height * Math.sqrt(1 - a * a - b * b);
    }
    p.toArray(xyz, vertices * 3);
    const offset = vertices * 4;
    chart[offset] = u;
    chart[offset + 1] = v;
    chart[offset + 2] = height;
    chart[offset + 3] = stain;
    return vertices++;
  }

  function addNormal(i, x, y, z) {
    normals[i] += x;
    normals[i + 1] += y;
    normals[i + 2] += z;
  }

  function triangle(a, b, c) {
    if (a === b || a === c || b === c) return;
    indices[k++] = a;
    indices[k++] = b;
    indices[k++] = c;
    // Accumulate area-weighted normals as each strip becomes available
    // instead of blocking a single frame on the complete high-res mesh.
    a *= 3;
    b *= 3;
    c *= 3;
    const ux = xyz[b] - xyz[a], uy = xyz[b + 1] - xyz[a + 1], uz = xyz[b + 2] - xyz[a + 2];
    const vx = xyz[c] - xyz[a], vy = xyz[c + 1] - xyz[a + 1], vz = xyz[c + 2] - xyz[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    addNormal(a, nx, ny, nz);
    addNormal(b, nx, ny, nz);
    addNormal(c, nx, ny, nz);
  }

  function* grid(xs, ys, inset, border) {
    const n = xs.length, m = ys.length;
    const ids = new Int32Array(n * m);
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const r = y * n + x;
      if ((r & 2047) === 2047) yield;
      const inside = inset && x > inset.x && x <= inset.x + inset.w &&
        y > inset.y && y <= inset.y + inset.h;
      if (inside && x < inset.x + inset.w && y < inset.y + inset.h) continue;
      ids[r] = border && (!x || !y || x === n - 1 || y === m - 1)
        ? border(x, y) : point(xs[x], ys[y]);
      if (!x || !y || inside) continue;
      triangle(ids[r - n - 1], ids[r - n], ids[r]);
      triangle(ids[r - n - 1], ids[r], ids[r - 1]);
    }
    if (!inset) return;
    const { x, y, w, h, factor } = inset;
    yield* grid(bands(xs[x], [xs[x + w], w * factor]), bands(ys[y], [ys[y + h], h * factor]),
      inset.inset, (i, j) => ids[(y + Math.round(j / factor)) * n + x + Math.round(i / factor)]);
  }

  yield* grid(columns, rows, detailed && coast);
  if (detailed) yield* grazingLight(chart, light, vertices);
  for (let i = 0; i < vertices; i++) {
    if ((i & 16383) === 16383) yield;
    const j = 3 * i;
    const length = Math.sqrt(normals[j] ** 2 + normals[j + 1] ** 2 + normals[j + 2] ** 2);
    if (!length) {
      // The duplicated UV corners of the two poles have zero face area.
      normals[j + 1] = Math.sign(xyz[j + 1]);
      continue;
    }
    const inv = 1 / length;
    normals[j] *= inv;
    normals[j + 1] *= inv;
    normals[j + 2] *= inv;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(xyz.subarray(0, vertices * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals.subarray(0, vertices * 3), 3));
  g.setAttribute('peel', new THREE.BufferAttribute(chart.subarray(0, vertices * 4), 4));
  g.setAttribute('exposure', new THREE.BufferAttribute(light.subarray(0, vertices), 1, true));
  g.setIndex(new THREE.BufferAttribute(indices.subarray(0, k), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), size.length());
  return g;
}

// Near the pass the local tangent of the sun projects approximately
// 0.6 mm east per mm north. Bake a soft horizon test on the wax, once,
// from the actual surface heights. No dynamic shadow map or texture tap.
function* grazingLight(chart, light, vertices) {
  const rows = 393, columns = 225, heights = new Float32Array(columns * rows);
  for (let i = 0; i < vertices; i++) {
    if ((i & 32767) === 32767) yield;
    const x = Math.round((chart[i * 4] - 1.2) * 140), y = Math.round((chart[i * 4 + 1] + 6.4) * 140);
    if (x >= 0 && x < columns && y >= 0 && y < rows) heights[x + columns * y] = chart[i * 4 + 2];
  }
  const distances = [3, 5, 8, 11, 15, 20, 25, 30, 36, 43, 52, 62, 75];
  for (let i = 0; i < vertices; i++) {
    if ((i & 8191) === 8191) yield;
    const x = (chart[i * 4] - 1.2) * 140, y = (chart[i * 4 + 1] + 6.4) * 140;
    if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
    const h = chart[i * 4 + 2] + .002;
    let slope = 0;
    for (let j = 0; j < distances.length; j++) {
      const step = distances[j], u = Math.round(x + .6 * step), v = Math.round(y + step);
      if (u >= columns || v >= rows) break;
      slope = Math.max(slope, (heights[v * columns + u] - h) * 140 / step);
    }
    light[i] = Math.round(255 * (1 - smoothstep(slope, .125, .33)));
  }
}

// Synchronous version for geometric verification and the distant mesh.
export function peelGeometry(size, detailed = true) {
  const build = growPeel(size, detailed);
  let next;
  do { next = build.next(); } while (!next.done);
  return next.value;
}

// The original stem bends in apple-local space. Evaluate its native spine
// (the stem instance has its own scale) and add longitudinal fluting.
export function stalkGeometry(matrix) {
  const g = new THREE.PlaneGeometry(1, 1, 64, 62);
  const { position, uv } = g.attributes;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * 2 * PI, t = Math.min(1, uv.getY(i) * 1.017);
    const r = uv.getY(i) === 1 ? 0 : 1.06 - .35 * sin(t * 2.9) + .16 * bell(t * 7) +
      .044 * sin(15 * a + t * 3) + .021 * sin(23 * a - t * 7);
    p.set(r * sin(a) + 3.3 * t * t, t, r * cos(a) + .91 * t).applyMatrix4(matrix).multiplyScalar(1000);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}
