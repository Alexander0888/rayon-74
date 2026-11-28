import * as THREE from 'three';
import { crateSize } from '../carrot/layout.js';
import { plane, tau } from '../model.js';
import { paintedTexture } from '../texture.js';
import { makeRindMaps, rindFeatures, rindV, fruitLength, fruitRadius } from './concombreNostranoSkin.js';

const shapes = [
  { bow: 0.0085, taper: 0.10, phase: 0.8, turn: 0 },
  { bow: 0.0035, taper: 0.03, phase: 2.8, turn: 0.29 },
  { bow: -0.0065, taper: 0.14, phase: 5.0, turn: 0.67 },
];
const tints = [0xffffff, 0xeef5e5, 0xe3f0ed, 0xf8f8eb, 0xf3faee];

// Crate-local x, y, z, then yaw, pitch, roll, length and diameter, in metres and radians.
const fruitPoses = [
  [-0.147, 0.0455, -0.152,  0.027,  0.024,  0.525, 0.191, 0.046],
  [-0.087, 0.0565, -0.142, -3.087,  0.039, -1.751, 0.207, 0.050],
  [-0.027, 0.0520, -0.160,  0.055, -0.019,  1.027, 0.188, 0.044],
  [ 0.031, 0.0490, -0.153, -3.103,  0.010,  2.470, 0.206, 0.051],
  [ 0.090, 0.0520, -0.139,  0.080,  0.029, -0.807, 0.217, 0.047],
  [ 0.146, 0.0485, -0.154, -3.151,  0.026,  3.438, 0.191, 0.047],
  [-0.144, 0.0575,  0.150, -3.120,  0.013, -1.533, 0.201, 0.047],
  [-0.088, 0.0515,  0.147,  0.003, -0.022,  2.679, 0.213, 0.048],
  [-0.031, 0.0455,  0.144,  3.156,  0.020, -0.334, 0.214, 0.046],
  [ 0.030, 0.0490,  0.157, -0.060,  0.013,  1.200, 0.186, 0.052],
  [ 0.087, 0.0475,  0.139,  3.084, -0.011,  1.404, 0.209, 0.044],
  [ 0.145, 0.0490,  0.147,  0.013,  0.021, -2.759, 0.208, 0.050],
  // Fruit nestled in the gaps, with a few resting diagonally across the lower layer.
  [-0.125, 0.0975, -0.162,  0.122,  0.032, -0.967, 0.184, 0.048],
  [ 0.000, 0.0810, -0.180,  3.195, -0.007,  1.014, 0.177, 0.045],
  [ 0.115, 0.0935, -0.159,  0.052, -0.013,  2.383, 0.194, 0.048],
  [-0.126, 0.0805,  0.018,  3.244,  0.097,  0.653, 0.195, 0.048],
  [-0.010, 0.0545, -0.008,  1.539,  0.026, -2.749, 0.185, 0.049],
  [ 0.110, 0.0800,  0.005,  3.900,  0.176, -0.936, 0.179, 0.046],
  [-0.093, 0.0940,  0.170, -0.294,  0.034,  2.388, 0.201, 0.051],
  [-0.008, 0.0900,  0.146,  3.258, -0.030,  0.101, 0.209, 0.047],
  [ 0.081, 0.0900,  0.171, -0.136,  0.091, -1.275, 0.182, 0.047],
];

function rindPoint(shape, t, u, stemRadius) {
  const a = tau * u;
  const arc = Math.sin(Math.PI * Math.max(t, 0));
  const shoulder = Math.max(0, (0.14 - t) / 0.14, (t - 0.82) / 0.18);
  const radius = stemRadius ?? fruitRadius * Math.sqrt(Math.max(0, 1 - shoulder * shoulder)) *
    (0.99 + 0.045 * arc - shape.taper * t + 0.023 * Math.sin(t * 15 + shape.phase));
  const ribs = 1 + 0.027 * Math.cos(3 * a + 3 * t + shape.phase) +
    0.021 * Math.sin(5 * a - 4 * t) + 0.021 * Math.sin(2 * a + 9 * t + shape.phase);
  const x = shape.bow * arc * (0.8 + 0.3 * t) + 0.0017 * Math.sin(t * tau) * arc;
  const y = 0.0016 * arc;
  return new THREE.Vector3(
    x + radius * ribs * Math.cos(a) + 0.033 * Math.min(t, 0),
    y + radius * ribs * Math.sin(a) * 0.95 - 0.023 * Math.min(t, 0),
    (t - 0.5) * fruitLength,
  );
}

function outwardAt(shape, t, u) {
  const across = rindPoint(shape, t, u + 0.001).sub(rindPoint(shape, t, u - 0.001));
  const along = rindPoint(shape, t + 0.001, u).sub(rindPoint(shape, t - 0.001, u));
  return across.cross(along).normalize();
}

function cucumberGeometry(shape, features) {
  const positions = [], uvs = [], indices = [], buriedNormals = [];
  const sides = 26, bodySegments = 24, stride = sides + 1;
  const rings = [
    { t: -0.022, v: 0.005, radius: 0 },
    { t: -0.020, v: 0.011, radius: 0.0019 },
    { t: -0.016, v: 0.019, radius: 0.0022 },
    { t: -0.005, v: 0.031, radius: 0.0024 },
    { t: 0.0013, v: 0.041, radius: 0.0032 },
  ];
  for (let i = 1; i <= bodySegments; i++) {
    const t = (1 - Math.cos(Math.PI * i / bodySegments)) / 2;
    rings.push({ t, v: rindV(t) });
  }
  for (const [row, { t, v, radius }] of rings.entries()) {
    for (let side = 0; side <= sides; side++) {
      const u = side / sides;
      positions.push(...rindPoint(shape, t, u, radius).toArray());
      uvs.push(u + shape.turn, v);
      if (!row || side === sides) continue;
      const lower = (row - 1) * stride + side;
      const upper = lower + stride;
      if (row > 1) indices.push(lower, lower + 1, upper);
      if (row < rings.length - 1) indices.push(lower + 1, upper + 1, upper);
    }
  }

  // The mounds and the short spines share the rind's geometry batch and UV space.
  const edges = 6;
  for (const { u, t, radius, height, spine, slant } of features) {
    const first = positions.length / 3;
    const angleU = u - shape.turn;
    const up = outwardAt(shape, t, angleU);
    const rings = [[1, -0.00045], [0.51, height * 0.72]];
    if (spine) rings.push([0.17, height]);
    for (const [ring, [r, lift]] of rings.entries()) {
      for (let edge = 0; edge < edges; edge++) {
        const a = tau * edge / edges;
        const sampleU = angleU + r * radius * Math.cos(a) / (tau * fruitRadius);
        const sampleT = t + r * radius * Math.sin(a) / fruitLength;
        positions.push(...rindPoint(shape, sampleT, sampleU).addScaledVector(up, lift).toArray());
        uvs.push(sampleU + shape.turn, rindV(sampleT));
        if (ring === 0) buriedNormals.push([first + edge, outwardAt(shape, sampleT, sampleU)]);
        else {
          const lower = first + (ring - 1) * edges;
          const next = (edge + 1) % edges;
          indices.push(lower + edge, lower + next, lower + edges + edge,
            lower + next, lower + edges + next, lower + edges + edge);
        }
      }
    }
    const tip = positions.length / 3;
    const tipU = angleU + slant * spine / (tau * fruitRadius);
    const tipT = t + 0.24 * spine / fruitLength;
    positions.push(...rindPoint(shape, tipT, tipU).addScaledVector(up, height + spine).toArray());
    uvs.push(tipU + shape.turn, rindV(tipT));
    for (let edge = 0; edge < edges; edge++) indices.push(tip - edges + edge, tip - edges + (edge + 1) % edges, tip);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const normal = new THREE.Vector3(), opposite = new THREE.Vector3();
  for (let row = 0; row < rings.length; row++) {
    const first = row * stride, last = first + sides;
    if (row === 0 || row === rings.length - 1) {
      for (let i = first; i <= last; i++) normals.setXYZ(i, 0, 0, row === 0 ? -1 : 1);
      continue;
    }
    normal.fromBufferAttribute(normals, first).add(opposite.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  for (const [index, outward] of buriedNormals) normals.setXYZ(index, outward.x, outward.y, outward.z);
  geometry.computeBoundingSphere();
  return geometry;
}

export function fillConcombreNostranoCrate(model, m) {
  const features = rindFeatures();
  const { map, normalMap } = makeRindMaps(features);
  Object.assign(m.textures, { concombreNostrano: map, concombreNostranoNormal: normalMap });
  const rind = m.material({ name: 'Concombre Nostrano', map, normalMap,
    roughness: 0.51, clearcoat: 0.16, clearcoatRoughness: 0.44 }, true);
  const geometries = shapes.map((shape) => cucumberGeometry(shape, features));
  fruitPoses.forEach(([x, y, z, yaw, pitch, roll, length, diameter], i) => {
    const width = diameter / (2 * fruitRadius);
    model.put(geometries[i % geometries.length], rind, [x, y, z], [width, width, length / fruitLength],
      [pitch, yaw, roll, 'YXZ'], tints[i % tints.length]);
  });
  addContactShadows(model, m);
}

function addContactShadows(model, m) {
  const width = crateSize.width - 0.033, depth = crateSize.depth - 0.037;
  const map = paintedTexture(128, 192, (ctx, pixelsWide, pixelsDeep) => {
    ctx.scale(pixelsWide / width, pixelsDeep / depth);
    ctx.translate(width / 2, depth / 2);
    // The scene-wide shadow map is too coarse for the contact at this scale.
    for (const [x, y, z, yaw, , , length, diameter] of fruitPoses) {
      const lift = THREE.MathUtils.smoothstep(y, 0.056, 0.10);
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(-yaw);
      ctx.scale(diameter * (0.57 + 0.18 * lift), length * (0.53 + 0.05 * lift));
      const falloff = ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
      falloff.addColorStop(0, `rgba(14, 18, 12, ${0.72 - 0.46 * lift})`);
      falloff.addColorStop(0.57, `rgba(14, 18, 12, ${0.44 - 0.30 * lift})`);
      falloff.addColorStop(1, 'rgba(14, 18, 12, 0)');
      ctx.fillStyle = falloff;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  });
  m.textures.concombreNostranoContact = map;
  const shadow = m.material({ map, transparent: true, depthWrite: false });
  model.put(plane, shadow, [0, 0.0272, 0], [width, depth, 1], [-Math.PI / 2, 0, 0]);
}
