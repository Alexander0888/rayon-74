import { Box3, Matrix4, Vector3 } from 'three';
import { worldOffset } from '../floorGeometry.js';
import { gate } from '../room/reserve/layout.js';
import { createCollisionSpace } from './collision.js';

// One transform per physical part, never one enclosing box for a whole
// ceiling batch. Transparent label planes and the tiles above the ceiling
// have no volume. Long horizontal bars retain their actual compass bearing.
export function overheadObstacles(overhead, { bounds, ceiling }) {
  const result = [];
  const matrix = new Matrix4(), box = new Box3(), center = new Vector3(), size = new Vector3();
  overhead.updateWorldMatrix(true, true);
  overhead.traverse(node => {
    if (!node.isMesh || !node.material.depthWrite) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    const original = node.geometry.boundingBox;
    for (let i = 0; i < (node.isInstancedMesh ? node.count : 1); i++) {
      if (node.isInstancedMesh) {
        node.getMatrixAt(i, matrix);
        matrix.premultiply(node.matrixWorld);
      } else matrix.copy(node.matrixWorld);
      box.copy(original).applyMatrix4(matrix);
      const { min, max } = box;
      if (min.y >= ceiling - .001 || max.y < .01 ||
          max.x < bounds.left || min.x > bounds.right || max.z < bounds.back || min.z > bounds.front) continue;
      box.getCenter(center);
      box.getSize(size);
      const e = matrix.elements;
      let yaw = 0;
      if (Math.abs(e[1]) + Math.abs(e[9]) < 1e-6) {
        yaw = Math.atan2(-e[2], e[0]);
        size.x = (original.max.x - original.min.x) * Math.hypot(e[0], e[2]);
        size.z = (original.max.z - original.min.z) * Math.hypot(e[8], e[10]);
      }
      result.push({ x: center.x, z: center.z, yaw, w: size.x, d: size.z, base: min.y, height: max.y });
    }
  });
  return result;
}

export function fixtureVolumes(spec, pose) {
  const parts = spec.hitBoxes ?? [{ w: spec.w, d: spec.d, radius: spec.radius, height: spec.height }];
  return parts.concat(spec.overhangs ?? []).map(part => ({
    ...part, ...worldOffset(pose, part.x ?? 0, part.z ?? 0), yaw: pose.yaw, isOpen: spec.isOpen,
  }));
}

export function fixtureObstacles(fixtures) {
  const obstacles = [];
  for (const [id, spec] of fixtures.entries) {
    if (spec.floorCover) continue;
    for (const shape of fixtureVolumes(spec, fixtures.location(id))) {
      // The shutter shortens as it winds up. Geometry probes never press
      // the wall switch; only an actual walking step can start the motor.
      if (id === 'reserve') shape.bottom = () => spec.proxy.position.y - spec.proxy.scale.y / 2;
      obstacles.push(shape);
    }
  }
  return obstacles;
}

export function roomSpaceFactory(department, fixtures, rackEditors, looseItems) {
  const { room, overhead } = department;
  const roof = overheadObstacles(overhead, room);
  // The entrance has a lower lintel and a separate ceiling inside the recess.
  roof.push({ x: -room.doorway / 2, z: gate.end / 2, w: room.doorway + .12,
    d: -gate.end, base: gate.height - .018, height: room.ceiling });
  return () => {
    const crates = [...rackEditors.values()].flatMap(editor => editor.floorCrates(true));
    return createCollisionSpace(room.bounds, room.ceiling, [
      ...fixtureObstacles(fixtures), ...roof, ...crates, ...looseItems(),
    ]);
  };
}
