import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from '../christmas/geometry.js';
import { plane, tau } from '../model.js';
import { paintedTexture } from '../texture.js';
import { crateSize } from './layout.js';

const { lerp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const crateFloor = 0.0265;
const floorWidth = crateSize.width - 0.033;
const floorDepth = crateSize.depth - 0.037;
const tieCenter = new THREE.Vector3(0, 0.042, -0.042);

// Two bunches lie on the crate floor. The two facing the aisle rest across their tapered roots.
const bunches = [
  { x: -0.078, z: -0.058, yaw: -0.12, tilt: 0, size: 0.87, lift: 0 },
  { x: 0.069, z: -0.089, yaw: 0.12, tilt: 0, size: 0.90, lift: 0 },
  { x: -0.065, z: 0.024, yaw: -0.19, tilt: 0.066, size: 0.95, lift: 0.012 },
  { x: 0.056, z: 0.058, yaw: 0.20, tilt: 0.075, size: 0.98, lift: 0.015 },
];

// Shoulder centre, radius, root length and lateral splay, in metres.
const carrots = [
  [-0.041, 0.015, 0.004, 0.0130, 0.137, -0.037],
  [-0.013, 0.016, -0.018, 0.0148, 0.170, -0.015],
  [0.019, 0.017, -0.003, 0.0154, 0.157, 0.019],
  [0.044, 0.015, 0.013, 0.0129, 0.133, 0.035],
  [-0.030, 0.042, 0.009, 0.0132, 0.161, -0.032],
  [0.001, 0.048, 0.008, 0.0157, 0.181, -0.003],
  [0.030, 0.044, 0.000, 0.0140, 0.150, 0.028],
];

// Rings are closer at the shoulder and the tip, where the contour changes most quickly.
const rootProfile = [
  [0.000, 0.015], [0.005, 0.45], [0.016, 0.72], [0.036, 0.90], [0.062, 0.99],
  [0.096, 1.00], [0.143, 0.99], [0.196, 0.96], [0.252, 0.93], [0.310, 0.90],
  [0.373, 0.85], [0.435, 0.80], [0.499, 0.75], [0.563, 0.68], [0.624, 0.60],
  [0.681, 0.52], [0.736, 0.44], [0.786, 0.36], [0.835, 0.28], [0.880, 0.19],
  [0.920, 0.11], [0.954, 0.067], [0.980, 0.044], [1.000, 0.027],
];

const rootColors = [0xf76b17, 0xf96013, 0xff791a, 0xed5912, 0xff7219, 0xf66113, 0xf9761e]
  .map((hex) => new THREE.Color(hex));
const shoulder = new THREE.Color(0xa56931);
const tipOrange = new THREE.Color(0xed9b38);
const rootFibre = new THREE.Color(0xd7a761);
const stalkBase = new THREE.Color(0xaebe60);
const stalkGreen = new THREE.Color(0x789b43);
const leafColors = [0x437633, 0x54812e, 0x356924, 0x5a8638, 0x658d39, 0x497c33, 0x3b702c]
  .map((hex) => new THREE.Color(hex));
const tieShade = new THREE.Color(0x9d4633);
const tieLight = new THREE.Color(0xc46650);

// Each main frond grows from a carrot. Three smaller ones fill gaps below the canopy.
const fronds = [
  [0, -0.077, 0.028, -0.134, -0.60], [1, -0.044, 0.064, -0.190, 0.45],
  [2, 0.035, 0.050, -0.197, -0.20], [3, 0.079, 0.029, -0.132, 0.49],
  [4, -0.066, 0.075, -0.153, -0.40], [5, -0.003, 0.082, -0.209, 0.26],
  [6, 0.062, 0.067, -0.171, 0.53], [4, -0.047, 0.033, -0.099, -0.84],
  [5, 0.014, 0.050, -0.129, -0.55], [6, 0.061, 0.036, -0.095, 0.83],
];

function sweep(path, rings, sides, tint, { ripple = () => 1, squash = 1, turn = 0 } = {}) {
  const across = new THREE.Vector3(1, 0, 0);
  const frames = rings.map(([t, radius]) => {
    const tangent = path.getTangent(t);
    across.addScaledVector(tangent, -across.dot(tangent)).normalize();
    return { t, radius, center: path.getPoint(t), across: across.clone(), above: tangent.cross(across) };
  });
  const colors = new Float32Array(frames.length * (sides + 1) * 3);
  const color = new THREE.Color(), vertex = new THREE.Vector3();
  const geometry = surface(frames.length - 1, sides, (u, v) => {
    const ring = Math.round(v * (frames.length - 1));
    const { t, radius, center, across, above } = frames[ring];
    const angle = u * tau;
    const r = radius * ripple(t, angle);
    tint(color, t, angle).toArray(colors, (ring * (sides + 1) + Math.round(u * sides)) * 3);
    return vertex.copy(center).addScaledVector(across, r * Math.cos(angle))
      .addScaledVector(above, r * Math.sin(angle) * squash).toArray();
  });
  const { normal, uv } = geometry.attributes;
  const seam = new THREE.Vector3(), other = new THREE.Vector3();
  frames.forEach(({ t }, ring) => {
    const first = ring * (sides + 1), last = first + sides;
    seam.fromBufferAttribute(normal, first).add(other.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, seam.x, seam.y, seam.z);
    normal.setXYZ(last, seam.x, seam.y, seam.z);
    for (let i = first; i <= last; i++) uv.setXY(i, uv.getX(i) + turn, t);
  });
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function stem(path, steps, sides, start, end, base, tip) {
  const rings = Array.from({ length: steps + 1 }, (_, i) => [i / steps, lerp(start, end, i / steps)]);
  return sweep(path, rings, sides, (color, t, angle) =>
    color.copy(base).lerp(tip, t).multiplyScalar(0.92 + 0.08 * Math.cos(angle * 3)));
}

function addRoot(parts, spec, pigment, random) {
  const [x, y, z, width, length, splay] = spec;
  const crown = new THREE.Vector3(x + (random() - 0.5) * 0.007, y, z + (random() - 0.5) * 0.020);
  const radius = width * lerp(0.88, 1.09, random());
  const end = crown.clone().add(new THREE.Vector3(splay, 0, length * lerp(0.87, 1.038, random())));
  end.y = lerp(0.004, 0.011, random());
  const bend = (random() - 0.5) * 0.038;
  const middle = crown.clone().lerp(end, 0.67);
  middle.x += bend;
  middle.y += 0.005 + random() * 0.006;
  const start = crown.clone().lerp(end, 0.24);
  start.x -= bend * 0.50;
  start.y = crown.y + 0.003;
  const root = new THREE.CubicBezierCurve3(crown, start, middle, end);
  const phase = random() * tau;
  const fullness = lerp(-0.23, 0.12, random());
  const rings = rootProfile.map(([t, r]) => [t, radius * r * (1 + fullness * Math.sin(Math.PI * t))]);
  parts.roots.push(sweep(root, rings, 16, (color, t, angle) => {
    const grain = Math.cos(3 * angle + phase - 9 * t) * Math.sin(7 * angle - 18 * t);
    return color.copy(pigment)
      .lerp(shoulder, 0.57 * (1 - smoothstep(t + 0.016 * grain, 0.0, 0.077)))
      .lerp(tipOrange, 0.72 * smoothstep(t + grain * 0.016, 0.81, 1.0))
      .multiplyScalar(0.95 + 0.049 * Math.sin(angle) + grain * 0.027);
  }, {
    ripple: (t, a) => 1 + 0.031 * Math.cos(3 * a + phase + 5 * t) + 0.018 * Math.sin(5 * a - 8 * t) +
      0.020 * Math.sin(88 * t + phase + 0.65 * Math.sin(a * 2)),
    squash: 0.92,
    turn: phase / tau,
  }));

  const path = new THREE.CubicBezierCurve3(
    end,
    end.clone().addScaledVector(root.getTangent(1), 0.009),
    end.clone().add(new THREE.Vector3(-bend * 0.7, -end.y * 0.57, 0.018)),
    new THREE.Vector3(end.x + bend * 0.92, 0.001 + 0.40 * end.y, end.z + lerp(0.019, 0.030, random())),
  );
  parts.stems.push(stem(path, 7, 4, radius * 0.026, 0.00007, tipOrange, rootFibre));
  return { crown, root, radius };
}

function blade(mesh, base, tip, plane, width, roll, pigment, light) {
  const direction = tip.clone().sub(base);
  const length = direction.length();
  direction.divideScalar(length);
  const across = direction.clone().cross(plane).normalize().applyAxisAngle(direction, roll);
  const normal = across.clone().cross(direction).normalize();
  const first = mesh.positions.length / 3;

  // A folded ridge follows the midvein. Off-centre shoulders break the leaflet's symmetry.
  function vertex(t, side, span) {
    const bend = Math.sin(Math.PI * t);
    const point = base.clone().lerp(tip, t).addScaledVector(across, side * span + width * 0.20 * bend)
      .addScaledVector(normal, bend * (length * 0.067 + span * (side === 0 ? 0.25 : -0.13)));
    mesh.positions.push(point.x, point.y, point.z);
    const shade = light * (0.83 + 0.20 * t + (side === 0 ? 0.15 : 0.018 * side));
    mesh.colors.push(pigment.r * shade, pigment.g * shade, pigment.b * shade);
  }

  vertex(0, 0, 0);
  for (const [t, spread] of [[0.24, 0.72], [0.49, 1], [0.72, 0.57]]) {
    vertex(t - 0.035, -1, width * spread);
    vertex(t, 0, width * spread);
    vertex(t + 0.049, 1, width * spread * 0.93);
  }
  vertex(1, 0, 0);
  mesh.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  for (let i = first + 1; i <= first + 4; i += 3) {
    mesh.indices.push(i, i + 1, i + 4, i, i + 4, i + 3, i + 1, i + 2, i + 5, i + 1, i + 5, i + 4);
  }
  mesh.indices.push(first + 7, first + 8, first + 10, first + 8, first + 9, first + 10);
}

function pinna(leaves, base, direction, normal, length, pigment, random) {
  const end = base.clone().addScaledVector(direction, length).addScaledVector(normal, -length * 0.09);
  const center = base.clone().lerp(end, 0.48).addScaledVector(normal, length * 0.13);
  const path = new THREE.QuadraticBezierCurve3(base, center, end);
  blade(leaves, base, end, normal, length * 0.013, 0, pigment, 1.15);
  const rows = length > 0.032 ? [0.18, 0.39, 0.59] : [0.22, 0.49];
  for (const row of rows) {
    for (const sign of [-1, 1]) {
      const t = row + (random() - 0.5) * 0.067;
      const from = path.getPoint(t), forward = path.getTangent(t);
      const side = forward.clone().cross(normal).normalize();
      const size = length * (0.57 - t * 0.32) * lerp(0.82, 1.15, random());
      const to = from.clone().addScaledVector(forward, size * 0.69).addScaledVector(side, sign * size * 0.72)
        .addScaledVector(normal, size * (random() - 0.46) * 0.45);
      blade(leaves, from, to, normal, size * lerp(0.16, 0.25, random()),
        (random() - 0.5) * 0.92, pigment, lerp(0.81, 1.17, random()));
    }
  }
  blade(leaves, path.getPoint(0.64), end, normal, length * 0.056, (random() - 0.5) * 0.70, pigment, 1.08);
}

function addFrond(parts, leaves, crown, through, tip, roll, pigment, random) {
  const joint = through.clone().lerp(tip, 0.22).add(new THREE.Vector3(0, 0.009, 0));
  const petiole = new THREE.CatmullRomCurve3([crown, crown.clone().lerp(through, 0.53), through, joint]);
  parts.stems.push(stem(petiole, 8, 5, 0.0021, 0.0010, stalkBase, stalkGreen));
  const apex = joint.clone().lerp(tip, 0.55);
  apex.y += lerp(0.014, 0.033, random());
  const frond = new THREE.QuadraticBezierCurve3(joint, apex, tip);
  parts.stems.push(stem(frond, 8, 5, 0.00105, 0.00015, stalkGreen, pigment));

  const length = frond.getLength();
  for (const row of [0.08, 0.24, 0.40, 0.55, 0.69, 0.82]) {
    for (const sign of [-1, 1]) {
      const t = row + (random() - 0.5) * 0.064;
      const base = frond.getPoint(t), forward = frond.getTangent(t);
      const normal = up.clone().applyAxisAngle(forward, roll + Math.sin(t * 4.5) * 0.23);
      const side = forward.clone().cross(normal).normalize();
      const direction = forward.clone().multiplyScalar(0.57).addScaledVector(side, sign * 0.81)
        .addScaledVector(normal, (random() - 0.49) * 0.33).normalize();
      const spread = length * (0.36 - t * 0.26) * lerp(0.86, 1.18, random());
      pinna(leaves, base, direction, normal, spread, pigment, random);
    }
  }
  blade(leaves, frond.getPoint(0.88), tip, up, length * 0.018, roll, pigment, 1.10);
}

function binding() {
  const points = Array.from({ length: 22 }, (_, i) => {
    const t = i / 21, angle = tau * (t * 1.75 + 0.16);
    return tieCenter.clone().add(new THREE.Vector3(0.0081 * Math.cos(angle), 0.0063 * Math.sin(angle),
      (t - 0.50) * 0.0055 + 0.0009 * Math.cos(angle)));
  });
  return stem(new THREE.CatmullRomCurve3(points), 28, 5, 0.00110, 0.00094, tieShade, tieLight);
}

function crateContactShadow(roots, canopies) {
  return paintedTexture(192, 288, (ctx, width, height) => {
    ctx.translate(width / 2, height / 2);
    ctx.scale(width / floorWidth, height / floorDepth);

    function shadow(point, angle, width, length, opacity) {
      ctx.save();
      ctx.translate(point.x, point.z);
      ctx.rotate(angle);
      ctx.scale(width, length);
      const falloff = ctx.createRadialGradient(0, 0, 0.13, 0, 0, 1);
      falloff.addColorStop(0, `rgba(10, 8, 5, ${opacity})`);
      falloff.addColorStop(0.58, `rgba(10, 8, 5, ${opacity * 0.46})`);
      falloff.addColorStop(1, 'rgba(10, 8, 5, 0)');
      ctx.fillStyle = falloff;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    for (const { point, angle } of canopies) shadow(point, angle, 0.082, 0.106, 0.28);
    for (const { root, radius, matrix, size } of roots) {
      const from = root.getPoint(0.05).applyMatrix4(matrix);
      const to = root.getPoint(0.85).applyMatrix4(matrix);
      const delta = to.clone().sub(from);
      const angle = -Math.atan2(delta.x, delta.z);
      const center = root.getPoint(0.37).applyMatrix4(matrix);
      const height = center.y - crateFloor;
      const spread = 0.38 * height;
      center.x -= 0.22 * height;
      center.z -= 0.14 * height;
      shadow(center, angle, radius * size * 1.04 + spread, delta.length() * 0.75,
        lerp(0.48, 0.17, smoothstep(height, 0.012, 0.065)));
    }
  });
}

const fullBunches = [...bunches,
  { x: -0.087, z: -0.044, yaw: -0.08, tilt: 0.014, size: 0.96, lift: 0.069 },
  { x: 0.084, z: -0.039, yaw: 0.11, tilt: 0.015, size: 0.94, lift: 0.068 },
  { x: -0.076, z: 0.091, yaw: -0.088, tilt: 0.12, size: 0.96, lift: 0.081 },
  { x: 0.069, z: 0.085, yaw: 0.085, tilt: 0.11, size: 0.94, lift: 0.079 },
];

export function fillBunchCarrotCrate(model, m, skin, random, full = false) {
  skin.wrapS = THREE.RepeatWrapping;
  const materials = {
    roots: m.material({ name: 'Bunch carrot skin', vertexColors: true, map: skin,
      bumpMap: skin, bumpScale: 0.00027, roughness: 0.57 }),
    stems: m.material({ name: 'Bunch carrot stems and ties', vertexColors: true, roughness: 0.76 }),
    leaves: m.material({ name: 'Bunch carrot foliage', vertexColors: true, side: THREE.DoubleSide, roughness: 0.78 }),
  };
  const parts = { roots: [], stems: [], leaves: [] };
  const rootShadows = [], canopyShadows = [];
  for (const [i, { x, z, yaw, tilt, size, lift }] of (full ? fullBunches : bunches).entries()) {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, crateFloor + lift, z), rotation,
      new THREE.Vector3(size, size, size));
    const bunch = { roots: [], stems: [] };
    const roots = carrots.map((spec, j) => addRoot(bunch, spec, rootColors[(j + 2 * i) % rootColors.length], random));
    rootShadows.push(...roots.map(({ root, radius }) => ({ root, radius, matrix, size })));
    canopyShadows.push({ point: new THREE.Vector3(-0.012, 0, -0.127).applyMatrix4(matrix), angle: -yaw });
    const leaves = { positions: [], colors: [], indices: [] };
    for (const [j, [root, tx, ty, tz, roll]] of fronds.entries()) {
      const angle = root * tau / carrots.length + 0.28;
      const through = tieCenter.clone().add(new THREE.Vector3(0.0052 * Math.cos(angle),
        0.0037 * Math.sin(angle), (random() - 0.5) * 0.004));
      const tip = new THREE.Vector3(tx + (random() - 0.5) * 0.023, ty + (random() - 0.5) * 0.019, tz * lerp(0.91, 1.06, random()));
      addFrond(bunch, leaves, roots[root].crown, through, tip, roll, leafColors[(j + i) % leafColors.length], random);
    }
    bunch.stems.push(binding());
    const foliage = new THREE.BufferGeometry();
    foliage.setAttribute('position', new THREE.Float32BufferAttribute(leaves.positions, 3));
    foliage.setAttribute('color', new THREE.Float32BufferAttribute(leaves.colors, 3));
    foliage.setIndex(leaves.indices);
    foliage.computeVertexNormals();
    parts.leaves.push(foliage.applyMatrix4(matrix));
    for (const type of ['roots', 'stems']) parts[type].push(...bunch[type].map((geometry) => geometry.applyMatrix4(matrix)));
  }

  // The crate and its copies render the product in three batches regardless of bundle count.
  for (const [type, geometries] of Object.entries(parts)) {
    const geometry = mergeGeometries(geometries);
    model.put(geometry, materials[type], [0, 0, 0]);
    geometries.forEach((part) => part.dispose());
  }

  const contact = crateContactShadow(rootShadows, canopyShadows);
  m.textures['bunch-carrot-contact'] = contact;
  const shadow = m.material({ name: 'Bunch carrot contact shadow', map: contact, transparent: true, depthWrite: false });
  model.put(plane, shadow, [0, crateFloor + 0.0005, 0], [floorWidth, floorDepth, 1], [-Math.PI / 2, 0, 0]);
}
