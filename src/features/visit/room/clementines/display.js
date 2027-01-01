import { Box3, Vector3 } from 'three';
import { Model, cylinder, randomSource, printFace } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { finishDisplay } from '../champignons/surface.js';
import { contactLight } from '../agrumes/contacts.js';
import { addRackPart, rackDistance, rackOverhangs } from '../openRack.js';
import { positions } from './layout.js';
import { panel } from './materials.js';
import { looseClementines } from './fruit.js';
import { corseCrate } from './cartons.js';
import { alixCrate } from './net.js';
import { peanutCrate } from './peanuts.js';

function rail(bed, m, x, z) {
  const face = bed.child([x, 0, z]);
  for (const y of [-0.024, 0.039]) face.box(m.steel, [0, y, 0], [1.198, 0.016, 0.021]);
  for (let i = 0; i <= 5; i++) {
    face.box(m.steel, [(i - 2.5) * 0.235, 0.007, 0], [0.021, 0.048, 0.02]);
  }
}

function frames(group, m, stand) {
  const model = new Model();
  const upper = model.child([0, stand.y, 0], [stand.slope, 0, 0]);
  const { y, slope } = stand.lowerShelf;
  const lower = model.child([0, y, 0], [slope, 0, 0]);
  for (const x of [-0.6, 0.6]) {
    rail(upper, m, x, 0.612);
    rail(lower, m, x, 0.606);
    lower.box(m.base, [x, -0.017, 0.296], [1.188, 0.025, 0.589]);
    for (const offset of [-0.543, 0.543]) {
      // Each three-crate carriage has a transverse axle and two pairs of wheels.
      const cx = x + offset;
      upper.box(m.base, [cx, -0.051, 0.054], [0.046, 0.054, 1.066]);
      lower.box(m.steel, [cx, -0.035, 0.296], [0.039, 0.017, 0.557]);
      model.box(m.steel, [cx, 0.39, -0.281], [0.037, 0.759, 0.054]);
      for (const z of [0.048, 0.544]) {
        const height = y - Math.tan(slope) * z - 0.041;
        model.box(m.steel, [cx, (height + 0.028) / 2, z], [0.026, height - 0.028, 0.036]);
        model.put(cylinder, m.base, [cx, 0.027, z], [0.027, 0.023, 0.027], [0, 0, Math.PI / 2]);
        model.put(cylinder, m.pin, [cx, 0.027, z], [0.008, 0.042, 0.008], [0, 0, Math.PI / 2]);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.4;
    for (const dx of [-0.128, 0.128]) lower.box(m.steel, [x + dx, -0.001, 0.3], [0.043, 0.01, 0.567]);
    lower.box(m.lip, [x, 0.012, 0], [0.384, 0.034, 0.012]);
  }
  addRackPart(group, model.finish('Châssis et deux socles à roulettes'));
}

// Rear signs are part of the crates. The three clips on the front rail
// point to the packaged stock below and follow the occupied bays.
function slate(model, m, type, x, front = false) {
  const w = 0.142, h = front ? 0.117 : 0.099;
  const z = front ? 0.298 : -0.283;
  model.box(m.base, [x, 0.133, z], [0.031, 0.029, 0.02]);
  if (front) model.rod(m.lip, [x, 0.133, z], [x, 0.111, 0.343], 0.0058);
  else model.box(m.lip, [x, 0.192, z - 0.003], [0.015, 0.119, 0.009]);
  const tag = model.child([x, front ? 0.112 : 0.252, front ? 0.352 : z + 0.009],
    [front ? -0.738 : -0.826, type === 'espagne' ? -0.075 : 0.016, type === 'calabria' ? -0.035 : 0.019]);
  const size = [w, h, 0.005];
  tag.box(m.base, [0, 0, 0], size);
  tag.put(panel(type), m.paper, [0, 0, printFace(size[2])], [w - 0.003, h - 0.003, 1]);
  tag.box(m.lip, [0, -0.007, -0.008], [0.022, 0.042, 0.012]);
  // Each rear frame has its own tilt. Extend only that end of the floor footprint.
  if (!front) return -new Box3().setFromCenterAndSize(new Vector3(), new Vector3(...size)).applyMatrix4(tag.matrix).min.z;
}

function lowerPrices(group, m, stand, slots) {
  const cards = [['peanutGold', -0.148], ['alixBio', -0.109], ['corse', -0.027]].map(([type, offset]) => {
    const model = new Model();
    const edge = model.child([0, stand.y, 0], [stand.slope, 0, 0]).child([0, 0.004, 0.3]);
    slate(edge, m, type, 0, true);
    const node = model.finish('Prix • ' + type);
    addRackPart(group, node);
    return { node, type, offset };
  });
  return (locations, types) => {
    for (const { node, type, offset } of cards) {
      const index = types.findIndex((t, i) => t === type && locations[i].slot !== undefined);
      node.visible = index >= 0;
      if (node.visible) node.position.x = Math.max(-1.13, slots[locations[index].slot].x + offset);
    }
  };
}

function shell(model, m) {
  crateShell(model, m);
  for (const s of [-1, 1]) {
    const z = s * 0.287;
    // The low web ends at 74 mm. Seat the lip on it instead of sharing its top face.
    for (const h of [0.077, 0.111]) model.box(m.lip, [0, h, z], [0.189, 0.006, 0.012]);
    for (const end of [-1, 1]) {
      model.box(m.lip, [end * 0.078, 0.089, z], [0.007, 0.05, 0.013], [0, 0, -end * 0.545]);
      model.box(m.lip, [end * 0.182, 0.131, z * 0.952], [0.02, 0.007, 0.034]);
      for (let i = 0; i < 4; i++) {
        model.box(m.lip, [end * (0.121 + 0.017 * i), 0.087, z], [0.005, 0.064, 0.012]);
      }
    }
  }
}

export function clementineCrate(spec, m) {
  const model = new Model(), random = randomSource(spec.seed);
  shell(model, m);
  if (!spec.foot) looseClementines(model, m, spec, random);
  else if (spec.type === 'corse') corseCrate(model, m, random);
  else if (spec.type === 'alixBio') alixCrate(model, m, random);
  else peanutCrate(model, m, random, spec.type === 'peanutBio');
  const rear = [0, 4, 5].includes(spec.index) ? slate(model, m, spec.type, -0.123) : 0;
  const group = finishDisplay(model, spec.productId, m, true, { distance: spec.foot ? 1.34 : 1.68, hysteresis: 0 });
  if (rear) group.userData.rearExtent = rear;
  return contactLight(group, m.flesh);
}

export function fillClementines(root, group, stand, proxy, bounds, m) {
  frames(group, m, stand);
  const stock = positions.map((spec) => clementineCrate(spec, m));
  root.add(...stock);
  const editors = [false, true].map((foot) => {
    const slots = positions.filter((p) => p.foot === foot);
    const models = slots.map((spec) => stock[spec.index]);
    const deck = foot ? stand.lowerShelf : stand;
    return createRackCrateEditor({
      root, stand: { ...stand, y: deck.y + 0.0045, slope: deck.slope }, proxy, slots, models, bounds,
      kind: foot ? 'clementine-lower-crate' : 'clementine-crate',
      // The corner ribs and handle bars project beyond the nominal shell.
      floorDimensions: { width: 0.393, depth: 0.588 },
      pickSurfaces: 'opaque', overhangDistance: rackDistance,
      onArrange: foot ? lowerPrices(group, m, stand, slots) : undefined,
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
    });
  });

  // Old plans can also contain a copy of the whole, previously stocked
  // fixture. Its JSON stores only the fixture pose. Rebuild that same full
  // display without duplicating the editable IDs or any crates on the floor.
  const inverse = group.matrixWorld.clone().invert();
  const home = stock.map((crate) => inverse.clone().multiply(crate.matrixWorld));
  const prices = group.children.filter((n) => n.name.startsWith('Prix • ')).map((n) => [n.name, n.position.x]);
  function copyStock(copy) {
    for (const [name, x] of prices) {
      const sign = copy.getObjectByName(name);
      sign.position.x = x;
      sign.visible = true;
    }
    stock.forEach((crate, i) => {
      const node = crate.clone();
      node.name = copy.name + '-' + crate.name;
      home[i].decompose(node.position, node.quaternion, node.scale);
      copy.add(node);
    });
  }
  // A rail card moved to the leftmost bay can reach 1.203 m from the centre.
  return { editors, copyStock, overhangs: rackOverhangs(stand, 2.406), overhangDistance: rackDistance };
}
