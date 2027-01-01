import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Model, plane, ring, tubes } from '../../model.js';
import { foldedBox, seal, sleeve, vessel } from './shapes.js';
import { sizes } from './stock.js';

const origin = [0, 0, 0];
const torusPaths = [ring(.0169, .281, 16), ring(.0157, .306, 16)];
for (let i = 0; i < 4; i++) {
  const a = Math.PI / 4 + i * Math.PI / 2;
  torusPaths.push([[.0171, .281], [.0176, .288], [.0163, .306], [.0144, .309]].map(([r, y]) =>
    [Math.sin(a) * r, y, Math.cos(a) * r]));
}
const cage = tubes(torusPaths, .00066, 5);
const corkTop = seal(15).scale(.015, .015, 1).rotateX(-Math.PI / 2).translate(0, .3101, 0);
const collar = sleeve(.01562, .246, .256, 58), strip = sleeve(.01562, .258, .269, 59);

// Separate neck, meniscus, punt, rolled lid and printed sleeve. A 1 litre
// glass profile from 18:52:00–09. Keep a real air space below the stopper.
const juiceGlass = vessel([[0, .007], [.03, .005], [.037, 0], [.041, 0], [.0433, .003],
  [.0441, .009], [.0441, .143], [.0437, .159], [.0419, .171], [.038, .187], [.029, .209],
  [.0258, .222], [.0242, .239], [.0241, .247], [.0259, .249], [.0259, .252], [.0246, .253],
  [.0258, .256], [.023, .258], [.0215, .254], [.0218, .236], [.023, .221], [.0268, .208]], 32);
const nectar = vessel([[0, .008, .5], [.031, .006, .68], [.038, .003, .53], [.0413, .008, .74],
  [.0417, .024, .98], [.0417, .12, .98], [.0416, .148, .94], [.04, .167, .99], [.036, .185, 1.04],
  [.028, .204, 1.15], [.02625, .209, 1.24], [.025, .211, 1.45], [.022, .2095, .88], [0, .2095, .94]], 32);
const cap = vessel([[0, .257], [.026, .255], [.02735, .256], [.02735, .257], [.027, .258],
  [.027, .2635], [.026, .2652], [.0248, .266], [.022, .266], [.021, .265], [0, .265]], 32);

const bubbly = vessel([[0, .015, .4], [.029, .002, .5], [.036, 0, .39], [.041, .002, .62], [.043, .008],
  [.043, .121], [.0425, .144], [.04, .163], [.036, .182, 1.12], [.024, .207, 1.17], [.017, .224],
  [.0147, .245], [.0135, .274], [.0167, .277], [.0167, .284], [.014, .288], [0, .288]], 24);
const sweet = vessel([[0, .009], [.032, 0, .57], [.037, .001, .39], [.0395, .006, .7],
  [.0395, .147], [.039, .156], [.037, .166], [.023, .192], [.016, .212], [.014, .232],
  [.013, .277], [.0145, .28], [.0145, .287], [0, .287]], 24);
const foil = vessel([[.0146, .232], [.0155, .233], [.0147, .265], [.0175, .276], [.0173, .284],
  [.0158, .291], [.0167, .292], [.0167, .299], [.0153, .302], [0, .302]], 20);
const screw = vessel([[.014, .246], [.0154, .246], [.0153, .255], [.0149, .256], [.0153, .257],
  [.0153, .27], [.0149, .271], [.0155, .272], [.0155, .28], [.016, .281], [.016, .284],
  [.0155, .285], [.0155, .291], [.016, .292], [.0156, .295], [.013, .296], [0, .296]], 24);
const cork = vessel([[0, .284], [.0148, .284], [.0146, .3], [.0157, .302], [.0157, .308],
  [.0147, .31], [0, .31]], 16);

const bottles = {
  davalApricot: { label: sleeve(.04447, .024, .098, 0, 3, .017), color: [0xff9606, 0xff9c0b, 0xf78a04] },
  davalPear: { label: sleeve(.04447, .024, .098, 1, 3, .017), color: [0xf7cb68, 0xf8d67e, 0xf3bc54] },
  davalApple: { label: sleeve(.04447, .024, .098, 2, 3, .017), color: [0xe39721, 0xf1ac37, 0xe09f2a] },
  parini: { label: sleeve(.04342, .026, .089, 11, null, 0, 12, 1.54), color: [0x5e500c, 0x393815, 0x494616] },
  spinetta: { label: mergeGeometries([sleeve(.03987, .025, .124, 12, null, 0, 12, 1.96), collar, strip]),
    color: [0x211a14, 0x281812, 0x281e18] },
  leon: { label: mergeGeometries([sleeve(.04342, .022, .085, 13, 36), corkTop]),
    color: [0x27211b, 0x28271a, 0x272117] },
};
const packs = {
  davalBox: { front: 8, side: 9, top: 10 },
  moetWhite: { front: 22, side: 23, top: 33, back: 34 },
  moetPink: { front: 20, side: 21, top: 35, back: 34 },
  lindorMilk: { front: 16, side: 60, top: 18, bevel: .013, taper: .064 },
  lindorGold: { front: 17, side: 61, top: 19, bevel: .013, taper: .064 },
  spinettaCase: { front: 26, side: 26, top: 32 },
  moetCase: { front: 27, side: 34, top: 33 },
  leonCase: { front: 14, side: 36, top: 14 },
};

function footprint(m, { width, depth }) {
  const item = new Model();
  item.put(plane, m.contact, [0, .0006, 0], [width * 1.5, depth * 1.5, 1], [-Math.PI / 2, 0, 0]);
  return item;
}

function bottle(m, type, variation) {
  const { color, label } = bottles[type];
  const row = footprint(m, sizes[type]);
  const bottle = row.child(origin, [0, (variation - 1) * .066, 0]);
  if (type.startsWith('daval')) {
    bottle.put(nectar, type === 'davalApple' ? m.amber : m.juice, origin, undefined, undefined, color[variation]);
    bottle.put(juiceGlass, m.glassBottle, origin);
    bottle.put(cap, m.brass, origin);
  } else {
    bottle.put(type === 'spinetta' ? sweet : bubbly, m.wine, origin, undefined, undefined, color[variation]);
    if (type === 'parini') bottle.put(foil, m.foil, origin);
    if (type === 'spinetta') bottle.put(screw, m.brass, origin);
    if (type === 'leon') {
      bottle.put(cork, m.edge, origin);
      bottle.put(cage, m.trim, origin);
    }
  }
  bottle.put(label, m.print, origin);
  return row;
}

export function packages(m) {
  const templates = {};
  for (const type of Object.keys(bottles)) {
    const variants = [0, 1, 2].map(i => bottle(m, type, i));
    templates[type] = { variant: ({ row, col }) => variants[(2 * row + col) % 3] };
  }
  for (const [type, print] of Object.entries(packs)) {
    const size = sizes[type];
    const geo = foldedBox(size, print);
    const model = footprint(m, size);
    model.put(geo, m.lacquer, origin);
    if (type.endsWith('Case') || type === 'davalBox') {
      model.box(m.nail, [0, size.height + .0001, 0], [size.width * .99, .0002, .0009]);
    }
    if (type === 'davalBox' || type === 'moetPink') {
      // One end face visible in each front row, as in 18:52:22 and :38.
      const end = footprint(m, size);
      end.put(foldedBox(size, { ...print, front: print.side, side: print.front }), m.lacquer, origin);
      end.box(m.nail, [0, size.height + .0001, 0], [.0009, .0002, size.depth * .99]);
      templates[type] = { variant: ({ row, col }) => col === 0 && row % 2 === 0 ? end : model };
    } else templates[type] = model;
  }
  return templates;
}
