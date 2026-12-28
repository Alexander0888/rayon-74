import { MathUtils, Vector3 } from 'three';
import { localOffset, worldOffset } from '../floorGeometry.js';
import { clearance, eyeHeight } from './motion.js';

// Search near-to-far, starting on the side from which the user is looking.
// This work runs only on entry or a change of mode, never on every frame.
function search(origin, target, visit) {
  const start = Math.atan2(origin.z - target.z, origin.x - target.x);
  for (let ring = 0; ring <= 60; ring++) {
    const radius = ring * .08;
    const n = Math.max(1, Math.ceil(2 * Math.PI * ring));
    for (let i = 0; i < n; i++) {
      const angle = start + Math.ceil(i / 2) * (i % 2 ? -1 : 1) * 2 * Math.PI / n;
      const result = visit(origin.x + radius * Math.cos(angle), origin.z + radius * Math.sin(angle));
      if (result) return result;
    }
  }
  return null;
}

export function findEntry(space, origin, target, walking, canStart) {
  const p = origin.clone();
  return search(origin, target, (x, z) => {
    p.set(x, origin.y, z);
    return canStart(x, z) && space.clear(p, walking) ? p : null;
  });
}

// From above a stand a shallow gaze can hit the floor across the next
// aisle. Keep a genuine hit on this stand; otherwise aim a little ahead
// on the stand below, rather than flying over it towards a distant hit.
export function landingAim(space, from, gaze) {
  const stand = space.below(from);
  if (!stand) return gaze;
  const hit = localOffset(stand, gaze.x, gaze.z);
  const within = stand.radius ? Math.hypot(hit.x, hit.z) <= stand.radius :
    Math.abs(hit.x) <= stand.halfX && Math.abs(hit.z) <= stand.halfZ;
  if (within && gaze.y <= stand.height + clearance) return gaze;
  const ahead = gaze.clone().sub(from).setY(0).setLength(.45).add(from);
  const local = localOffset(stand, ahead.x, ahead.z);
  const radial = stand.radius && Math.hypot(local.x, local.z);
  const inset = (value, half) => radial ? value * Math.min(1, .8 * stand.radius / radial) :
    MathUtils.clamp(value, -.8 * half, .8 * half);
  const point = worldOffset(stand, inset(local.x, stand.halfX), inset(local.z, stand.halfZ));
  return new Vector3(point.x, stand.height - Math.min(.20, stand.height * .2), point.z);
}

export function landing(space, from, target, ceiling, canStart) {
  const end = new Vector3();
  const above = new Vector3();
  const start = from.clone();
  // Normally fly at the current height and descend only after clearing
  // the counter. If boxed in behind equipment, look for headroom first.
  const heights = [from.y, Math.max(eyeHeight, from.y)];
  for (let y = heights[1] + .25; y <= ceiling - clearance; y += .25) heights.push(y);
  heights.push(ceiling - clearance);
  const levels = [...new Set(heights)].filter(y => space.path(from, start.setY(y)));
  return search(from, target ?? from, (x, z) => {
    end.set(x, eyeHeight, z);
    if (!canStart(x, z) || !space.clear(end, true)) return null;
    if (target && !space.visible(end, target)) return null;
    for (const height of levels) {
      start.y = height;
      above.set(x, height, z);
      if (!space.path(start, above) || !space.path(above, end)) continue;
      return [from.clone(), start, above, end].filter((p, i, a) => !i || p.distanceToSquared(a[i-1]) > 1e-10);
    }
    return null;
  });
}
