import { shape } from '../champignons/surface.js';

// The black tissue under the pears has six staggered files. The paper
// insert under the larger Boskoop apples has five. Units here are mm.
export function wells(black) {
  const columns = black ? 6 : 5;
  return Array.from({ length: columns }, (_, i) => {
    const rows = i % 2 ? 7 : 6;
    const x = (i + 0.5 - columns / 2) * (black ? 56 : 68);
    return Array.from({ length: rows }, (_, j) => [x, (j + 0.5 - rows / 2) * 78]);
  }).flat();
}

export function liner(black) {
  const centers = wells(black);
  return shape('Alvéoles moulées', (add, far) => {
    const detail = far ? 4 : 12;
    add(null, 5 * detail, 7 * detail, (u, v) => {
      const x = (u - 0.5) * 354, z = (0.5 - v) * 546;
      let d = 46 ** 2;
      for (const [a, b] of centers) d = Math.min(d, (x - a) ** 2 + (z - b) ** 2);
      const fold = Math.sin(0.329 * x + z * 0.123) * Math.sin(0.228 * z - 0.054 * x);
      const press = Math.min(1, d / 1700);
      const y = (black ? 57 : 71) + press * (25 + (black ? 3.4 : 1.6) * fold);
      return [x, y, z, u, v, 0.94 + 0.08 * fold];
    });
  });
}
