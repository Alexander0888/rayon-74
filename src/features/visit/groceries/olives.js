import { Model, plane, randomSource } from '../model.js';
import { filling, fruitShapes } from './oliveFruit.js';
import { oliveMaterials } from './oliveMaterials.js';
import { packageBody, packageLabel, marinade } from './olivePackage.js';

// The editor and the stack solver use these exact external dimensions.
const tray = { width: 0.129, depth: 0.115, height: 0.039, shape: 'tray', radius: .0101, layers: [19, 22] };
const cup = { width: 0.116, depth: 0.110, height: 0.048, shape: 'cup', radius: .00925, layers: [14, 17, 19] };
const pot = { width: 0.120, depth: 0.112, height: 0.071, shape: 'pot', radius: .01025, layers: [11, 14, 17] };
const jar = { width: 0.094, depth: 0.091, height: 0.063, shape: 'jar' };
const chili = { every: 7, kind: 'pepper', fruit: [0xc63413, 0xee4216, 0xb2200b] };
const garlic = { every: 6, kind: 'sliver', fruit: [0xf9dc97, 0xffeabb] };

export const oliveSizes = {
  black: { ...tray, tile: 0, medallion: true, kind: 'wrinkled', elongation: 1.18, herbs: 1,
    fruit: [0x261926, 0x3a2428, 0x18121a, 0x251d28] },
  herbs: { ...tray, tile: 1, medallion: true, herbs: 2, mix: chili,
    fruit: [0xcf880e, 0xdca12a, 0xb67415, 0xe0a837] },
  citron: { ...tray, tile: 2, filling: 0xde5922, elongation: 1.35,
    fruit: [0xd7a11e, 0xc39318, 0xdbb12c] },
  provencale: { ...tray, tile: 3, medallion: true, herbs: 4,
    fruit: [0x889319, 0xb1aa2b, 0x75881d, 0xb0a02b] },
  aperitif: { ...tray, tile: 4, herbs: 2, mix: chili,
    fruit: [0xa6801b, 0xc59118, 0xbf8723] },
  oriental: { ...tray, tile: 5, herbs: 2, mix: chili,
    fruit: [0xc6a31d, 0xe0a41b, 0xb49415] },
  green: { ...tray, tile: 6, kind: 'whole', radius: .01505, layers: [10], elongation: 1.31,
    fruit: [0x71971f, 0x588119, 0x9cad2c, 0x68911d] },
  kalamata: { ...tray, tile: 7, kind: 'whole', elongation: 1.51, layers: [16, 19],
    fruit: [0x692235, 0x892c3a, 0x511526, 0x772438] },
  piquant: { ...tray, tile: 8, herbs: 1, mix: { ...chili, every: 5 },
    fruit: [0x7f8517, 0xc6a314, 0x5a2225, 0x381924, 0xdf9c23, 0xad891b] },
  garlic: { ...tray, tile: 9, kind: 'half', herbs: 3, mix: garlic, radius: .0096,
    fruit: [0xb5ab40, 0xa99b25, 0x988b29, 0xc9b44b] },
  rose: { ...tray, tile: 10, herbs: 3, mix: garlic,
    fruit: [0xb29c36, 0xa08931, 0xc3ac49] },
  doux: { ...tray, tile: 11, filling: 0xffe0a4, elongation: 1.34,
    fruit: [0xbda432, 0xc4b249, 0xc9ab39] },
  purple: { ...cup, tile: 12, elongation: 1.42,
    fruit: [0x532039, 0x731e32, 0x45132c] },
  basil: { ...cup, tile: 13, fruit: [0x91a025, 0xacac3f, 0xa39a24] },
  'oriental-pot': { ...pot, tile: 14, herbs: 2, mix: chili,
    fruit: [0xd1a421, 0xb99319, 0xcc9616] },
  'lemon-pot': { ...pot, tile: 15, herbs: 3, mix: garlic,
    fruit: [0xab922e, 0xb7a03a, 0xc5a44b] },
  lupin: { ...jar, tile: 16, kind: 'bean', clearLid: true, radius: .0077, elongation: .73, layers: [20, 21, 22, 24],
    fruit: [0xf4bf5a, 0xe7b84f, 0xffda74] },
};

export function makeOliveTemplates(m, lids, products = oliveSizes) {
  const bodies = new Map();
  const materials = oliveMaterials(m, lids);
  const shapes = { ...fruitShapes(), flesh: materials.flesh };
  return Object.fromEntries(Object.entries(products).map(([type, spec]) => {
    const { width, height, depth, shape, tile } = spec;
    const size = [width, height, depth];
    if (!bodies.has(shape)) bodies.set(shape, { shell: packageBody(shape), liquid: marinade(shape) });
    const { shell, liquid } = bodies.get(shape);
    const label = packageLabel(spec);
    const contact = shape === 'pot' ? .784 : shape === 'cup' ? .854 : .971;
    const portions = [0, 1].map((seed) => filling(shapes, spec, randomSource(914 + tile * 163 + seed * 701)));
    const variants = [0, 1, 2, 3].map((i) => {
      const model = new Model();
      model.put(portions[i % 2], materials.flesh, [0, 0, 0], [1, 1, 1], [0, i < 2 ? 0 : Math.PI, 0]);
      model.put(plane, materials.contact, [0, .00012, 0], [width * contact, depth * contact, 1], [-Math.PI / 2, 0, 0]);
      model.put(liquid, materials.brine, [0, 0, 0], size, [0, 0, 0], spec.fruit[0]);
      model.put(shell, materials.plastic, [0, 0, 0], size);
      model.put(label, materials.print, [0, 0, 0], size);
      return model;
    });
    // The original slot and level stay stable across edits and saved layouts.
    variants[0].variant = ({ slot, layer }) => variants[(slot + Math.floor(slot / 16) + layer) % variants.length];
    return [type, variants[0]];
  }));
}
