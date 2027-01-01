import { Model, randomSource, printFace } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { createRackCrateEditor } from '../../carrot/rackCrateEditor.js';
import { finishDisplay } from '../champignons/surface.js';
import { halfSize, positions } from './layout.js';
import { loose } from './loose.js';
import { packed } from './packs.js';
import { fruitPlacement } from './placement.js';
import { panel } from './materials.js';

const cards = {
  courgette: 0, courgettePack: 1, courgetteBio: 2, aubergine: 3, aubergineBio: 4, violetta: 5,
  auberginePack: 6, poivronsBio: 7, padron: 8, jaune: 10, rougePoivron: 11, vert: 12, trioPack: 13,
  datterini: 14, marinda: 15, piccadilly: 16, sanMarzano: 17, ceriseExtra: 18, grappe: 20, coeur: 21, camone: 22,
};

// All moulded parts share a plastic finish. Tint the instances instead of
// drawing the rim, the walls and the clips in separate passes per crate.
function frame(parent, material) {
  return {
    box(part, at, size, angle) { parent.box(material, at, size, angle, part.color); },
    put(geometry, part, at, size, angle) { parent.put(geometry, material, at, size, angle, part.color); },
  };
}

function clip(crate, m, tile, x, z, random) {
  const tall = [1, 2, 3, 4, 6, 7, 13].includes(tile);
  const w = 0.143, h = tall ? 0.118 : 0.098, y = 0.221 + h / 2;
  const bracket = frame(crate, m.frame);
  bracket.box(m.lip, [x, 0.131, z], [0.036, 0.03, 0.011]);
  bracket.box(m.base, [x, (0.134 + y) / 2, z], [0.013, y - 0.134, 0.009]);
  const card = crate.child([x, y, z + 0.01], [-0.831 + 0.07 * random(), 0.082 * random() - 0.041, 0]);
  const holder = frame(card, m.frame);
  holder.box(m.lip, [0, 0, 0], [w, h, 0.006]);
  holder.box(m.base, [0, -0.004, -0.009], [0.025, 0.031, 0.017]);
  card.put(panel(tile), m.paper, [0, 0, printFace(0.006)], [w - 0.003, h - 0.003, 1]);
}

function vegetableCrate(spec, m, index) {
  const crate = new Model(), random = randomSource(81317 + index * 651);
  const { type, sign, half } = spec;
  const body = half ? crate.child([0, 0, 0], undefined, [1, 1, 0.5]) : crate;
  const shell = frame(body, m.frame);
  crateShell(shell, m);
  for (const s of [-1, 1]) {
    shell.box(m.lip, [0, 0.109, s * 0.286], [0.196, 0.008, 0.011]);
    for (const end of [-1, 1]) {
      shell.box(m.lip, [end * 0.187, 0.129, s * 0.271], [0.013, 0.009, 0.031]);
      shell.box(m.base, [end * 0.083, 0.092, s * 0.286], [0.005, 0.049, 0.011], [0, 0, end * -0.5]);
    }
    body.put(panel(38), m.paper, [s * 0.111, 0.061, s * 0.293], [0.073, 0.019, 1],
      [0, s < 0 ? Math.PI : 0, 0]);
  }
  const z = half ? -0.142 : -0.285;
  if (sign && cards[type] !== undefined) clip(crate, m, cards[type], -0.112, z, random);
  if (type === 'padron') clip(crate, m, 9, 0.112, z, random);
  const placement = fruitPlacement(m.flesh);
  const produce = { ...m, place: placement.place };
  if (!loose(crate, produce, spec, random)) packed(crate, produce, spec, random);
  const display = finishDisplay(crate, spec.productId, m, true, { distance: 1.48, hysteresis: 0.025 });
  return placement.finish(display);
}

export function fillTomatoes(root, group, stand, proxy, bounds, m) {
  // Rails span the seam under the centre crate in bay four. The existing
  // horizontal crossbar rises 28.5 mm above the nominal bed.
  const rise = 0.0285;
  const rails = new Model();
  const bed = rails.child([0, stand.y, 0], [stand.slope, 0, 0]);
  const stock = positions.map((spec, i) => {
    for (const s of [-1, 1]) {
      bed.box(m.steel, [spec.x + s * 0.125, 0.0165, spec.z], [0.034, 0.024, spec.half ? 0.285 : 0.58]);
    }
    return vegetableCrate(spec, m, i);
  });
  group.add(rails.finish('Rails des caisses'));
  root.add(...stock);
  const editors = [false, true].map((half) => {
    const selected = positions.filter((p) => p.half === half);
    const slots = selected.map((p) => ({ ...p, z: p.z + rise * Math.tan(stand.slope) }));
    return createRackCrateEditor({
      root, stand: { ...stand, y: stand.y + rise / Math.cos(stand.slope) }, proxy, slots, bounds,
      models: selected.map((p) => stock[positions.indexOf(p)]), pickHeight: 0.22,
      kind: half ? 'soleil-half-crate' : 'soleil-crate', dimensions: half ? halfSize : undefined,
      types: slots.map((p) => p.type), ids: slots.map((p) => p.productId),
    });
  });

  // A fixture copy saved before the refit only contains the stand pose.
  const inverse = group.matrixWorld.clone().invert();
  const home = stock.map((node) => inverse.clone().multiply(node.matrixWorld));
  function copyStock(copy) {
    stock.forEach((model, i) => {
      const node = model.clone();
      node.name = copy.name + '-' + model.name;
      home[i].decompose(node.position, node.quaternion, node.scale);
      copy.add(node);
    });
  }
  return { editors, copyStock };
}
