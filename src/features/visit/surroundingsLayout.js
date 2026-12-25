import { scaleSize } from './equipment/layout.js';

export const produceStands = [{ x: -2.95, z: -1.62, length: 2.95, yaw: Math.PI / 2, selection: [3, 7, 1, 2] }];

export const cartPlacement = { x: -0.42, z: 0, yaw: -0.155 };
export const scaleLayout = { x: -0.98, z: -1.07, ...scaleSize, yaw: -0.66 };
export const floorBaskets = [
  { id: 'avocado', x: 0.945, z: 0.38, radius: 0.269, height: 0.755 },
  { id: 'pineapple', x: 1.26, z: -0.13, radius: 0.265, height: 0.825 },
  { id: 'small-pineapple', x: 1.33, z: 0.71, radius: 0.192, height: 0.62 },
];
export const localSignLayout = { x: 1.865, z: -0.28, yaw: 1.05, width: 0.408, height: 1.62, w: 0.409, d: 0.386 };
export const cartRackLayouts = [
  { name: 'Présentoir couvert', x: -0.945, z: -3.01, w: 2.90, d: 1.25, y: 0.68, slope: 0.35, yaw: -Math.PI / 2, columns: 7 },
  { name: 'Présentoir de poires et de pommes', x: 0.945, z: -2.60, w: 4.10, d: 1.25, y: 0.68, slope: 0.35, yaw: Math.PI / 2, columns: 10 },
];

export const column = { x: 0, z: -0.792, radius: 0.214, height: 3.94 };
export const timberFloor = { z: 3.93, depth: 2.3, boards: 43, spacing: 0.162 };
export const cartWheelOffsetZ = 0.39;
export const pastryLayout = { x: 4.06, z: -1.12, lowCaseOffset: 3.42, lowCaseLength: 1.08 };
