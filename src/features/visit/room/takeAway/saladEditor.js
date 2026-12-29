import * as THREE from 'three';
import { createSampleStock, selectionGuides } from './saladStock.js';
import { fitsCell, packageSize, sampleSlots } from './saladSample.js';
import { encodePosition, moveOne, poseAt, readSample, sampleRecord, validPositions, withoutCopy } from './saladMoves.js';

const kind = 'takeaway-salad';
const area = new THREE.Box3(new THREE.Vector3(.49, .554, -.968), new THREE.Vector3(1.88, 1.44, -.05));
const up = new THREE.Vector3(0, 1, 0);
const planes = sampleSlots.map(s => new THREE.Plane(up, -s.level.y));

export function createSaladSection(plan, proxy, materials) {
  const root = new THREE.Group();
  root.name = 'Salades à emporter';
  root.position.set(plan.origin.x, 0, plan.origin.z);
  root.rotation.y = plan.origin.yaw;
  root.updateMatrixWorld();
  const inverse = root.matrixWorld.clone().invert();
  const display = createSampleStock(root, materials);
  const guides = selectionGuides(root);
  const ray = new THREE.Ray(), local = new THREE.Ray(), caster = new THREE.Raycaster();
  const box = new THREE.Box3(), point = new THREE.Vector3();
  let pieces, positions, ids, inverses, preview;

  function commit(next) {
    preview = null;
    positions = next;
    inverses = positions.map((location, i) => {
      const { x, y, z, yaw } = poseAt(pieces[i], location);
      return new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z).invert();
    });
    display.show(positions);
  }

  function load(record, copies) {
    // A broken local draft must not partly displace the sample. Manual
    // imports are checked before any section or history is touched.
    const next = readSample(record, copies) ?? readSample();
    pieces = next.pieces;
    ids = pieces.map(p => p.id);
    display.rebuild(pieces);
    commit(next.positions);
  }
  load();

  function itemAt(index) {
    const piece = pieces[index];
    return piece ? { id: index, type: piece.type, kind, variant: piece.variant, stackable: !!packageSize(piece).diameter } : null;
  }

  // The cabinet proxy contains the rendered solids only. Its camera
  // volumes remain unchanged. Do this for BOTH gestures and target rays.
  function trace(world, except, limit = Infinity, empty = false) {
    ray.copy(world).applyMatrix4(inverse);
    if (!ray.intersectsBox(area)) return null;
    caster.ray.copy(world);
    limit = Math.min(limit, caster.intersectObject(proxy, true)[0]?.distance ?? Infinity);
    let closest = null;
    for (let i = 0; i < pieces.length; i++) {
      if (i === except) continue;
      local.copy(ray).applyMatrix4(inverses[i]);
      const { width, depth, height } = packageSize(pieces[i]);
      box.min.set(-width / 2, 0, -depth / 2);
      box.max.set(width / 2, height, depth / 2);
      if (!local.intersectBox(box, point) || point.distanceTo(local.origin) >= limit) continue;
      const distance = display.hit(pieces[i], local, limit);
      if (distance >= limit) continue;
      limit = distance;
      closest = { item: itemAt(i), distance, slot: positions[i].slot };
    }
    if (!empty || closest) return closest;
    for (const [slot, seat] of sampleSlots.entries()) {
      if (positions.some(p => p.slot === slot) || !ray.intersectPlane(planes[slot], point)) continue;
      const distance = ray.origin.distanceTo(point);
      if (distance > limit + .0001 || ray.direction.y >= 0) continue;
      const dx = Math.abs(point.x - seat.u), dz = Math.abs(point.z + seat.depth);
      if (seat.kind === 'bowl' ? Math.hypot(dx, dz) > seat.w / 2 : dx > seat.w / 2 || dz > seat.d / 2) continue;
      closest = { slot, distance };
      limit = distance;
    }
    return closest;
  }

  function destination(world, i, blocked, obstacles, stack = false) {
    const hit = trace(world, undefined, Infinity, true);
    if (!hit || blocked(hit.distance)) return null;
    const other = hit.item?.id;
    const locations = moveOne(pieces, positions, i, { slot: hit.slot, other, stack });
    if (!locations) return null;
    const action = stack ? 'stack' : other === undefined ? 'move' : 'swap';
    return { locations, other, action, targetItem: hit.item };
  }
  function step(index) {
    const size = packageSize(pieces[index]);
    return size.diameter ? 15 : size.width === size.depth ? 90 : 180;
  }
  function rotate(index, direction) {
    const next = positions.slice();
    const p = positions[index];
    next[index] = { ...p, yaw: (p.yaw + direction * step(index) * Math.PI / 180) % (Math.PI * 2) };
    return validPositions(pieces, next) ? next : null;
  }
  function copyDestination(index) {
    const origin = poseAt(pieces[index], positions[index]);
    const yaw = positions[index].yaw;
    let best, distance = Infinity;
    sampleSlots.forEach((seat, slot) => {
      const next = { slot, layer: 0, yaw };
      if (positions.some(p => p.slot === slot) || !fitsCell(pieces[index], next)) return;
      const d = Math.hypot(seat.u - origin.x, seat.depth + origin.z, seat.level.y - origin.y);
      if (d < distance) {
        distance = d;
        best = encodePosition(next);
      }
    });
    return best;
  }

  const editor = {
    kind, standId: 'traiteur', display, load, commit, destination, step, rotate, copyDestination,
    get ids() { return ids; },
    get positions() { return positions; },
    itemById: id => itemAt(ids.indexOf(id)),
    pick: (world, except, limit) => trace(world, except, limit),
    record: () => sampleRecord(pieces, positions),
    accepts: (record, copies) => !!readSample(record, copies),
    removeCopy: index => withoutCopy(pieces, positions, index),
    floorCrates: () => [],
    preview(index, target) {
      if (preview?.action === target?.action && preview?.other === target?.other &&
          preview?.locations[index].slot === target?.locations[index].slot) return;
      preview = target;
      display.show(target?.locations ?? positions);
    },
    highlight(index, target, moving, stacking = false) {
      guides.draw(index, pieces, target?.locations ?? positions, target, moving, stacking);
    },
  };
  return {
    root, editors: [editor], prepareView: display.prepareView,
    dispose() { guides.dispose(); display.dispose(); },
  };
}
