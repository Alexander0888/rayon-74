import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { kernels } from '../fresh/noix/seats.js';
import { overhangs } from './bridges.js';

export const namesFor = (type) =>
  type === 'rampon'
    ? { walnut: 'Cerneaux de noix', lardon: 'Lardons poêlés', egg: 'Œuf dur', greens: 'Rampon' }
    : { cherry: 'Tomates cerises', mozzarella: 'Mozzarella', egg: 'Œuf dur', greens: 'Mélange de salades' };

export const frameAngle = (type, index) => (type === 'rampon' ? [0, -1.31, 2.18] : [0, -0.61, 2.65])[index];
export const aboutY = (a) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), a);
export const deg = Math.PI / 180;
export const variation = (seed, n = 0) => {
  let x = (seed * 0x41c64e6d + (n + 1) * 374761393) | 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
};

// Measure the actual cut, not the recipe's anchor. Include the liquid
// menisci and attached seeds. All planning is in unturned millimetres.
export function inspectFood(detail, quality = true) {
  const { groups, recipe, records, drops } = detail.food;
  const { type, variant } = recipe;
  const angle = frameAngle(type, variant),
    inv = aboutY(-angle);
  const byKey = new Map(),
    owner = new WeakMap();
  const axes = new Matrix4().makeRotationY(-angle);
  const v = new Vector3(),
    box = new Box3(),
    temp = new Matrix4();
  const ingredients = {},
    all = [],
    solids = [],
    leaves = [],
    folds = [];

  for (const [family, group] of Object.entries(groups)) {
    const members = (ingredients[family] = []);
    for (const [slot, part] of group.parts.entries()) {
      const { key, mesh, item, rest } = part;
      const foliage = family === 'greens',
        fold = item.kind === 'fold';
      const base = rest.clone(),
        rot = new Quaternion().setFromRotationMatrix(base).premultiply(inv);
      const local = new Vector3(),
        center = new Vector3();
      const origin = new Matrix4().multiplyMatrices(axes, base);
      const volumes = [];
      box.makeEmpty();
      function gather(node, mat) {
        if (node.isMesh) {
          const p = node.geometry.attributes.position;
          volumes.push([p, mat]);
          for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(mat));
        }
        for (const child of node.children) {
          if (child.matrixAutoUpdate) child.updateMatrix();
          gather(child, mat.clone().multiply(child.matrix));
        }
      }
      gather(mesh, origin);
      box.getCenter(center);
      local.copy(center).applyMatrix4(temp.copy(origin).invert());
      let radius = 0;
      if (!foliage)
        for (const [p, m] of volumes)
          for (let i = 0; i < p.count; i++) {
            radius = Math.max(radius, v.fromBufferAttribute(p, i).applyMatrix4(m).distanceToSquared(center));
          }
      const size = box.getSize(new Vector3()).multiplyScalar(1000);
      const seed = (item.seed ^ ((slot + 1) * 12739)) >>> 0;
      const rec = {
        key,
        mesh,
        rest: base,
        part,
        slot,
        family,
        seed,
        group,
        local,
        center: center.multiplyScalar(1000),
        rot,
        size,
        lo: box.min.y * 1000,
        hi: box.max.y * 1000,
        r: foliage ? size.length() * 0.5 : Math.sqrt(radius) * 1000,
        parent: mesh.parent,
        visible: mesh.visible,
        automatic: mesh.matrixAutoUpdate,
        scale: mesh.scale.clone(),
        original: mesh.matrix.clone(),
        children: [],
        on: [],
        above: [],
        wet: [],
        fold,
        flex: !!mesh.morphTargetInfluences,
        lower: item.kind === 'lower-leaf',
        kind: item.kind,
        offset: variation(seed) * Math.PI * 2,
        now: new Vector3(),
        orientation: new Quaternion(),
        magnification: 1,
      };
      if (family === 'walnut') rec.seat = kernels[variant][slot];
      mesh.traverse((o) => {
        owner.set(o, rec);
        if (o !== mesh) rec.children.push([o, o.visible, o.parent, o.matrix.clone()]);
      });
      members.push(rec);
      all.push(rec);
      byKey.set(key, rec);
      if (foliage) (fold ? folds : leaves).push(rec);
    }
  }
  for (const record of records.values()) {
    const p = byKey.get(record.key);
    if (p.family !== 'greens') {
      p.id = solids.length;
      solids.push(p);
    }
  }
  for (const drop of drops) byKey.get(drop.host).wet.push(drop);
  function depend(top, base) {
    if (!base || top.on.includes(base)) return;
    top.on.push(base);
    base.above.push(top);
  }
  for (const p of solids) depend(p, byKey.get(p.part.support));
  // A corner can occlude another rasher even if supported elsewhere.
  for (const [i, j] of overhangs[type][variant]) depend(solids[i], solids[j]);
  for (const f of folds) {
    let d = Infinity;
    for (const p of leaves)
      if (!p.lower) {
        const s = f.center.distanceToSquared(p.center);
        if (s < d) {
          d = s;
          f.host = p;
        }
      }
  }
  const groupPoses = Object.values(groups).map(({ node }) => ({
    node,
    parent: node.parent,
    rest: node.matrix.clone(),
    visible: node.visible,
    auto: node.matrixAutoUpdate,
  }));
  return { all, ingredients, solids, leaves, folds, angle, byKey, owner, groupPoses, type, variant, quality };
}

export function restoreFood(inventory) {
  for (const { node, parent, rest, visible, auto } of inventory.groupPoses) {
    if (node.parent !== parent) parent.add(node);
    node.matrix.copy(rest);
    node.matrixAutoUpdate = auto;
    node.visible = visible;
    node.matrixWorldNeedsUpdate = true;
  }
  for (const p of inventory.all) {
    const { mesh } = p;
    if (mesh.parent !== p.parent) p.parent.add(mesh);
    mesh.matrix.copy(p.original);
    mesh.matrixAutoUpdate = p.automatic;
    mesh.scale.copy(p.scale);
    mesh.visible = p.visible;
    mesh.matrixWorldNeedsUpdate = true;
    if (p.flex) mesh.morphTargetInfluences[0] = 0;
    for (const [node, visible, parent, rest] of p.children) {
      if (node.parent !== parent) parent.add(node);
      node.visible = visible;
      node.matrix.copy(rest);
      node.matrixWorldNeedsUpdate = true;
    }
    p.now.copy(p.center);
    p.orientation.copy(p.rot);
    p.magnification = 1;
  }
}
