import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, tau } from '../model.js';

const { lerp, smoothstep } = THREE.MathUtils;
const atlasPad = 10 / 384;
const layers = [
  { count: 6, length: 0.229, width: 0.061, spread: 0.067, rows: 25, columns: 10 },
  { count: 5, length: 0.215, width: 0.049, spread: 0.046, rows: 16, columns: 8 },
  { count: 5, length: 0.192, width: 0.034, spread: 0.028, rows: 11, columns: 6 },
];

function across(u) {
  const side = 1 - 2 * u;
  return side * (0.64 + 0.36 * Math.abs(side));
}

function along(v) {
  return lerp(v, smoothstep(v, 0, 1), 0.62);
}

function leaf(layer, angle, index, random) {
  const spec = layers[layer];
  const phase = random() * tau;
  const width = spec.width * (0.83 + 0.31 * random());
  const length = spec.length * (0.91 + 0.18 * random());
  const lift = (random() - 0.5) * 0.009;
  const curl = 0.10 + 0.15 * random() + layer * 0.035;
  const sweep = (random() - 0.5) * 0.27;
  const twist = (random() - 0.5) * 0.010;
  const ruffle = 0.69 + random() * 0.52;
  const tipTaper = 0.43 + 0.20 * random();
  const geometry = surface(spec.rows, spec.columns, (u, v) => {
    const s = across(u), t = along(v), edge = Math.abs(s);
    const lamina = Math.sin(Math.PI * t) ** 0.54;
    const rim = smoothstep(edge, 0.45, 1) * smoothstep(t, 0.15, 0.57);
    const tip = smoothstep(t, 0.63, 1);
    const wave = Math.sin(t * 28 + phase + s * 2.8 + 0.34 * Math.sin(t * 12 + phase));
    const crinkle = wave + 0.33 * Math.sin(t * 51 - s * 3.1 + phase * 1.4);
    const contour = 0.064 + 0.94 * smoothstep(t, 0.024, 0.59) * (1 - tipTaper * tip);
    const roundedTip = 0.038 * (1 - Math.sqrt(1 - 0.88 * s * s)) * tip;
    const reach = t * length + rim * 0.0036 * wave - roundedTip;
    const height = reach / spec.length;
    const open = Math.sin(height * 1.52) ** 1.23 * (1 - curl * smoothstep(height, 0.71, 1));
    const spine = (0.014 - 0.003 * layer) * (1 - 0.42 * t) + (spec.spread + lift) * open;
    const spread = width * contour * (1 + crinkle * rim * 0.085 * ruffle);
    const phi = angle + s * Math.atan2(spread, spine * 0.86) + sweep * t ** 1.45;
    const rib = Math.exp(-((edge / (0.21 - 0.12 * t)) ** 2)) * (0.0042 - 0.0032 * t);
    const fold = lamina * (0.0025 * Math.sin(t * 31 - edge * 6.3 + phase) * Math.sin(t * 17 + s * 7.2)
      + 0.0014 * Math.sin(t * 47 + s * 17 - phase));
    // Wrap each blade past its neighbor. One margin lifts slightly while the other tucks underneath.
    const overlap = smoothstep(t, 0.12, 0.59) * s * (0.014 + twist - 0.002 * layer);
    const radial = spine + rib + fold + overlap - 0.004 * s * s * lamina
      + rim * ruffle * (0.0034 * crinkle + 0.0038 * Math.sin(t * 12 + s * 4 + phase));
    return [Math.sin(phi) * radial, Math.cos(phi) * radial * 0.78, -0.105 + layer * 0.005 + reach];
  });

  const { uv } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  const shade = 0.81 + random() * 0.20, tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), t = along(uv.getY(i));
    const s = across(u), edge = Math.abs(s);
    const cavity = (1 - smoothstep(t, 0.08, 0.83)) * (0.10 + layer * 0.085);
    const variation = 0.035 * Math.sin(t * 17 - s * 5 + phase) * smoothstep(t, 0.15, 0.65);
    const light = shade * (1 - cavity + variation - edge * edge * 0.045);
    tint.setRGB(light * (0.92 + 0.076 * layer), light * (0.98 + 0.046 * layer), light * 0.89);
    tint.toArray(colors, i * 3);
    uv.setXY(i, (1 - s) / 2, t);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Outer blades alternate between the two photographed faces, and the heart uses its own crop.
  const tile = layer === 2 ? 2 : (index + layer) % 3 === 0 ? 0 : 1;
  return atlasUV(geometry, tile, 2, 2, atlasPad, atlasPad);
}

function stalk(phase) {
  const profile = [[0, -0.117], [0.007, -0.118], [0.013, -0.118], [0.017, -0.115],
    [0.019, -0.108], [0.018, -0.097], [0.015, -0.082], [0, -0.078]];
  const geometry = surface(profile.length - 1, 20, (u, v) => {
    const [radius, z] = profile[Math.round(v * (profile.length - 1))];
    const angle = u * tau;
    const flutes = 1 + 0.068 * Math.cos(angle * 6 + phase) + 0.038 * Math.sin(angle * 9 - phase);
    return [Math.cos(angle) * radius * flutes, Math.sin(angle) * radius * flutes * 0.83,
      z + radius * 0.13 * Math.sin(angle * 4 + phase)];
  });
  const { uv, position } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  const cut = new THREE.Color(0xfff5d9), rind = new THREE.Color(0xb7b77e), tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    tint.copy(cut).lerp(rind, smoothstep(uv.getY(i), 0.32, 0.87)).toArray(colors, i * 3);
    uv.setXY(i, 0.5 - position.getX(i) / 0.044, 0.5 + position.getY(i) / 0.038);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return atlasUV(geometry, 3, 2, 2, atlasPad, atlasPad);
}

function head(seed) {
  const random = randomFrom(seed), start = tau * random();
  const parts = [stalk(start)];
  layers.forEach(({ count }, layer) => {
    for (let index = 0; index < count; index++) {
      const angle = start + index * tau / count + layer * 0.52 + (random() - 0.5) * 0.26;
      parts.push(leaf(layer, angle, index, random));
    }
  });
  const geometry = mergeGeometries(parts);
  geometry.name = 'Laitue romaine';
  return geometry;
}

// Offset alternating crowns and stem ends along the slope, like loose heads laid by hand.
const crateHeads = [
  { shape: 0, x: -0.073, z: -0.165, pitch: -0.18, yaw: -0.22, roll: -0.12, scale: [1.04, 0.97, 0.94] },
  { shape: 1, x: 0.078, z: -0.149, pitch: -0.08, yaw: 2.89, roll: 0.19, scale: [0.95, 1.00, 0.91] },
  { shape: 2, x: -0.084, z: -0.005, pitch: -0.22, yaw: 0.43, roll: 0.19, scale: [1.08, 0.97, 1.02] },
  { shape: 0, x: 0.068, z: 0.031, pitch: -0.22, yaw: 3.44, roll: -0.32, scale: [0.98, 0.98, 0.94] },
  { shape: 1, x: -0.077, z: 0.143, pitch: -0.23, yaw: -0.18, roll: -0.08, scale: [1.06, 1.09, 0.93] },
  { shape: 2, x: 0.083, z: 0.169, pitch: -0.33, yaw: 3.70, roll: 0.32, scale: [0.96, 1.07, 0.96] },
];

export function fillRomaineCrate(model, m) {
  const map = m.textures['salad-romaine-leaves'];
  const normalMap = m.textures['salad-romaine-relief'];
  normalMap.colorSpace = THREE.NoColorSpace;
  const material = m.material({ map, normalMap, normalScale: new THREE.Vector2(0.64, 0.64),
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.56,
    clearcoat: 0.12, clearcoatRoughness: 0.41 }, true);
  const shapes = [19431, 52847, 74319].map(head);
  const pose = new THREE.Object3D(), point = new THREE.Vector3();
  for (const { shape, x, z, pitch, yaw, roll, scale } of crateHeads) {
    const geometry = shapes[shape];
    const rotation = [pitch, yaw, roll, 'YXZ'];
    pose.rotation.set(...rotation);
    pose.scale.set(...scale);
    pose.updateMatrix();
    const { position } = geometry.attributes;
    let lowest = Infinity;
    for (let i = 0; i < position.count; i++) {
      lowest = Math.min(lowest, point.fromBufferAttribute(position, i).applyMatrix4(pose.matrix).y);
    }
    // Rest the lowest leaf on the top of the crate floor (26.5 mm).
    model.put(geometry, material, [x, 0.027 - lowest, z], scale, rotation);
  }
}
