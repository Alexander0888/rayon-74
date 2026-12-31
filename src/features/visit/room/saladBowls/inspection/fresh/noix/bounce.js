import { BufferAttribute, Vector3 } from 'three';

// Approximate the diffuse light reaching each wrinkle from the upper
// hemisphere. Neighbours are read in their original frames. Only the
// new kernels receive the scalar, once, before the first frame.
export async function lightKernels(food, checkpoint) {
  const parts = food.groups.walnut.parts,
    positions = [],
    normals = [];
  const point = new Vector3(),
    center = new Vector3();
  for (const { rest } of parts) center.add(point.setFromMatrixPosition(rest));
  center.divideScalar(parts.length);
  function sample(part, self) {
    const { position, normal } = part.mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(part.rest).sub(center).multiplyScalar(1000);
      if (!self && point.lengthSq() > 45 * 45) continue;
      positions.push(point.x, point.y, point.z);
      if (self) {
        point.fromBufferAttribute(normal, i).transformDirection(part.rest);
        normals.push(point.x, point.y, point.z);
      }
    }
  }
  for (const part of parts) sample(part, true);
  for (const part of food.records.values()) if (part.item.kind !== 'walnut') sample(part, false);
  const p = new Float32Array(positions),
    n = new Float32Array(normals);
  const size = 224,
    scale = 2.31;
  const plane = new Float32Array(size * size),
    depth = new Float32Array(n.length / 3);
  const cells = new Int32Array(depth.length),
    sum = new Float32Array(depth.length);
  const directions = 36;
  for (let k = 0; k < directions; k++) {
    if (k % 8 === 0) await checkpoint();
    const y = (k + 0.5) / directions,
      a = k * 2.39996323,
      radial = Math.sqrt(1 - y * y);
    const c = Math.cos(a),
      s = Math.sin(a),
      x = c * radial,
      z = s * radial;
    plane.fill(-100);
    for (let i = 0, j = 0; i < p.length; i += 3, j++) {
      const u = p[i],
        v = p[i + 1],
        w = p[i + 2];
      const along = c * u + s * w;
      const col = (size * 0.5 + (c * w - s * u) * scale) | 0;
      const row = (size * 0.5 + (radial * v - y * along) * scale) | 0;
      const h = along * radial + y * v;
      const index = row * size + col;
      if (h > plane[index]) plane[index] = h;
      if (j < depth.length) {
        cells[j] = index;
        depth[j] = h;
      }
    }
    for (let i = 0, j = 0; i < n.length; i += 3, j++) {
      const cos = n[i] * x + n[i + 1] * y + n[i + 2] * z;
      if (cos <= 0) continue;
      const d = plane[cells[j]] - depth[j];
      const blocked = Math.min(1, Math.max(0, d - 0.33) * 2.21);
      sum[j] += cos * (1 - blocked / (1 + 0.009 * d * d));
    }
  }
  let start = 0;
  for (const part of parts) {
    const g = part.mesh.geometry,
      count = g.attributes.position.count;
    const light = sum.subarray(start, start + count);
    for (let i = 0; i < count; i++) light[i] = Math.min(1, (light[i] * 2) / directions);
    const faces = g.index.array;
    // Vertex-neighbour blur, confined to each connected shell. It cannot
    // bleed from one side of a narrow cleft to the other.
    const buffer = new Float32Array(count),
      weight = new Uint8Array(count);
    for (let i = 0; i < faces.length; i++) weight[faces[i]] += 2;
    for (let pass = 0; pass < 4; pass++) {
      buffer.fill(0);
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i],
          b = faces[i + 1],
          c = faces[i + 2];
        buffer[a] += light[b] + light[c];
        buffer[b] += light[a] + light[c];
        buffer[c] += light[a] + light[b];
      }
      for (let i = 0; i < count; i++) light[i] = 0.263 * light[i] + (0.737 * buffer[i]) / weight[i];
    }
    g.setAttribute('sky', new BufferAttribute(light.slice(), 1));
    start += count;
  }
}
