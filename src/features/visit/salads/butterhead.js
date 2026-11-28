import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, lathe, tau } from '../model.js';

const { smoothstep } = THREE.MathUtils;
const crateFloor = 0.0265;

// Spine profiles run from the stem to the tip as [radius, height] control points.
const layers = [
  { count: 6, grid: [19, 12], spread: 0.76, lip: 0.094, blade: 0x55922d, edge: 0x96bd4d, tiles: [0, 1],
    spine: [[0.035, 0.035], [0.42, 0.10], [1.06, 0.15], [1.01, 0.43]] },
  { count: 6, grid: [17, 11], spread: 0.86, lip: 0.076, blade: 0x6ea633, edge: 0xa8c85a, tiles: [0, 2],
    spine: [[0.032, 0.060], [0.35, 0.21], [0.86, 0.30], [0.85, 0.63]] },
  { count: 5, grid: [13, 10], spread: 0.94, lip: 0.063, blade: 0x80b13d, edge: 0xb9d36e, tiles: [1, 2],
    spine: [[0.026, 0.14], [0.26, 0.34], [0.69, 0.52], [0.60, 0.79]] },
  { count: 5, grid: [11, 10], spread: 1.01, lip: 0.052, blade: 0x96bc47, edge: 0xc9da7b, tiles: [2, 3],
    spine: [[0.024, 0.36], [0.18, 0.54], [0.49, 0.77], [0.35, 0.91]] },
  { count: 3, grid: [10, 8], spread: 1.27, lip: 0.039, blade: 0xb2cb62, edge: 0xd8e39a, tiles: [2, 3],
    spine: [[0.018, 0.57], [0.105, 0.72], [0.28, 0.94], [0.072, 0.93]] },
];

function leafGeometry(layer, yaw, openness, random) {
  const phase = random() * tau;
  const reach = (0.942 + random() * 0.11) * openness;
  const rise = (0.91 + random() * 0.17) / openness;
  const spread = layer.spread * (0.90 + random() * 0.20);
  const sweep = (random() - 0.5) * 0.17;
  const terminalCurl = (random() - 0.5) * 0.12;
  const tint = 0.81 + random() * 0.33;
  const spine = new THREE.CubicBezierCurve(
    ...layer.spine.map(([r, h], i) => new THREE.Vector2(r * reach + (i === 3 ? terminalCurl : 0), h * rise)),
  );
  const center = new THREE.Vector2();
  const geometry = surface(...layer.grid, (u, v) => {
    const angle = (0.5 - u) * Math.PI;
    const x = Math.sin(angle);
    const taper = smoothstep(v, 0.02, 0.72);
    const rim = Math.max(smoothstep(Math.abs(x), 0.52, 1), smoothstep(v, 0.80, 1));
    const ripple = 0.76 * Math.sin(9 * v + 5.3 * x + phase) + 0.24 * Math.cos(19 * v - 3.1 * x + phase);
    const t = v - smoothstep(v, 0.32, 1) * (0.29 * (1 - Math.cos(angle)) + 0.025 * (1 + ripple));
    spine.getPoint(t, center);
    // Adjacent blades overlap in the same direction around the head.
    const heading = yaw + x * spread * (0.08 + 0.92 * taper) + sweep * t * t;
    const roll = rim * rim * taper * layer.lip;
    const pleats = taper * (0.028 * Math.sin(19 * t + 9 * x + phase) * Math.sin(14 * t - 7 * x)
      + 0.012 * Math.cos(27 * t - 14 * x + phase));
    const vein = 0.024 * Math.exp(-138 * x * x) * Math.sin(Math.PI * t);
    const radius = center.x * (1 + 0.14 * x * taper) + roll * (0.66 * ripple - 0.36) + pleats;
    const height = center.y + center.x * x * x * taper * 0.115 + roll * ripple + vein + pleats * 0.77;
    return [Math.sin(heading) * radius, height, Math.cos(heading) * radius];
  });

  const base = new THREE.Color(0x78884a);
  const blade = new THREE.Color(layer.blade);
  const edge = new THREE.Color(layer.edge);
  const color = new THREE.Color();
  const { uv } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const x = 1 - 2 * uv.getX(i);
    const t = uv.getY(i);
    const rim = Math.max(smoothstep(Math.abs(x), 0.61, 1), smoothstep(t, 0.86, 1)) * smoothstep(t, 0.14, 0.46);
    const mottle = Math.sin(t * 17 + x * 5 + phase) * Math.cos(t * 13 - x * 9);
    const exposed = smoothstep(t, 0.10, 0.79);
    const margin = rim ** 3 * 0.40 + 0.10 * t * t + 0.085 * mottle;
    color.copy(base).lerp(blade, smoothstep(t, 0.03, 0.47));
    color.lerp(edge, Math.max(0, margin));
    color.multiplyScalar(tint * (0.38 + 0.62 * exposed) * (1 + 0.12 * mottle));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const tile = layer.tiles[Math.floor(random() * layer.tiles.length)];
  return atlasUV(geometry, tile, 2, 2, 0.025, 0.025);
}

function heartBase() {
  // The stem and compressed inner leaves close the gaps beneath the open blades.
  const geometry = lathe([
    [0, 0.002], [0.074, 0.002], [0.098, 0.012], [0.109, 0.036],
    [0.123, 0.083], [0.23, 0.16], [0.30, 0.28], [0.35, 0.45],
    [0.34, 0.56], [0.27, 0.68], [0.16, 0.78], [0, 0.81],
  ], 18);
  const cut = new THREE.Color(0xc2c790), skin = new THREE.Color(0x3d651f);
  const heart = new THREE.Color(0x8ea64a), color = new THREE.Color();
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    color.copy(cut).lerp(skin, smoothstep(y, 0.008, 0.082)).lerp(heart, smoothstep(y, 0.52, 0.81));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return atlasUV(geometry, 3, 2, 2, 0.025, 0.025);
}

function headGeometry(seed, openness) {
  const random = randomFrom(seed);
  const parts = [heartBase()];
  const origin = new THREE.Vector2((random() - 0.5) * 0.12, (random() - 0.5) * 0.14);
  const spine = new THREE.Vector2((random() - 0.5) * 0.17, (random() - 0.5) * 0.16);
  for (const [ring, layer] of layers.entries()) {
    const startAngle = 2.40 * ring + (random() - 0.5) * 0.7;
    for (let i = 0; i < layer.count; i++) {
      const yaw = startAngle + i * tau / layer.count + (random() - 0.5) * 0.25;
      const leaf = leafGeometry(layer, yaw, openness, random);
      leaf.translate(origin.x * Math.cos(yaw) + spine.x * ring / 4, (random() - 0.5) * 0.035,
        origin.y * Math.sin(yaw) + spine.y * ring / 4);
      parts.push(leaf);
    }
  }
  const head = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return head;
}

export function makeButterhead(m) {
  // Four photographed leaf surfaces share one color atlas and one relief atlas.
  const map = m.textures['salad-salade-pommee-leaf'];
  const relief = m.textures['salad-salade-pommee-relief'];
  // The red and green channels carry height and roughness, respectively.
  relief.colorSpace = THREE.NoColorSpace;
  const material = m.material({
    map, bumpMap: relief, roughnessMap: relief, bumpScale: 0.00076,
    side: THREE.DoubleSide, vertexColors: true, roughness: 0.86,
    clearcoat: 0.11, clearcoatRoughness: 0.46,
  }, true);
  material.name = 'Salade pommée';
  return { heads: [headGeometry(74871, 1.02), headGeometry(35937, 0.96)], material };
}

export function fillButterheadCrate(model, { heads, material }, random) {
  const pose = new THREE.Object3D();
  const vertex = new THREE.Vector3();
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 2; column++) {
      const head = heads[(row + column) % heads.length];
      const size = 0.082 + random() * 0.011;
      const x = (column - 0.5) * 0.166 + (random() - 0.5) * 0.017;
      const z = (row - 1) * 0.169 + (random() - 0.5) * 0.026;
      const scale = [size, size * (1.03 + random() * 0.22), size * (0.98 + random() * 0.19)];
      const rotation = [(random() - 0.5) * 0.42, random() * tau, (random() - 0.5) * 0.42, 'YXZ'];
      pose.scale.fromArray(scale);
      pose.rotation.set(...rotation);
      pose.updateMatrix();
      const { position } = head.attributes;
      let bottom = Infinity;
      for (let i = 0; i < position.count; i++) {
        bottom = Math.min(bottom, vertex.fromBufferAttribute(position, i).applyMatrix4(pose.matrix).y);
      }
      model.put(head, material, [x, crateFloor - bottom, z], scale, rotation);
    }
  }
}
