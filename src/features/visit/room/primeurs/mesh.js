import * as THREE from 'three';
import { withDetailLevels } from '../champignons/surface.js';
import { crateSize } from '../../carrot/layout.js';

export const floor = 0.0265; // Top of the moulded base in crateShell.
export const side = crateSize.width / 2 - 0.016;
export const end = crateSize.depth / 2 - 0.017;
const { min, max } = Math;

function gridIndex(indices, first, cols, rows, dx, dy, reverse = false) {
  const stride = cols + 1;
  for (let j = 0; j < rows; j += dy) {
    const down = min(dy, rows - j) * stride;
    for (let i = 0; i < cols; i += dx) {
      const a = first + j * stride + i,
        right = min(dx, cols - i);
      const b = a + (reverse ? down : right),
        c = a + (reverse ? right : down);
      indices.push(a, b, c, c, b, a + right + down);
    }
  }
}

// Existing trays and wrapped vegetables already have merged surface
// grids. Give them a second index without duplicating the attributes.
export function reducePatches(geometry, patches) {
  const low = new THREE.BufferGeometry();
  low.name = geometry.name;
  const indices = [];
  let offset = 0;
  for (const [cols, rows] of patches) {
    gridIndex(indices, offset, cols, rows, 2, 2);
    offset += (cols + 1) * (rows + 1);
  }
  low.setIndex(indices);
  for (const [key, attr] of Object.entries(geometry.attributes)) low.setAttribute(key, attr);
  withDetailLevels(geometry, low);
}

// Each patch supplies one set of positions, colours, UVs and normals. At a
// distance the index skips intermediate rows, never a whole leaf or root.
export function patchwork(name) {
  const positions = [],
    colours = [],
    uvs = [],
    seams = [];
  const detail = [],
    distant = [];
  function grid(cols, rows, vertex, { closed = false, step = 2, reverse = false } = {}) {
    const first = positions.length / 3,
      stride = cols + 1;
    for (let j = 0; j <= rows; j++) {
      if (closed) seams.push(first + j * stride, first + j * stride + cols);
      for (let i = 0; i <= cols; i++) {
        const u = i / cols,
          v = j / rows;
        const [x, y, z, color, s = u, t = v] = vertex(u, v, i, j);
        // The corner posts are wider than the straight section of the
        // rail. Compress soft tips and fibres where they meet the moulding.
        const limit = y < 0.132 && Math.abs(z) > 0.257 ? side - 0.0025 : y < 0.132 ? side + 0.001 : 0.191;
        positions.push(max(-limit, min(limit, x)), max(floor, y), z);
        colours.push(color.r, color.g, color.b);
        uvs.push(s, t);
      }
    }
    gridIndex(detail, first, cols, rows, 1, 1, reverse);
    const dx = min(step, closed ? max(1, Math.floor(cols / 5)) : step);
    gridIndex(distant, first, cols, rows, dx, min(step, max(1, rows - 1)), reverse);
  }

  function finish() {
    const mesh = new THREE.BufferGeometry();
    mesh.name = name;
    mesh.setIndex(detail);
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    mesh.computeVertexNormals();
    const normal = mesh.attributes.normal;
    const n = new THREE.Vector3(),
      other = new THREE.Vector3();
    for (let i = 0; i < seams.length; i += 2) {
      const a = seams[i],
        b = seams[i + 1];
      n.fromBufferAttribute(normal, a).add(other.fromBufferAttribute(normal, b)).normalize();
      normal.setXYZ(a, n.x, n.y, n.z);
      normal.setXYZ(b, n.x, n.y, n.z);
    }
    const low = new THREE.BufferGeometry();
    low.name = name;
    low.setIndex(distant);
    for (const [key, attribute] of Object.entries(mesh.attributes)) low.setAttribute(key, attribute);
    return withDetailLevels(mesh, low);
  }
  return { grid, finish };
}

// Local light in the gaps is shared by the leaves, stems and vegetables.
// Bake once into their crate-local vertices. Nothing depends on world pose.
function shade(parts) {
  const stride = 96,
    depth = 144,
    density = 200;
  const heights = new Float32Array(stride * depth);
  const cell = (x, z) => Math.round(x * density + stride / 2) + stride * Math.round(z * density + depth / 2);
  for (const {
    attributes: { position },
  } of parts) {
    for (let i = 0; i < position.count; i++) {
      const k = cell(position.getX(i), position.getZ(i));
      heights[k] = max(heights[k], position.getY(i));
    }
  }
  const deltas = [-1, 1, -stride, stride, -stride - 1, -stride + 1, stride - 1, stride + 1];
  const near = new Float32Array(heights);
  for (let i = stride + 1; i < heights.length - stride - 1; i++) {
    for (const d of deltas) near[i] = max(near[i], heights[i + d] - 0.003);
  }
  const clamp = (x) => max(0, min(1, x));
  for (const {
    attributes: { position, color },
  } of parts) {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const k = cell(x, z);
      let shade = 0;
      for (const d of deltas) {
        shade +=
          clamp((near[k + 2 * d] - y - 0.003) / 0.02) * 0.54 + clamp((near[k + 5 * d] - y - 0.004) / 0.042) * 0.46;
      }
      const cover = clamp((near[k] - y - 0.004) / 0.035);
      const rim = clamp((0.137 - y) / 0.058) * clamp(1 - min(side - Math.abs(x), end - Math.abs(z)) / 0.032);
      const value = max(0.105, 1.05 - 0.46 * cover - 0.079 * shade - 0.24 * rim);
      color.setXYZ(i, value * color.getX(i), value * color.getY(i), value * color.getZ(i));
    }
  }
}

export function putHarvest(model, ...batches) {
  const parts = batches.map(([patches]) => patches.finish());
  shade(parts);
  parts.forEach((mesh, i) => model.put(mesh, batches[i][1], [0, 0, 0]));
}
