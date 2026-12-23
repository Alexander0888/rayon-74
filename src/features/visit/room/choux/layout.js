import { cellWidth, cellDepth, crateSize } from '../../carrot/layout.js';

// From potatoes to the gift cart. Each column runs down the sloping bed,
// with a pair in brackets occupying one 40 × 60 cm slot. No floor stock.
export const columns = [
  [['navet', 'boule'], ['boule', 'rave']],
  [['rouge', 'celeri'], ['topinambour', 'betterave']],
  ['frise', 'catalogna'],
  ['bette', ['choi', 'kale']],
  ['poireauBio', 'poireau'],
  ['fenouil', 'fenouil'],
  ['chouFleur', 'chouFleur'],
  ['chouFleurBio', 'chouFleurBio'],
  ['brocoliBio', 'brocoli'],
];

export const cabbageWidth = columns.length * cellWidth + 0.1;
export const halfCrate = { ...crateSize, depth: crateSize.depth / 2 };

export const positions = columns.flatMap((rows, col) => rows.flatMap((row, i) => {
  const contents = [row].flat();
  return contents.map((type, j) => {
    const station = [col + 1, i + 1, j + 1].join(':');
    return {
      id: 'choux:' + station, productId: 'choux-' + type + '-' + station, type,
      half: contents.length === 2,
      x: (col + 0.5 - columns.length / 2) * cellWidth,
      z: (i - 1 + (j + 0.5) / contents.length) * cellDepth,
      // Only one slate for each run of the same produce.
      sign: i === 0 || ![rows[0]].flat().includes(type),
    };
  });
}));

// The right cheek and the column are also visible from the apple aisle.
// Register the new 15:39:03 floor grid there, leaving the crate pitch metric.
export function cabbageCorner(end, front, tile) {
  const x = end + 0.22 * tile, z = front + 1.39 * tile;
  const farEnd = x + 0.94 * tile;
  const width = 8.08, depth = 1.06;
  return {
    column: { x, z, radius: 0.173 },
    takeAway: { x: farEnd - width / 2, z: z + 2.52 * tile + depth / 2, yaw: Math.PI, width, depth },
    scale: { x: end - cabbageWidth - 0.407, z: front + 0.225, yaw: 0.055 },
  };
}
