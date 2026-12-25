import * as THREE from 'three';
import { tau } from '../../model.js';
import { shape, withDetailLevels } from '../champignons/surface.js';
import { clementine } from './fruit.js';
import { ink, surface } from './materials.js';

// Flat dies in millimetres. Crease the two halves of the sticker over the
// folded flaps. The end cut-outs, BIO stencil and handle slots are holes,
// not painted silhouettes. Show unprinted kraft on all the inner faces.
function pattern(w, h, radius, x = 0, y = 0) {
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y).lineTo(x + w - radius, y)
    .quadraticCurveTo(x + w, y, x + w, y + radius).lineTo(x + w, y + h - radius)
    .quadraticCurveTo(x + w, y + h, x + w - radius, y + h).lineTo(x + radius, y + h)
    .quadraticCurveTo(x, y + h, x, y + h - radius).lineTo(x, y + radius)
    .quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function blank(far) {
  const xyz = [], coords = [], colors = [];
  function panel(die, key, toWorld, uv, scale = 1) {
    const board = new THREE.ExtrudeGeometry(die, {
      curveSegments: far ? 2 : 6, depth: 0.64, bevelEnabled: false,
    });
    const { position, normal } = board.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const outside = normal.getZ(i) > 0.9;
      const id = ink[outside ? key : 'kraft'];
      const [u, v] = uv(x, y);
      xyz.push(...toWorld(x, y, z).map((value) => value * 0.001));
      coords.push(((id % 4) + 0.024 + u * 0.952) / 4, 1 - (Math.floor(id / 4) + 0.024 + v * 0.952) / 4);
      const value = scale * (outside ? 1 : normal.getZ(i) < -0.9 ? 0.365 : 0.59);
      colors.push(value, value, value);
    }
    board.dispose();
  }
  const side = new THREE.Shape().moveTo(-80, 0).lineTo(80, 0).lineTo(85, 75)
    .lineTo(56, 75).quadraticCurveTo(56, 62, 44, 62).lineTo(-44, 62)
    .quadraticCurveTo(-56, 62, -56, 75).lineTo(-85, 75).closePath();
  const b = new THREE.Shape().moveTo(-43, 46).quadraticCurveTo(-43, 52, -38, 52)
    .quadraticCurveTo(-33, 52, -33, 46).lineTo(-33, 34)
    .bezierCurveTo(-4, 48, -4, 9, -28, 9).quadraticCurveTo(-43, 9, -43, 19).closePath();
  const o = new THREE.Shape();
  o.absellipse(26, 25, 13.5, 16, 0, tau, false, -0.18);
  side.holes.push(b, pattern(8.4, 32, 4.2, -4.2, 9), o);

  const end = new THREE.Shape().moveTo(-46, 0).lineTo(46, 0).lineTo(51, 74)
    .bezierCurveTo(32, 74, 28, 60, 0, 67)
    .bezierCurveTo(-27, 60, -32, 74, -51, 74).closePath();
  const flap = new THREE.Shape().moveTo(-85, 0).lineTo(-56, 0)
    .quadraticCurveTo(-56, 10, -44, 10).lineTo(44, 10)
    .quadraticCurveTo(56, 10, 56, 0).lineTo(85, 0).lineTo(85, 36)
    .quadraticCurveTo(85, 50.6, 71, 50.6).lineTo(-71, 50.6)
    .quadraticCurveTo(-85, 50.6, -85, 36).closePath();
  for (const s of [-1, 1]) {
    const slit = new THREE.Path().moveTo(56 * s, 16).lineTo(61 * s, 14)
      .lineTo(76 * s, 35).lineTo(69 * s, 39).closePath();
    flap.holes.push(slit);
  }
  const halfLabel = new THREE.Shape().moveTo(-57.5, 0).lineTo(57.5, 0).lineTo(57.5, 35)
    .quadraticCurveTo(57.5, 38, 54.5, 38).lineTo(-54.5, 38)
    .quadraticCurveTo(-57.5, 38, -57.5, 35).closePath();
  for (const s of [-1, 1]) {
    panel(side, 'side', (x, y, z) => [s * x, y, s * (46 + y / 15 + z)],
      (x, y) => [0.5 + x / 170, 1 - y / 75]);
    panel(end, 'end', (x, y, z) => [s * (80 + y / 15 + z), y, -s * x],
      (x, y) => [0.5 + x / 102, 1 - y / 75]);
    panel(flap, 'kraft', (x, y, z) => [s * x, 75 + y * 0.164 + z, s * (51 - y)],
      (x, y) => [0.5 + x / 170, y / 51]);
    panel(halfLabel, 'lid', (x, y, z) => [x, 84.16 - y * 0.164 + z * 0.37, s * y],
      (x, y) => [0.5 - s * y / 76, x / 115 + 0.5]);
  }
  panel(pattern(160, 92, 1, -80, -46), 'kraft', (x, y, z) => [x, 0.64 - z, y],
    (x, y) => [x / 160 + 0.5, y / 92 + 0.5]);
  const geo = new THREE.BufferGeometry();
  geo.name = 'Étui ajouré • Corse 500 g';
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  geo.computeVertexNormals();
  return geo;
}
const box = withDetailLevels(blank(false), blank(true));

// A short leaf bends down into the void at each end, below the sloping
// lid. The longer unconstrained leaves from the loose display won't fit.
const tucked = [-1, 1].map((direction) => shape('Feuille sous le rabat', (add, far) => {
  add(null, far ? 4 : 10, far ? 2 : 4, (u, v) => {
    const w = (v - 0.5) * Math.sin(Math.PI * u);
    return [0.036 + 0.038 * u, 0.072 + 0.005 * u - 0.027 * u * u + 0.006 * w * w,
      direction * (0.029 + 0.006 * u + 0.021 * w), ...surface('leaf', u, v)];
  }, direction === 1);
}));
const windowLeaf = shape('Feuille derrière la découpe', (add, far) => {
  add(null, far ? 6 : 16, far ? 2 : 4, (u, v) => {
    const w = Math.sin(Math.PI * u) * (v - 0.5);
    const x = 0.037 - 0.02 * u + 0.015 * w;
    const z = 0.029 + 0.019 * (1 - (1 - u) ** 10) + 0.002 * w * w;
    return [x, 0.072 - 0.053 * u, z, ...surface('leaf', u, v)];
  });
});

export function carton(model, m, random, top = true) {
  model.put(box, m.paper, [0, 0, 0], undefined, undefined, top ? 0xffffff : 0xa5a09d);
  // Six at the bottom, four in the hollows between them. The fruit can
  // be seen through the side wall, the end scallops and the slots above.
  for (const side of [-1, 1]) {
    const z = 0.0239 * side;
    for (const x of [-0.049, 0, 0.049]) {
      const r = 0.0231 + random() * 0.0005;
      clementine(model, m, random, 'calabria', {
        x, y: 0.0225, z, r, l: 0.0219,
        rotation: [side * random() * 0.31, tau * random(), random() * 0.39, 'YXZ'],
      }, false);
    }
    for (const s of [-1, 1]) {
      const x = s * 0.0245;
      clementine(model, m, random, 'calabria', {
        x, y: 0.0573, z, r: 0.0233, l: 0.0196,
        rotation: [side * 0.31, 0, -s * 0.65],
      }, top);
      model.put(tucked[side === s ? 1 : 0], m.flesh, [0, 0, 0], undefined, [0, s > 0 ? 0 : Math.PI, 0]);
      if (side === s) model.put(windowLeaf, m.flesh, [0, 0, 0], undefined, [0, s > 0 ? 0 : Math.PI, 0]);
    }
  }
}

export function corseCrate(model, m, random) {
  for (const layer of [0, 1]) {
    for (let row = -2; row <= 2; row++) {
      for (const s of [-1, 1]) {
        const yaw = (random() - 0.5) * 0.032 + (row < 0 && random() < 0.36 ? Math.PI : 0);
        const x = s * 0.089 + (random() - 0.5) * 0.002;
        const z = row * 0.109 + (random() - 0.5) * 0.001;
        carton(model.child([x, 0.0265 + layer * 0.0844, z], [0, yaw, 0]), m, random, Boolean(layer));
      }
    }
  }
}
