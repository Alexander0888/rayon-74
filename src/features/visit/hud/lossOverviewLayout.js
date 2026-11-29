import * as THREE from 'three';
import { coversFloor, worldOffset } from '../floorGeometry.js';

const maxFloorGap = 0.065;
const minFaceOverlap = 0.05;
const minParallel = Math.cos(THREE.MathUtils.degToRad(16));

function footprintEdges(footprint) {
  const { w, d } = footprint;
  const corners = [[-w, -d], [w, -d], [w, d], [-w, d]]
    .map(([x, z]) => worldOffset(footprint, x / 2, z / 2));
  return corners.map((start, index) => {
    const end = corners[(index + 1) % corners.length];
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    return { start, end, length, x: (end.x - start.x) / length, z: (end.z - start.z) / length };
  });
}

function adjacentFaces(a, b) {
  if (a.x * b.x + a.z * b.z > -minParallel) return false;
  const along = (point) => a.x * (point.x - a.start.x) + a.z * (point.z - a.start.z);
  const gap = (point) => a.z * (point.x - a.start.x) - a.x * (point.z - a.start.z);
  const from = along(b.end), to = along(b.start);
  const start = Math.max(from, 0), end = Math.min(to, a.length);
  if (end - start < minFaceOverlap) return false;
  const first = gap(b.end), last = gap(b.start);
  const gapAt = (distance) => THREE.MathUtils.lerp(first, last, (distance - from) / (to - from));
  const near = gapAt(start), far = gapAt(end);
  return Math.min(near, far) <= maxFloorGap && Math.max(near, far) >= -0.004;
}

function placement(target) {
  const { source, box, radii, labelYaw = 0 } = target;
  const { stand, rows, slot } = source.userData.hudCrate ?? {};
  const size = new THREE.Vector3().setFromMatrixScale(source.matrixWorld);
  const direction = (angle, object) => {
    const forward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
    if (object) forward.transformDirection(object.matrixWorld);
    return Math.atan2(forward.x, forward.z);
  };
  const yaw = direction(labelYaw, source);
  const width = size.x * (box ? box.max.x - box.min.x : radii[0] * 2);
  const item = { target, yaw, width };
  if (slot !== undefined) {
    const row = Math.floor(slot / stand.columns), column = slot % stand.columns;
    item.cell = { rack: stand.id, row, column, fromFront: rows - 1 - row, yaw: direction(stand.yaw, source.parent) };
  } else if (stand) {
    const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(source.matrixWorld);
    const footprint = { x, y, z, yaw, w: width, d: (box.max.z - box.min.z) * size.z };
    item.floor = { ...footprint, edges: footprintEdges(footprint) };
  }
  return item;
}

function adjacent(a, b) {
  if (a.target.product !== b.target.product) return false;
  if (a.cell && b.cell) {
    return a.cell.rack === b.cell.rack && Math.abs(a.cell.row - b.cell.row) + Math.abs(a.cell.column - b.cell.column) === 1;
  }
  if (!a.floor || !b.floor || Math.abs(a.floor.y - b.floor.y) > 0.02) return false;
  return a.floor.edges.some((edge) => b.floor.edges.some((other) => adjacentFaces(edge, other)));
}

function cardPlacement(group) {
  const first = group[0];
  const { target, cell, yaw } = first;
  const center = new THREE.Vector3();
  for (const { target: member } of group) center.add(member.top);
  center.divideScalar(group.length);

  if (group.length > 2) {
    let useCenter;
    if (cell) {
      const rows = group.map(({ cell: item }) => item.row);
      const columns = group.map(({ cell: item }) => item.column);
      useCenter = group.length === (Math.max(...rows) - Math.min(...rows) + 1) *
        (Math.max(...columns) - Math.min(...columns) + 1);
    } else {
      useCenter = group.some(({ floor }) => coversFloor(floor, center.x, center.z, 0.01));
    }
    if (!useCenter) {
      const closest = group.reduce((best, item) => item.target.top.distanceToSquared(center) < best.target.top.distanceToSquared(center) ? item : best);
      center.copy(closest.target.top);
    }
  }

  const mixedDirections = group.some((item) => Math.cos(item.yaw - yaw) < 0.99);
  return {
    product: target.product,
    label: target.label,
    targets: group.map(({ target: member }) => member.id),
    position: center,
    yaw: (mixedDirections && cell) ? cell.yaw : yaw,
    width: Math.min(...group.map((item) => item.width)) * 0.96,
    lift: 0.035 + 0.12 * group.reduce((sum, item) => sum + (item.cell?.fromFront ?? 0), 0) / group.length,
  };
}

export function groupHudTargets(targets) {
  const remaining = new Set(targets.map(placement));
  const cards = [];
  for (const start of remaining) {
    remaining.delete(start);
    const group = [start];
    for (const current of group) {
      for (const candidate of remaining) {
        if (!adjacent(current, candidate)) continue;
        group.push(candidate);
        remaining.delete(candidate);
      }
    }
    cards.push(cardPlacement(group));
  }
  return cards;
}
