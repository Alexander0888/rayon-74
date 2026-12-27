import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { covered, shape, withDetailLevels } from '../champignons/surface.js';
import { glaze, shade } from '../tropical/surface.js';
import { sizes, surface } from './profiles.js';
import { bowls, deck } from './layout.js';
import { piles } from './piles.js';
import { dressFruit } from './packaging.js';

const { sin, cos, PI } = Math;
const kinds = Object.keys(sizes);
const models = new Map();

function flesh(type) {
  const tile = kinds.indexOf(type);
  const small = ['salak', 'rambutan', 'kumquat'].includes(type);
  const fruit = shape(type, (add, far) => {
    const arcs = type === 'starfruit' ? (far ? 15 : 35) : far ? (small ? 7 : 9) : small ? 12 : 20;
    const slices = far ? (small ? 5 : 7) : type === 'ginger' ? 22 : small ? 8 : 14;
    add(tile, arcs, slices, (u, v) => {
      const a = tau * u;
      const value = 0.93 + 0.076 * cos(a * 2 + v) + 0.036 * sin(a * 7 + v * 9);
      return [...surface(type, a, v), u, v, value];
    }, false, true);

    // The fingers of the rhizome join the central stalk. End cuts are
    // lighter than the flaky skin on the shoulders.
    if (type === 'ginger') for (const side of [-1, 1]) {
      for (const tip of [false, true]) {
        add(tile, far ? 7 : 10, far ? 5 : 10, (u, v) => {
          const a = u * tau, end = tip ? -0.042 : 0.023;
          const r = (tip ? 0.011 : 0.015) * sin(PI * v) ** 0.36 * (1 + 0.09 * sin(v * 22 + a));
          return [
            side * (0.006 + v * (tip ? 0.026 : 0.039)), side * (end + v * 0.008) - side * r * sin(a),
            r * cos(a) + 0.004 * v, u, v, v > 0.89 ? 1.54 : 0.94,
          ];
        }, false, true);
      }
    }
  }, 5);
  if (type === 'kumquat' || type === 'papaya' || type === 'formosa') {
    const length = sizes[type][1];
    glaze(fruit, (x, y, z) => {
      const t = Math.max(0, y / length - 0.023 + 0.17 * sin(110 * x + 72 * z));
      return shade(0xffffff).lerp(shade(0x60db35), Math.min(1, t ** 1.45));
    });
  }
  return fruit;
}

// Small details share one vertex-coloured surface per variety, including
// curved bracts, husk fibres, the stalk and the blossom end.
function details(type, far) {
  const colors = [];
  const [rx, ry, rz] = sizes[type];
  const rng = randomSource(51790 + kinds.indexOf(type));
  const body = shape(type + ' • détails', (patch) => {
    function add(nx, ny, point) {
      patch(null, nx, ny, (u, v) => {
        const [x, y, z, color, light = 1] = point(u, v);
        const c = color.isColor ? color : shade(color);
        colors.push(c.r * light, c.g * light, c.b * light);
        return [x, y, z];
      });
    }
    function bud(x, y, z, w, h, d, tint, yaw = 0, tilt = 0) {
      add(far ? 4 : 7, far ? 2 : 4, (u, v) => {
        const a = u * tau, s = sin(PI * v), f = s * w * sin(a), l = s * d * cos(a);
        return [
          x + cos(yaw) * f + sin(yaw) * l, y - h * cos(PI * v) + tilt * l,
          z - sin(yaw) * f + cos(yaw) * l, tint, 0.66 + 0.48 * v,
        ];
      });
    }
    if (type === 'pitaya') {
      for (let k = 0; k < 5; k++) for (let i = 0; i < 5; i++) {
        const a = i * tau / 5 + 0.61 * k + 0.22 * rng();
        const t = 0.114 + 0.141 * k;
        const tip = shade([0x9aab38, 0x608239, 0xba9c58][i % 3]);
        add(far ? 2 : 6, far ? 3 : 7, (u, v) => {
          const w = u * 2 - 1;
          const phi = a + (w * (1 - v ** 1.7) * (0.23 + 0.15 * sin(v * PI))) + 0.12 * v;
          const [x, y, z] = surface(type, phi, t + 0.161 * v);
          const lift = -0.002 + 0.007 * sin(PI * v) * (1 - w * w) + 0.012 * v ** 5;
          const tint = shade(0xe5305b).lerp(tip, Math.min(1, v ** 2.1 + 0.25 * Math.abs(w)));
          return [x + sin(phi) * lift, y + 0.003 * v, z + cos(phi) * lift, tint, 0.84 + 0.22 * v];
        });
      }
      bud(0, ry, 0, 0.012, 0.003, 0.012, 0xba8553);
      bud(0, ry + 0.002, 0, 0.008, 0.002, 0.008, 0x502626);
    }
    if (type === 'mangosteen') {
      for (let i = 0; i < 4; i++) {
        const a = PI * i / 2;
        bud(0.009 * sin(a), ry * 0.85, 0.009 * cos(a), 0.0074, 0.0055, 0.0088, 0xa28237, a, -0.24);
      }
      bud(0, ry, 0, 0.004, 0.006, 0.004, 0x87862c);
      bud(0, ry + 0.0056, 0, 0.0028, 0.001, 0.0028, 0x735030);
      if (!far) for (let j = 0; j < 6; j++) {
        const a = j * tau / 6;
        bud(0.004 * sin(a), -ry * 0.895, 0.004 * cos(a), 0.0027, 0.001, 0.0037, 0x9a5731, a);
      }
    }
    if (type === 'coconut' || type === 'rambutan') {
      const coco = type === 'coconut';
      const count = far ? 25 : coco ? 275 : 153;
      for (let i = 0; i < count; i++) {
        const a = tau * rng(), t = 0.07 + 0.86 * rng(), s = 2 * rng() - 1;
        const hair = (coco ? 0.012 : 0.0086) * (0.58 + 0.64 * rng());
        const tip = shade(coco ? 0xd49a5d : [0xbfbb37, 0xedb342, 0x7b2f28][i % 3]);
        add(1, far ? 2 : 5, (u, v) => {
          const phi = a + (coco ? v * 0.37 : s * v * v * 0.54) + (u - 0.5) * (coco ? 0.014 : 0.049) * (1.2 - v);
          const lat = t + (coco ? 0.064 * v * s : 0.042 * sin(v * 4 + s) * v);
          const [x, y, z] = surface(type, phi, lat);
          const stretch = 0.993 + (coco ? v * v : sin(v * 2.37)) * hair / rx;
          const color = shade(coco ? 0x784325 : 0xa52423).lerp(tip, v ** 1.34);
          return [x * stretch, y * stretch + 0.0016 * v, z * stretch, color, 0.71 + 0.455 * v];
        });
      }
      if (coco) for (let i = 0; i < 3; i++) {
        const a = i * tau / 3;
        bud(0.015 * sin(a), ry * 0.978, 0.015 * cos(a), 0.0057, 0.0019, 0.006, 0x402819);
      }
    }
    if (type === 'kiwano' || type === 'yellow') {
      const spiny = type === 'kiwano';
      for (let k = 0; k < 5; k++) for (let j = 0; j < 8; j++) {
        const a = tau * j / 8 + 0.39 * k, t = 0.144 + 0.177 * k;
        const length = spiny ? 0.006 : 0.004;
        const end = shade(spiny ? 0x90401b : 0x718b2d);
        add(far ? 4 : 6, far ? 2 : 3, (u, v) => {
          const b = tau * u, width = (1 - 0.96 * v) ** 1.6 * (spiny ? 0.17 : 0.26);
          const [x, y, z] = surface(type, a + width * sin(b), t + 0.22 * width * cos(b));
          const factor = 0.973 + v * (0.027 + length / rx);
          return [x * factor, y * factor, z * factor,
            shade(spiny ? 0xf6920e : 0xffc40a).lerp(end, v ** 1.46), 0.91 + 0.128 * cos(b)];
        });
      }
    }
    if (type === 'granadilla') {
      bud(0, ry * 0.969, 0, 0.004, 0.006, 0.004, 0xe9ae43);
      bud(0, ry + 0.0063, 0, 0.0016, 0.006, 0.0016, 0x949245);
    }
    if (type === 'cassava') {
      for (const side of [-1, 1]) bud(0.005, ry * side, 0, 0.013, 0.0008, 0.012, 0xebb978);
    }
    if (['papaya', 'formosa', 'hass', 'xxl', 'passion', 'kumquat', 'guava'].includes(type)) {
      const [x, y, z] = surface(type, 0, 1);
      bud(x, y, z, rx * 0.133, 0.0014, rz * 0.136, type === 'kumquat' ? 0x898029 : 0x77502c);
    }
  });
  if (!colors.length) return null;
  body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return body;
}

const palette = {
  pitaya: [0xfac69e, 0xfffafd, 0xd2cda5, 0xffffe1],
  rambutan: [0x942d1d, 0xee5a4c, 0xfbd68e, 0xb2825f, 0x805463, 0xffebe3],
  granadilla: [0xffe699, 0xfff8b2, 0xfadf7d],
  passion: [0xc6e1e0, 0xf9e1c5, 0xffc491, 0xdbccf1],
  hass: [0xefe6e3, 0xd0efb6, 0xd9d1d4, 0xc4dd92],
  xxl: [0xffd9c3, 0xe4fbad, 0xbec8a2],
  starfruit: [0xffffbb, 0xd4ffca, 0xffde8b],
  papaya: [0xd5ffa2, 0xffdc8c, 0xffe6ca, 0x98d8a8],
  kumquat: [0xffe09b, 0xfffabb, 0xe5ffb1, 0xffdea7, 0xeaffbe],
};

export function fillBowls(root, m, print) {
  const rng = randomSource(241217);
  for (const { type, x, y, z } of bowls) {
    if (!models.has(type)) {
      const extra = details(type, false);
      models.set(type, { skin: flesh(type), extra: extra && withDetailLevels(extra, details(type, true)) });
    }
    const { skin, extra } = models.get(type);
    const bowl = root.child([x, y - deck, z]);
    const tones = palette[type] ?? [0xfff2dc, 0xf3f8df, 0xfffcf9, 0xffe8d2];
    for (const [i, pose] of piles[type].entries()) {
      const [dx, dy, dz, a, b, c, d, size] = pose;
      const scale = size / 1000;
      const id = 'bowl/' + type + '/fruit/' + i;
      const piece = bowl.part(id).child([dx / 10000, dy / 10000, dz / 10000],
        new THREE.Quaternion(a, b, c, d).normalize(), [scale, scale, scale]);
      const tint = shade(tones[Math.floor(rng() * tones.length)], 0.901 + 0.198 * rng());
      piece.put(skin, m.produce, [0, 0, 0], undefined, undefined, tint);
      // Keep the silhouette but skip fine fibres and calyces deep in the pile.
      const buried = dy < 900 && (type === 'rambutan' || type === 'mangosteen');
      if (extra) piece.put(buried ? covered(extra) : extra, m.mesh, [0, 0, 0], undefined, undefined, tint);
      dressFruit(piece.part(id + '/pack'), m, print, type, i);
    }
  }
}
