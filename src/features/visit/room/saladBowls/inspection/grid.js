import * as T from 'three';
const clamp = T.MathUtils.clamp;
const cubic = (a, b, c, d, t) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const linear = (a, b, c, d, s, t) => (s > t ? a + (b - a) * s + (d - b) * t : a + (c - a) * t + (d - c) * s);

// All geometry math below uses the bowl's nominal millimetres. Reuse actual
// deformed grid samples, not a second call to the random blade generator.
export function sampler(pattern, patch) {
  const { positions: p, colors: c, detail: d, pins } = pattern;
  const { start, cols, rows, wrap, stride } = patch;
  const kind = d[4 * start + 2];
  const indices = new Uint32Array(16);
  const ids = (i, j) => start + stride * clamp(j, 0, rows) + (wrap ? (i + cols) % cols : clamp(i, 0, cols));
  function cat(k, s, t, array = p, n = 3) {
    const row = (i) =>
      cubic(
        array[indices[i] * n + k],
        array[indices[i + 1] * n + k],
        array[indices[i + 2] * n + k],
        array[indices[i + 3] * n + k],
        s,
      );
    return cubic(row(0), row(4), row(8), row(12), t);
  }
  return (point, u, v) => {
    const x = u * cols,
      y = v * rows,
      i = Math.min(cols - 1, Math.floor(x)),
      j = Math.min(rows - 1, Math.floor(y));
    const s = x - i,
      t = y - j;
    for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) indices[5 + b * 4 + a] = ids(i + a, j + b);
    const A = indices[5],
      B = indices[6],
      C = indices[9],
      D = indices[10];
    const get = (data, n, k) => linear(data[n * A + k], data[n * B + k], data[n * C + k], data[n * D + k], s, t);
    const free = 1 - get(pins, 1, 0);
    for (let k = 0; k < 3; k++) {
      const value = get(p, 3, k);
      const smooth = cat(k, s, t);
      point[k] = value + clamp(smooth - value, -0.43, 0.43) * free;
      point[3 + k] = get(c, 3, k);
    }
    point[6] = get(d, 4, 0);
    point[7] = get(d, 4, 1);
    point[8] = kind;
    point[9] = clamp(cat(3, s, t, d, 4), 0.085, 1.27);
    point[10] = u;
    point[11] = v;
    point[12] = free;
    point[13] = 0;
  };
}

export const layout = Object.freeze({ position: 3, color: 3, grain: 4, form: 4 });
const pitch = 14;
const vert = new Float64Array(pitch);

// At a contact the original triangle plane must not move. Smooth only
// the shading normal there, never the vertices. Do not cross the cut or
// the edge where a thin leaf rolls onto its reverse.
function softenNormals(g, passes) {
  const n = g.attributes.normal.array,
    indices = g.index.array;
  const v = new Float32Array(n.length);
  const pair = (a, b) => {
    const dot = n[a] * n[b] + n[a + 1] * n[b + 1] + n[a + 2] * n[b + 2];
    if (dot < 0.57) return;
    const w = 0.275 * (dot - 0.57);
    for (let j = 0; j < 3; j++) {
      v[a + j] += n[b + j] * w;
      v[b + j] += n[a + j] * w;
    }
  };
  for (let i = 0; i < passes; i++) {
    v.set(n);
    for (let k = 0; k < indices.length; k += 3) {
      const a = 3 * indices[k],
        b = 3 * indices[k + 1],
        c = 3 * indices[k + 2];
      pair(a, b);
      pair(b, c);
      pair(c, a);
    }
    n.set(v);
    g.normalizeNormals();
  }
}
export class Surface {
  data = [];
  indices = [];
  grid(cols, rows, wrap, fill, cap = wrap) {
    const first = this.data.length / pitch,
      stride = cols + (wrap ? 0 : 1);
    const add = this.indices;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < stride; i++) {
        fill(vert, i / cols, j / rows, i, j);
        for (let k = 0; k < pitch; k++) this.data.push(vert[k]);
        if (i === cols || j === 0) continue;
        const a = first + (j - 1) * stride + i,
          b = first + (j - 1) * stride + ((i + 1) % stride);
        add.push(a, b, b + stride, a, b + stride, a + stride);
      }
    if (cap) {
      const last = first + stride * rows;
      for (let i = 1; i < cols - 1; i++) add.push(first, first + i + 1, first + i, last, last + i, last + i + 1);
    }
    return first;
  }

  // A rolled cut edge, not an alpha mask. Offset the underside along the
  // local surface normal and return around the entire torn contour.
  blade(first, cols, rows, thickness) {
    const stride = cols + 1,
      n = stride * (rows + 1);
    const p = this.data,
      idx = this.indices;
    const u = new T.Vector3(),
      v = new T.Vector3(),
      a = new T.Vector3();
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const k = first + j * stride + i,
          off = pitch * k;
        u.fromArray(p, pitch * (i === cols ? k : k + 1)).sub(a.fromArray(p, pitch * (i ? k - 1 : k)));
        v.fromArray(p, pitch * (j === rows ? k : k + stride)).sub(a.fromArray(p, pitch * (j ? k - stride : k)));
        const t = thickness * (0.46 + 0.54 * (1 - Math.abs((2 * i) / cols - 1)));
        u.cross(v).normalize().multiplyScalar(t);
        p.push(p[off] - u.x, Math.max(8.415, p[off + 1] - u.y), p[off + 2] - u.z);
        for (let l = 3; l < pitch; l++) p.push(l === 13 ? -1 : p[off + l]);
        if (i && j) {
          const b = k + n;
          idx.push(b, b - stride, b - 1 - stride, b, b - 1 - stride, b - 1);
        }
        function edge(b) {
          idx.push(k, k + n, b + n, k, b + n, b);
        }
        if (i < cols && j === 0) edge(k + 1);
        if (i === cols && j < rows) edge(k + stride);
        if (i > 0 && j === rows) edge(k - 1);
        if (i === 0 && j > 0) edge(k - stride);
      }
  }
  finish(inverse, smoothing = 0) {
    const g = new T.BufferGeometry();
    const count = this.data.length / pitch;
    let offset = 0;
    for (const [name, size] of Object.entries(layout)) {
      const a = new Float32Array(count * size);
      for (let i = 0; i < count; i++)
        for (let j = 0; j < size; j++)
          a[i * size + j] = this.data[i * pitch + offset + j] * (offset === 0 ? 0.001 : 1);
      g.setAttribute(name, new T.BufferAttribute(a, size));
      offset += size;
    }
    g.setIndex(this.indices);
    if (inverse) g.applyMatrix4(inverse);
    g.computeVertexNormals();
    if (smoothing) softenNormals(g, smoothing);
    g.computeBoundingSphere();
    return g;
  }
}
