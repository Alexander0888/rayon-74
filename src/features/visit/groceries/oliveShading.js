import * as THREE from 'three';
import { confine } from './olivePackage.js';

// A whole serving is rigid. Combine the fruit and seasonings once per recipe
// and reuse that buffer for every matching box, even when editing the stand.
export function packedServing(model, spec) {
  const parts = [], fruit = [];
  let vertexCount = 0, indexCount = 0;
  for (const { geometry, entries } of model.batches.values()) {
    for (const [matrix, tint] of entries) {
      const center = new THREE.Vector3().setFromMatrixPosition(matrix);
      const radius = Math.cbrt(Math.abs(matrix.determinant()));
      const part = { geometry, matrix, center, radius, color: new THREE.Color(tint) };
      parts.push(part);
      if (radius > .005) fruit.push(part);
      vertexCount += geometry.attributes.position.count;
      indexCount += geometry.index.count;
    }
  }

  const positions = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const normals = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2);
  const index = new THREE.BufferAttribute(new Uint16Array(indexCount), 1);
  const medium = [], distant = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), dir = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  let offset = 0, next = 0;
  for (const part of parts) {
    const { geometry, matrix, color, center, radius } = part;
    const attr = geometry.attributes;
    normalMatrix.getNormalMatrix(matrix);
    // Approximate the solid angle subtended by nearby fruit at each vertex.
    // Unlike the store's shadow map this resolves contacts a few mm across.
    const neighbours = fruit.filter((q) => q !== part && q.center.distanceToSquared(center) < (1.6 * (q.radius + radius)) ** 2);
    for (let i = 0; i < attr.position.count; i++) {
      p.fromBufferAttribute(attr.position, i).applyMatrix4(matrix);
      confine(p, spec);
      n.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normalMatrix);
      let visibility = 1;
      for (const q of neighbours) {
        dir.subVectors(q.center, p);
        const dot = n.dot(dir);
        if (dot <= 0) continue;
        const d2 = dir.lengthSq();
        const cover = Math.min(1, q.radius * q.radius / d2);
        visibility *= 1 - .895 * cover * dot / Math.sqrt(d2);
      }
      const bottom = THREE.MathUtils.smoothstep(p.y / spec.height, .061, .46);
      const light = (.466 + .534 * bottom) * (.078 + .922 * visibility);
      positions.setXYZ(offset + i, p.x, p.y, p.z);
      normals.setXYZ(offset + i, n.x, n.y, n.z);
      uv.setXY(offset + i, Math.min(1, .12 + .22 * (spec.herbs ?? 0)), spec.kind === 'wrinkled' ? 1 : 0);
      colors.setXYZ(offset + i, attr.color.getX(i) * color.r * light,
        attr.color.getY(i) * color.g * light, attr.color.getZ(i) * color.b * light);
    }
    for (let i = 0; i < geometry.index.count; i++) index.setX(next++, offset + geometry.index.getX(i));
    for (const i of geometry.userData.medium) medium.push(offset + i);
    for (const i of geometry.userData.distant) distant.push(offset + i);
    offset += attr.position.count;
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', positions);
  result.setAttribute('normal', normals);
  result.setAttribute('uv', uv);
  result.setAttribute('color', colors);
  result.setIndex(index);
  result.userData.medium = new Uint16Array(medium);
  result.userData.distant = new Uint16Array(distant);
  return result;
}
