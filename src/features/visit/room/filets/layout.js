import { worldOffset } from '../../floorGeometry.js';
import { islandScales } from '../../equipment/layout.js';

// Approximate dimensions from the 16:03 series using the scale as reference.
// The rim is wider than the wicker sides. Unlike the pumpkin baskets, this
// basket sits on its own woven foot directly on the tile.
export const filets = {
  id: 'berry-basket',
  foot: 0.127,
  radius: 0.193,
  rim: 0.468,
  height: 0.565,
  straw: 0.398,
};

export function basketPose(plan) {
  const station = islandScales(plan)['berry-scale'];
  return { ...worldOffset(station, 0.44, 0.116), yaw: station.yaw };
}
