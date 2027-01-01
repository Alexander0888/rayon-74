import { Model, printFace } from '../../model.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { dispenserDistance } from '../../equipment/dispenser.js';
import { assembly } from '../../equipment/geometry.js';
import { finishDisplay, shape, withDetailLevels } from '../champignons/surface.js';
import { positions } from './layout.js';
import { fillLoose } from './fruit.js';
import { fillBags } from './nets.js';
import { contactLight } from './contacts.js';

// The floor bears on two steel runners. Open handles, slots in the walls
// and a double return on the rim are visible from the end of the aisle.
function moulding({ block, far }) {
  const plastic = 0x23252a, edge = 0x36393e, base = 0x17181c;
  block(base, 0, 0.019, 0, 0.361, 0.015, 0.559);
  for (const side of [-1, 1]) {
    block(base, 0.125 * side, 0.006, 0, 0.068, 0.012, 0.554);
    const x = side * 0.187, z = side * 0.285;
    block(plastic, x, 0.043, 0, 0.011, 0.062, 0.569);
    block(plastic, 0, 0.043, z, 0.362, 0.062, 0.012);
    block(edge, x, 0.124, 0, 0.014, 0.014, 0.584, 0.002);
    block(edge, 0, 0.124, z, 0.365, 0.014, 0.014, 0.002);
    block(base, 0, 0.113, z, 0.182, 0.008, 0.013);
    block(edge, 0, 0.071, z, 0.19, 0.006, 0.014);
    for (const end of [-1, 1]) {
      block(plastic, x, 0.094, end * 0.178, 0.012, 0.047, 0.21);
      block(plastic, end * 0.132, 0.094, z, 0.095, 0.047, 0.01);
      block(base, x, 0.065, end * 0.275, 0.014, 0.13, 0.034, 0.003);
      if (far) continue;
      block(edge, end * 0.077, 0.091, z, 0.007, 0.047, 0.014, 0, 0, 0, -end * 0.52);
      for (let i = 0; i < 5; i++) {
        block(base, end * (0.098 + 0.018 * i), 0.083, z + side * 0.005, 0.006, 0.068, 0.004);
        block(base, x + side * 0.005, 0.068, end * (0.093 + 0.038 * i), 0.004, 0.088, 0.006, 0, 0.31 * end);
      }
    }
    if (!far) {
      block(edge, x, 0.034, 0, 0.014, 0.006, 0.551);
      block(edge, 0, 0.034, z, 0.36, 0.006, 0.014);
    }
  }
}
const shell = withDetailLevels(assembly('Caisse à agrumes', moulding), assembly('Caisse à agrumes', moulding, true));
const slates = new Map(positions.filter((p) => p.priced).map(({ type }, tile) =>
  [type, shape('Prix • ' + type, (add) => {
    add(tile, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
  }, 8)]));

function price(model, m, { index, type }) {
  const banner = type.endsWith('Filet') || type.endsWith('Bio') || type === 'tarocco';
  const h = banner ? 0.116 : 0.099;
  const x = -0.106 + 0.012 * Math.sin(index * 7.12);
  const rear = 0.285, clipDepth = 0.016;
  const bracket = model.child([x, 0, -rear]);
  bracket.box(m.clip, [0, 0.13, 0], [0.032, 0.022, clipDepth]);
  bracket.box(m.clip, [0, 0.188, 0], [0.014, 0.106, 0.01]);
  bracket.box(m.clip, [0, 0.236, 0.019], [0.017, 0.013, 0.048]);
  const tag = bracket.child([0, 0.251, 0.043], [-0.79, 0.046 * Math.cos(index), 0.036 * Math.sin(index)]);
  tag.box(m.clip, [0, 0, 0], [0.144, h, 0.005]);
  tag.box(m.clip, [0, 0, -0.009], [0.028, 0.03, 0.014]);
  tag.put(slates.get(type), m.card, [0, 0, printFace(0.005)], [0.14, h - 0.004, 1]);
  // The lower clip extends 1 mm beyond the back rim, even after a floor rotation.
  return rear + clipDepth / 2;
}

export function citrusCrate(spec, m) {
  const model = new Model();
  model.put(shell, m.casework, [0, 0, 0]);
  if (spec.type.endsWith('Filet')) fillBags(model, m, spec);
  else fillLoose(model, m, spec);
  const rear = spec.priced ? price(model, m, spec) : 0;
  const group = finishDisplay(model, spec.productId, m, true, { distance: 1.32, hysteresis: 0 });
  if (rear) group.userData.rearExtent = rear;
  return contactLight(group, m.flesh);
}

export function fillCitrus(root, group, stand, proxy, bounds, m) {
  const models = positions.map((p) => citrusCrate(p, m));
  root.add(...models);
  // The steel runners are 4.5 mm above the deck, along its local normal.
  const lift = 0.0045;
  const slots = positions.map((p) => ({ ...p, z: p.z + lift * Math.tan(stand.slope) }));
  const editor = createRackCrateEditor({
    root, stand: { ...stand, y: stand.y + lift / Math.cos(stand.slope) }, proxy, slots,
    models, bounds, kind: 'citrus-crate', pickSurfaces: 'opaque', overhangDistance: dispenserDistance,
    types: positions.map((p) => p.type), ids: positions.map((p) => p.productId),
  });

  // Whole-stand copies in saved December plans predate the individual
  // crates. Keep their original full display even after a crate is moved.
  const inverse = group.matrixWorld.clone().invert();
  const home = models.map((crate) => inverse.clone().multiply(crate.matrixWorld));
  function copyStock(copy) {
    models.forEach((crate, i) => {
      const node = crate.clone();
      node.name = copy.name + '-' + crate.name;
      home[i].decompose(node.position, node.quaternion, node.scale);
      copy.add(node);
    });
  }
  return { editors: [editor], copyStock, overhangDistance: dispenserDistance };
}
