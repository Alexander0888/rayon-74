import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const quarter = Math.PI / 2;

export function pressed(shape, thickness, bevel = 0) {
  const part = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 12,
  });
  return part.translate(0, 0, bevel - thickness / 2);
}

// Assemble once in fixture coordinates. Vertex colours keep all of the
// powder-coated parts, including the little fasteners, in one draw call.
export function assembly(name, build, far = false) {
  const parts = [];
  function put(geometry, tint, x, y, z, rx = 0, ry = 0, rz = 0) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    part.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const count = part.attributes.position.count;
    const colour = new THREE.Color(tint);
    const colors = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) colors.setXYZ(i, colour.r, colour.g, colour.b);
    part.setAttribute('color', colors);
    parts.push(part);
    return part;
  }
  function block(color, x, y, z, w, h, d, radius = 0, ...angles) {
    const shape = radius && !far ? new RoundedBoxGeometry(w, h, d, 1, radius) : new THREE.BoxGeometry(w, h, d);
    return put(shape, color, x, y, z, ...angles);
  }
  function pin(color, x, y, z, radius, length, axis = 'y', sides = 16) {
    if (far && radius < 0.008) return;
    put(
      new THREE.CylinderGeometry(radius, radius, length, far ? 10 : sides),
      color,
      x,
      y,
      z,
      axis === 'z' ? quarter : 0,
      0,
      axis === 'x' ? quarter : 0,
    );
  }
  build({ block, pin, put, far });
  const geometry = mergeGeometries(parts);
  geometry.name = name;
  return geometry;
}
