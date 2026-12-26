import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { atlasUV, tau } from '../model.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const atlasPadding = 8.5 / 256;
const bagWidth = 0.222;
const bagDepth = 0.138;
const crateFloor = 0.0265;
const filmRows = 32;
const filmColumns = 48;
const bladeLayers = [
  { count: 6, start: 0.004, tip: 0.92, spread: 0.68, lift: 0.076, rows: 19, columns: 8 },
  { count: 5, start: 0.37, tip: 0.98, spread: 0.63, lift: -0.065, rows: 13, columns: 7 },
  { count: 3, start: 0.67, tip: 1.00, spread: 0.53, lift: -0.17, rows: 9, columns: 6 },
];

function setColors(geometry, sample) {
  const { uv } = geometry.attributes;
  const rgb = new Float32Array(uv.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) sample(tint, uv.getX(i), uv.getY(i)).toArray(rgb, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geometry;
}

function headProfile(t) {
  const shoulder = 0.37 + 0.63 * smoothstep(t, 0.02, 0.62);
  return shoulder * Math.sqrt(1 - smoothstep(t, 0.77, 1));
}

function miniRomaine(random, variety) {
  const phase = tau * random();
  const bow = 0.14 * (random() - 0.5);
  const shade = 0.86 + 0.12 * random();

  function point(angle, t, lift) {
    const lobes = 1 + 0.047 * Math.cos(3 * angle + phase + 3.1 * t)
      + 0.027 * Math.sin(5 * angle - phase - 4.4 * t);
    const r = Math.max(0, headProfile(t) * lobes + lift);
    return [Math.sin(angle) * r + bow * Math.sin(Math.PI * t),
      Math.cos(angle) * r * 0.85 + 0.105 * t, 0.5 - t];
  }

  const core = setColors(surface(12, 16, (u, v) => point(tau * u, v, -0.17 * smoothstep(v, 0.02, 0.66))),
    (tint, u, v) => {
      const light = lerp(0.91, 0.65, smoothstep(v, 0.07, 0.43));
      return tint.setScalar(shade * (light + 0.07 * Math.cos(tau * u - 5.2 * v)));
    });
  atlasUV(core, 2, 2, 2, atlasPadding, atlasPadding);

  const stem = setColors(surface(4, 16, (u, v) => {
    const [x, y] = point(tau * u, 0, 0.021);
    const face = 0.496 + 0.004 * (1 - v) + 0.009 * v * Math.sin(5 * tau * u + phase);
    return [x * v, y * v, face];
  }), (tint, u, v) => tint.setScalar(0.95 - 0.07 * v + 0.022 * Math.sin(tau * u)));
  const { uv, position } = stem.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 0.84, 0.5 + position.getY(i) / 0.72);
  atlasUV(stem, 3, 2, 2, atlasPadding, atlasPadding);

  function blade(layer, index, spec) {
    const angle = phase + tau * index / spec.count + 0.45 * layer + (random() - 0.5) * 0.30;
    const start = spec.start + random() * (layer ? 0.09 : 0.016);
    const end = spec.tip - random() * (layer === 2 ? 0.06 : 0.12);
    const spread = spec.spread * (0.86 + 0.28 * random());
    const curl = 0.76 + 0.48 * random();
    const sweep = 0.48 * (random() - 0.5);
    const grain = random() * tau;
    const geometry = surface(spec.rows, spec.columns, (u, v) => {
      const side = 2 * u - 1;
      const edge = Math.abs(side);
      const frill = smoothstep(edge, 0.52, 1);
      const fullness = smoothstep(v, 0, 0.48);
      const tip = smoothstep(v, 0.65, 1);
      const ripple = Math.sin(v * 29 + grain + side * 4.1) + 0.36 * Math.sin(v * 53 - side * 8.0);
      const along = clamp(lerp(start, end, v) - 0.061 * edge ** 2 * tip
        + frill * (0.013 * ripple * fullness), start, 0.996);
      const width = 0.37 + spread * fullness * (1 - 0.52 * tip + 0.09 * ripple * frill);
      const pivot = angle + side * width + sweep * Math.sin(1.95 * v);
      const midrib = 0.048 * Math.exp(-edge * (8 + 7 * v)) * (0.27 + 0.73 * fullness - 0.45 * v);
      const folds = fullness * (0.024 * Math.sin(v * 28 - edge * 9 + grain)
        + 0.014 * Math.cos(v * 48 + side * 14 - grain));
      // Overlap neighboring leaves consistently, with one edge tucked under the next blade.
      const overlap = (0.023 + 0.12 * fullness) * side;
      const margin = frill * fullness * curl * 0.044 * ripple;
      const lip = tip * curl * (0.076 - 0.10 * edge + 0.046 * Math.sin(side * 7 + grain));
      return point(pivot, along, spec.lift * (0.23 + 0.77 * fullness)
        + midrib + folds + overlap + margin + lip);
    });
    setColors(geometry, (tint, u, v) => {
      const foldShade = 0.053 * Math.sin(13 * u + 11 * v + grain) * v;
      const rootShade = 0.11 * (1 - smoothstep(v, 0.01, 0.42));
      const light = shade + foldShade - rootShade - layer * 0.035;
      return tint.setRGB(light * 0.96, light, light * 0.94);
    });
    const { uv } = geometry.attributes;
    const tile = layer ? (index + variety) % 3 : index % 3 === 0 ? 0 : 1;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, (index + variety) % 2 ? 1 - u : u, lerp(layer ? start + 0.055 : 0, 1, v));
    }
    return atlasUV(geometry, tile, 2, 2, atlasPadding, atlasPadding);
  }

  const blades = bladeLayers.flatMap((spec, layer) =>
    Array.from({ length: spec.count }, (_, index) => blade(layer, index, spec)));
  return mergeGeometries([core, stem, ...blades]);
}

// A little air around the heads lets the film bridge the spaces between them.
function filmSupport(foliage) {
  const stride = filmColumns + 1;
  const heights = new Float32Array(stride * (filmRows + 1));
  const dx = bagWidth / filmColumns, dz = bagDepth / filmRows;
  const { position } = foliage.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y < 0.013) continue;
    const x = filmColumns * (position.getX(i) / bagWidth + 0.5);
    const z = filmRows * (0.5 - position.getZ(i) / bagDepth);
    const col = Math.round(x), row = Math.round(z);
    for (let r = Math.max(0, row - 4); r <= Math.min(filmRows, row + 4); r++) {
      for (let c = Math.max(0, col - 4); c <= Math.min(filmColumns, col + 4); c++) {
        const index = r * stride + c;
        const sag = 0.53 * Math.hypot((c - x) * dx, (r - z) * dz);
        heights[index] = Math.max(heights[index], y + 0.0045 - sag);
      }
    }
  }
  return (u, v) => heights[Math.round(v * filmRows) * stride + Math.round(u * filmColumns)];
}

function cellophane(foliage, random) {
  const phase = random() * tau;
  const support = filmSupport(foliage);
  // Irregular folds run from the sealed ends towards the shoulders of the heads.
  const folds = Array.from({ length: 12 }, (_, i) => {
    const u = (i % 6 + 0.3 + random() * 0.5) / 6;
    const v = i < 6 ? 0 : 1;
    const x = u + (random() - 0.5) * 0.25;
    return { u, v, x, length: 0.19 + random() * 0.23, height: 0.0013 + random() * 0.0027 };
  });

  function sheet(u, v, upper) {
    const x = 2 * u - 1, z = 1 - 2 * v;
    const edge = Math.max(Math.abs(x), Math.abs(z));
    const corner = Math.abs(x * z) ** 5;
    const inset = 1 - 0.021 * corner;
    const seam = 0.008 + 0.0032 * Math.sin(u * 14 + v * 9 + phase) + 0.0016 * Math.cos(u * 37 - v * 13);
    const inside = 1 - smoothstep(edge, 0.928, 1);
    const width = x * bagWidth * 0.5 * inset + 0.002 * Math.sin(v * 17 + phase) * x ** 4;
    const depth = z * bagDepth * 0.5 * inset + 0.0018 * Math.cos(u * 19 + phase) * z ** 4;
    if (!upper) return [width, lerp(seam, 0.0014 + 0.0012 * Math.sin(u * 16 + v * 11 + phase) ** 2, inside), depth];

    let pleats = 0;
    for (const fold of folds) {
      const t = Math.abs(v - fold.v) / fold.length;
      if (t >= 1) continue;
      const offset = (u - lerp(fold.u, fold.x, t)) / 0.022;
      pleats += fold.height * Math.sin(Math.PI * t) * (Math.exp(-(offset ** 2)) - 0.34 * Math.exp(-0.2 * offset ** 2));
    }
    const slack = 0.012 + 0.0027 * Math.sin(v * 20 + u * 13 + phase);
    return [width, lerp(seam, Math.max(slack, support(u, v)) + pleats, inside), depth];
  }

  const upper = surface(filmRows, filmColumns, (u, v) => sheet(u, v, true));
  const lower = surface(10, filmColumns, (u, v) => sheet(1 - u, v, false));
  const geometry = mergeGeometries([upper, lower]);
  geometry.name = 'Little Gem · film transparent soudé';
  return geometry;
}

function filmMaterial(m) {
  const film = m.material({ color: 0xf2f4ed, metalness: 0.045, roughness: 0.20, transparent: true,
    depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  film.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 filmUv;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nfilmUv = uv;');
    shader.fragmentShader = 'varying vec2 filmUv;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float reflection = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      float edge = min(filmUv.y, 1.0 - filmUv.y);
      float seal = 1.0 - smoothstep(0.008, 0.032, edge);
      float rib = pow(0.5 + 0.5 * cos(filmUv.x * 1080.0), 6.0);
      diffuseColor.a = 0.008 + 0.094 * grazing * grazing + min(0.24, 0.68 * reflection)
        + seal * (0.061 + 0.053 * rib);
      #include <opaque_fragment>
    `);
  };
  return film;
}

function makePack(seed) {
  const random = randomFrom(seed);
  const heads = [-0.067, 0, 0.067].map((x, i) => {
    const head = miniRomaine(random, i);
    const radius = 0.029 + random() * 0.0034;
    head.scale(radius, radius * (0.99 + random() * 0.12), 0.105 + random() * 0.016);
    head.rotateZ((random() - 0.5) * 2.8);
    head.rotateX(-0.067 + (random() - 0.5) * 0.17);
    head.rotateY((random() - 0.5) * 0.17);
    head.computeBoundingBox();
    const { min, max } = head.boundingBox;
    const dx = clamp(x + (random() - 0.5) * 0.004, -0.101 - min.x, 0.101 - max.x);
    const dz = clamp((random() - 0.5) * 0.014, -0.059 - min.z, 0.059 - max.z);
    return head.translate(dx, 0.003 - min.y, dz);
  });
  const foliage = mergeGeometries(heads);
  foliage.name = 'Little Gem · trois mini-laitues romaines';
  return { foliage, film: cellophane(foliage, random) };
}

// Four bags cross the left side. The two on the right fit lengthwise.
const placements = [
  [-0.065, -0.200, Math.PI, 0.97],
  [-0.063, -0.067, 0, 0.96],
  [-0.064, 0.067, 0, 0.99],
  [-0.064, 0.201, 0, 0.95],
  [0.109, -0.135, Math.PI / 2, 1.07],
  [0.110, 0.132, -Math.PI / 2, 1.08],
];

export function fillLittleGemCrate(model, m, random) {
  const relief = m.textures['salad-little-gem-relief'];
  relief.colorSpace = THREE.NoColorSpace;
  const lettuce = m.material({ map: m.textures['salad-little-gem-leaves'], bumpMap: relief, bumpScale: 0.00053,
    vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.57,
    clearcoat: 0.15, clearcoatRoughness: 0.42 }, true);
  const wrapping = filmMaterial(m);
  const packs = [makePack(97431), makePack(72461)];
  for (const [i, [x, z, angle, width]] of placements.entries()) {
    const { foliage, film } = packs[i % packs.length];
    const yaw = angle + (random() - 0.5) * 0.076;
    const pack = model.child([x, crateFloor, z], [0, yaw, 0], [width, 1, 0.96 + random() * 0.045]);
    pack.put(foliage, lettuce, [0, 0, 0]);
    pack.put(film, wrapping, [0, 0, 0]);
  }
}

// Preserve the patch boundaries when sharing the close-up buffers with
// the second level of detail in the December display.
export function miniRomainePack(seed, reduce) {
  const pack = makePack(seed);
  const head = [[16,12], [16,4], ...bladeLayers.flatMap(({ count, columns, rows }) =>
    Array(count).fill([columns, rows]))];
  reduce(pack.foliage, [...head, ...head, ...head]);
  reduce(pack.film, [[filmColumns,filmRows], [filmColumns,10]]);
  return pack;
}
