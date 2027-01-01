import { Model, randomSource, printFace } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { shape } from '../champignons/surface.js';
import { positions } from './layout.js';
import { looseCrate } from './fruit.js';
import { galaCrate, pearBaskets } from './packs.js';
import { finishCrate } from './contact.js';
import { orchardEditors } from './editor.js';

const labels = positions.filter((p) => p.sign);
const slates = labels.map((p, index) => shape('Prix • ' + p.type, (add) => {
  add(index, 1, 1, (u, v) => [u - 0.5, 0.5 - v, 0, u, v], true);
}, 8));

function priceClip(model, m, spec, rand) {
  const index = labels.findIndex((p) => p.type === spec.type);
  const h = [0, 6, 7, 12, 14, 16, 18].includes(index) ? 0.121 : 0.103;
  const end = spec.half ? -0.146 : -0.292;
  const post = model.child([-0.115, 0, end + 0.008]);
  post.box(m.base, [0, 0.13, 0], [0.032, 0.032, 0.014]);
  post.box(m.plastic, [0, 0.192, 0], [0.013, 0.124, 0.008]);
  post.box(m.lip, [0, 0.248, 0.029], [0.018, 0.014, 0.062]);
  const tag = post.child([0, 0.272, 0.051], [-0.89 + rand() * 0.119, rand() * 0.112 - 0.056, rand() * 0.09 - 0.045]);
  tag.box(m.base, [0, 0, 0], [0.147, h, 0.005]);
  tag.box(m.plastic, [0, -0.012, -0.007], [0.03, 0.037, 0.011]);
  tag.put(slates[index], m.paper, [0, 0, printFace(0.005)], [0.143, h - 0.003, 1]);
}

function shell(model, m, half) {
  const frame = half ? model.child([0, 0, 0], undefined, [1, 1, 0.5]) : model;
  crateShell(frame, m);
  for (const side of [-1, 1]) {
    const z = 0.286 * side;
    frame.box(m.lip, [0, 0.074, z], [0.193, 0.006, 0.014]);
    for (const x of [-1, 1]) {
      frame.box(m.base, [x * 0.081, 0.093, z], [0.006, 0.05, 0.011], [0, 0, -x * 0.59]);
      frame.box(m.plastic, [x * 0.181, 0.13, z * 0.954], [0.022, 0.0075, 0.032]);
      frame.box(m.base, [x * 0.181, 0.134, z * 0.954], [0.013, 0.002, 0.019]);
      for (let i = 0; i < 3; i++) {
        frame.box(m.lip, [x * (0.103 + i * 0.027), 0.105, z], [0.006, 0.054, 0.014]);
      }
    }
  }
}

export function orchardCrate(spec, m) {
  const index = positions.findIndex((p) => p.productId === spec.productId);
  const model = new Model(), rand = randomSource(184818 + 1847 * index);
  shell(model, m, spec.half);
  let stemOwners;
  if (spec.type === 'poiresPanier') pearBaskets(model, m, rand);
  else if (spec.type === 'galaPack') galaCrate(model, m, rand);
  else stemOwners = looseCrate(model, m, spec, rand);
  // The clip shares batches with the rails. Record the boundary before
  // building it so the normal tour keeps exactly the same draw calls.
  const clipStarts = stemOwners && [...model.batches.values()].map(({ entries }) => entries.length);
  if (spec.sign) priceClip(model, m, spec, rand);
  const crate = finishCrate(model, spec.productId, index, m, clipStarts);
  if (stemOwners) crate.userData.stemOwners = stemOwners;
  return crate;
}

export function fillOrchard(root, group, stand, proxy, bounds, m) {
  const models = positions.map((p) => orchardCrate(p, m));
  const editors = orchardEditors(root, stand, proxy, bounds, models);
  // Fixture duplicates are stocked as at opening time. No duplicate editable
  // IDs, and no dependence on a crate that may since have moved to the floor.
  const inverse = group.matrixWorld.clone().invert();
  const home = models.map((model) => inverse.clone().multiply(model.matrixWorld));
  function copyStock(copy) {
    models.forEach((model, i) => {
      const child = model.clone();
      child.name = copy.name + '-' + model.name;
      home[i].decompose(child.position, child.quaternion, child.scale);
      copy.add(child);
    });
  }
  return { editors, copyStock };
}
