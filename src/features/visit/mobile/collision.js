import { Vector3 } from 'three';
import { clearance, walkingRadius } from './motion.js';

const skin = .00001;
const tile = 1.5;

function boundsOf(box) {
  const sin = Math.sin(box.yaw ?? 0), cos = Math.cos(box.yaw ?? 0);
  const halfX = box.radius || box.w / 2, halfZ = box.radius || box.d / 2;
  const dx = Math.abs(cos) * halfX + Math.abs(sin) * halfZ + walkingRadius * 1.42;
  const dz = Math.abs(sin) * halfX + Math.abs(cos) * halfZ + walkingRadius * 1.42;
  return { ...box, sin, cos, halfX, halfZ, left: box.x - dx, right: box.x + dx, back: box.z - dz, front: box.z + dz };
}

// Intersect a complete motion segment with a room-aligned cylinder or a box
// in the obstacle's own axes. Expand by the camera clearance before sweeping.
// A walking body extends to the floor, so it cannot step through a low bin.
function contact(box, p, d, radius, walking, hit) {
  if (box.isOpen?.()) return;
  const base = box.bottom ? box.bottom() : (box.base ?? 0);
  const verticalGap = radius === 0 ? 0 : clearance;
  const minY = base - verticalGap;
  const maxY = walking ? Infinity : box.height + verticalGap;
  if (Math.max(p.y, p.y + d.y) <= minY || Math.min(p.y, p.y + d.y) >= maxY) return;
  const x = p.x - box.x, z = p.z - box.z;
  const { sin, cos } = box;
  let enter = -Infinity, leave = Infinity, nx = 0, ny = 0, nz = 0;
  if (d.y) {
    enter = ((d.y > 0 ? minY : maxY) - p.y) / d.y;
    leave = ((d.y > 0 ? maxY : minY) - p.y) / d.y;
    ny = -Math.sign(d.y);
  }
  if (box.radius) {
    const r = box.radius + radius;
    const a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - r * r;
    if (a === 0) {
      if (c >= 0) return;
    } else {
      const disc = b * b - a * c;
      if (disc <= 0) return;
      const root = Math.sqrt(disc);
      const t = (-b - root) / a;
      leave = Math.min(leave, (-b + root) / a);
      if (t > enter) {
        enter = t;
        nx = (x + d.x * t) / r;
        nz = (z + d.z * t) / r;
        ny = 0;
      }
    }
  } else {
    for (let axis = 0; axis < 2; axis++) {
      const ax = axis ? sin : cos, az = axis ? cos : -sin;
      const origin = x * ax + z * az, speed = d.x * ax + d.z * az;
      const half = (axis ? box.halfZ : box.halfX) + radius;
      if (Math.abs(speed) < 1e-12) {
        if (Math.abs(origin) >= half) return;
        continue;
      }
      const edge = -Math.sign(speed) * half;
      const t = (edge - origin) / speed;
      leave = Math.min(leave, (-edge - origin) / speed);
      if (t > enter) {
        enter = t;
        nx = -Math.sign(speed) * ax;
        nz = -Math.sign(speed) * az;
        ny = 0;
      }
    }
  }
  if (leave <= 0 || leave <= enter || enter >= hit.time) return;
  // A crate's visible goods can lie below the top of its coarse volume.
  // For a viewing ray, the box containing the target is the subject itself.
  if (radius === 0 && leave >= 1 - 1e-6) return;
  hit.time = Math.max(0, enter);
  hit.obstacle = box;
  hit.normal.set(nx, ny, nz);
}

export function createCollisionSpace(bounds, ceiling, obstacles) {
  const cells = new Map();
  const stride = Math.ceil((bounds.right - bounds.left) / tile) + 2;
  function column(x) { return Math.floor((x - bounds.left) / tile); }
  function row(z) { return Math.floor((z - bounds.back) / tile); }
  for (const obstacle of obstacles) {
    const box = boundsOf(obstacle);
    for (let i = column(box.left); i <= column(box.right); i++) {
      for (let j = row(box.back); j <= row(box.front); j++) {
        const key = j * stride + i;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(box);
      }
    }
  }
  const hit = { time: 1, normal: new Vector3() };
  const step = new Vector3(), probe = new Vector3(), zero = new Vector3();
  let scan = 0;
  function wall(start, delta, min, max, axis) {
    if (start + delta >= min && start + delta <= max) return;
    const t = delta ? Math.max(0, ((delta < 0 ? min : max) - start) / delta) : 0;
    if (t >= hit.time) return;
    hit.time = t;
    hit.obstacle = null;
    hit.normal.set(0, 0, 0)[axis] = delta < 0 ? 1 : -1;
  }
  function sweep(p, d, walking, purpose = 'travel') {
    const sight = purpose === 'sight';
    hit.time = 1;
    hit.obstacle = null;
    const radius = sight ? 0 : walking ? walkingRadius : clearance;
    if (purpose === 'travel') {
      wall(p.x, d.x, bounds.left + radius, bounds.right - radius, 'x');
      wall(p.z, d.z, bounds.back + radius, bounds.front - radius, 'z');
      wall(p.y, d.y, clearance, ceiling - clearance, 'y');
    }
    const left = Math.min(p.x, p.x + d.x), right = Math.max(p.x, p.x + d.x);
    const back = Math.min(p.z, p.z + d.z), front = Math.max(p.z, p.z + d.z);
    scan++;
    for (let i = column(left); i <= column(right); i++) {
      for (let j = row(back); j <= row(front); j++) {
        const boxes = cells.get(j * stride + i);
        if (!boxes) continue;
        for (const box of boxes) {
          if (box.scan === scan || box.left > right || box.right < left || box.front < back || box.back > front) continue;
          box.scan = scan;
          contact(box, p, d, radius, walking, hit);
        }
      }
    }
    return hit;
  }
  return {
    clear(p, walking = false) { return sweep(p, zero, walking).time === 1; },
    // A free orbit can be outside the building or above its ceiling. Clip
    // only at the selected solids, preserving the intended viewing direction.
    clipOrbit(from, to) {
      step.subVectors(to, from);
      if (!step.lengthSq()) return false;
      const { time } = sweep(from, step, false, 'orbit');
      if (time >= 1) return false;
      to.copy(from).addScaledVector(step, Math.max(0, time - skin / step.length()));
      return true;
    },
    below(p) { return sweep(p, step.set(0, -p.y, 0), false).obstacle; },
    path(from, to) { return sweep(from, step.subVectors(to, from), false).time === 1; },
    visible(from, to) { return sweep(from, step.subVectors(to, from), false, 'sight').time === 1; },
    move(position, delta, walking = false, soften = false) {
      step.copy(delta);
      if (soften && step.lengthSq()) {
        // Lose only the speed into a nearby obstacle, leaving a parallel
        // strafe unchanged. The final sweep still enforces exact clearance.
        probe.copy(step).setLength(walking ? .10 : .18);
        const { time, normal } = sweep(position, probe, walking);
        if (time < 1) step.addScaledVector(normal, (Math.sqrt(time) - 1) * step.dot(normal));
      }
      // After each impact keep only tangential motion. Sweep that segment
      // again to handle a second wall, the floor or a corner in one frame.
      for (let pass = 0; pass < 4 && step.lengthSq() > 1e-16; pass++) {
        const { time, normal } = sweep(position, step, walking);
        if (time === 1) { position.add(step); break; }
        position.addScaledVector(step, Math.max(0, time - skin / step.length()));
        step.multiplyScalar(1 - time);
        step.addScaledVector(normal, -step.dot(normal));
      }
      return position;
    },
  };
}
