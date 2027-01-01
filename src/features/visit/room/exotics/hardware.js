import * as THREE from 'three';
import { chassis, wheelId } from '../../cart.js';
import { cylinder, plane, printFace, ring, tau, tubes } from '../../model.js';
import { withDetailLevels } from '../champignons/surface.js';
import { bowls, boxes, deck, floorY, foot, lift, profile, radius, rim, stem } from './layout.js';

const { sin, cos, PI } = Math;

// One continuous scallop from the foot ring, over the lip and back down.
// The only difference between the two baskets is the welded pedestal.
function weave(close) {
  const gauge = close ? 0.00132 : 0.00168;
  const paths = [ring(foot, gauge, 32), ring(foot, 0.0039, 32), ring(0.117, 0.025, 40)];
  const steps = close ? 26 : 12;
  for (let i = 0; i < 16; i++) {
    paths.push(Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps;
      const [r, y] = profile(sin(PI * t));
      const a = i * tau / 16 + 1.82 * (t - 0.5);
      return [r * sin(a), y, r * cos(a)];
    }));
  }
  if (close) for (let i = -2; i <= 2; i++) {
    const x = i * 0.018;
    const end = Math.sqrt(foot ** 2 - x ** 2);
    paths.push([[x, 0.004, -end], [x, 0.004, end]], [[-end, 0.004, x], [end, 0.004, x]]);
  }
  const mesh = tubes(paths, gauge, 4);
  mesh.name = 'Corbeille en fil';
  return mesh;
}

function pedestal(close) {
  const paths = [ring(0.069, 0.0016, 32), ring(0.029, 0.099, 24), ring(foot, stem, 32)];
  const steps = close ? 12 : 5;
  for (let i = 0; i < 12; i++) {
    paths.push(Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps, a = i * tau / 12 + 0.28 * t;
      const r = 0.069 - 0.017 * t - 0.032 * sin(PI * t);
      return [r * sin(a), 0.002 + t * (stem - 0.002), r * cos(a)];
    }));
  }
  const mesh = tubes(paths, 0.0016, 4);
  mesh.name = 'Pied de corbeille';
  return mesh;
}

const wire = withDetailLevels(weave(true), weave(false));
const stand = withDetailLevels(pedestal(true), pedestal(false));
const bead = new THREE.TorusGeometry(0.378, 0.0048, 6, 64);
const bolt = new THREE.CylinderGeometry(1, 1, 1, 6);
const rivet = new THREE.SphereGeometry(1, 7, 4);

export function cartFrame(model, m) {
  // Keep the original wheelbase, shadow anchors and deck. Set the tread on the tile.
  const wheelScale = (0.398 - floorY) / 0.396;
  chassis(model, m, [wheelScale, wheelScale, 1], true);
  for (const side of [-1, 1]) {
    for (const x of [-0.498, 0.498]) {
      const id = wheelId(x, side);
      model.part(id + '/rim').put(bead, m.iron, [x, 0.398, side * 0.413], undefined, undefined, 0xe0e0dd);
      model.part(id + '/fastener').put(bolt, m.steel, [x, 0.398, side * 0.464], [0.011, 0.009, 0.011], [PI / 2, 0, 0]);
      model.part(id + '/fastener').put(cylinder, m.iron, [x, 0.398, side * 0.469], [0.005, 0.003, 0.005], [PI / 2, 0, 0]);
    }
    model.part('spring/' + (side > 0 ? 'front' : 'rear') + '/stay').put(bolt, m.iron, [0, 0.41, side * 0.457], [0.016, 0.022, 0.016], [PI / 2, 0, 0]);
    for (const [i, x] of [-0.76, 0, 0.76].entries()) {
      model.part('cross/' + (i + 1) + '/shoe').box(m.iron, [x, 0.765, side * 0.44], [0.117, 0.012, 0.052]);
    }
  }
  for (const x of boxes) {
    const crate = model.part('crate/' + (x < 0 ? 'left' : 'right')).child([x, deck, -0.29]);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        crate.box(m.pine, [0.308 * a, 0.1, 0.174 * b], [0.038, 0.2, 0.038]);
      }
      for (let j = 0; j < 3; j++) {
        const y = 0.029 + 0.071 * j;
        crate.box(m.pine, [0, y, a * 0.201], [0.688, 0.058, 0.018]);
        crate.box(m.pine, [a * 0.335, y, 0], [0.018, 0.058, 0.384]);
        for (const b of [-1, 1]) for (const d of [-0.014, 0.014]) {
          crate.put(rivet, m.steel, [b * 0.309, y + d, a * 0.21], [0.0021, 0.0021, 0.0014]);
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      crate.box(m.pine, [0, lift - 0.008, (i - 2) * 0.084], [0.688, 0.016, 0.082], undefined,
        i % 2 ? 0xfff4df : 0xfff9f0);
    }
  }
}

function card(root, m, print, index, angle, y, distance, tilt, roll) {
  const hinge = root.child([0, 0, 0], [0, angle, 0]);
  const width = 0.131;
  const height = [0, 1, 9, 13].includes(index) ? 0.099 : 0.086;
  hinge.box(m.iron, [0, rim, radius], [0.038, 0.014, 0.016]);
  hinge.rod(m.iron, [0, rim, radius], [0, y, distance], 0.004);
  const plate = hinge.child([0, y, distance], [tilt, 0, roll, 'YXZ']);
  plate.box(m.wire, [0, 0, 0], [0.045, 0.023, 0.012]);
  plate.box(m.dark, [0, 0, 0.007], [width, height, 0.004]);
  print.put(plate, plane, m.ink, index, [0, 0, 0.007 + printFace(0.004)], [width - 0.001, height - 0.001, 1]);
}

export function wireBaskets(root, m, print) {
  for (const [i, { x, y, z, raised, base, crate, type }] of bowls.entries()) {
    const id = 'bowl/' + type;
    const bowl = root.part(id + '/price').child([x, y, z]);
    if (raised) root.part(id + '/stand').put(stand, m.wire, [x, base, z]);
    bowl.part(id + '/wire').put(wire, m.wire, [0, 0, 0]);
    // Two additional slates. The original atlas slots 10 and 16 are
    // already used by the lemongrass and the floor basket of litchis.
    if (type === 'cassava') {
      card(bowl, m, print, 28, 0.46, 0.129, 0.192, -0.64, 0.017);
      continue;
    }
    if (type === 'yellow') {
      card(bowl, m, print, 29, -0.18, 0.149, 0.19, -0.49, -0.035);
      continue;
    }
    const angle = type === 'xxl' ? 0.72 : type === 'pitaya' ? -0.122 : 0.234 * sin(i * 4.09 + 0.97);
    const level = crate ? (raised ? 0.151 : 0.177) : raised ? 0.128 : 0.089;
    card(bowl, m, print, i, angle, level + 0.012 * sin(i * 1.75),
      crate ? 0.19 : 0.183, -0.48 + 0.129 * sin(i * 3.85), 0.098 * cos(5 * i));
  }
  // Clip the price to the oak lip so the packet labels stay visible.
  card(root.part('edge/lemongrass/price').child([0.91, deck + 0.044 - rim, 0.522 - radius]), m, print, 10, 0, 0.15, 0.189, -0.46, 0);
}
