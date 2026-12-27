import * as THREE from 'three';
import { tray } from './tray.js';

export const looseSkins = {
  racletteVrac: 0, chairFerme: 1, farineuse: 2, patateDouce: 3,
  oignonRouge: 4, oignonJaune: 5, ailSec: 8, ailFrais: 9,
};

// Contents are settled once per package profile in scripts/settle-bulbs.js.
// Skin, inner half-width, inner half-depth, height, mean radius, elongation
// (metres). The last value specifies the bulb count for a single sleeve.
export const packets = {
  trayA: [0, 0.05325, 0.08385, tray.rim + tray.rise, 0.0162, 1.21],
  trayB: [0, 0.05325, 0.08385, tray.rim + tray.rise, 0.0161, 1.25],
  trayC: [0, 0.05325, 0.08385, tray.rim + tray.rise, 0.016, 1.27],
  sack: [0, 0.061, 0.067, 0.071, 0.0235, 1.18],
  sackBlue: [2, 0.061, 0.067, 0.071, 0.0231, 1.16],
  pdtBio: [0, 0.079, 0.105, 0.096, 0.026, 1.12],
  rougeBio: [4, 0.074, 0.055, 0.084, 0.024, 1.03],
  jauneBio: [5, 0.074, 0.055, 0.084, 0.024, 1.03],
  filetOrange: [5, 0.079, 0.107, 0.097, 0.027, 1.03],
  ailBio: [8, 0.029, 0.076, 0.052, 0.024, 0.95, 3],
  ailFilet: [8, 0.028, 0.076, 0.05, 0.02, 0.94, 4],
  echaloteBio: [7, 0.049, 0.073, 0.071, 0.02, 1.59],
  echalote: [7, 0.049, 0.073, 0.071, 0.02, 1.45],
  sunions: [5, 0.051, 0.07, 0.077, 0.026, 0.98],
  filetRouge: [4, 0.031, 0.12, 0.061, 0.03, 0.94, 4],
  filetBlanc: [6, 0.031, 0.12, 0.061, 0.03, 0.94, 4],
};

// Radii in 10 µm, angles in mrad, horizontal placement on a 3 mm grid,
// contact height in µm. One decoding path for baking, checking and rendering.
export function decode([rx, ry, rz, a, b, c, x, z, y]) {
  return {
    rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(a / 1000, b / 1000, c / 1000, 'YXZ')),
    scale: new THREE.Vector3(rx / 1e5, ry / 1e5, rz / 1e5),
    center: new THREE.Vector3(x * 0.003, y / 1e6, z * 0.003),
  };
}
