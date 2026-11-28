import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, tau, tubes } from '../model.js';

const { lerp, smoothstep } = THREE.MathUtils;

// The three varieties branch from the same plug and fan through overlapping parts of the canopy.
const cultivars = [
  { crown: [0.013, 0.044, 0.008], width: 0.48, lobes: 7, curl: 0.91, counts: [6, 6, 5, 4],
    colors: [0xa6ba5c, 0x4b871d, 0x92b533, 0xb8d04e, 0xc1d780] },
  { crown: [-0.010, 0.053, -0.014], width: 0.45, lobes: 9, curl: 0.98, counts: [6, 6, 5, 4],
    colors: [0x798043, 0x572830, 0x4e162a, 0x813a47, 0xac8f68] },
  { crown: [-0.014, 0.043, 0.014], width: 0.52, lobes: 5, curl: 0.52, counts: [5, 5, 4, 3],
    colors: [0x7b8f46, 0x554035, 0x4d2937, 0x6b4d47, 0xb8ad75] },
];

const layers = [
  { length: 0.083, lift: 0, pitch: -0.26, spread: 0.007 },
  { length: 0.073, lift: 0.013, pitch: -0.40, spread: 0.007 },
  { length: 0.055, lift: 0.026, pitch: -0.57, spread: 0.005 },
  { length: 0.041, lift: 0.039, pitch: -0.68, spread: 0.004 },
];

function blade(cultivar, tile, layer, random) {
  const { width, lobes, curl } = cultivar;
  const broad = tile === 2;
  const phase = random() * tau;
  const bow = 0.29 + random() * 0.19;
  const droop = 0.07 + random() * 0.20;
  const sweep = (random() - 0.5) * 0.20;
  const twist = (random() - 0.5) * 0.17;
  const scallopDepth = 0.12 + random() * 0.075;
  const fan = 0.84 + random() * 0.32;
  const shade = 0.79 + random() * 0.34;
  const rows = broad ? (layer < 2 ? 18 : 14) : (layer < 2 ? 28 : 20);
  const columns = broad || layer > 1 ? 6 : 8;
  const geometry = surface(rows, columns, (u, v) => {
    // Map the grid onto a disc so the wave runs smoothly around the sides and the tip.
    const s = 1 - 2 * u, h = 2 * v - 1;
    const side = s * Math.sqrt(1 - 0.5 * h * h), along = h * Math.sqrt(1 - 0.5 * s * s);
    const t = (along + 1) / 2;
    const rim = smoothstep(Math.hypot(side, along), 0.50, 1) * smoothstep(t, 0.13, 0.57);
    const angle = Math.atan2(side, along);
    const wave = angle * lobes + phase + 0.35 * Math.sin(angle * 3 + phase);
    const turn = curl * rim * Math.sin(wave + 0.84);
    const contour = 1 + scallopDepth * curl * rim * Math.sin(wave) - 0.24 * rim * (1 - Math.cos(turn));
    const taper = 0.16 + 0.84 * smoothstep(t, 0.03, 0.69) ** fan;
    const lamina = Math.sin(Math.PI * t);
    const cross = side * width * taper * contour;
    const spine = bow * Math.sin(t * 2.12) - droop * t ** 4;
    const rib = 0.017 * Math.exp(-21 * Math.abs(side)) * lamina * (1 - t * 0.69);
    const cup = side ** 2 * (0.11 + 0.056 * Math.cos(t * 6 + phase));
    const wrinkle = 0.009 * Math.sin(t * 28 - side * 7 + phase) * Math.sin(t * 16 + side * 9) * lamina;
    return [cross + sweep * t * t,
      spine + rib + cup + 0.145 * rim * Math.sin(turn) + twist * side * t * lamina + wrinkle,
      0.95 * t - 0.10 * t ** 3 + along * 0.30 * (contour - 1)];
  });

  const [base, middle, margin, heart, rib] = cultivar.colors.map((hex) => new THREE.Color(hex));
  const tint = new THREE.Color();
  const { uv } = geometry.attributes, colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const side = 1 - 2 * uv.getX(i), edge = Math.abs(side);
    const t = 0.5 + (uv.getY(i) - 0.5) * Math.sqrt(1 - 0.5 * side * side);
    const mottle = Math.sin(t * 14 + side * 5 + phase) * Math.cos(t * 23 - side * 5);
    const blush = smoothstep(t + mottle * 0.061, 0.14, broad ? 0.78 : 0.64);
    const border = smoothstep(t * 0.48 + edge * 0.52 + mottle * 0.085, 0.31, 0.87);
    const midrib = (1 - smoothstep(edge, 0, 0.14)) * (1 - t) * 0.46;
    tint.copy(base).lerp(middle, blush).lerp(margin, border * blush * 0.86);
    tint.lerp(heart, layer * 0.105 * (0.54 + t * 0.46)).lerp(rib, midrib);
    tint.multiplyScalar(shade * (0.47 + 0.53 * smoothstep(t, 0.03, 0.77) + mottle * 0.12));
    tint.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return atlasUV(geometry, tile, 2, 2, 0.016, 0.016);
}

function canopyLeaves(cultivar, tile, random) {
  const leaves = [];
  const [x, y, z] = cultivar.crown;
  const heading = Math.atan2(x, z) + (random() - 0.5) * 0.40;
  const size = 0.92 + random() * 0.15;
  const broad = tile === 2;
  const transform = new THREE.Object3D();
  const jitter = (span) => (random() - 0.5) * span;
  for (const [layer, { length, lift, pitch, spread }] of layers.entries()) {
    const count = cultivar.counts[layer];
    for (let i = 0; i < count; i++) {
      const acrossFan = (i + 0.5) / count - 0.5;
      const yaw = heading + acrossFan * (3.08 + layer * 0.21) + 0.22 * Math.sin(layer * 2) + jitter(0.32);
      const flare = broad && layer < 2 ? 1.06 : 1;
      const scale = length * size * flare * (0.81 + random() * 0.34);
      transform.position.set(x + Math.sin(yaw) * spread + jitter(0.006), y + lift + jitter(0.006),
        z + Math.cos(yaw) * spread + jitter(0.006));
      const roll = 0.28 + jitter(0.29);
      transform.rotation.set(pitch + jitter(0.30) - 0.15 * Math.cos(yaw - heading), yaw, roll, 'YXZ');
      transform.scale.set(scale * (0.85 + random() * 0.28), scale, scale);
      transform.updateMatrix();
      const geometry = blade(cultivar, tile, layer, random).applyMatrix4(transform.matrix);
      const { position } = geometry.attributes;
      for (let j = 0; j < position.count; j++) {
        const px = position.getX(j), py = position.getY(j), pz = position.getZ(j);
        const radius = Math.hypot(px, pz), limit = 0.025 + 0.83 * py;
        // The sleeve holds the lower blades in while the canopy can spread above it.
        const squeeze = radius > limit ? (limit + (radius - limit) * 0.26) / radius : 1;
        position.setXYZ(j, px * squeeze, py, pz * squeeze);
      }
      leaves.push(geometry);
    }
  }
  return leaves;
}

function rootPlug(random) {
  function sample(angle, v, extra = 0) {
    const shape = Math.sin(Math.PI * v) ** 0.57;
    const lobes = 1 + Math.sin(angle * 5 + v * 7) * 0.08 + Math.cos(angle * 3 - v * 8) * 0.065;
    const radius = (0.003 + shape * 0.021) * lobes + extra;
    return [Math.cos(angle) * radius, 0.003 + v * 0.034, -Math.sin(angle) * radius * 0.88];
  }

  const soil = surface(10, 20, (u, v) => sample(tau * u, v));
  const { uv } = soil.attributes;
  const earth = new THREE.Color(0x51483b), bark = new THREE.Color(0x968166), tint = new THREE.Color();
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    tint.copy(earth).lerp(bark, 0.21 + random() * 0.64).toArray(colors, i * 3);
  }
  soil.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const steps = 7, sides = 3;
  const hairs = Array.from({ length: 43 }, () => {
    const angle = random() * tau, start = 0.57 + random() * 0.34;
    const end = Math.max(0.07, start - 0.25 - random() * 0.54);
    const curl = (random() - 0.5) * 3.3, wave = random() * tau;
    return Array.from({ length: steps }, (_, i) => {
      const t = i / (steps - 1);
      return sample(angle + curl * t + 0.13 * Math.sin(wave + t * 18), lerp(start, end, t),
        0.0003 + (0.0008 + 0.0004 * Math.sin(wave + t * 14)) * Math.sin(t * Math.PI));
    });
  });
  const fibers = tubes(hairs, 0.00032, sides);
  const count = fibers.attributes.position.count;
  const fiberColors = new Float32Array(count * 3), fiberUVs = new Float32Array(count * 2).fill(0.5);
  const flax = new THREE.Color(0xcdb88e), bran = new THREE.Color(0x937553);
  const verticesPerHair = steps * sides;
  for (let i = 0; i < count; i += verticesPerHair) {
    tint.copy(flax).lerp(bran, random() * 0.88);
    for (let j = 0; j < verticesPerHair; j++) tint.toArray(fiberColors, (i + j) * 3);
  }
  fibers.setAttribute('uv', new THREE.BufferAttribute(fiberUVs, 2));
  fibers.setAttribute('color', new THREE.BufferAttribute(fiberColors, 3));
  return [atlasUV(soil, 3, 2, 2, 0.016, 0.016), atlasUV(fibers, 3, 2, 2, 0.016, 0.016)];
}

// The wrap has a gathered base, irregular longitudinal creases and an open rim that
// sits higher behind the lettuce. The sticker samples the same surface as the film.
function sleevePoint(u, v, phase, lift = 0) {
  const angle = tau * u, dx = Math.cos(angle), dz = Math.sin(angle);
  const pleat = angle + Math.sin(v * 8 + angle * 2 + phase) * 0.072;
  const corner = (Math.abs(Math.cos(angle + 0.26)) ** 3.2 + Math.abs(Math.sin(angle + 0.26)) ** 3.2) ** (-1 / 3.2);
  const base = 0.013 + 0.008 * smoothstep(v, 0, 0.14) + 0.063 * Math.sin(v * 1.46) ** 1.45;
  const fold = 0.0031 * Math.sin(pleat * 11 + v * 3 + phase) + 0.0018 * Math.sin(pleat * 23 - v * 7);
  const gather = 0.0044 * Math.cos(pleat * 6 - v * 5) * (1 - v) ** 2.4;
  const tuck = smoothstep(dz, 0.69, 0.98) * smoothstep(v, 0.68, 1);
  const radius = base * corner + fold + gather - tuck * 0.019 + lift;
  const rim = v ** 4 * (0.015 - 0.021 * dz + 0.009 * Math.sin(angle * 2 + phase) + 0.004 * Math.cos(4 * angle))
    + tuck * 0.011;
  return [dx * radius, 0.003 + 0.108 * v + rim + 0.0018 * Math.sin(pleat * 15) * v, dz * radius * 0.91];
}

function makePack(seed, stickerBounds) {
  const random = randomFrom(seed);
  const parts = cultivars.flatMap((cultivar, tile) => canopyLeaves(cultivar, tile, random));
  const phase = random() * tau;
  const foliage = mergeGeometries([...parts, ...rootPlug(random)]);
  foliage.computeVertexNormals();
  foliage.name = 'Trio Living · feuilles et racines';
  // None of the intermediate parts are attached to the scene or uploaded to the GPU.
  const film = surface(16, 54, (u, v) => sleevePoint(u, v, phase));
  film.name = 'Trio Living · sachet ouvert';
  const sticker = surface(5, 10, (u, v) => sleevePoint(lerp(0.306, 0.208, u), lerp(0.78, 0.963, v), phase, 0.0012));
  const { uv } = sticker.attributes;
  const { min, max } = stickerBounds;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, lerp(min.x, max.x, uv.getX(i)), lerp(min.y, max.y, uv.getY(i)));
  }
  return { foliage, film, sticker };
}

function filmMaterial(m) {
  const material = m.material({ color: 0xe7f1ed, metalness: 0.13, roughness: 0.26,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 wrapUv;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nwrapUv = uv;');
    shader.fragmentShader = 'varying vec2 wrapUv;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float highlight = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      float lip = smoothstep(0.977, 1.0, wrapUv.y);
      float seam = 1.0 - smoothstep(0.002, 0.006, abs(wrapUv.x - 0.366 - 0.012 * wrapUv.y));
      diffuseColor.a = 0.026 + 0.20 * grazing * grazing * grazing + min(0.26, 0.65 * highlight)
        + lip * 0.10 + seam * 0.16;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function makeTrioLiving(m, market) {
  // Atlas tiles carry the surface detail sampled from the reference leaves and root plug.
  const atlas = m.textures['salad-trio-living-leaves'];
  const stickerUV = market.stickers.get('trio').attributes.uv;
  const stickerBounds = new THREE.Box2().setFromPoints(Array.from({ length: stickerUV.count }, (_, i) =>
    new THREE.Vector2().fromBufferAttribute(stickerUV, i)));
  return {
    packs: [makePack(23941, stickerBounds), makePack(84103, stickerBounds)],
    leaf: m.material({ map: atlas, bumpMap: atlas, bumpScale: 0.00050, vertexColors: true, side: THREE.DoubleSide,
      roughness: 0.54, clearcoat: 0.17, clearcoatRoughness: 0.41 }, true),
    film: filmMaterial(m),
    print: market.print,
  };
}

export function fillTrioLivingCrate(model, trio, random) {
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const yaw = (random() - 0.5) * 2.05 + (col - 0.5) * 0.33;
      const lean = 0.29 + random() * 0.22, roll = (random() - 0.5) * 0.20;
      const size = 0.92 + random() * 0.11, shift = 0.091 * size * Math.sin(lean);
      const x = (col - 0.5) * 0.172 + (random() - 0.5) * 0.012 - Math.sin(yaw) * shift;
      const z = (row - 1) * 0.174 + (random() - 0.5) * 0.015 - Math.cos(yaw) * shift;
      const pack = model.child([x, 0.034 + random() * 0.006, z], [lean, yaw, roll, 'YXZ'], [size, size, size]);
      const { foliage, film, sticker } = trio.packs[(row + col) % trio.packs.length];
      pack.put(foliage, trio.leaf, [0, 0, 0]);
      pack.put(film, trio.film, [0, 0, 0]);
      pack.put(sticker, trio.print, [0, 0, 0]);
    }
  }
}
