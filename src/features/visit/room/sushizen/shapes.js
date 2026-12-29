import * as THREE from 'three';
import { atlasUV, plane, tau } from '../../model.js';

const tags = new Map();
export function tile(id) {
  if (!tags.has(id)) tags.set(id, atlasUV(plane.clone(), id, 8, 8, .021, .021));
  return tags.get(id);
}

export function uv(id, u, v) {
  const span = (id === 16 || id === 17 || (id >= 20 && id <= 23)) ? 2 : 1;
  return [(id % 8 + .021 + u * .958) / 8, 1 - (Math.floor(id / 8) + .021 + (1 - v) * (span - .042)) / 8];
}

// Profile knots are in metres, starting at the actual support. The three
// index ranges share position, shading and normal buffers in stockMeshes.
export function vessel(profile, sides = 24) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  const colors = [];
  for (let i = 0; i <= sides; i++) {
    for (const [, , light = 1] of profile) colors.push(light, light, light);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  if (sides % 4 === 0 && sides >= 16) {
    for (const [name, step] of [['medium', 2], ['distant', 4]]) {
      const indices = [];
      for (let i = 0; i < sides; i += step) for (let j = 0; j < profile.length - 1; j++) {
        const a = i * profile.length + j, b = a + step * profile.length;
        indices.push(a, b, a + 1, b + 1, a + 1, b);
      }
      geometry.userData[name] = indices;
    }
  }
  return geometry;
}

// Printed wraps have independent front/back artwork and an optional curved
// shoulder. Split each seam to avoid interpolation across the label atlas.
export function sleeve(radius, bottom, top, front, back = front, shoulder = 0, sides = 16, arc = Math.PI) {
  const positions = [], coords = [], normals = [], indices = [];
  for (const [side, id] of [front, back].entries()) {
    if (id === null) continue;
    for (let j = 0; j <= sides; j++) {
      const t = j / sides, a = (t - .5) * arc + side * Math.PI;
      const x = Math.sin(a), z = Math.cos(a), start = positions.length / 3;
      const drop = shoulder * (side ? 1 : THREE.MathUtils.smoothstep(Math.abs(t - .5), .24, .385));
      for (const [v, y] of [[0, bottom], [1, top - drop]]) {
        positions.push(x * radius, y, z * radius);
        normals.push(x, 0, z);
        const s = .5 + Math.sin((t - .5) * arc) * .5 / Math.sin(arc / 2);
        if (id === undefined) coords.push(s, v);
        else coords.push(...uv(id, s, v ? 1 - drop / (top - bottom) : 0));
      }
      if (j < sides) indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  return geo;
}

// Points travel clockwise when seen from above, starting at the front left.
// Folded corners keep their own normals, print and contact edges.
export function foldedBox({ width: w, depth: d, height: h }, { front, side, top, back = front, bevel = .0015, taper = 0 }) {
  const x = w / 2, z = d / 2, b = bevel;
  const outline = [[-x + b, z], [x - b, z], [x, z - b], [x, -z + b], [x - b, -z],
    [-x + b, -z], [-x, -z + b], [-x, z - b]];
  const pos = [], uvs = [], index = [];
  function point([px, pz], level, id, u, v) {
    pos.push(px * (level ? 1 : 1 - taper), level * h, pz);
    uvs.push(...uv(id, u, v));
  }
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length];
    const id = i === 0 ? front : i === 4 ? back : side;
    const u0 = (side === 60 || side === 61) && i % 2 ? .27 : 0;
    const first = pos.length / 3;
    point(p, 0, id, u0, 0); point(q, 0, id, 1 - u0, 0);
    point(q, 1, id, 1 - u0, 1); point(p, 1, id, u0, 1);
    index.push(first, first + 1, first + 2, first + 2, first + 3, first);
  }
  for (const level of [0, 1]) {
    const start = pos.length / 3;
    for (const p of outline) point(p, level, level ? top : 63, .5 + p[0] / w, .5 - p[1] / d);
    for (let i = 1; i < outline.length - 1; i++) {
      index.push(start, start + i + (1 - level), start + i + level);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function seal(id) {
  const circle = new THREE.CircleGeometry(1, 24, 0, tau);
  return atlasUV(circle, id, 8, 8, .021, .021);
}
