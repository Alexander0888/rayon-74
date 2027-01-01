import { Box3, Group, Vector3 } from 'three';
import { Model, randomSource, printFace } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { finishDisplay } from '../champignons/surface.js';
import { halfCrate, positions } from './layout.js';
import { label } from './materials.js';
import { padHeight, traySizes } from './packing.js';
import { packs } from './packs.js';
import { clusters } from './clusters.js';
import { looseFruit } from './fruit.js';

const signs = [
  'blueberryPremium', 'blueberry', 'strawberry', 'raspberry', 'blackberry', 'currant', 'cherry',
  'aledo', 'napoleon', 'redGrapes', 'whiteGrapes', 'fig', 'persimmon', 'kakiPack', 'quince',
];

function slate(model, m, { type, half }) {
  const index = signs.indexOf(type);
  const h = [0, 1, 4, 7].includes(index) ? 0.116 : 0.093;
  const y = type === 'currant' ? 0.213 : 0.247;
  // Leave room for the quince beside the left edge of the clip.
  const clip = model.child([type === 'quince' ? -0.100 : -0.108, 0, half ? -0.14 : -0.284]);
  clip.box(m.lip, [0, 0.13, 0], [0.034, 0.022, 0.017]);
  clip.box(m.base, [0, (y + 0.13) / 2, -0.002], [0.012, y - 0.13, 0.009]);
  const tilt = (index % 5 - 2) * 0.024;
  const plate = clip.child([0, y, 0.006], [-0.792 + tilt, -tilt, tilt]);
  const size = [0.145, h, 0.005];
  plate.box(m.base, [0, 0, 0], size);
  plate.box(m.lip, [0, -0.012, -0.005], [0.023, 0.039, 0.008]);
  plate.put(label(index), m.print, [0, 0, printFace(size[2])], [0.143, h - 0.002, 1]);

  // The back of the tilted plate determines the rear limit on the floor.
  const bounds = new Box3().setFromCenterAndSize(new Vector3(), new Vector3(...size));
  return -bounds.applyMatrix4(plate.matrix).min.z;
}

export function berryCrate(spec, m) {
  const { half, type, productId, seed } = spec;
  const model = new Model(), random = randomSource(seed);
  const bin = half ? model.child([0, 0, 0], undefined, [1, 1, 0.5]) : model;
  crateShell(bin, m);
  for (const side of [-1, 1]) {
    for (const y of [0.077, 0.111]) bin.box(m.lip, [0, y, side * 0.286], [0.188, 0.006, 0.014]);
    for (const x of [-0.169, -0.139, -0.109, 0.109, 0.139, 0.169]) {
      bin.box(m.lip, [x, 0.093, side * 0.286], [0.006, 0.052, 0.014]);
    }
  }
  // The raised pad touches the moulded floor. The half-height punnets,
  // loose bunches and tall 500 g pots have different seating depths.
  const floor = padHeight(type);
  if (floor > 0.0265) bin.box(m.base, [0, (floor + 0.0265) / 2, 0], [0.355, floor - 0.0265, 0.549]);

  const rear = spec.sign ? slate(model, m, spec) : 0;
  if (traySizes[type]) packs(model, m, spec, random);
  else if (['cherry', 'aledo', 'napoleon'].includes(type)) clusters(model, m, type, random);
  else looseFruit(model, m, spec, random);
  const crate = finishDisplay(model, productId, m, true, { distance: 1.23, hysteresis: 0 });
  if (rear) crate.userData.rearExtent = rear;
  return crate;
}

export function fillBerries(root, stand, proxy, bounds, m) {
  const stock = positions.map((spec) => berryCrate(spec, m));
  root.add(...stock);
  const editors = [false, true].map((half) => {
    const slots = positions.filter((p) => p.half === half);
    return createRackCrateEditor({
      root, stand: { ...stand, y: stand.y + 0.0045 }, proxy, bounds, slots,
      models: slots.map((p) => stock[positions.indexOf(p)]),
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
      kind: half ? 'berry-half-crate' : 'berry-crate',
      dimensions: half ? halfCrate : undefined, pickHeight: half ? 0.152 : 0.187,
    });
  });

  // A saved copy of the provisional stand had no separate crate records.
  // Recreate its stock in local coordinates even if the original has moved.
  function copyStock(copy) {
    const shelf = new Group();
    shelf.position.y = stand.y + 0.0045;
    shelf.rotation.x = stand.slope;
    copy.add(shelf);
    positions.forEach(({ productId, x, z }, i) => {
      const crate = stock[i].clone();
      crate.name = copy.name + '-' + productId;
      crate.position.set(x, 0, z);
      crate.rotation.set(0, 0, 0);
      shelf.add(crate);
    });
  }
  return { editors, copyStock };
}
