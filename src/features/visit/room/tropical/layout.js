import { cellWidth, cellDepth, crateSize } from '../../carrot/layout.js';

// Left to right from the fruit cart to the scale, looking from the berries.
// Each pair runs from the ridge to the aisle. Nested pairs are separate IFCOs.
export const columns = [
  ['tropicalAvocado', 'duo'],
  ['hass', 'hass'],
  ['manga', 'premium'],
  ['xl', 'xl'],
  [['physalis', 'grenade'], 'mango'],
  ['charentais', 'litchi'],
  ['redPack', 'redKiwi'],
  ['greenKiwi', 'gold'],
  [['mini', 'plantain'], 'wrapped'],
];

export const standColumns = columns.length + 3;
export const halfCrate = { ...crateSize, depth: crateSize.depth / 2 };
export const positions = columns.flatMap((rows, col) =>
  rows.flatMap((row, i) => {
    const contents = [row].flat();
    return contents.map((type, j) => {
      const station = [col + 1, i + 1, j + 1].join(':');
      return {
        id: 'tropical:' + station,
        productId: 'tropical-' + type + '-' + station,
        type,
        half: contents.length === 2,
        x: (col + 0.5 - standColumns / 2) * cellWidth,
        z: (i - 1 + (j + 0.5) / contents.length) * cellDepth,
        sign: i === 0 || rows[0] !== type,
      };
    });
  }),
);

// Two identical blue mats, independent of the grid underneath them.
export const matWidth = ((standColumns - columns.length) * cellWidth) / 2;
export const split = (standColumns / 2) * cellWidth - matWidth;
export const mats = ['bananaBio', 'banana'].map((type, i) => ({
  type,
  x: split + ((2 * i - 1) * matWidth) / 2,
  width: matWidth,
}));

// Keep the original fixture IDs so older saved December plans still move
// these baskets. The smaller basket at the cart now carries packed litchis.
export const baskets = [
  { id: 'basket-avocado', type: 'avocadoBag', dx: -0.54, dz: -1.567, r: 0.242, h: 0.668 },
  { id: 'basket-pineapple', type: 'pineapple', dx: 0.016, dz: -1.445, r: 0.277, h: 0.814 },
  { id: 'basket-small-pineapple', type: 'litchiPack', dx: 0.693, dz: -1.339, r: 0.254, h: 0.721 },
];
