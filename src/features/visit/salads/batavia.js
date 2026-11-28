import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom } from '../christmas/geometry.js';
import { atlasUV, tau } from '../model.js';

const { lerp, smoothstep } = THREE.MathUtils;
const whorls = [
  { count: 7, reach: 0.105, rise: 0.069, width: 0.051, lift: 0.006, segments: 64, green: 0x417f24, tip: 0x80b234 },
  { count: 8, reach: 0.091, rise: 0.086, width: 0.050, lift: 0.021, segments: 60, green: 0x528e22, tip: 0x95bc31 },
  { count: 7, reach: 0.074, rise: 0.090, width: 0.041, lift: 0.040, segments: 56, green: 0x609b24, tip: 0xa4c537 },
  { count: 6, reach: 0.054, rise: 0.083, width: 0.032, lift: 0.057, segments: 48, green: 0x72a729, tip: 0xaeca40 },
  { count: 5, reach: 0.036, rise: 0.068, width: 0.024, lift: 0.075, tuck: 0.021, segments: 44, green: 0x84b02b, tip: 0xb9d247 },
  { count: 4, reach: 0.023, rise: 0.047, width: 0.019, lift: 0.104, tuck: 0.027, segments: 40, green: 0x91ba34, tip: 0xc2d94d },
];
const ribGreen = new THREE.Color(0xb7c970);

function leafDisc(segments) {
  // Closely spaced rings support the folded margin and leave the interior relatively coarse.
  const points = [[0, 0, 0, 0]], indices = [];
  let previous = 0, previousCount = 1;
  for (const radius of [0.23, 0.43, 0.61, 0.77, 0.88, 0.955, 1]) {
    const first = points.length;
    const count = radius < 0.7 ? segments / 2 : segments;
    for (let i = 0; i < count; i++) {
      const angle = i * tau / count;
      points.push([radius * Math.sin(angle), radius * Math.cos(angle), radius, angle]);
    }
    if (previousCount === 1) {
      for (let i = 0; i < count; i++) indices.push(0, first + i, first + (i + 1) % count);
    } else {
      const ratio = count / previousCount;
      for (let i = 0; i < previousCount; i++) {
        const a = previous + i, b = previous + (i + 1) % previousCount;
        const c = first + i * ratio, d = first + ((i + 1) * ratio) % count;
        if (ratio === 2) {
          // The triangle at the change in resolution meets the extra rim vertex.
          indices.push(a, c, c + 1, a, c + 1, b, b, c + 1, d);
        } else {
          indices.push(a, c, d, a, d, b);
        }
      }
    }
    previous = first;
    previousCount = count;
  }
  return { points, indices };
}

function makeBlade(whorl, random) {
  const { points, indices } = whorl.disc;
  const phase = random() * tau;
  const lobes = 6 + Math.floor(random() * 4);
  const curl = lerp(0.78, 1.47, random());
  const reach = whorl.reach * lerp(0.87, 1.13, random());
  const rise = whorl.rise * lerp(0.89, 1.09, random());
  const width = whorl.width * lerp(0.80, 1.16, random());
  const scallop = lerp(0.09, 0.16, random());
  const droop = lerp(0.06, 0.25, random());
  const sweep = (random() - 0.5) * width * 0.65;
  const twist = (random() - 0.5) * 0.15;
  const shade = lerp(0.81, 1.14, random());
  const span = Math.hypot(reach, rise);
  const tuck = whorl.tuck ?? 0;
  const body = new THREE.Color(whorl.green), margin = new THREE.Color(whorl.tip), tint = new THREE.Color();
  const positions = new Float32Array(points.length * 3), colors = new Float32Array(positions.length);
  const uvs = new Float32Array(points.length * 2);

  for (let i = 0; i < points.length; i++) {
    const [side, along, radius, angle] = points[i];
    const t = (along + 1) / 2;
    const rim = smoothstep(radius, 0.57, 1) * smoothstep(t, 0.14, 0.57);
    const wave = lobes * angle + phase + 0.51 * Math.sin(3 * angle - phase);
    const fine = Math.sin(2 * wave + 0.72);
    const fold = rim * (0.16 + curl * (Math.sin(wave + 0.84) + 0.22 * fine));
    const contour = rim * (scallop * Math.sin(wave) + 0.019 * fine - 0.11 * (1 - Math.cos(fold)));
    const flare = lerp(0.13, 1, smoothstep(t, 0.05, 0.66));

    // Bend the blade across the spine, even where the spine rises almost vertically.
    const arc = Math.sin(Math.PI * t);
    const y = rise * (0.36 * t + 0.64 * Math.sin(t * 1.75) - droop * t ** 5);
    const z = reach * (t + 0.13 * arc) - (reach * 0.09 + tuck) * t ** 3;
    const dy = rise * (0.36 + 1.12 * Math.cos(t * 1.75) - 5 * droop * t ** 4);
    const dz = reach * (1 + 0.13 * Math.PI * Math.cos(Math.PI * t)) - 3 * (reach * 0.09 + tuck) * t ** 2;
    const cup = side ** 2 * (0.075 + 0.084 * arc);
    const rib = Math.exp(-22 * Math.abs(side)) * smoothstep(t, 0, 0.15) * (1 - t) * 0.034;
    const pucker = Math.sin(t * 25 - side * 8 + phase) * Math.sin(t * 16 + side * 13) * arc;
    const relief = span * (cup + rib + rim * 0.145 * Math.sin(fold) + twist * side * t + pucker * 0.025);
    const normalScale = relief / Math.hypot(dy, dz);
    positions[i * 3] = side * width * flare * (1 + contour) + sweep * t * t;
    positions[i * 3 + 1] = y + dz * normalScale + along * rise * contour * 0.34;
    positions[i * 3 + 2] = z - dy * normalScale + along * reach * contour * 0.50;
    uvs[i * 2] = (1 - side) / 2;
    uvs[i * 2 + 1] = t;

    const mottle = Math.sin(t * 19 + side * 7 + phase) * Math.cos(t * 13 - side * 10);
    const edge = smoothstep(radius, 0.61, 1) * smoothstep(t, 0.24, 0.87);
    const paleRib = (1 - smoothstep(Math.abs(side), 0, 0.15)) * (1 - t) ** 1.4;
    tint.copy(body).lerp(margin, 0.17 * t + 0.62 * edge);
    tint.lerp(ribGreen, 0.39 * paleRib + 0.24 * (1 - smoothstep(t, 0.04, 0.36)));
    tint.multiplyScalar(shade * (0.46 + 0.54 * smoothstep(t, 0.10, 0.81) + mottle * 0.14));
    tint.toArray(colors, i * 3);
  }

  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  blade.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  blade.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  blade.setIndex(indices);
  blade.computeVertexNormals();
  return atlasUV(blade, Math.floor(random() * 4), 2, 2, 0.018, 0.018);
}

function makeHead(profiles, seed) {
  const random = randomFrom(seed);
  const leaves = [];
  const transform = new THREE.Object3D();
  const turn = random() < 0.5 ? -1 : 1;
  let start = random() * tau;
  for (const whorl of profiles) {
    start += 1.01 * turn;
    for (let i = 0; i < whorl.count; i++) {
      const yaw = start + i * tau / whorl.count + (random() - 0.5) * 0.40;
      const origin = lerp(0.002, 0.008, random());
      transform.position.set(Math.sin(yaw) * origin, whorl.lift + (random() - 0.5) * 0.008, Math.cos(yaw) * origin);
      transform.rotation.set((random() - 0.5) * 0.19, yaw, turn * lerp(0.12, 0.32, random()), 'YXZ');
      transform.updateMatrix();
      leaves.push(makeBlade(whorl, random).applyMatrix4(transform.matrix));
    }
  }

  const head = mergeGeometries(leaves);
  head.name = 'Batavia · feuilles';
  leaves.forEach((leaf) => leaf.dispose());
  return head;
}

export function fillBataviaCrate(model, m, random) {
  // The atlas samples the two Batavia reference photos and carries the fine venation.
  const skin = m.textures['salad-batavia-leaf'];
  const material = m.material({ map: skin, bumpMap: skin, bumpScale: 0.00065, side: THREE.DoubleSide,
    vertexColors: true, roughness: 0.59, clearcoat: 0.15, clearcoatRoughness: 0.46 }, true);
  const profiles = whorls.map((whorl) => ({ ...whorl, disc: leafDisc(whorl.segments) }));
  const heads = [3471, 16411, 58807].map((seed) => makeHead(profiles, seed));

  // Each indexed mesh contains a complete head and is instanced twice in the crate.
  for (let row = 0; row < 3; row++) for (const side of [-1, 1]) {
    const x = side * (row === 0 ? 0.065 : 0.079) + (random() - 0.5) * 0.012;
    const z = (row - 1) * 0.164 + side * 0.006 + (random() - 0.5) * 0.025;
    const size = lerp(0.90, 1.04, random());
    const rotation = [(random() - 0.5) * 0.24, random() * tau, (random() - 0.5) * 0.24, 'YXZ'];
    model.put(heads[(row + (side > 0 ? 1 : 0)) % heads.length], material,
      [x, 0.021 + random() * 0.006, z], [size * 0.91, size, size * 0.95], rotation);
  }
}
