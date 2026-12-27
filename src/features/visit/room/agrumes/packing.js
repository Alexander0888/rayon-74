import { randomSource } from '../../model.js';
import { pile } from '../tropical/pile.js';

// Loose citrus. Radius at the equator, polar/equatorial ratio and density
// of the last layer are independent. Units below are millimetres.
const formats = {
  navelBio: [4, 6, 41, 1.04, 0.22],
  chocolat: [4, 7, 38.3, 1.01, 0.35],
  navelFeuilles: [4, 6, 39.6, 1.02, 0.4],
  grapefruit: [3, 5, 46.1, 0.952, 0.5],
  navel: [4, 7, 37.3, 1.044, 0.39],
  orangePremium: [4, 5, 42.8, 1.012, 0.32],
  tarocco: [4, 6, 40.2, 1.03, 0.36],
  citronFeuilles: [4, 7, 34.2, 1.504, 0.31],
  lime: [6, 9, 26.6, 1.125, 0.97],
  citron: [5, 8, 31.3, 1.397, 0.26],
  citronBio: [5, 7, 32, 1.408, 0.28],
  bergamote: [4, 7, 37.9, 1.059, 0.32],
  moro: [5, 7, 34.6, 1.037, 0.42],
  cedrat: [3, 4, 49.5, 1.269, 0.12],
};

export function loosePile(type, seed) {
  const [cols, rows, radius, length, cap] = formats[type];
  return pile(randomSource(seed), {
    cols, rows, r: radius / 1000, length, layers: [1, 1, cap], pitch: length > 1.14 ? 0.83 : 2.39,
    floor: 0.0265, width: 0.357, depth: 0.553, relax: 144,
  });
}
