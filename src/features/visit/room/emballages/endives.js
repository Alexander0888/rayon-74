import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFrom, surface } from '../../christmas/geometry.js';
import { plane, tau } from '../../model.js';
import { carton, endive } from '../../salads/miniEndives.js';
import { endiveMaterials } from './endivesPrint.js';

const { lerp, smoothstep } = THREE.MathUtils;
const floor = 0.0265;
const paper = 0.0044;

function bud(random, length, radius, height, covered = false) {
  const blades = endive(random);
  // Only the outer row is visible through the window. The hidden row
  // supplies the volume and shadows behind it using the solid cores.
  const head = mergeGeometries(covered ? blades.slice(0, 2) : blades);
  const { position, color } = head.attributes;
  const gold = new THREE.Color(0xffd32e), tint = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const tip = smoothstep(position.getZ(i), 0.06, 0.40);
    tint.fromBufferAttribute(color, i).multiplyScalar(1.18).lerp(gold, tip * 0.46);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  head.scale(radius, height, length);
  head.rotateZ((random() - 0.5) * 0.47);
  return head;
}

function trayContents(random) {
  const buds = [];
  for (let i = 0; i < 6; i++) {
    const length = 0.093 + random() * 0.018;
    const head = bud(random, length, 0.0167, 0.015 + random() * 0.002);
    head.rotateY(Math.PI / 2 + (random() - 0.5) * 0.12);
    head.rotateZ((random() - 0.5) * 0.068);
    head.computeBoundingBox();
    const { min, max } = head.boundingBox;
    const z = (i - 2.5) * 0.037;
    head.translate(-0.056 - min.x, paper - min.y, z - (min.z + max.z) / 2);
    buds.push(head);
  }
  const contents = mergeGeometries(buds);
  contents.name = 'Crunchi · six jeunes pousses';
  return contents;
}

function foldedTray() {
  const tray = carton();
  tray.rotateY(Math.PI / 2);
  tray.scale(0.94, 1, 1.04);
  // Project the six contact shadows lengthwise along the white carton.
  const { position, color, uv } = tray.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const value = uv.getY(i) < 0.5 ? 0.74 : 0.93;
    color.setXYZ(i, value, value * 0.952, value * 0.875);
    uv.setXY(i, x / 0.132 + 0.5, z / 0.247 + 0.5);
  }
  return tray;
}

// The film runs lengthways with the lime strip wrapped around the left
// edge. Narrow pleated seals extend a few millimetres beyond the card.
function flowWrap(phase) {
  const section = [
    [-0.040, 0, 0.002], [-0.059, 0, 0.033], [-0.067, 0.016, 0.071], [-0.067, 0.022, 0.093],
    [-0.058, 0.032, 0.145], [-0.049, 0.038, 0.201], [-0.038, 0.043, 0.269],
    [-0.024, 0.044, 0.352], [-0.011, 0.044, 0.431], [0.005, 0.043, 0.531],
    [0.022, 0.041, 0.634], [0.041, 0.038, 0.75], [0.056, 0.031, 0.843],
    [0.067, 0.022, 0.909], [0.067, 0.016, 0.94], [0.059, 0, 0.997], [-0.040, 0, 0.997],
  ];
  const last = section.length - 1;
  const wrap = surface(42, last, (u, v) => {
    const [x, y] = section[Math.round(u * last)];
    const end = Math.abs(v - 0.5) * 2;
    const seal = smoothstep(end, 0.91, 0.994);
    const folds = 0.002 * Math.sin(x * 340 + phase + v * 7) + 0.001 * Math.sin(150 * v + x * 51);
    const tension = 0.00065 * Math.sin(80 * v - 53 * x + phase) * Math.sin(31 * v + 67 * x);
    return [x * (1 + 0.043 * seal),
      lerp(y + tension * Math.min(1, y * 40), 0.014 + 0.06 * y + folds, seal),
      (0.5 - v) * 0.260 + folds * seal * 0.64];
  });
  const { uv } = wrap.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, section[i % section.length][2]);
  wrap.name = 'Crunchi · film et soudures';
  return wrap;
}

function bagContents(random) {
  const heads = [];
  for (const back of [true, false]) {
    for (const x of back ? [-0.046, 0, 0.046] : [-0.023, 0.023]) {
      const head = bud(random, 0.103 + 0.009 * random(), 0.0204, 0.0182, !back);
      head.rotateY(Math.PI + Math.sign(x) * 0.084 + 0.042 * (random() - 0.5));
      head.computeBoundingBox();
      const { min, max } = head.boundingBox;
      head.translate(x - (min.x + max.x) / 2, back ? -0.039 - min.y : 0.039 - max.y, 0.060 - max.z);
      heads.push(head);
    }
  }
  const contents = mergeGeometries(heads);
  contents.name = 'Swiss Diva · endives';
  return contents;
}

function gatheredBag(phase) {
  function point(u, v) {
    const a = u * tau, x = -Math.cos(a), y = Math.sin(a);
    const heel = smoothstep(v, 0, 0.15), shoulder = smoothstep(v, 0.752, 1);
    const pleat = Math.sin(10 * a + phase + v * 6) + 0.41 * Math.cos(15 * a - v * 12);
    const tension = Math.sin(v * 23 + 4 * a + phase) * Math.sin(v * 15 - 5 * a);
    const folds = (0.0007 + 0.0023 * (1 - heel + shoulder)) * pleat + 0.0013 * tension;
    const width = lerp(0.056 + 0.023 * heel, 0.006, shoulder);
    const height = lerp(0.002 + 0.037 * heel, 0.005, shoulder);
    const side = smoothstep(Math.abs(x), 0.705, 1);
    const ripple = 0.0026 * (0.5 + 0.5 * Math.cos(a * 11 + phase + v * 6)) * Math.abs(tension);
    const crease = folds * (side + shoulder + 1 - heel) + ripple * heel * (1 - shoulder);
    return [x * (width + folds) + 0.006 * shoulder * Math.sin(phase),
      Math.sign(y) * (1 - side ** 2) ** 0.5 * (height + crease),
      0.076 - v * 0.148 + 0.0007 * (1 - heel) * pleat];
  }
  const body = surface(28, 44, point);
  const { uv } = body.attributes;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const x = -Math.cos(tau * u);
    uv.setXY(i, u < 0.5 ? 0.25 * (1 + x) : 0.75 - 0.25 * x, 0.966 * uv.getY(i));
  }
  const heel = surface(1, 44, (u, v) => {
    const [x, y, z] = point(u, 0);
    return [x * v, y * v, lerp(0.076, z, v)];
  });
  const tail = surface(9, 28, (u, v) => {
    const a = u * tau + 1.8 * v;
    const fan = Math.sin(v * 1.86);
    const folds = Math.sin(7 * a + phase) + 0.44 * Math.cos(11 * a + v * 3);
    return [0.006 * Math.sin(phase) - Math.cos(a) * (0.006 + 0.018 * fan + folds * 0.003),
      Math.sin(a) * (0.005 + 0.014 * fan + folds * 0.003) + v * 0.009,
      -0.072 - 0.018 * v - 0.002 * v ** 4 * folds];
  });
  const clip = surface(2, 18, (u, v) => [
    0.006 * Math.sin(phase) - 0.010 * Math.cos(tau * u), 0.009 * Math.sin(tau * u), -0.068 - v * 0.010,
  ]);
  for (const [part, y] of [[heel, 0.018], [tail, 0.92], [clip, 0.988]]) {
    const tex = part.attributes.uv;
    for (let i = 0; i < tex.count; i++) {
      if (part === tail) tex.setXY(i, 0.480 + 0.029 * tex.getY(i), y - 0.4 * tex.getX(i));
      else tex.setXY(i, 0.009 + 0.015 * tex.getX(i), y);
    }
  }
  const bag = mergeGeometries([body, heel, tail, clip]);
  bag.name = 'Swiss Diva · sachet et attache';
  return bag;
}

export function packEndives(model, materials, mini, random) {
  const tray = mini && foldedTray();
  const shapes = [571, 817].map((seed) => {
    const rand = randomFrom(seed);
    const contents = mini ? trayContents(rand) : bagContents(rand);
    const wrap = mini ? flowWrap(tau * rand()) : gatheredBag(tau * rand());
    wrap.computeBoundingBox();
    return { contents, wrap };
  });
  for (let i = 0; i < (mini ? 4 : 6); i++) {
    const { contents, wrap } = shapes[(i + Math.floor(i / 2)) % 2];
    const reverse = !mini && [1, 2, 5].includes(i);
    const x = (i % 2 ? 1 : -1) * (mini ? 0.082 : 0.085);
    const z = mini ? (i < 2 ? -0.134 : 0.134) : -0.156 + Math.floor(i / 2) * 0.173;
    const yaw = (random() - 0.5) * (mini ? 0.057 : 0.064) + (mini && i === 2 ? Math.PI : 0);
    const foot = reverse ? -wrap.boundingBox.max.y : wrap.boundingBox.min.y;
    const pack = model.child([x, floor - foot, z], [0, yaw, reverse ? Math.PI : 0, 'YXZ']);
    model.put(plane, materials.contact, [x, floor + 0.00015, z],
      mini ? [0.16, 0.264, 1] : [0.184, 0.163, 1], [-Math.PI / 2, yaw, 0, 'YXZ']);
    if (tray) pack.put(tray, materials.paper, [0, 0, 0]);
    pack.put(contents, materials.leaf, [0, 0, 0]);
    pack.put(wrap, materials.ink, [0, 0, 0]);
    pack.put(wrap, materials.film, [0, 0, 0]);
  }
}

export function fillEndivePackCrate(model, m, type, random) {
  const mini = type === 'mini-endive';
  packEndives(model, endiveMaterials(m, mini), mini, random);
}
