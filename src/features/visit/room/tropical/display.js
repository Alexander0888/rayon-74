import * as THREE from 'three';
import { Model, randomSource, rounded } from '../../model.js';
import { loadDisplayTextures } from '../../texture.js';
import { accessories } from './details.js';
import { crateShell } from '../../carrot/crates.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { finishDisplay } from '../champignons/surface.js';
import { halfCrate, mats, positions } from './layout.js';
import { tropicalMaterials, panel, oval, peel } from './surface.js';
import { loose } from './fruit.js';
import { avocadoDuos, cups, redPacks } from './packs.js';
import { bananaMat, packetCrate, plantains } from './bananas.js';

export async function loadTropical(stock, renderer, signal) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(
    stock,
    urls,
    renderer.capabilities.getMaxAnisotropy(),
    signal,
    'tropical-',
  );
  return maps && tropicalMaterials(stock, maps);
}

function slate(model, m, type, x, z, y = 0.262) {
  const height = ['gold', 'bananaBio', 'hass', 'xl', 'litchi', 'physalis', 'wrapped'].includes(type)
    ? 0.126
    : 0.099;
  const base = model.child([x, 0.13, z]);
  base.box(m.frame, [0, 0.002, 0], [0.034, 0.027, 0.03]);
  base.box(m.charcoal, [0, (y - 0.13) / 2, 0], [0.013, y - 0.13, 0.01]);
  const sign = base.child([0, y - 0.13, 0.008], [-0.827, -0.025, 0.017]);
  sign.box(m.charcoal, [0, 0, 0], [0.149, height, 0.005]);
  sign.box(m.frame, [0, -0.013, -0.006], [0.023, 0.044, 0.011]);
  sign.put(panel(type), m.print, [0, 0, 0.0026], [0.146, height - 0.003, 1]);
}

export function tropicalCrate(index, m, orchard) {
  const { type, half, sign, productId } = positions[index];
  const model = new Model(),
    rng = randomSource(710421 + index * 2069);
  const shell = half ? model.child([0, 0, 0], undefined, [1, 1, 0.5]) : model;
  crateShell(shell, orchard);
  for (const side of [-1, 1]) {
    const z = side * 0.288;
    shell.box(orchard.lip, [0, 0.072, z], [0.178, 0.007, 0.014]);
    shell.box(orchard.lip, [0, 0.109, z], [0.174, 0.007, 0.011]);
    for (const x of [-0.18, 0.18]) {
      shell.box(orchard.base, [x, 0.132, z * 0.947], [0.02, 0.006, 0.033]);
      for (let i = 0; i < 4; i++) {
        shell.box(orchard.lip, [x - Math.sign(x) * i * 0.017, 0.11, z], [0.005, 0.027, 0.012]);
      }
    }
  }
  if (sign && type !== 'greenKiwi') {
    const high = ['xl', 'charentais', 'mango', 'gold'].includes(type);
    slate(model, m, type, -0.118, half ? -0.142 : -0.286, high ? 0.268 : half ? 0.217 : 0.236);
  }
  if (type === 'duo') avocadoDuos(model, m, rng);
  else if (type === 'physalis') cups(model, m, rng);
  else if (type === 'redPack') redPacks(model, m, rng);
  else if (type === 'mini' || type === 'wrapped') packetCrate(model, m, rng, type);
  else if (type === 'plantain') plantains(model, m, rng);
  else loose(model, m, type, rng);
  return finishDisplay(model, productId, m, true);
}

// Soft fall-off at the outside edges, where the blue foam catches light.
const foam = peel('Mousse bleue', (add) => {
  add(
    null,
    28,
    44,
    (u, v) => {
      const edge = Math.min(u, 1 - u, v * 2, 2 - v * 2);
      const gap = (1 + Math.cos(8 * Math.PI * u)) * (1 + Math.cos(10 * Math.PI * v));
      return [
        (u - 0.5) * 0.592,
        0.1316,
        (v - 0.5) * 1.177,
        u,
        v,
        0.092 + 0.066 * gap + 0.49 * Math.max(0, 1 - 16 * edge),
      ];
    },
    true,
  );
});
const logo = oval('chiquita', 0.116, 0.149, (x, z) => [x, 0.001, z]);

export function bananaDisplay(m, single) {
  const bed = new THREE.Group();
  bed.name = 'Bananes Chiquita';
  for (const spec of mats) {
    if (single && single !== spec.type) continue;
    const model = new Model();
    model.box(m.charcoal, [0, 0.067, 0], [0.596, 0.098, 1.185]);
    model.put(rounded, m.blue, [0, 0.121, 0], [0.596, 0.021, 1.189]);
    model.put(foam, m.rubber, [0, 0, 0]);
    const upright = model.child([0, 0.243, -0.617], [-0.447, 0, 0]);
    upright.put(rounded, m.blue, [0, 0, 0], [0.594, 0.263, 0.024]);
    upright.put(panel('blue'), m.print, [0, 0, 0.0121], [0.575, 0.254, 1]);
    upright.put(logo, m.print, [0.188, 0.008, 0.0123], undefined, [Math.PI / 2, 0, 0]);
    slate(model, m, spec.type, spec.type === 'bananaBio' ? -0.184 : 0.198, -0.549, 0.377);
    const pad = model.finish(spec.type + '-support');
    const hands = bananaMat(spec, m);
    hands.position.y = 0.1315;
    pad.add(hands);
    pad.position.x = single ? 0 : spec.x;
    bed.add(pad);
  }
  return bed;
}

export function fillTropical(root, group, stand, proxy, bounds, m, orchard) {
  const bed = bananaDisplay(m);
  bed.position.y = stand.y;
  bed.rotation.x = stand.slope;
  group.add(bed, accessories(stand, m));

  return [false, true].map((half) => {
    const slots = positions.filter((item) => item.half === half);
    const models = slots.map((slot) => tropicalCrate(positions.indexOf(slot), m, orchard));
    root.add(...models);
    return createRackCrateEditor({
      root,
      stand,
      slots,
      proxy,
      models,
      bounds,
      pickHeight: 0.245,
      kind: half ? 'tropical-half-crate' : 'tropical-crate',
      dimensions: half ? halfCrate : undefined,
      types: slots.map((p) => p.type),
      ids: slots.map((p) => p.productId),
    });
  });
}
