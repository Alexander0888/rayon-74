import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from '../christmas/geometry.js';
import { tau } from '../model.js';
import { crateSize } from './layout.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const sides = 14;

// Axial position, diameter fraction and texture height, from root tip to cut crown.
const profile = [
  [0, 0, 0], [0.012, 0.066, 0.011], [0.031, 0.143, 0.028], [0.061, 0.234, 0.056],
  [0.102, 0.327, 0.094], [0.155, 0.420, 0.143], [0.216, 0.510, 0.200], [0.292, 0.603, 0.270],
  [0.381, 0.690, 0.352], [0.472, 0.767, 0.436], [0.564, 0.840, 0.521], [0.654, 0.902, 0.604],
  [0.741, 0.951, 0.684], [0.818, 0.989, 0.755], [0.879, 1, 0.811], [0.928, 0.960, 0.857],
  [0.961, 0.841, 0.894], [0.982, 0.679, 0.923], [0.993, 0.476, 0.949],
  [0.990, 0.315, 0.971], [0.984, 0.162, 0.986], [0.986, 0, 1],
];

const forms = [
  { fullness: 0.13, bow: 0.17, sweep: 0.08, tip: -0.11, oval: 0.96, fiber: 0 },
  { fullness: 0.37, bow: -0.13, sweep: 0.12, tip: 0.18, oval: 0.91, fiber: 0.076 },
  { fullness: -0.10, bow: 0.31, sweep: -0.08, tip: -0.16, oval: 0.95, fiber: 0 },
  { fullness: 0.24, bow: 0.18, sweep: 0.18, tip: 0.25, oval: 0.90, fiber: 0 },
  { fullness: 0.02, bow: -0.36, sweep: -0.15, tip: -0.20, oval: 0.94, fiber: 0.065 },
];

function sectionRadius(form, height, diameter) {
  return diameter * 0.5 * (1 + form.fullness * (1 - Math.max(0, height)) ** 1.35);
}

function sectionCenter(form, height) {
  const body = Math.max(0, height);
  const bow = Math.sin(Math.PI * body);
  const fiber = form.fiber ? Math.max(0, -height) / form.fiber : 0;
  return new THREE.Vector3(
    form.bow * bow + form.tip * ((1 - body) ** 2 - fiber ** 2),
    height - 0.5,
    form.sweep * Math.sin(tau * body) * bow + 0.16 * fiber ** 1.6,
  );
}

function rootShape(form, index) {
  const rings = form.fiber ? [
    [-form.fiber, 0, 0], [-form.fiber * 0.62, 0.009, 0.002],
    [-form.fiber * 0.27, 0.018, 0.004], [0, 0.037, 0.007], ...profile.slice(1),
  ] : profile;
  const centers = rings.map(([height]) => sectionCenter(form, height));
  const geometry = surface(rings.length - 1, sides, (u, v) => {
    const ring = Math.round(v * (rings.length - 1));
    const [height, diameter] = rings[ring];
    const angle = u * tau, phase = index * 1.32;
    const uneven = 1 + 0.043 * Math.cos(2 * angle - 2 * height + phase) +
      0.029 * Math.sin(3 * angle + 6 * height) + 0.014 * Math.cos(48 * height - angle + phase);
    const radius = sectionRadius(form, height, diameter) * uneven;
    const { x, y, z } = centers[ring];
    const rim = 0.018 * Math.sin(angle * 3 + phase) * radius * smoothstep(height, 0.83, 0.99);
    return [x + Math.sin(angle) * radius, y + rim, z + Math.cos(angle) * radius * form.oval];
  });

  const { uv, normal } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  const average = new THREE.Vector3(), edge = new THREE.Vector3();
  for (const [ring, [, diameter, textureHeight]] of rings.entries()) {
    const first = ring * (sides + 1), last = first + sides;
    // Close the lighting seam where the texture wraps.
    average.fromBufferAttribute(normal, first).add(edge.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, average.x, average.y, average.z);
    normal.setXYZ(last, average.x, average.y, average.z);
    for (let i = first; i <= last; i++) {
      const u = uv.getX(i);
      uv.setXY(i, u + index * 0.173, textureHeight);
      const underside = 1 - smoothstep(Math.cos(u * tau), -0.89, 0.47);
      const shade = 1 - underside * 0.24 * Math.min(diameter * 3, 1);
      colors.fill(shade, i * 3, i * 3 + 3);
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  // Overlapping spheres approximate the taper when the roots settle into the crate.
  const sections = profile.slice(2, 16).map(([height, diameter]) => ({
    center: sectionCenter(form, height),
    radius: sectionRadius(form, height, diameter),
  }));
  return { geometry, sections };
}

export function looseCarrotAssets(m, { 'loose-carrot-color': map, 'loose-carrot-relief': bumpMap }) {
  map.wrapS = bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  return {
    shapes: forms.map(rootShape),
    skin: m.material({ map, bumpMap, bumpScale: 0.00068, vertexColors: true, roughness: 0.60 }),
  };
}

const floor = 0.027;
const halfWidth = crateSize.width / 2 - 0.017;
const halfDepth = crateSize.depth / 2 - 0.018;
const fillHeight = crateSize.height + 0.010;
const coverageStep = 0.013;
const coverageWidth = Math.ceil(2 * halfWidth / coverageStep);
const coverageDepth = Math.ceil(2 * halfDepth / coverageStep);

function uncoveredArea(spheres, coverage, mark = false) {
  let open = 0;
  for (const { center, radius } of spheres) {
    const left = Math.max(0, Math.floor((center.x - radius + halfWidth) / coverageStep));
    const right = Math.min(coverageWidth - 1, Math.floor((center.x + radius + halfWidth) / coverageStep));
    const back = Math.max(0, Math.floor((center.z - radius + halfDepth) / coverageStep));
    const front = Math.min(coverageDepth - 1, Math.floor((center.z + radius + halfDepth) / coverageStep));
    for (let row = back; row <= front; row++) {
      const dz = (row + 0.5) * coverageStep - halfDepth - center.z;
      for (let column = left; column <= right; column++) {
        const dx = (column + 0.5) * coverageStep - halfWidth - center.x;
        if (dx * dx + dz * dz >= radius * radius) continue;
        const i = row * coverageWidth + column;
        open += 1 - coverage[i];
        if (mark) coverage[i] = 1;
      }
    }
  }
  return open;
}

function restingHeight(spheres, bounds, packed) {
  let height = floor - bounds.min.y;
  for (const other of packed) {
    if (height + bounds.min.y >= other.bounds.max.y ||
        bounds.min.x >= other.bounds.max.x || bounds.max.x <= other.bounds.min.x ||
        bounds.min.z >= other.bounds.max.z || bounds.max.z <= other.bounds.min.z) continue;
    for (const a of spheres) {
      for (const b of other.spheres) {
        const radius = a.radius + b.radius;
        const dx = a.center.x - b.center.x, dz = a.center.z - b.center.z;
        const overlap = radius * radius - dx * dx - dz * dz;
        if (overlap > 0) height = Math.max(height, b.center.y + 0.94 * Math.sqrt(overlap) - a.center.y);
      }
    }
  }
  return height;
}

function shadePile(packed) {
  const point = new THREE.Vector3(), normal = new THREE.Vector3(), delta = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const contactDistance = 0.024;
  const parts = packed.map((root) => {
    const { geometry, bounds, position, rotation, scale, tint } = root;
    const mesh = geometry.clone().applyMatrix4(matrix.compose(position, rotation, scale));
    const { position: points, normal: normals, color } = mesh.attributes;
    const nearby = bounds.clone().expandByScalar(contactDistance);
    const neighbors = packed.filter((other) => root !== other && nearby.intersectsBox(other.bounds));
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i);
      normal.fromBufferAttribute(normals, i);
      let shade = 0.87 + 0.13 * smoothstep(point.y, floor, floor + 0.024);
      for (const { spheres } of neighbors) {
        let occlusion = 0;
        for (const { center, radius } of spheres) {
          const distanceSquared = delta.subVectors(center, point).lengthSq();
          const reach = radius + contactDistance;
          if (distanceSquared >= reach * reach) continue;
          const distance = Math.sqrt(distanceSquared);
          const facing = normal.dot(delta) / Math.max(distance, 0.001);
          const falloff = 1 - smoothstep(distance - radius, -0.003, contactDistance);
          occlusion = Math.max(occlusion, facing * falloff * falloff);
        }
        shade *= 1 - occlusion * 0.53;
      }
      color.setXYZ(i, color.getX(i) * shade * tint.r, color.getY(i) * shade * tint.g, color.getZ(i) * shade * tint.b);
    }
    return mesh;
  });
  // Bake the contact shadows into the vertices and draw each pile in a single batch.
  const pile = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return pile;
}

export function fillLooseCarrots(model, { shapes, skin }, random) {
  const packed = [];
  const coverage = new Uint8Array(coverageWidth * coverageDepth);
  const basis = new THREE.Matrix4();
  const heading = new THREE.Vector3(), side = new THREE.Vector3(), exposed = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  const tints = [0xfff6ed, 0xffffff, 0xf6e9e5, 0xffeee0, 0xfaf5eb];
  const baseColumns = 9, baseRows = 3;

  for (let i = 0; i < 104 && packed.length < 74; i++) {
    // A mostly lengthwise bottom layer supports the crosswise carrots near the rim.
    const base = i < baseColumns * baseRows;
    const small = i >= 64;
    const column = i % baseColumns, row = Math.floor(i / baseColumns);
    const shape = shapes[Math.floor(random() * shapes.length)];
    const length = small ? 0.103 + random() * 0.046 : 0.150 + random() * (base ? 0.034 : 0.071);
    const diameter = (small ? 0.029 : 0.032) + random() * (base ? 0.010 : 0.014) + (length - 0.173) * 0.10;
    const scale = new THREE.Vector3(diameter, length, diameter);
    const points = shape.geometry.attributes.position;
    let best;
    const attempts = base ? 14 : 42;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const yaw = base ? ((column + row) % 2) * Math.PI + (random() - 0.5) * 0.23 : random() * tau;
      const pitch = (random() - 0.5) * (base ? 0.10 : 0.34);
      heading.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      side.crossVectors(heading, up).normalize();
      exposed.crossVectors(side, heading);
      const rotation = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(side, heading, exposed))
        .multiply(roll.setFromAxisAngle(up, (random() - 0.5) * 2.5));
      const bounds = new THREE.Box3();
      for (let k = 0; k < points.count; k++) {
        bounds.expandByPoint(vertex.fromBufferAttribute(points, k).multiply(scale).applyQuaternion(rotation));
      }
      const left = -halfWidth - bounds.min.x, right = halfWidth - bounds.max.x;
      const back = -halfDepth - bounds.min.z, front = halfDepth - bounds.max.z;
      const x = base
        ? clamp(halfWidth * (2 * (column + 0.5) / baseColumns - 1) + (random() - 0.5) * 0.017, left, right)
        : lerp(left, right, random());
      const z = base
        ? clamp(halfDepth * (2 * (row + 0.5) / baseRows - 1) + (random() - 0.5) * 0.026, back, front)
        : lerp(back, front, random());
      const position = new THREE.Vector3(x, 0, z);
      bounds.translate(position);
      const spheres = shape.sections.map(({ center, radius }) => {
        const local = center.clone().multiply(scale);
        const size = radius * diameter * 0.96;
        local.y = Math.min(local.y, length * 0.487 - size);
        return { radius: size, center: local.applyQuaternion(rotation).add(position) };
      });
      position.y = restingHeight(spheres, bounds, packed);
      const top = position.y + bounds.max.y;
      const jitter = random() * (base ? 0.005 : 0.013);
      if (top > fillHeight) continue;
      const score = top + jitter - (base ? 0 : uncoveredArea(spheres, coverage) * 0.00048);
      if (!best || score < best.score) best = { bounds, position, rotation, spheres, top, score };
    }
    if (!best) continue;
    best.bounds.min.y += best.position.y;
    best.bounds.max.y += best.position.y;
    for (const sphere of best.spheres) sphere.center.y += best.position.y;
    uncoveredArea(best.spheres, coverage, true);
    const tint = new THREE.Color(tints[i % tints.length]);
    tint.multiplyScalar(lerp(0.64, 1, smoothstep(best.top, 0.066, fillHeight)));
    packed.push({ ...best, geometry: shape.geometry, scale, tint });
  }
  model.put(shadePile(packed), skin, [0, 0, 0]);
}
