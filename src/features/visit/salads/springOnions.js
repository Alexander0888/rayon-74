import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { plane, tau } from '../model.js';
import { paintedTexture } from '../texture.js';

const { lerp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

// Crate-local poses in metres, with roots facing the aisle. The front leaves rest over the back row.
const bunches = [
  { x: -0.116, y: 0.028, z: 0.216, yaw: -0.153, size: 0.99, tipLift: 0.015 },
  { x: -0.005, y: 0.029, z: 0.220, yaw: 0.017, size: 1.02, tipLift: 0.018 },
  { x: 0.111, y: 0.028, z: 0.189, yaw: 0.163, size: 0.99, tipLift: 0.023 },
  { x: -0.112, y: 0.028, z: -0.024, yaw: -0.091, size: 0.86, tipLift: 0.004 },
  { x: -0.009, y: 0.028, z: -0.008, yaw: -0.094, size: 0.92, tipLift: 0.003 },
  { x: 0.111, y: 0.028, z: -0.040, yaw: 0.071, size: 0.83, tipLift: 0.006 },
];

// Sections run from the basal plate up to the end of the pale tubular sheath.
const bulbProfile = [
  [0.000, 0.010], [0.010, 0.25], [0.030, 0.51], [0.058, 0.74], [0.091, 0.91],
  [0.131, 1.00], [0.181, 0.99], [0.235, 0.89], [0.299, 0.75], [0.367, 0.56],
  [0.439, 0.42], [0.523, 0.33], [0.611, 0.31], [0.701, 0.31], [0.798, 0.29],
  [0.877, 0.25], [0.946, 0.17], [1.000, 0.01],
];
const plants = [
  { side: -1, x: -0.031, z: 0.005, radius: 0.0172, rise: 0, stretch: -0.009 },
  { side: 0, x: 0.002, z: 0.015, radius: 0.0220, rise: 0.005, stretch: 0.050 },
  { side: 1, x: 0.033, z: -0.007, radius: 0.0184, rise: 0.001, stretch: 0.023 },
];
const blades = [
  { start: 0.79, length: 0.271, splay: -0.008, height: 0.014, width: 0.0064, twist: -0.30 },
  { start: 0.64, length: 0.231, splay: -0.030, height: -0.006, width: 0.0059, twist: 0.67 },
  { start: 0.70, length: 0.251, splay: 0.028, height: 0.003, width: 0.0069, twist: -0.54 },
  { start: 0.86, length: 0.223, splay: 0.012, height: 0.022, width: 0.0049, twist: 0.35 },
];

const pearl = new THREE.Color(0xf2ebdb);
const warmIvory = new THREE.Color(0xe1d4b8);
const basalPlate = new THREE.Color(0xad9066);
const sheathGreen = new THREE.Color(0xb2c27c);
const collarGreen = new THREE.Color(0x739247);
const greens = [0x3e763c, 0x2e6238, 0x557b33, 0x417647, 0x34683c].map((hex) => new THREE.Color(hex));
const freshGreen = new THREE.Color(0x8bab53);
const cutEdge = new THREE.Color(0xaac378);
const cutInterior = new THREE.Color(0x2a4b2a);
const rootStart = new THREE.Color(0xb59a6e);
const rootTips = [0xe7d4ab, 0xd9bf95, 0xc4a780].map((hex) => new THREE.Color(hex));
const cotton = new THREE.Color(0xece6d6);
const cottonShade = new THREE.Color(0xbeb7a2);

function skinTexture() {
  const random = randomFrom(26419);
  const texture = paintedTexture(128, 256, (ctx, width, height) => {
    const texels = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const along = tau * y / height;
      for (let x = 0; x < width; x++) {
        const across = tau * x / width;
        const fibre = across + 0.011 * Math.sin(along * 2 + across * 3) + 0.009 * Math.cos(along * 3 - across * 5);
        const ribs = 6 * Math.cos(13 * fibre) + 3 * Math.sin(21 * fibre + 0.3 * Math.sin(along));
        const mottling = 5 * Math.cos(5 * across - 0.4 * Math.sin(along)) * Math.sin(along * 2 + across);
        const grain = random();
        const shade = 237 + ribs + mottling + (grain > 0.98 ? 11 : 5 * (grain - 0.5));
        const i = (y * width + x) * 4;
        texels.data[i] = texels.data[i + 1] = texels.data[i + 2] = shade;
        texels.data[i + 3] = 255;
      }
    }
    ctx.putImageData(texels, 0, 0);
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

function contactTexture() {
  return paintedTexture(64, 64, (ctx) => {
    const shadow = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    shadow.addColorStop(0, '#090c08ad');
    shadow.addColorStop(0.45, '#090c086f');
    shadow.addColorStop(0.76, '#090c081b');
    shadow.addColorStop(1, '#090c0800');
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, 64, 64);
  });
}

function sweep(curve, sections, sides, tint, twist = 0) {
  const across = new THREE.Vector3();
  // Transport the cross-section along the curve so curled leaves and roots keep smooth highlights.
  const rings = sections.map(([t, radius, depth], i) => {
    const tangent = curve.getTangentAt(t);
    if (i === 0) across.crossVectors(tangent, up).normalize();
    across.addScaledVector(tangent, -across.dot(tangent)).normalize();
    return { t, radius, depth, center: curve.getPointAt(t), across: across.clone(), below: tangent.cross(across) };
  });
  const position = new THREE.Vector3(), color = new THREE.Color();
  const colors = new Float32Array(rings.length * (sides + 1) * 3);
  const geometry = surface(rings.length - 1, sides, (u, v) => {
    const ring = Math.round(v * (rings.length - 1));
    const { t, radius, depth, center, across, below } = rings[ring];
    const angle = u * tau + Math.PI / 2 + twist * t;
    const ripple = 1 + 0.029 * Math.sin(3 * angle + 3.4 * t) + 0.018 * Math.cos(5 * angle - 7 * t);
    tint(color, t, angle, ring).toArray(colors, (ring * (sides + 1) + Math.round(u * sides)) * 3);
    return position.copy(center).addScaledVector(across, radius * Math.cos(angle) * ripple)
      .addScaledVector(below, depth * Math.sin(angle) * ripple).toArray();
  });
  const { normal, uv } = geometry.attributes;
  const first = new THREE.Vector3(), last = new THREE.Vector3();
  rings.forEach(({ t }, ring) => {
    const start = ring * (sides + 1), end = start + sides;
    first.fromBufferAttribute(normal, start).add(last.fromBufferAttribute(normal, end)).normalize();
    normal.setXYZ(start, first.x, first.y, first.z);
    normal.setXYZ(end, first.x, first.y, first.z);
    for (let i = start; i <= end; i++) uv.setY(i, t);
  });
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function bulbMesh(stem, radius, stretch, phase) {
  const sections = bulbProfile.map(([t, profile]) =>
    [t + stretch * Math.sin(Math.PI * t), radius * profile, radius * profile * 0.88]);
  return sweep(stem, sections, 12, (color, t, angle) => {
    const streak = Math.sin(5 * angle - 4 * t + phase) * Math.cos(3 * angle + 2 * t);
    const pigment = t + streak * 0.024;
    return color.copy(pearl)
      .lerp(warmIvory, 0.34 + 0.26 * Math.sin(angle + phase))
      .lerp(basalPlate, 0.91 * (1 - smoothstep(t, 0.012, 0.094)))
      .lerp(sheathGreen, smoothstep(pigment, 0.25, 0.63))
      .lerp(collarGreen, smoothstep(pigment, 0.60, 0.95))
      .multiplyScalar(0.91 - 0.062 * Math.sin(angle) + 0.023 * streak);
  }, phase * 0.12);
}

function leafMesh(stem, { start, length, splay, height, width, twist }, side, lift, green, trimmed, jitter) {
  const base = stem.getPointAt(start);
  const emerge = stem.getPointAt(start + 0.08);
  emerge.x += splay * 0.125;
  emerge.y += height * 0.13;
  const tip = vector(emerge.x + side * 0.016 + splay + jitter(0.035),
    0.044 + height + lift + jitter(0.017), -length + jitter(0.031));
  const shoulder = emerge.clone().lerp(tip, 0.50);
  shoulder.x += jitter(0.024);
  shoulder.y += 0.008 + jitter(0.017);
  const curve = new THREE.CatmullRomCurve3([base, emerge, shoulder, tip]);
  const steps = 14;
  const sections = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const spread = lerp(0.32, 1, smoothstep(t, 0, 0.24));
    const taper = (1 - 0.25 * smoothstep(t, 0.38, 0.77)) *
      (1 - (trimmed ? 0.13 : 0.985) * smoothstep(t, 0.76, 1));
    const radius = width * spread * taper;
    return [t, radius, radius * lerp(0.87, 0.47, t)];
  });
  if (trimmed) {
    const [, radius, depth] = sections.at(-1);
    sections.push([1, radius * 0.68, depth * 0.66], [0.968, radius * 0.61, depth * 0.61], [0.944, 0.00008, 0.00008]);
  }
  return sweep(curve, sections, 8, (color, t, angle, ring) => {
    color.copy(green).lerp(freshGreen, 0.67 * (1 - smoothstep(t, 0.04, 0.49)));
    color.multiplyScalar(0.91 - 0.109 * Math.sin(angle) + 0.054 * Math.sin(3 * angle - 2.6 * t));
    if (trimmed && ring >= steps) color.lerp(ring > steps + 1 ? cutInterior : cutEdge, ring === steps ? 0.40 : 0.93);
    return color;
  }, twist);
}

function fibre(points, steps, sides, radius, endRadius, base, tip) {
  const curve = new THREE.CatmullRomCurve3(points);
  const sections = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, thickness = lerp(radius, endRadius, t);
    return [t, thickness, thickness];
  });
  return sweep(curve, sections, sides, (color, t, angle) =>
    color.copy(base).lerp(tip, t).multiplyScalar(0.94 + 0.06 * Math.cos(angle)));
}

function rootlets(base, random) {
  const count = 8 + Math.floor(random() * 3);
  return Array.from({ length: count }, (_, i) => {
    const angle = i * tau / count + random() * 0.52;
    const length = 0.012 + random() * 0.021;
    const x = Math.cos(angle), y = Math.sin(angle);
    const spread = 0.005 + random() * 0.013;
    const root = [
      vector(base.x + x * 0.0044, base.y + y * 0.0035, base.z - 0.002),
      vector(base.x + x * spread * 0.60 + (random() - 0.5) * 0.007, base.y + y * 0.009, base.z + length * 0.34),
      vector(base.x + x * spread, Math.max(0.002, base.y * 0.64 + y * 0.007), base.z + length * 0.72),
      vector(base.x + x * spread + (random() - 0.5) * 0.010, 0.002 + random() * 0.014, base.z + length),
    ];
    return fibre(root, 5, 3, 0.00042 + random() * 0.00030, 0.00009, rootStart, rootTips[i % rootTips.length]);
  });
}

function binding() {
  const wrap = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24, angle = Math.PI * 0.46 + tau * 1.72 * (t - 1);
    return vector(0.0161 * Math.cos(angle), 0.042 + 0.0131 * Math.sin(angle),
      -0.089 + (t - 0.5) * 0.0058 + 0.0012 * Math.cos(angle));
  });
  const knot = wrap.at(-1);
  return [
    fibre(wrap, 28, 5, 0.00083, 0.00078, cottonShade, cotton),
    fibre([knot, vector(0.005, 0.057, -0.088), vector(0.010, 0.056, -0.092), vector(0.013, 0.050, -0.096)],
      8, 4, 0.00127, 0.00031, cotton, cottonShade),
    fibre([knot, vector(-0.002, 0.059, -0.088), vector(-0.008, 0.056, -0.085), vector(-0.009, 0.052, -0.082)],
      7, 4, 0.00091, 0.00030, cottonShade, cotton),
  ];
}

export function fillSpringOnionCrate(model, m, random) {
  const skin = skinTexture();
  skin.anisotropy = m.textures['salad-produce-skins'].anisotropy;
  m.textures['salad-onion-skin'] = skin;
  const bulbs = { parts: [], material: m.material({ map: skin, bumpMap: skin, bumpScale: 0.00009,
    vertexColors: true, roughness: 0.49 }) };
  const leaves = { parts: [], material: m.material({ map: skin, bumpMap: skin, bumpScale: 0.00017,
    vertexColors: true, roughness: 0.56 }) };
  const fibres = { parts: [], material: m.material({ vertexColors: true, roughness: 0.87 }) };
  const contact = contactTexture();
  m.textures['salad-onion-contact'] = contact;
  const contactShadow = m.material({ map: contact, transparent: true, depthWrite: false });
  const jitter = (range) => (random() - 0.5) * range;

  for (const [index, { x, y, z, yaw, size, tipLift }] of bunches.entries()) {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, jitter(0.063), 'YXZ'));
    const matrix = new THREE.Matrix4().compose(vector(x, y, z), rotation, vector(size, size, size));
    for (const [plant, { side, x, z, radius, rise, stretch }] of plants.entries()) {
      const width = radius * (1 + jitter(0.28));
      const base = vector(x + jitter(0.010), width * 0.90 + rise, z + jitter(0.018));
      const tie = vector(side * 0.008 + jitter(0.0025), side === 0 ? 0.048 : 0.037 + jitter(0.003), -0.089);
      const stem = new THREE.CatmullRomCurve3([
        base, vector(base.x * 1.05 + jitter(0.006), base.y + 0.002, base.z - 0.024),
        vector(base.x * 0.74, lerp(base.y, tie.y, 0.64), -0.047),
        tie, vector(tie.x * 1.31, tie.y + 0.005, -0.133),
      ]);
      bulbs.parts.push(bulbMesh(stem, width, stretch + jitter(0.072), random() * tau).applyMatrix4(matrix));
      const foot = stem.getPointAt(0.18).applyMatrix4(matrix);
      model.put(plane, contactShadow, [foot.x, 0.027, foot.z],
        [width * size * 3.5, width * size * 3.8, 1], [-Math.PI / 2, 0, yaw]);
      for (const [i, blade] of blades.entries()) {
        const green = greens[(index + plant * 2 + i) % greens.length];
        const trimmed = random() < (i === 2 ? 0.82 : 0.14);
        leaves.parts.push(leafMesh(stem, blade, side, tipLift, green, trimmed, jitter).applyMatrix4(matrix));
      }
      fibres.parts.push(...rootlets(base, random).map((root) => root.applyMatrix4(matrix)));
    }
    fibres.parts.push(...binding().map((cord) => cord.applyMatrix4(matrix)));
  }

  // Batch the whole crate by material so the small details do not add draw calls per onion.
  for (const { parts, material } of [bulbs, leaves, fibres]) {
    model.put(mergeGeometries(parts), material, [0, 0, 0]);
    parts.forEach((part) => part.dispose());
  }
}
