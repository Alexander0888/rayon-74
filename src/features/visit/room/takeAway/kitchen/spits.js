import { ExtrudeGeometry, Path, Shape, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cylinder, tau } from '../../../model.js';
import { bird, drum } from '../vitrines/roasts.js';
import { mould } from '../vitrines/shapes.js';
import { across, quarterTurn, line } from './tools.js';

// Centred on the drive hub. The six removable skewers lie on a circle
// within the discs. Five hold whole chickens, the sixth has a wire basket.
export const spindle = { x: -0.071, y: 1.394, z: -0.043, radius: 0.226, half: 0.356 };
export const spits = Array.from({ length: 6 }, (_, i) => {
  const a = (i * tau) / 6;
  return {
    y: Math.cos(a) * spindle.radius,
    z: Math.sin(a) * spindle.radius,
    rotation: [0.715, 1.11, 1.572, 0, 1.28, 0.96][i],
    centers: i === 3 ? [] : i === 5 ? [-0.161, 0.137] : [-0.222, 0, 0.222],
  };
});

function drivePlate() {
  const s = new Shape();
  s.absarc(0, 0, 0.286, 0, tau, false);
  for (let i = 0; i < 6; i++) {
    const a = (tau * i) / 6;
    const port = new Path();
    port.absarc(Math.sin(a) * 0.226, Math.cos(a) * 0.226, 0.0095, 0, tau, true);
    s.holes.push(port);
    const slot = new Path();
    slot.absarc(0, 0, 0.259, a + 0.135, a + tau / 6 - 0.135, false);
    slot.absarc(0, 0, 0.083, a + tau / 6 - 0.213, a + 0.213, true);
    slot.closePath();
    s.holes.push(slot);
    for (const off of [-0.2, 0.2]) {
      const vent = new Path();
      vent.absarc(Math.cos(a + off) * 0.273, Math.sin(a + off) * 0.273, 0.0055, 0, tau, true);
      s.holes.push(vent);
    }
  }
  return new ExtrudeGeometry(s, { depth: 0.005, curveSegments: 15, bevelEnabled: false });
}

// The skin and breast moulds are shared with the counter. No platter,
// packaging, label or portion from the retail display is instantiated.
function onSpit(variant, coarse) {
  const g = mould(308 + variant, coarse);
  if (variant === 3) {
    for (let i = 0; i < 8; i++) {
      const s = i % 2 === 0 ? 1 : -1;
      const x = (i - 3.5) * 0.078;
      drum(g, [1000 * x, 8, -s * 63], [1000 * x + 7 * s, 14, s * 62], 66, [0xc76924, 0xe28b32, 0xc47523][i % 3], 5 * s);
    }
  } else g.at([0, -63, 2], [0, 0, 0], () => bird(g, variant));
  return g.solid.finish();
}

function load(variant) {
  const high = onSpit(variant, false),
    low = onSpit(variant, true);
  const geometry = mergeGeometries([high, low]);
  geometry.userData.detailOffsets = [0, high.index.count];
  geometry.setDrawRange(0, high.index.count);
  high.dispose();
  low.dispose();
  return geometry;
}

export function spitDetail(mesh) {
  const g = mesh.geometry;
  const cut = g.userData.detailOffsets[1],
    eye = new Vector3();
  mesh.computeBoundingBox();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    mesh.worldToLocal(eye);
    const distance = mesh.boundingBox.distanceToPoint(eye);
    const fine = distance < 1.45 || distance * 730 < renderer.domElement.height * camera.projectionMatrix.elements[5];
    g.setDrawRange(fine ? 0 : cut, fine ? cut : g.index.count - cut);
  };
}

function cradle(part, m, portions) {
  const basket = part.part('emporter-panier-broche');
  for (const s of [-1, 1]) {
    basket.rod(m.trim, [s * 0.326, 0, 0], [s * 0.326, -0.032, 0], 0.006);
    for (const y of [-0.021, 0.039]) {
      basket.rod(m.trim, [-0.328, y, 0.077 * s], [0.328, y, 0.077 * s], 0.0035);
    }
    basket.rod(m.trim, [-0.328, -0.024, 0.029 * s], [0.328, -0.024, 0.029 * s], 0.0028);
    basket.rod(m.trim, [s * 0.326, -0.021, -0.077], [s * 0.326, -0.021, 0.077], 0.004);
  }
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.046;
    line(basket, m.trim, 0.002, [
      [x, 0.039, -0.077],
      [x, -0.021, -0.077],
      [x, -0.021, 0.077],
      [x, 0.039, 0.077],
    ]);
  }
  part.part('emporter-pilons').put(portions, m.roast, [0, 0, 0]);
}

export function rotors(model, m) {
  const { x, y, z, half } = spindle;
  const hub = model.child([x, y, z]);
  const plate = drivePlate();
  for (const sign of [-1, 1]) {
    const flange = hub.part('emporter-disque');
    flange.put(plate, m.trim, [sign * half, 0, 0], undefined, [0, sign * quarterTurn, 0]);
    for (const [delta, width, r] of [
      [0.021, 0.043, 0.038],
      [-0.013, 0.024, 0.032],
      [-0.028, 0.009, 0.027],
    ]) {
      flange.put(cylinder, m.polished, [sign * (half + delta), 0, 0], [r, width, r], across);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      const at = [sign * (half - 0.004), Math.cos(a) * 0.26, Math.sin(a) * 0.26];
      flange.put(cylinder, m.dark, at, [0.008, 0.009, 0.008], across);
      flange.put(cylinder, m.trim, [at[0] - sign * 0.005, at[1], at[2]], [0.006, 0.005, 0.006], across);
    }
  }
  hub.part('emporter-axe').box(m.trim, [0, 0, 0], [2 * half, 0.017, 0.017], [0.43, 0, 0]);
  // A narrow upright at the leading edge of the pan, clear of the orbit.
  const post = hub.part('emporter-support-avant');
  post.rod(m.trim, [0, -0.358, 0.296], [0, 0.009, 0.296], 0.009);
  post.put(cylinder, m.polished, [0, 0.013, 0.296], [0.013, 0.022, 0.013]);
  post.put(cylinder, m.trim, [0, -0.329, 0.296], [0.016, 0.058, 0.016]);
  post.box(m.etched, [0, -0.354, 0.296], [0.046, 0.014, 0.058]);
  const food = [0, 1, 2, 3].map(load);
  for (const [i, row] of spits.entries()) {
    const axis = hub.child([0, row.y, row.z], [row.rotation, 0, 0]);
    for (const sign of [-1, 1]) {
      const pin = axis.part('emporter-attache');
      pin.put(cylinder, m.polished, [sign * (half - 0.006), 0, 0], [0.017, 0.018, 0.017], across);
      pin.put(cylinder, m.etched, [sign * (half + 0.002), 0, 0], [0.009, 0.042, 0.009], across);
      pin.put(cylinder, m.trim, [sign * (half - 0.029), 0, 0], [0.012, 0.014, 0.012], across);
    }
    if (i === 3) {
      for (const s of [-1, 1]) axis.part('emporter-broche').rod(m.trim, [s * 0.356, 0, 0], [s * 0.326, 0, 0], 0.006);
      cradle(axis, m, food[3]);
      continue;
    }
    axis.part('emporter-broche').rod(m.trim, [-half, 0, 0], [half, 0, 0], 0.006);
    for (const [j, pos] of row.centers.entries()) {
      const v = (i + j * 2) % 3,
        scale = [1.058, 1.086, 1.067][(i + j) % 3];
      const full = axis.part('emporter-poulet-' + i + '-' + j);
      full.put(
        food[v],
        m.roast,
        [pos, 0, 0],
        [scale, scale, scale],
        [0.293 * Math.sin(i * 1.28 + j * 2.1), 0, 0],
        [0xfffafa, 0xffecda, 0xfff7e8][(2 * i + j) % 3],
      );
    }
    const fork = axis.part('emporter-fourche');
    for (const sign of [-1, 1]) {
      const start = sign * (i === 5 ? 0.284 : 0.333);
      fork.rod(m.trim, [start, -0.036, 0], [start, 0.036, 0], 0.0045);
      for (const dy of [-0.036, 0.036]) fork.rod(m.trim, [start, dy, 0], [start - sign * 0.092, dy, 0], 0.003);
    }
  }
}
