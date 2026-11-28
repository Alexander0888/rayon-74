import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { tau } from '../model.js';
import { paintedTexture } from '../texture.js';

const { lerp, smoothstep } = THREE.MathUtils;

// The outer leaves lie low. The shorter leaves form an upright collar around the green heart.
const layers = [
  { count: 8, rows: 26, columns: 6, reach: 0.101, lift: 0.048, base: 0.004, width: 0.036, pigment: 0.22 },
  { count: 9, rows: 22, columns: 6, reach: 0.096, lift: 0.078, base: 0.012, width: 0.039, pigment: 0.26 },
  { count: 8, rows: 24, columns: 8, reach: 0.084, lift: 0.105, base: 0.025, width: 0.035, pigment: 0.30 },
  { count: 8, rows: 20, columns: 6, reach: 0.059, lift: 0.097, base: 0.041, width: 0.027, pigment: 0.45 },
  { count: 6, rows: 16, columns: 6, reach: 0.039, lift: 0.073, base: 0.059, width: 0.019, pigment: 0.79 },
  { count: 5, rows: 12, columns: 6, reach: 0.019, lift: 0.054, base: 0.081, width: 0.013, pigment: 1.04 },
];

const burgundy = [0x451624, 0x572131, 0x671c29, 0x752835, 0x792e34, 0x571a30];
const green = [0x779029, 0x8fa62b, 0x9db437, 0xabc146];
const olive = [0x65692a, 0x6b7634, 0x7c8038];
const headShapes = [
  { seed: 8179, pigmentShift: -0.051, crownX: -0.006, crownZ: 0.004 },
  { seed: 31571, pigmentShift: 0.042, crownX: 0.003, crownZ: 0.007 },
  { seed: 73847, pigmentShift: -0.015, crownX: 0.005, crownZ: -0.004 },
];
const bladeProgress = (row) => 1 - (1 - row) ** 1.35;

function bladeTexture() {
  const texture = paintedTexture(256, 256, (ctx, width, height) => {
    const random = randomFrom(38871);
    ctx.fillStyle = '#e7e7e7';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 2100; i++) {
      const shade = i % 3 ? 169 : 255;
      ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.046 + random() * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(random() * width, random() * height, 0.5 + random() * 4,
        0.7 + random() * 5, (random() - 0.5) * 1.7, 0, tau);
      ctx.fill();
    }

    const center = width / 2;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const y = height * (0.87 - i * 0.123 + (random() - 0.5) * 0.037);
        const arch = 27 + random() * 12;
        ctx.beginPath();
        ctx.moveTo(center, y + 5);
        ctx.quadraticCurveTo(center + side * 76, y - 15, center + side * 127, y - arch);
        ctx.lineWidth = 0.50 + (1 - i / 6) * 0.85;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.64)';
        ctx.stroke();
        for (const along of [0.24, 0.47, 0.72]) {
          const remaining = 1 - along;
          const x = center + side * (2 * remaining * along * 76 + along ** 2 * 127);
          const yBranch = y + 5 * remaining ** 2 - 30 * remaining * along - arch * along ** 2;
          ctx.beginPath();
          ctx.moveTo(x, yBranch);
          ctx.quadraticCurveTo(x + side * 19, yBranch - 6, x + side * 29, yBranch - 17);
          ctx.lineWidth = 0.45;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
    ctx.beginPath();
    ctx.moveTo(center - 3, height);
    ctx.quadraticCurveTo(center - 1.1, height * 0.49, center, 7);
    ctx.quadraticCurveTo(center + 1.2, height * 0.46, center + 3, height);
    ctx.fill();
  });
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function blade(layer, random, pigmentShift) {
  const phase = random() * tau;
  const reach = layer.reach * (0.84 + random() * 0.30);
  const lift = layer.lift * (0.82 + random() * 0.37);
  const width = layer.width * (0.79 + random() * 0.40);
  const root = reach * (0.04 + random() * 0.07);
  const bow = reach * (0.09 + random() * 0.16);
  const hook = reach * (0.02 + random() * 0.19);
  const droop = reach * (0.06 + random() * 0.23);
  const sweep = width * (random() - 0.5) * 1.04;
  const twist = (random() - 0.5) * 1.66;
  const lobeCount = 3.3 + random() * 1.54;
  const indent = 0.22 + random() * 0.18;
  const cup = 0.18 + random() * 0.29;
  const pigment = layer.pigment + pigmentShift + (random() - 0.5) * 0.26;
  const red = new THREE.Color(burgundy[Math.floor(random() * burgundy.length)]);
  const stemColors = layer.pigment < 0.4 ? olive : green;
  const lime = new THREE.Color(stemColors[Math.floor(random() * stemColors.length)]);
  const rim = new THREE.Color(random() > 0.45 ? 0x9d5e52 : 0x98505f);
  const rib = new THREE.Color(0x96a64d);

  const geometry = surface(layer.rows, layer.columns, (u, row) => {
    const v = bladeProgress(row);
    const across = 1 - 2 * u;
    const edge = Math.abs(across);
    const arch = Math.sin(Math.PI * v);
    const curl = Math.max(0, (v - 0.62) / 0.38);
    const height = layer.base + lift * v + bow * arch - droop * curl ** 2;
    const forward = root + reach * (v + arch * 0.18) - hook * curl ** 2;
    const rise = lift + Math.PI * bow * Math.cos(Math.PI * v) - 2 * droop * curl / 0.38;
    const run = reach * (1 + Math.PI * 0.18 * Math.cos(Math.PI * v)) - 2 * hook * curl / 0.38;
    const tangent = Math.atan2(rise, run);

    // The sinuses between lobes are deeper than the rounded ends, and stagger across the midrib.
    const lobe = tau * lobeCount * v + across * 0.90 + phase + 0.34 * Math.sin(11 * v - across);
    const margin = 1 - indent * (0.5 + 0.5 * Math.cos(lobe)) ** 2.6 * (1 - 0.7 * smoothstep(v, 0.90, 1));
    const bladeWidth = smoothstep(v, 0.025, 0.28) * arch ** 0.48 * (0.80 + v * 0.33);
    const x = across * width * (0.023 + 0.056 * (1 - smoothstep(v, 0.02, 0.18)) + bladeWidth * margin);
    const ripple = 0.18 * Math.sin(lobe + 0.8) + 0.078 * Math.sin(v * 43 + across * 9 - phase);
    const crinkle = 0.083 * Math.sin(v * 45 + across * 4 + phase) * Math.cos(v * 26 - across * 6);
    const midrib = 0.062 * Math.exp(-edge * 17) * (1 - v);
    const relief = width * (bladeWidth * (edge ** 1.8 * (cup + ripple) + crinkle) + midrib);
    const roll = twist * v + 0.22 * Math.sin(v * 6 + phase) * arch;
    const fold = x * Math.sin(roll) + relief * Math.cos(roll);
    return [
      sweep * arch + x * Math.cos(roll) - relief * Math.sin(roll),
      height + fold * Math.cos(tangent),
      forward - fold * Math.sin(tangent),
    ];
  });

  const uv = geometry.attributes.uv;
  const colors = new Float32Array(uv.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    const across = 1 - uv.getX(i) * 2;
    const edge = Math.abs(across);
    const v = bladeProgress(uv.getY(i));
    uv.setY(i, v);
    const blotch = Math.sin(13 * v + 3 * across + phase) * Math.cos(v * 8 - across * 5);
    const redArea = smoothstep(v + edge * 0.13 + blotch * 0.12, pigment - 0.14, pigment + 0.16);
    const edgeTint = smoothstep(edge, 0.76, 1) * smoothstep(v, 0.48, 0.92);
    const vein = Math.exp(-edge * 12) * (1 - smoothstep(v, 0.25, 0.80));
    const shade = lerp(0.30, 1.05, smoothstep(v, 0.04, 0.67)) * (0.96 + blotch * 0.22);
    color.copy(lime).lerp(red, redArea).lerp(rib, vein * 0.22)
      .lerp(rim, edgeTint * redArea * (0.07 + 0.15 * (0.5 + 0.5 * blotch))).multiplyScalar(shade);
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function lettuceHead({ seed, pigmentShift, crownX, crownZ }) {
  const random = randomFrom(seed);
  const leaves = [];
  for (const [index, layer] of layers.entries()) {
    const turn = index * 2.40 + random() * 0.45;
    const drift = (index / (layers.length - 1)) ** 1.5;
    for (let i = 0; i < layer.count; i++) {
      const angle = turn + i * tau / layer.count + (random() - 0.5) * 0.62;
      leaves.push(blade(layer, random, pigmentShift).rotateY(angle).translate(crownX * drift, 0, crownZ * drift));
    }
  }
  const geometry = mergeGeometries(leaves);
  leaves.forEach((leaf) => leaf.dispose());
  geometry.name = 'Feuille de chêne rouge';
  return geometry;
}

export function fillRedOakleafCrate(model, m, random) {
  const map = bladeTexture();
  m.textures['salad-oakleaf-surface'] = map;
  const material = m.material({
    map, bumpMap: map, bumpScale: 0.0022, side: THREE.DoubleSide, vertexColors: true,
    roughness: 0.43, clearcoat: 0.31, clearcoatRoughness: 0.35,
  }, true);
  material.name = 'Feuille de chêne rouge';
  const heads = headShapes.map(lettuceHead);

  // Each head is one indexed mesh. Three shapes provide variation in three instanced batches.
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 2; column++) {
      const x = (column - 0.5) * 0.159 + (random() - 0.5) * 0.012;
      const z = (row - 1) * 0.166 + (random() - 0.5) * 0.014;
      const size = 0.92 + random() * 0.10;
      const span = size * 0.83;
      model.put(heads[(row + column) % heads.length], material, [x, 0.024 + random() * 0.004, z],
        [span, size, span], [(random() - 0.5) * 0.30, random() * tau, (random() - 0.5) * 0.21, 'YXZ']);
    }
  }
}
