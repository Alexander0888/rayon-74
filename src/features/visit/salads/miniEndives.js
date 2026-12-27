import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { tau } from '../model.js';
import { paintedTexture } from '../texture.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const trayWidth = 0.236;
const trayDepth = 0.139;
const trayFloor = 0.0044;
const wrapWidth = 0.266;
const wrapDepth = 0.154;

const profile = [0.48, 0.70, 0.84, 0.94, 0.99, 1, 0.99, 0.97, 0.94, 0.89, 0.83, 0.74, 0.63, 0.50, 0.37, 0.21, 0];
const ivory = new THREE.Color(0xf3e5c4);
const butter = new THREE.Color(0xd9be4f);
const citron = new THREE.Color(0xb8bb59);
const crease = new THREE.Color(0xc9ae79);
const rib = new THREE.Color(0xfff2d4);
const flesh = new THREE.Color(0xe3d4b2);
const cutRim = new THREE.Color(0xb99a70);

function colorVertices(geometry, sample) {
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(uv.count * 3);
  const tint = new THREE.Color();
  for (let i = 0; i < uv.count; i++) {
    sample(tint, uv.getX(i), uv.getY(i)).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function endive(random) {
  const phase = tau * random();
  const bow = (random() - 0.5) * 0.50;
  const cream = ivory.clone().lerp(crease, 0.065 * random());
  const tipColor = butter.clone().lerp(citron, 0.44 * random());
  const tipFullness = 0.34 + 0.13 * random();

  function point(angle, t, offset = 0) {
    const step = t * (profile.length - 1);
    const i = Math.min(Math.floor(step), profile.length - 2);
    const body = lerp(profile[i], profile[i + 1], step - i);
    const taper = smoothstep(t, 0.87, 0.96);
    const shape = lerp(body, tipFullness * Math.sqrt(10 * (1 - t)), taper);
    const lobes = 1 + (0.031 + taper * 0.043) * Math.cos(3 * angle + phase + t * 4)
      + 0.021 * Math.sin(5 * angle - t * 6);
    const radius = Math.max(0, shape * lobes + offset);
    return [radius * Math.cos(angle) + bow * Math.sin(t * 2.4),
      radius * Math.sin(angle) + 0.14 * t ** 2, t - 0.5];
  }

  const axial = (v) => (1 - Math.cos(Math.PI * v)) * 0.5;
  const core = colorVertices(surface(18, 20, (u, v) => {
    const t = axial(v);
    return point(tau * u, t, -0.022 * Math.sin(Math.PI * t));
  }), (tint, u, v) => {
    const t = axial(v);
    return tint.copy(cream).lerp(tipColor, smoothstep(t, 0.39, 0.89))
      .lerp(crease, 0.14 * (1 - smoothstep(t, 0, 0.25)))
      .multiplyScalar(0.92 + 0.063 * Math.sin(tau * u + t));
  });
  const { uv } = core.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, axial(uv.getY(i)));
  const cut = colorVertices(surface(4, 18, (u, r) => {
    const [x, y] = point(tau * u, 0);
    return [x * r, y * r, -0.5 - 0.015 * (1 - r * r)];
  }), (tint, u, r) => {
    const vascularRing = Math.exp(-((r - 0.55 - 0.036 * Math.cos(tau * u * 7)) ** 2) / 0.017);
    return tint.copy(flesh).lerp(cutRim, 0.28 * vascularRing + 0.56 * smoothstep(r, 0.65, 1));
  });

  function leaf(index, inner) {
    const angle = phase + index * tau / (inner ? 2 : 5) + (inner ? 0.47 : 0) + (random() - 0.5) * 0.19;
    const start = inner ? 0.60 : 0.022 + random() * 0.054;
    const end = inner ? 0.973 + random() * 0.026 : 0.83 + random() * 0.145;
    const fullness = (inner ? 0.71 : 0.94) * (0.90 + 0.19 * random());
    const sweep = (random() - 0.5) * 0.66;
    const yellow = tipColor.clone().lerp(inner ? citron : cream, random() * 0.23);
    const fade = 0.36 + 0.17 * random();
    const progress = (side, v) => lerp(start, end, v) - 0.062 * side ** 2 * Math.sin(Math.PI * v) * v;

    const geometry = surface(inner ? 10 : 18, inner ? 6 : 8, (u, v) => {
      const side = u * 2 - 1;
      const flank = Math.sin(Math.PI * v) ** 0.71;
      const t = progress(side, v);
      const width = 0.17 * (1 - v) + 0.028 + fullness * flank;
      const fringe = smoothstep(Math.abs(side), 0.62, 1) * flank;
      const pivot = angle + side * width + sweep * Math.sin(v * 2.4);
      const wave = Math.sin(v * 37 + angle * 3) + 0.35 * Math.cos(v * 71 - side * 6);
      const lip = fringe * (0.024 * side + 0.013 * wave);
      const spine = 0.025 * Math.exp(-15 * Math.abs(side)) * flank;
      // The exposed edge lifts slightly along the overlap.
      const curl = inner ? 0.060 * smoothstep(t, 0.77, 0.92) * (1 - smoothstep(t, 0.947, 1)) : 0;
      const offset = ((inner ? 0.019 : 0.051) + side * 0.020) * flank + lip + spine + curl;
      return point(pivot, t, offset);
    });
    return colorVertices(geometry, (tint, u, v) => {
      const side = u * 2 - 1;
      const t = progress(side, v);
      const mottle = Math.sin(t * 21 + 5 * u + angle) * Math.cos(t * 31 - 5 * u);
      const gold = smoothstep(t + 0.048 * mottle + 0.097 * Math.abs(side), fade, 0.89);
      const fold = smoothstep(Math.abs(side), 0.55, 1) * Math.sin(Math.PI * v);
      const midrib = Math.exp(-13 * Math.abs(side)) * (1 - gold * 0.69);
      const shade = 0.94 + 0.059 * Math.sin(angle + side * 0.78) + 0.035 * mottle;
      return tint.copy(cream).lerp(yellow, gold)
        .lerp(crease, 0.074 * fold + 0.13 * (1 - smoothstep(t, 0.02, 0.20)))
        .lerp(rib, 0.40 * midrib + 0.15 * Math.max(0, side) * fold).multiplyScalar(shade);
    });
  }
  return [core, cut, ...Array.from({ length: 5 }, (_, i) => leaf(i, false)), leaf(0, true), leaf(1, true)];
}

export function ribbedSkin() {
  return paintedTexture(192, 256, (ctx, width, height) => {
    const random = randomFrom(471);
    const image = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const fibre = Math.sin(0.64 * x + 1.8 * Math.sin(0.018 * y + 0.017 * x));
        const tissue = Math.cos(0.29 * x - 2.5 * Math.cos(0.016 * y + 0.11 * x));
        const mottle = Math.sin(0.086 * x + 0.012 * y) * Math.cos(0.029 * y - 0.046 * x);
        const value = 233 + 3 * fibre + 6 * tissue + 6 * mottle + 13 * (random() - 0.5);
        image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);

    const centre = width / 2;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const y = height * (0.95 - 0.092 * i - 0.029 * random());
        const x = side * width * (0.24 + 0.22 * random());
        const rise = height * (0.12 + random() * 0.10);
        const fade = ctx.createLinearGradient(centre, y, centre + x, y - rise);
        fade.addColorStop(0, 'rgba(255, 255, 255, 0.84)');
        fade.addColorStop(1, 'rgba(255, 255, 255, 0.13)');
        ctx.strokeStyle = fade;
        ctx.lineWidth = 1.1 + random() * 1.3;
        ctx.beginPath();
        ctx.moveTo(centre, y);
        ctx.bezierCurveTo(centre + x * 0.24, y - rise * 0.20, centre + x * 0.85, y - rise * 0.18, centre + x, y - rise);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3.3;
    ctx.beginPath();
    ctx.moveTo(centre, height);
    ctx.quadraticCurveTo(centre + 0.5, height * 0.53, centre, 2);
    ctx.stroke();
  });
}

export function carton() {
  const sections = [
    [0, 0, 0, 0xbeb39b],
    [trayWidth - 0.018, trayDepth - 0.015, 0, 0xc2b294],
    [trayWidth, trayDepth, 0.017, 0xe8dec6],
    [trayWidth + 0.001, trayDepth + 0.001, 0.020, 0xfff5df],
    [trayWidth - 0.005, trayDepth - 0.005, 0.020, 0xf4e9ce],
    [trayWidth - 0.007, trayDepth - 0.007, 0.018, 0xe2d7bd],
    [trayWidth - 0.022, trayDepth - 0.020, trayFloor, 0xb8aa8e],
    [trayWidth - 0.033, trayDepth - 0.032, trayFloor, 0xeee3cc],
    [0, 0, trayFloor, 0xf2e7cf],
  ];
  const last = sections.length - 1;
  const geometry = surface(last, 16, (u, v) => {
    const [w, d, y] = sections[Math.round(v * last)];
    const step = Math.round(u * 16) % 16;
    const corner = Math.floor(step / 4);
    const angle = (corner + (step % 4) / 3) * Math.PI / 2;
    const middle = (corner + 0.5) * Math.PI / 2;
    const radius = w ? 0.0035 : 0;
    const x = Math.sign(Math.cos(middle)) * (w / 2 - radius) + radius * Math.cos(angle);
    const z = Math.sign(Math.sin(middle)) * (d / 2 - radius) + radius * Math.sin(angle);
    return [x, y, -z];
  });
  geometry.name = 'Mini-endives · carton';
  return colorVertices(geometry, (tint, _, v) => tint.setHex(sections[Math.round(v * last)][3]));
}

function cartonPrint() {
  const texture = paintedTexture(512, 48, (ctx, width, height) => {
    ctx.fillStyle = '#241e17';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '31px Georgia, serif';
    ctx.fillStyle = '#fbf4e4';
    ctx.strokeStyle = '#eee8db';
    for (const offset of [9, 178, 347]) {
      ctx.fillText('extra', offset, 34);
      ctx.beginPath();
      ctx.moveTo(offset + 109, 37);
      ctx.bezierCurveTo(offset + 104, 19, offset + 133, 11, offset + 143, 14);
      ctx.bezierCurveTo(offset + 142, 24, offset + 127, 40, offset + 109, 37);
      ctx.moveTo(offset + 110, 36);
      ctx.quadraticCurveTo(offset + 121, 22, offset + 141, 15);
      ctx.stroke();
    }
  });
  const sections = [
    [0.006, trayWidth - 0.020, trayDepth / 2 - 0.0044],
    [0.017, trayWidth - 0.008, trayDepth / 2 + 0.0004],
    [0.0205, trayWidth - 0.008, trayDepth / 2 + 0.0007],
    [0.0205, trayWidth - 0.012, trayDepth / 2 - 0.004],
    [0.0185, trayWidth - 0.015, trayDepth / 2 - 0.0059],
  ];
  const band = surface(4, 1, (u, v) => {
    const [y, span, z] = sections[Math.round(v * 4)];
    return [(u - 0.5) * span, y, z];
  });
  band.name = 'Mini-endives · bande imprimée';
  return { band, texture };
}

function flowWrap(height, phase) {
  const geometry = surface(20, 36, (u, v) => {
    const x = wrapWidth / 2 * Math.sin((u - 0.5) * Math.PI);
    const end = Math.abs(x);
    const seal = smoothstep(end, trayWidth / 2 - 0.003, wrapWidth / 2 - 0.008);
    const angle = tau * (v - 0.5);
    const across = Math.sin(angle);
    const crown = Math.cos(angle);
    const edge = Math.abs(across);
    const z = (wrapDepth / 2 - seal * 0.004) * across + 0.0012 * Math.sin(47 * x + phase) * edge;
    const base = 0.015 - 0.005 * seal;
    const top = Math.pow(Math.max(0, crown), 0.45);
    const slack = Math.sin(x * 148 + across * 9 + phase) * Math.sin(across * 12 - x * 42)
      * (0.0006 + edge * 0.0015) * (1 - seal) * top;
    const pleats = Math.sin(across * 72 + phase) * seal * 0.00042;
    const y = base + top * (height - base) * (1 - seal)
      + Math.min(0, crown) * (base + 0.0009) * (1 - seal) + crown * seal * 0.00055 + slack + pleats;
    return [x + 0.0009 * Math.cos(across * 11 + phase) * seal, y, z];
  });
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, position.getX(i) / wrapWidth + 0.5);
  geometry.name = 'Mini-endives · film scellé';
  return geometry;
}

function clearFilm(m) {
  const material = m.material({ color: 0xf4f7f1, roughness: 0.24, metalness: 0.08,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 wrapUv;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nwrapUv = uv;');
    shader.fragmentShader = 'varying vec2 wrapUv;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float specular = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      float outer = abs(2.0 * wrapUv.x - 1.0);
      float seal = smoothstep(0.865, 0.94, outer);
      float ridges = pow(0.5 + 0.5 * cos(wrapUv.x * 880.0), 6.0);
      float folds = pow(0.5 + 0.5 * cos(wrapUv.x * 76.0 + 17.0 * sin(wrapUv.y * 9.0)), 11.0);
      float shoulder = smoothstep(0.52, 0.85, outer) * (1.0 - seal);
      diffuseColor.a = 0.016 + 0.16 * grazing * grazing + min(0.23, specular * 0.69)
        + seal * (0.075 + 0.19 * ridges) + 0.13 * shoulder * folds;
      #include <opaque_fragment>
    `);
  };
  return material;
}

// Centre along the tray, length and widest radius of each chicon in metres.
const headSizes = [
  [-0.094, 0.101, 0.0156], [-0.060, 0.115, 0.0173], [-0.024, 0.109, 0.0164],
  [0.013, 0.118, 0.0184], [0.051, 0.100, 0.0165], [0.088, 0.111, 0.0177],
];

function makePack(seed) {
  const random = randomFrom(seed);
  const parts = [];
  const spread = (random() - 0.5) * 0.18;
  const halfWidth = trayWidth / 2 - 0.007;
  const halfDepth = trayDepth / 2 - 0.008;
  for (const [x, baseLength, baseRadius] of headSizes) {
    const head = mergeGeometries(endive(random));
    const length = Math.min(baseLength * (0.962 + random() * 0.071), 2 * halfDepth - 0.003);
    const radius = baseRadius * (0.971 + random() * 0.072);
    head.scale(radius, radius * (0.83 + random() * 0.15), length);
    head.rotateZ((random() - 0.5) * 1.8);
    head.rotateX(-0.052 + (random() - 0.5) * 0.13);
    head.rotateY(spread + (random() - 0.5) * 0.35);
    head.computeBoundingBox();
    const { min, max } = head.boundingBox;
    const along = clamp(x + (random() - 0.5) * 0.004, -halfWidth - min.x, halfWidth - max.x);
    const across = clamp(length / 2 - 0.055 + (random() - 0.5) * 0.017, -halfDepth - min.z, halfDepth - max.z);
    head.translate(along, trayFloor - min.y + 0.0004, across);
    parts.push(head);
  }
  const buds = mergeGeometries(parts);
  buds.name = 'Mini-endives · six chicons';
  buds.computeBoundingBox();
  return { buds, wrap: flowWrap(buds.boundingBox.max.y + 0.0045, random() * tau) };
}

export function fillMiniEndiveCrate(model, m, random) {
  const skin = ribbedSkin();
  const { band, texture } = cartonPrint();
  m.textures['salad-mini-endive-ribs'] = skin;
  m.textures['salad-mini-endive-print'] = texture;
  const leaf = m.material({ vertexColors: true, map: skin, bumpMap: skin, bumpScale: 0.00056, roughness: 0.54,
    clearcoat: 0.19, clearcoatRoughness: 0.42, side: THREE.DoubleSide }, true);
  const paper = m.material({ vertexColors: true, bumpMap: m.textures.paper, bumpScale: 0.00013, roughness: 0.88 });
  const print = m.material({ map: texture, roughness: 0.72 });
  const film = clearFilm(m);
  const tray = carton();
  const packs = [makePack(92801), makePack(89237)];
  const placements = [[-0.083, -0.135, 1], [0.081, -0.133, 1], [-0.085, 0.133, -1], [0.084, 0.137, 1]];
  for (const [i, [x, z, direction]] of placements.entries()) {
    const yaw = direction * Math.PI / 2 + (random() - 0.5) * 0.16;
    const size = 0.975 + random() * 0.033;
    const pack = model.child([x, 0.0268, z], [0, yaw, 0], [size, 1, size]);
    const { buds, wrap } = packs[(i + Math.floor(i / 2)) % packs.length];
    pack.put(tray, paper, [0, 0, 0]);
    pack.put(buds, leaf, [0, 0, 0]);
    pack.put(band, print, [0, 0, 0]);
    pack.put(wrap, film, [0, 0, 0]);
  }
}
