import { sculpt } from './sculpt.js';

// Split face, fluted fan, keeled back, long lobe, curled tip and
// fractured shoulder. The two resolutions preserve the measured seats.
const shapes = [
  [0, 0.32],
  [1, 0.32],
  [2, 0.32],
  [0, 0.34, 1],
  [1, 0.34, 2],
  [4, 0.34, 3],
];

export const count = shapes.length;
export const kernelShape = (index) => sculpt(...shapes[index]);
