import * as THREE from 'three';

// All surfaces are baked into a single indexed batch per recipe, with shared
// vertices for all three ranges used by stockMeshes. No meshes per seed/leaf.
export const surface = {
  greens: 1,
  rib: 2,
  radicchio: 3,
  lamb: 4,
  stalk: 5,
  white: 6,
  yolk: 7,
  curd: 8,
  tomato: 9,
  juice: 10,
  seed: 11,
  walnut: 12,
  lard: 13,
};

const ink = new Map();
function pigment(hex) {
  if (!ink.has(hex)) ink.set(hex, new THREE.Color(hex));
  return ink.get(hex);
}

export function blend(a, b, t) {
  return pigment(a)
    .clone()
    .lerp(pigment(b), THREE.MathUtils.clamp(t, 0, 1));
}

function half(values, n) {
  const encoded = new Uint16Array(values.length);
  for (let j = 0; j < values.length; j++) encoded[j] = THREE.DataUtils.toHalfFloat(values[j]);
  return new THREE.Float16BufferAttribute(encoded, n);
}

export class FoodGeometry {
  positions = [];
  colors = [];
  detail = [];
  full = [];
  medium = [];
  distant = [];
  spans = [];
  matrix = new THREE.Matrix4();
  vertex = new THREE.Vector3();

  // Work in millimetres until packing the final buffer.
  start(item) {
    this.spans.push({ kind: item.kind, start: this.positions.length / 3, index: this.full.length });
    this.matrix.makeRotationFromEuler(new THREE.Euler(...item.rotation, 'YXZ'));
    this.matrix.setPosition(...item.position.map((n) => n * 1000));
  }

  patch(cols, rows, sample, { wrap = true, caps = wrap, medium = 2, distant = 4, deform } = {}) {
    const stride = cols + (wrap ? 0 : 1);
    const start = this.positions.length / 3;
    const p = this.vertex;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) {
        const u = i / cols,
          v = j / rows;
        const [x, y, z, base, light, kind, s = u, t = v] = sample(u, v, i, j);
        p.set(x, y, z).applyMatrix4(this.matrix);
        deform?.(p);
        const c = typeof base === 'number' ? pigment(base) : base;
        this.positions.push(p.x, p.y, p.z);
        this.colors.push(c.r * light, c.g * light, c.b * light);
        this.detail.push(s, t, kind, 1);
      }
    }
    function indices(target, step) {
      if (!step) return;
      const dx = Math.min(step, Math.max(1, Math.floor(cols / (wrap ? 3 : 2))));
      const dy = Math.min(step, Math.max(1, Math.floor(rows / 2)));
      // Seal the small end rings too, including the puckered ends of curds.
      if (caps) {
        const end = start + stride * rows;
        for (let i = dx; i + dx < cols; i += dx) {
          target.push(start, start + i + dx, start + i, end, end + i, end + i + dx);
        }
      }
      for (let j = 0; j < rows; j += dy) {
        const row = start + j * stride,
          next = start + Math.min(j + dy, rows) * stride;
        for (let i = 0; i < cols; i += dx) {
          const k = Math.min(i + dx, cols) % stride;
          target.push(row + i, row + k, next + k, row + i, next + k, next + i);
        }
      }
    }
    indices(this.full, 1);
    indices(this.medium, medium);
    indices(this.distant, distant);
  }

  finish(name) {
    const g = new THREE.BufferGeometry();
    g.name = name;
    if (this.positions.length / 3 > 65535) throw new RangeError('Food exceeds the stock index range');
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.scale(0.001, 0.001, 0.001);
    // Positions stay float32 for seating and picking. Pack colours, leaf
    // coordinates and occlusion separately, without rounding the cut geometry.
    g.setAttribute('color', half(this.colors, 3));
    g.setAttribute('salad', half(this.detail, 4));
    g.setIndex(this.full);
    g.computeVertexNormals();
    g.setAttribute('normal', half(g.attributes.normal.array, 3));
    g.userData.spans = this.spans;
    g.userData.medium = new Uint16Array(this.medium);
    g.userData.distant = new Uint16Array(this.distant);
    return g;
  }
}
