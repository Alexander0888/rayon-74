import { Box3, Vector3 } from 'three';
import { Model, cylinder } from '../../model.js';
import { rollMounts } from '../../equipment/layout.js';
import { dispenserDistance, dispenserExtents } from '../../equipment/dispenser.js';
import { assembly } from '../../equipment/geometry.js';
import { crateSize } from '../../carrot/layout.js';
import { crateShell } from '../../carrot/crates.js';
import { shape } from '../champignons/surface.js';
import { positions } from './layout.js';

const cards = new Map();
const stamp = shape('Plaquette IFCO', (add) => {
  add(18, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v * 0.314], true);
}, 5);
function sign(type) {
  if (!cards.has(type)) {
    const tile = positions.findIndex((p) => p.type === type);
    cards.set(type, shape('Ardoise • ' + type, (add) => {
      add(tile, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
    }, 7));
  }
  return cards.get(type);
}

function card(model, m, type, position, rotation) {
  const clip = model.child(position, rotation);
  const h = type.endsWith('Bio') || type === 'mignonne' ? 0.122 : 0.101;
  const size = [0.143, h, 0.0045];
  clip.box(m.lip, [0, 0, 0], size);
  clip.box(m.lip, [0, -0.008, -0.006], [0.028, 0.035, 0.01]);
  clip.put(sign(type), m.chalk, [0, 0, 0.0024], [0.141, h - 0.002, 1]);
  // The back corner depends on both the printed format and the clip's actual tilt.
  return new Box3().setFromCenterAndSize(new Vector3(), new Vector3(...size)).applyMatrix4(clip.matrix);
}

// One reusable frame per size for the 26 movable crates. Fold the
// three different plastic colours into its vertex buffer once.
const frames = new Map();
function plasticFrame(m, half) {
  const shell = new Model();
  // Keep the outside reinforcing ribs within the side and rear guides.
  crateShell(shell.child([0, 0, 0], undefined, [0.986, 1, 0.993]), m);
  for (const side of [-1, 1]) {
    const z = side * 0.287;
    shell.box(m.base, [side * 0.118, 0.061, side * 0.294], [0.071, 0.02, 0.006]);
    shell.box(m.lip, [0, 0.112, z], [0.19, 0.008, 0.01]);
    for (const s of [-1, 1]) {
      shell.box(m.lip, [s * 0.077, 0.089, z], [0.006, 0.052, 0.008], [0, 0, -s * 0.464]);
      shell.box(m.base, [s * 0.185, 0.131, z * 0.951], [0.016, 0.008, 0.03]);
      for (let k = 0; k < 5; k++) {
        shell.box(m.base, [s * (0.104 + 0.015 * k), 0.079, z], [0.0045, 0.085, 0.012]);
      }
    }
  }
  const frame = assembly('Caisse ajourée', ({ put }) => {
    for (const { geometry, material, entries } of shell.batches.values()) {
      for (const [matrix] of entries) put(geometry.clone().applyMatrix4(matrix), material.color, 0, 0, 0);
    }
  });
  // Half crates share a transverse stop. Taper just the feet so they
  // rest on the runners inside the 286 mm between the metal stops.
  if (half) {
    const pos = frame.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const inset = Math.max(0, Math.min(1, (0.055 - pos.getY(i)) / 0.03));
      pos.setZ(i, pos.getZ(i) * (1 - 0.03 * inset));
    }
  }
  return frame;
}

// The IFCO plates sit just outside the plastic rim. Half crates scale the whole shell along Z.
const endPlate = 0.2972;
export const floorDepth = (half) => half ? endPlate : 2 * endPlate;

export function crate(model, m, spec, random) {
  if (!frames.has(spec.half)) frames.set(spec.half, plasticFrame(m, spec.half));
  const shell = spec.half ? model.child([0, 0, 0], undefined, [1, 1, 0.5]) : model;
  shell.put(frames.get(spec.half), m.bin, [0, 0, 0]);
  for (const side of [-1, 1]) {
    shell.put(stamp, m.paper, [side * 0.118, 0.061, side * endPlate],
      [0.067, 0.016, 1], [0, side > 0 ? 0 : Math.PI, 0], 0xe6dbcb);
  }
  if (!spec.sign) return;
  const x = -0.11 + random() * 0.022, z = -(spec.half ? 0.143 : 0.285);
  const y = (spec.type === 'ailFrais' ? 0.279 : 0.256) + 0.008 * random();
  model.box(m.lip, [x, 0.131, z], [0.037, 0.027, 0.012]);
  model.box(m.lip, [x, (0.131 + y) / 2, z], [0.013, y - 0.131, 0.007]);
  model.box(m.lip, [x, y - 0.016, z + 0.009], [0.02, 0.014, 0.029]);
  const frame = card(model, m, spec.type, [x, y, z + 0.021], [-0.835 + 0.057 * random(), 0.116 * (random() - 0.5), 0.078 * (random() - 0.5)]);
  return -frame.min.z;
}

// Cover the rail and any upper card turned towards the aisle, even after a swap.
// Elevated parts must not occupy the floor below the rack.
export function rackOverhangs(stand) {
  const boxes = [{ w: 2.4, d: 0.064, z: stand.d / 2 + 0.032, base: 0.485, height: 0.79 }];
  for (const mount of rollMounts(stand)) boxes.push(...dispenserExtents(mount));
  // The screw heads stand 0.8 mm proud of the oak cheeks.
  for (const side of [-1, 1]) {
    for (const z of [-0.43, 0.38]) {
      boxes.push({ x: side * stand.w / 2, z, w: 0.002, d: 0.01, base: 0.341, height: 0.351 });
    }
  }
  return boxes;
}

// Clearance envelopes include empty space. Only solid hardware and visible rail cards
// block a pointer ray. The loose film has its own interaction.
export function rackDistance(group, caster) {
  let distance = dispenserDistance(group, caster);
  for (const node of group.children) {
    if (!node.visible || (node.name !== chassisName && !node.name.startsWith('Prix du bas •'))) continue;
    const hit = caster.intersectObject(node, true)[0];
    if (hit) distance = Math.min(distance, hit.distance);
  }
  return distance;
}

// Upper clips carry the price of the row *under* them. Keep them out of
// the pick volume of the upper crates and follow the stock on the trolleys.
export function railLabels(group, stand, m, slots) {
  const labels = slots.map(({ type }) => {
    const model = new Model();
    const edge = model.child([0, stand.y, 0], [stand.slope, 0, 0]);
    edge.box(m.lip, [0, 0.039, 0.626], [0.033, 0.027, 0.022]);
    edge.rod(m.base, [0, 0.043, 0.633], [0, 0.103, 0.658], 0.005);
    card(edge, m, type, [0, 0.11, 0.666], [-0.737, 0, 0]);
    const node = model.finish('Prix du bas • ' + type);
    group.add(node);
    return { node, type };
  });
  return (locations, types) => {
    for (const { node, type } of labels) {
      const index = types.findIndex((t, i) => t === type && locations[i].slot !== undefined);
      node.visible = index >= 0;
      if (node.visible) {
        const x = slots[locations[index].slot].x;
        node.position.x = x + (x > 0.4 ? 0.026 : -0.096);
      }
    }
  };
}

function guard(deck, m, x, z) {
  for (const y of [-0.012, 0.044]) deck.box(m.steel, [x, y, z], [1.194, 0.014, 0.018]);
  for (let i = 0; i <= 6; i++) {
    deck.box(m.steel, [x + (i - 3) * 0.196, 0.016, z], [0.018, 0.047, 0.018]);
  }
}

const chassisName = 'Deux chariots à trois caisses';
export function chassis(group, stand, m) {
  const model = new Model();
  const upper = model.child([0, stand.y, 0], [stand.slope, 0, 0]);
  const { y, slope } = stand.lowerShelf;
  const lower = model.child([0, y, 0], [slope, 0, 0]);
  for (const x of [-0.6, 0.6]) {
    guard(upper, m, x, 0.623);
    guard(lower, m, x, 0.606);
    for (const z of [0.02, 0.568]) lower.box(m.base, [x, -0.031, z], [1.19, 0.033, 0.037]);
    for (let i = -5; i <= 5; i++) {
      lower.box(m.base, [x + 0.108 * i, -0.007, 0.297], [0.018, 0.015, 0.586]);
    }
    for (const dx of [-0.56, 0.56]) {
      const cx = x + dx;
      lower.box(m.steel, [cx, -0.017, 0.589], [0.04, 0.022, 0.042]);
      model.box(m.steel, [cx, 0.438, -0.392], [0.041, 0.75, 0.04]);
      upper.box(m.base, [cx, -0.043, 0.014], [0.037, 0.04, 1.161]);
      for (const z of [0.02, 0.568]) {
        const top = y - Math.tan(slope) * z - 0.043;
        model.box(m.steel, [cx, (top + 0.029) / 2, z], [0.024, top - 0.029, 0.034]);
        model.put(cylinder, m.base, [cx, 0.029, z], [0.029, 0.024, 0.029], [0, 0, Math.PI / 2]);
        model.put(cylinder, m.pin, [cx, 0.029, z], [0.009, 0.034, 0.009], [0, 0, Math.PI / 2]);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.4;
    for (const dx of [-0.125, 0.125]) lower.box(m.steel, [x + dx, 0, 0.3], [0.04, 0.009, 0.57]);
    lower.box(m.lip, [x, 0.018, 0], [crateSize.width, 0.043, 0.012]);
  }
  group.add(model.finish(chassisName));
}
