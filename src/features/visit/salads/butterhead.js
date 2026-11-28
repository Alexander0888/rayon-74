import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { crateSize } from '../carrot/layout.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, lathe, tau } from '../model.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const crateFloor = 0.0265;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const outerBladeCount = 17;

function leafGeometry(index, inner, opening, openness, random) {
  const phase = random() * tau;
  const reach = (0.34 + 0.72 * (1 - inner) ** 0.87) * (0.89 + random() * 0.22) * (openness + 0.12 * opening);
  const rise = (0.36 + 0.50 * smoothstep(inner, -0.10, 0.66) - 0.15 * smoothstep(inner, 0.55, 1))
    * (0.87 + random() * 0.23) * (1 - 0.25 * opening) / openness;
  const width = (0.76 - 0.46 * inner ** 1.24) * (0.83 + random() * 0.31);
  const rootY = 0.026 + 0.40 * inner ** 2.3;
  const sweep = (random() - 0.5) * 0.20;
  const skew = (random() - 0.5) * 0.32;
  const twist = (0.05 + random() * 0.20) * (index % 4 === 0 ? -1 : 1);
  const tipRoundness = 0.25 + random() * 0.16;
  const tint = 0.86 + random() * 0.30;
  const tuck = smoothstep(inner, 0.30, 1);
  const spine = new THREE.CubicBezierCurve(
    new THREE.Vector2(0.032, rootY),
    new THREE.Vector2(reach * lerp(0.36, 0.24, inner), lerp(rootY, rise, 0.28)),
    new THREE.Vector2(reach * lerp(1.03, 0.91, tuck), lerp(rootY, rise, 0.52 + 0.72 * tuck)),
    new THREE.Vector2(reach * lerp(0.93, -0.25, tuck), rise),
  );
  const center = new THREE.Vector2();
  const grid = index < 7 ? [18, 14] : [15, 11];
  const geometry = surface(...grid, (u, v) => {
    const angle = (0.5 - u) * Math.PI;
    const x = Math.sin(angle);
    const fan = smoothstep(v, 0.025, 0.70) ** 0.78;
    const rim = Math.max(smoothstep(Math.abs(x), 0.46, 1), smoothstep(v, 0.71, 1)) * fan;
    const fold = 0.69 * Math.sin(7.4 * v + 2.7 * x + phase) + 0.31 * Math.cos(8.2 * x - 3 * v + phase);
    const t = v - smoothstep(v, 0.28, 1) * (tipRoundness * (1 - Math.cos(angle)) + 0.028 * (1 + fold));
    spine.getPoint(t, center);
    const span = width * (0.064 + 0.936 * fan) * (1 + skew * x * fan + 0.073 * rim * fold);
    const bowl = x * x * span;
    const roll = rim ** 1.35 * fold;
    const lamina = Math.sin(Math.PI * t);
    const vein = 0.022 * Math.exp(-86 * x * x) * lamina * (1 - 0.58 * t);
    const fullness = lamina * Math.sin(t * 12 + x * 3.4 + phase) * Math.cos(t * 9 - x * 5.2) * 0.031;
    return [x * span + sweep * t * t,
      center.y + bowl * 0.17 + span * x * twist + roll * (0.102 - 0.036 * inner) + vein + fullness,
      center.x - bowl * (0.18 + 0.28 * inner) - roll * 0.036 + fullness * 0.41];
  });
  return skinLeaf(geometry, inner, phase, tint, random);
}

function heartLeaf(index, yaw, phase, random) {
  const width = (0.28 - index * 0.017) * (0.87 + random() * 0.27);
  const shoulder = (random() - 0.5) * 0.22;
  const reach = 0.43 - index * 0.044 + (random() - 0.5) * 0.073;
  const sine = Math.sin(yaw), cosine = Math.cos(yaw);
  const geometry = surface(11, 9, (u, v) => {
    const angle = (0.5 - u) * Math.PI;
    const x = Math.sin(angle);
    const lamina = smoothstep(v, 0.03, 0.63);
    const t = v - 0.29 * (1 - Math.cos(angle)) * smoothstep(v, 0.33, 1);
    const localX = x * width * (0.13 + 0.87 * lamina) * (1 + shoulder * x);
    const localZ = lerp(-0.23, reach, t);
    const px = localX * cosine + localZ * sine;
    const pz = -localX * sine + localZ * cosine;
    const radius = Math.hypot(px, pz);
    // The inner blades follow the same uneven crown at staggered heights.
    const crown = 0.652 + 0.078 * (1 - smoothstep(radius, 0.065, 0.49))
      + 0.044 * Math.sin(px * 17 - pz * 6 + phase) * Math.sin(pz * 12 + px * 6);
    const ripple = 0.012 * Math.sin(v * 9 + x * 6 + phase + index) * lamina;
    return [px, crown + index * 0.026 + ripple, pz];
  });
  return skinLeaf(geometry, 0.64 + index * 0.056, phase + index * 0.8, 0.93 + random() * 0.12, random);
}

function skinLeaf(geometry, inner, phase, tint, random) {
  const base = new THREE.Color(0x78884a);
  const blade = new THREE.Color(0x568f30).lerp(new THREE.Color(0xaec75f), inner ** 1.35);
  const edge = new THREE.Color(0xb4ce70);
  const rib = new THREE.Color(0xbfce83);
  const color = new THREE.Color();
  const { uv } = geometry.attributes;
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const x = 1 - 2 * uv.getX(i);
    const t = uv.getY(i);
    const rim = Math.max(smoothstep(Math.abs(x), 0.61, 1), smoothstep(t, 0.86, 1)) * smoothstep(t, 0.14, 0.46);
    const mottle = Math.sin(t * 13 + x * 4.5 + phase) * Math.cos(t * 11 - x * 6);
    const foldLight = 0.53 + 0.47 * Math.sin(t * 7.4 + x * 2.7 + phase);
    const exposed = smoothstep(t, 0.10, 0.79);
    const margin = rim ** 3 * 0.31 * foldLight + 0.073 * t * t + 0.063 * mottle;
    const midrib = Math.exp(-136 * x * x) * Math.sin(Math.PI * t) * (1 - 0.74 * t) * (0.25 - 0.13 * inner);
    color.copy(base).lerp(blade, smoothstep(t, 0.03, 0.47));
    color.lerp(edge, Math.max(0, margin)).lerp(rib, midrib);
    color.multiplyScalar(tint * (0.43 + 0.57 * exposed) * (1 + 0.13 * mottle));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const tile = Math.min(3, Math.floor(2.6 * inner + 1.5 * random()));
  return atlasUV(geometry, tile, 2, 2, 0.025, 0.025);
}

function heartBase() {
  // The stem and compressed inner leaves close the gaps beneath the open blades.
  const geometry = lathe([
    [0, 0.002], [0.074, 0.002], [0.098, 0.012], [0.109, 0.036],
    [0.123, 0.083], [0.27, 0.16], [0.36, 0.28], [0.35, 0.42],
    [0.27, 0.50], [0.19, 0.55], [0.096, 0.58], [0, 0.59],
  ], 18);
  const cut = new THREE.Color(0xc2c790), skin = new THREE.Color(0x3d651f);
  const heart = new THREE.Color(0x8ea64a), color = new THREE.Color();
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    color.copy(cut).lerp(skin, smoothstep(y, 0.008, 0.082)).lerp(heart, smoothstep(y, 0.40, 0.59));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return atlasUV(geometry, 3, 2, 2, 0.025, 0.025);
}

function headGeometry(seed, openness) {
  const random = randomFrom(seed);
  const parts = [heartBase()];
  const openSide = random() * tau;
  const start = random() * tau;
  // Continuous growth and an open side let the large blades overlap across the head at different heights.
  for (let i = 0; i < outerBladeCount; i++) {
    const inner = clamp(0.70 * i / (outerBladeCount - 1) + (random() - 0.5) * 0.20, 0, 0.72);
    const yaw = start + i * goldenAngle + (random() - 0.5) * 0.44;
    const opening = Math.cos(yaw - openSide) * (1 - 0.68 * inner);
    const leaf = leafGeometry(i, inner, opening, openness, random).rotateY(yaw);
    parts.push(leaf);
  }
  for (let i = 0; i < 6; i++) {
    const yaw = openSide + i * goldenAngle + (random() - 0.5) * 0.83;
    parts.push(heartLeaf(i, yaw, start, random));
  }
  const head = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  // Shift the crown toward the open side while keeping the stem in place.
  const { position } = head.attributes;
  const leanX = Math.sin(openSide) * 0.20;
  const leanZ = Math.cos(openSide) * 0.20;
  for (let i = 0; i < position.count; i++) {
    const height = smoothstep(position.getY(i), 0.12, 0.88);
    position.setX(i, position.getX(i) + leanX * height);
    position.setZ(i, position.getZ(i) + leanZ * height);
  }
  head.computeVertexNormals();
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
  return { heads: [headGeometry(74871, 1.045), headGeometry(35937, 0.94)], material };
}

export function fillButterheadCrate(model, { heads, material }, random) {
  const pose = new THREE.Object3D();
  const vertex = new THREE.Vector3();
  const bounds = new THREE.Box3();
  const rimWidth = 0.014;
  const halfWidth = crateSize.width / 2 - rimWidth;
  const halfDepth = crateSize.depth / 2 - rimWidth;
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
      bounds.makeEmpty();
      for (let i = 0; i < position.count; i++) {
        bounds.expandByPoint(vertex.fromBufferAttribute(position, i).applyMatrix4(pose.matrix));
      }
      model.put(head, material, [clamp(x, -halfWidth - bounds.min.x, halfWidth - bounds.max.x), crateFloor - bounds.min.y,
        clamp(z, -halfDepth - bounds.min.z, halfDepth - bounds.max.z)], scale, rotation);
    }
  }
}
