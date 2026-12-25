// The five stations use the same cabinet. The one at the herbs is also
// part of the older tour and keeps its own pose relative to the column.
export const scaleSize = { w: 0.4, d: 0.41, y: 1.36 };

export function islandScales({ scale, citrus, fruit, north }) {
  return {
    'choux-scale': scale,
    'fruit-scale': { x: citrus - 0.267, z: fruit - 0.02, yaw: -Math.PI / 2, sample: true },
    'berry-scale': { x: citrus - 0.261, z: north + 0.09, yaw: -Math.PI / 2 + 0.24, sample: true },
    'citrus-scale': { x: citrus + 3.962, z: north + 1.045, yaw: 0 },
  };
}

// Left and right as seen by a customer facing each slope. The end caps
// at the potatoes and clementines have a dispenser on BOTH wooden cheeks.
export const islandRolls = {
  potatoes: { left: 'short', right: 'long' },
  mandarins: { left: 'split', right: 'short' },
  berries: { left: 'short' },
  citrus: { right: 'split' },
  tropical: { right: 'split' },
  'pear-stand': { left: 'short' },
};

export function rollMounts({ w, d, dispensers }) {
  if (!dispensers) return [];
  return Object.entries(dispensers).map(([side, film]) => ({
    side: side === 'left' ? -1 : 1,
    film,
    x: (side === 'left' ? -1 : 1) * (w / 2 + 0.018),
    y: 0.928,
    z: d / 2 - 0.064,
  }));
}
