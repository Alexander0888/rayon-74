import { Model, plane, randomSource, printFace } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { positions, halfCrate } from './layout.js';
import { reduceDistantCrate } from './distance.js';
import { batch } from './surfaces.js';
import { rootVegetables } from './roots.js';
import { brassicas } from './heads.js';
import { leafyGreens } from './leaves.js';
import { fennels, leeks } from './stalks.js';

// Indices in the atlas of the handwritten slates. Only the first crate
// in a continuous row carries the original price card and mounting clip.
const cards = ['navet', 'boule', 'rave', 'rouge', 'celeri', 'topinambour', 'betterave',
  'frise', 'catalogna', 'bette', 'choi', 'kale', 'poireauBio', 'poireau', 'fenouil',
  'chouFleur', 'chouFleurBio', 'brocoliBio', 'brocoli'];

function priceClip(crate, paint, m, { type, half }, rand) {
  const z = half ? -0.141 : -0.285;
  const h = type.endsWith('Bio') || type === 'fenouil' ? 0.128 : 0.103;
  const x = -0.118 + 0.011 * rand();
  crate.box(m.frame, [x, 0.131, z], [0.038, 0.031, 0.029]);
  const y = 0.207 + 0.5 * h;
  crate.box(m.frame, [x, (0.134 + y) / 2, z], [0.012, y - 0.134, 0.01]);
  crate.box(m.frame, [x, y - 0.018, z + 0.013], [0.021, 0.017, 0.041]);
  const clip = crate.child([x, y, z + 0.013], [-0.89 + 0.074 * rand(), 0.07 * rand() - 0.035, 0]);
  clip.box(m.frame, [0, 0, 0], [0.148, h, 0.006]);
  clip.box(m.frame, [0, -0.018, -0.005], [0.026, 0.043, 0.009]);
  paint.slate(clip, plane, cards.indexOf(type), [0, 0, printFace(0.006)], [0.143, h - 0.005, 1]);
}

function crateFrame(crate, orchard, paint, half) {
  const shell = half ? crate.child([0, 0, 0], undefined, [1, 1, 0.5]) : crate;
  const { base, plastic, lip } = orchard;
  crateShell(shell, orchard);
  for (const side of [-1, 1]) {
    const z = side * 0.286;
    shell.box(base, [0, 0.131, z], [0.353, 0.002, 0.007]);
    shell.box(plastic, [0, 0.101, z], [0.176, 0.006, 0.01]);
    shell.box(lip, [0, 0.073, z], [0.166, 0.006, 0.015]);
    for (const x of [-0.182, 0.182]) {
      shell.box(lip, [x, 0.13, z * 0.962], [0.022, 0.009, 0.027]);
      shell.box(base, [x, 0.135, z * 0.962], [0.012, 0.002, 0.019]);
      for (const offset of [0.11, 0.19, 0.244]) {
        shell.box(base, [x * 1.027, 0.131, offset * side], [0.006, 0.002, 0.031]);
      }
    }
    paint.slate(shell, plane, 19, [side * 0.121, 0.055, side * 0.296], [0.087, 0.022, 1],
      [0, side < 0 ? Math.PI : 0, 0]);
  }
}

export function vegetableCrate(position, m, orchard, materials, seed) {
  const { type, half, sign } = position;
  const crate = new Model(), paint = batch(materials), rand = randomSource(seed);
  crateFrame(crate, orchard, paint, half);
  if (sign) priceClip(crate, paint, m, position, rand);
  if (type === 'poireau' || type === 'poireauBio') leeks(crate, paint, m, type === 'poireauBio', rand);
  else if (type === 'fenouil') fennels(crate, paint, rand);
  else if (['bette', 'choi', 'catalogna', 'kale'].includes(type)) leafyGreens(crate, paint, m, type, rand);
  else if (half) rootVegetables(crate, paint, type, rand);
  else brassicas(crate, paint, materials, type, rand);
  paint.finish();
  return crate.finish(position.productId);
}

// Two editors share the cabinet but have different target footprints.
// A swap cannot displace a neighbour in the other half of a 40 × 60 slot.
export function cabbageEditors(root, stand, proxy, bounds, m, orchard, materials) {
  return [false, true].map((half) => {
    const slots = positions.filter((item) => item.half === half);
    const models = slots.map((p, i) => vegetableCrate(p, m, orchard, materials, 52374 + i * 401));
    models.forEach(materials.shade);
    models.forEach(reduceDistantCrate);
    root.add(...models);
    return createRackCrateEditor({
      root, stand, slots, proxy, models, bounds, pickHeight: 0.24,
      kind: half ? 'choux-half-crate' : 'choux-crate', dimensions: half ? halfCrate : undefined,
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
    });
  });
}
