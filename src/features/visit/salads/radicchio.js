import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crateSize } from '../carrot/layout.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, tau } from '../model.js';

const { lerp, smoothstep } = THREE.MathUtils;
const crateFloor = 0.0265;

function skinPatch(geometry, tile, shade) {
  const { uv } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) colors.fill(shade(uv.getX(i), uv.getY(i)), i * 3, i * 3 + 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return atlasUV(geometry, tile, 3, 2, 0.03, 0.027);
}

function makeHead(seed, outerLeaves) {
  const random = randomFrom(seed);
  const phase = random() * tau;
  const lean = 0.055 * Math.cos(phase);
  const oval = 0.93 + 0.08 * random();
  const height = 0.94 + 0.10 * random();

  function point(angle, t, lift = 0) {
    const latitude = lerp(-1.30, Math.PI / 2, t);
    const crossSection = Math.cos(latitude), axial = Math.sin(latitude);
    const lobes = 0.044 * Math.cos(3 * angle + 4 * t + phase) + 0.035 * Math.sin(2 * angle - 6 * t);
    const radius = crossSection * (0.96 + 0.056 * axial + lobes + lift);
    return [Math.sin(angle) * radius + lean * t, axial * (height + lift * 0.80)
      + 0.035 * crossSection * Math.sin(angle - phase), Math.cos(angle) * radius * oval];
  }

  function leaf(index, count, inner) {
    const angle = phase + (index / count + (inner ? 0.084 : 0)) * tau + (random() - 0.5) * 0.28;
    const start = inner ? 0.34 + 0.11 * random() : 0.027 * random();
    const end = inner ? 0.935 + 0.062 * random() : 0.71 + index % 3 * 0.076 + 0.049 * random();
    const twist = (random() - 0.5) * 0.66;
    const breadth = (inner ? 1.03 : 4.7 / count) + 0.23 * random();
    const flare = 0.032 + 0.050 * random();
    const tile = (index + (inner ? 2 : 0) + seed) % 4;

    const blade = surface(inner ? 15 : 22, inner ? 10 : 12, (u, v) => {
      const side = 2 * u - 1;
      const margin = smoothstep(Math.abs(side), 0.48, 1);
      const crown = smoothstep(v, 0.58, 0.98);
      const base = smoothstep(v, 0, 0.36);
      const ripple = 0.77 * Math.sin(v * 20 + side * 4.8 + angle * 3)
        + 0.23 * Math.cos(v * 39 - side * 5.6 + angle);
      const hem = Math.sin(side * 5.4 + angle) + 0.23 * Math.cos(side * 11.7 - angle * 2);
      const t = lerp(start, end, v) - crown * (0.116 * side ** 2 + side * twist * 0.142)
        + 0.014 * crown * hem;
      const width = lerp(inner ? 0.43 : 0.55, breadth, base) * (1 - 0.31 * crown)
        + 0.049 * margin * ripple * base;
      const yaw = angle + side * width + twist * Math.sin(v * 2.3);
      const rib = 0.037 * (1 - 0.74 * v) * Math.exp(-((side / (0.23 - v * 0.10)) ** 2));
      // One margin tucks under the next leaf while the other lifts away from the head.
      const overlap = (0.069 - side * 0.057) * (0.36 + 0.64 * base);
      const seat = inner ? -0.12 * (1 - smoothstep(v, 0.07, 0.47)) : 0;
      const wrinkles = (0.009 + 0.015 * margin) * ripple * base;
      const curl = flare * crown * (0.72 - side * 0.28) * (0.69 + 0.31 * hem);
      return point(yaw, Math.min(t, 0.999), overlap + seat + wrinkles + curl + rib);
    });
    // The inner blades begin in the crown and have no exposed pale stem.
    if (inner) {
      const { uv } = blade.attributes;
      for (let i = 0; i < uv.count; i++) uv.setY(i, lerp(0.33, 1, uv.getY(i)));
    }
    return skinPatch(blade, tile, (u, v) => {
      const tucked = smoothstep(u, 0.62, 1) * (1 - 0.50 * smoothstep(v, 0.72, 1));
      return 0.79 + 0.16 * smoothstep(v, 0.04, 0.29) - 0.23 * tucked;
    });
  }

  const core = surface(13, 22, (u, v) => point(u * tau, v, -0.045));
  const { normal } = core.attributes;
  const seam = new THREE.Vector3(), edge = new THREE.Vector3();
  for (let row = 0; row <= 13; row++) {
    const first = row * 23, last = first + 22;
    seam.fromBufferAttribute(normal, first).add(edge.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, seam.x, seam.y, seam.z);
    normal.setXYZ(last, seam.x, seam.y, seam.z);
  }
  const stem = surface(3, 20, (u, v) => {
    const [x, y, z] = point(u * tau, 0, 0.012);
    return [x * v, y - 0.016 * (1 - v * v), z * v];
  });
  const parts = [skinPatch(core, 4, () => 0.73), skinPatch(stem, 5, () => 0.89),
    ...Array.from({ length: outerLeaves }, (_, i) => leaf(i, outerLeaves, false)),
    ...Array.from({ length: 4 }, (_, i) => leaf(i, 4, true))];
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  geometry.name = 'Chicorée rouge · feuilles et trognon';
  return geometry;
}

// The heads rest in staggered pairs, with several bases tipped towards the aisle.
const placements = [
  [-0.084, -0.202, 0.070, -0.39, 0.31], [0.092, -0.203, 0.071, 0.16, -0.39],
  [-0.098, -0.066, 0.069, -0.91, 0.20], [0.066, -0.071, 0.069, -0.17, 0.47],
  [-0.072, 0.067, 0.075, 0.32, -0.18], [0.098, 0.065, 0.069, -0.82, -0.19],
  [-0.095, 0.204, 0.069, -0.95, 0.15], [0.067, 0.207, 0.070, -0.28, -0.47],
];

export function fillRadicchioCrate(model, m, random) {
  const map = m.textures['salad-radicchio-skin'];
  const normalMap = m.textures['salad-radicchio-relief'];
  normalMap.colorSpace = THREE.NoColorSpace;
  const leaf = m.material({ map, normalMap, normalScale: new THREE.Vector2(0.63, 0.63),
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.61 });
  const heads = [makeHead(743, 6), makeHead(5319, 5), makeHead(19051, 6)];
  const bounds = new THREE.Box3(), vertex = new THREE.Vector3(), pose = new THREE.Object3D();
  const halfWidth = crateSize.width * 0.5 - 0.014;
  const halfDepth = crateSize.depth * 0.5 - 0.014;
  placements.forEach(([x, z, radius, pitch, roll], i) => {
    const head = heads[i % heads.length];
    const rotation = [pitch, random() * tau, roll, 'XYZ'];
    const scale = [radius * 1.04, radius * (0.94 + 0.10 * random()), radius * 0.90];
    pose.rotation.set(...rotation);
    pose.scale.set(...scale);
    pose.updateMatrix();
    bounds.makeEmpty();
    const { position } = head.attributes;
    for (let j = 0; j < position.count; j++) {
      bounds.expandByPoint(vertex.fromBufferAttribute(position, j).applyMatrix4(pose.matrix));
    }
    const restX = THREE.MathUtils.clamp(x, -halfWidth - bounds.min.x, halfWidth - bounds.max.x);
    const restZ = THREE.MathUtils.clamp(z, -halfDepth - bounds.min.z, halfDepth - bounds.max.z);
    model.put(head, leaf, [restX, crateFloor - bounds.min.y, restZ], scale, rotation);
  });
}
