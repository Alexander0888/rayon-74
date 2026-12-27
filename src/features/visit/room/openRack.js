import { rollMounts } from '../equipment/layout.js';
import { dispenserDistance, dispenserExtents } from '../equipment/dispenser.js';

// Cover the rail and any upper card turned towards the aisle, even after a swap.
// Elevated parts must not occupy the floor below the rack.
export function rackOverhangs(stand, railWidth) {
  const boxes = [{ w: railWidth, d: 0.064, z: stand.d / 2 + 0.032, base: 0.485, height: 0.79 }];
  for (const mount of rollMounts(stand)) boxes.push(...dispenserExtents(mount));
  // The screw heads stand 0.8 mm proud of the oak cheeks.
  for (const side of [-1, 1]) {
    for (const z of [-0.43, 0.38]) {
      boxes.push({ x: side * stand.w / 2, z, w: 0.002, d: 0.01, base: 0.341, height: 0.351 });
    }
  }
  return boxes;
}

// Copies keep this marker, even when the stock or a price card has moved.
export function addRackPart(group, node) {
  node.userData.rackPart = true;
  group.add(node);
}

// Clearance envelopes include empty space. Only solid hardware and visible rail cards
// block a pointer ray. The loose film has its own interaction.
export function rackDistance(group, caster) {
  let distance = dispenserDistance(group, caster);
  for (const node of group.children) {
    if (!node.visible || !node.userData.rackPart) continue;
    const hit = caster.intersectObject(node, true)[0];
    if (hit) distance = Math.min(distance, hit.distance);
  }
  return distance;
}
