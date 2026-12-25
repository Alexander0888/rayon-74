import * as THREE from 'three';
import { tubes } from '../../model.js';
import { withDetailLevels } from '../champignons/surface.js';
import { detailPose } from './placement.js';
import { vineTip } from './produce.js';

// A single pair of meshes for all the branches in a crate, even when the
// tomatoes are in separate punnets. The branch ends follow both stalk meshes.
export function vineBatch() {
  const high = [], low = [];

  function link(parent, bunch, ceiling = Infinity) {
    const small = Number.isFinite(ceiling);
    const radius = small ? 0.00105 : 0.00186;
    const tips = bunch.filter(({ tip }) => tip && tip.y > (small ? 0.036 : 0.149));
    tips.sort((a, b) => b.tip.y - a.tip.y);
    const used = new Set(), line = new THREE.Line3(), nearest = new THREE.Vector3();

    function clear(from, to) {
      line.set(from, to);
      return !bunch.some(({ center, r }) =>
        line.closestPointToPoint(center, true, nearest).distanceToSquared(center) < (r + radius) ** 2);
    }
    function append(points, a, b) {
      const start = a.far.clone().sub(a.tip), end = b.far.clone().sub(b.tip);
      const world = (p) => p.clone().applyMatrix4(parent.matrix).toArray();
      const near = points.map(world);
      const far = points.map((p, i) => world(p.clone().add(start.clone().lerp(end, i / (points.length - 1)))));
      high.push(near);
      low.push(far);
      const mid = (points.length - 1) / 2;
      const fork = points[mid];
      const direction = points[0].clone().sub(points.at(-1));
      const side = new THREE.Vector3(-direction.z, 0, direction.x).setLength(radius * 6.4);
      side.y = Math.min(radius * 3.6, ceiling - radius - fork.y);
      const cut = fork.clone().add(side);
      if (clear(fork, cut)) {
        high.push([near[mid], world(cut)]);
        low.push([far[mid], world(cut.add(start.lerp(end, 0.5)))]);
      }
    }
    for (const a of tips) {
      if (used.has(a)) continue;
      const near = tips.filter((b) => b !== a && !used.has(b) && a.tip.distanceTo(b.tip) < (small ? 0.077 : 0.1));
      near.sort((b, c) => a.tip.distanceToSquared(b.tip) - a.tip.distanceToSquared(c.tip));
      let linked = 0;
      for (const b of near) {
        const join = a.tip.clone().lerp(b.tip, 0.43);
        join.y = Math.min(ceiling - radius * 3, Math.max(a.tip.y, b.tip.y) + radius * 5);
        join.add(new THREE.Vector3(b.tip.z - a.tip.z, 0, a.tip.x - b.tip.x).setLength(radius * 4.5));
        const path = new THREE.CatmullRomCurve3([a.tip, join, b.tip]).getPoints(8);
        if (!path.every((v, i) => !i || clear(path[i - 1], v))) continue;
        append(path, a, b);
        used.add(b);
        if (++linked === 2) break;
      }
      if (linked) used.add(a);
    }
  }
  function finish(crate, m, radius) {
    if (!high.length) return;
    const stems = withDetailLevels(tubes(high, radius, 7), tubes(low, radius, 4));
    crate.put(stems, m.stem, [0, 0, 0]);
  }
  return { link, finish };
}

export function onVine(type, position, scale, pose, stem, correction) {
  const center = new THREE.Vector3(...position);
  const fruit = { center, r: Math.max(...scale) };
  if (stem) {
    const tip = (p, s) => new THREE.Vector3(...vineTip(type)).multiply(new THREE.Vector3(...s))
      .applyQuaternion(pose).add(new THREE.Vector3(...p));
    const far = detailPose(position, scale, correction);
    fruit.tip = tip(position, scale);
    fruit.far = tip(far.position, far.scale);
  }
  return fruit;
}
