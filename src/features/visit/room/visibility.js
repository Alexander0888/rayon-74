import { Box3, Frustum, Matrix4, Plane, Vector3 } from 'three';
import { herbColumn } from '../groceries/layout.js';
import { room } from './plan.js';

// A panel blocks a batch only if the whole batch lies behind the panel
// and inside all four planes through its edges and the current eye.
const margin = .002;
const direction = new Vector3(), inverse = new Matrix4();

export class Panel {
  constructor(node, points, radius = 0) {
    this.node = node;
    this.local = points.map(p => new Vector3(...p));
    this.corners = points.map(() => new Vector3());
    this.planes = points.map(() => new Plane());
    this.planes.push(new Plane());
    this.radius = radius;
  }
  update(eye, frustum) {
    const { node, local, corners, planes } = this;
    for (let n = node; n; n = n.parent) if (!n.visible) return false;
    if (this.radius) {
      // A camera-facing diameter inside the 24-sided solid column.
      direction.copy(eye).applyMatrix4(inverse.copy(node.matrixWorld).invert());
      const { x, z } = direction;
      if (Math.hypot(x, z) < this.radius + .08) return false;
      direction.set(z, 0, -x).setLength(this.radius);
      for (let i = 0; i < 4; i++) {
        const sign = i < 2 ? 1 : -1;
        local[i].x = sign * direction.x;
        local[i].z = sign * direction.z;
      }
    }
    for (let i = 0; i < 4; i++) {
      corners[i].copy(local[i]).applyMatrix4(node.matrixWorld);
      if (frustum.planes[5].distanceToPoint(corners[i]) <= this.radius + .08) return false;
    }
    for (const plane of frustum.planes) {
      if (plane.distanceToPoint(corners[0]) < 0 && plane.distanceToPoint(corners[1]) < 0 &&
          plane.distanceToPoint(corners[2]) < 0 && plane.distanceToPoint(corners[3]) < 0) return false;
    }
    const [a, b, c] = corners;
    const back = planes[4].setFromCoplanarPoints(a, b, c);
    if (back.distanceToPoint(eye) > 0) back.negate();
    if (back.distanceToPoint(eye) >= -.06) return false;
    for (let i = 0; i < 4; i++) {
      const plane = planes[i].setFromCoplanarPoints(eye, corners[i], corners[(i + 1) % 4]);
      if (plane.distanceToPoint(corners[(i + 2) % 4]) < 0) plane.negate();
    }
    return true;
  }

  covers({ min, max }) {
    for (let i = 0; i < 5; i++) {
      const plane = this.planes[i], n = plane.normal;
      const nearest = n.x * (n.x < 0 ? max.x : min.x) + n.y * (n.y < 0 ? max.y : min.y)
        + n.z * (n.z < 0 ? max.z : min.z) + plane.constant;
      if (!(nearest > margin)) return false;
    }
    return true;
  }
}

export function roomVisibility({ corner, fixtures }, batches) {
  const panels = [], blockers = [];
  const columns = new Set([...room.pillars.map(([id]) => id), herbColumn.id]);
  for (const { node, id, height, radius } of fixtures) {
    if (!columns.has(id)) continue;
    panels.push(new Panel(node, [[0, 0, 0], [0, height, 0], [0, height, 0], [0, 0, 0]], (radius - .004) * .99));
  }
  const frustum = new Frustum(), projection = new Matrix4(), eye = new Vector3();
  let active = false, combine = false;
  const originals = new Map();
  function test(mesh, original) {
    const box = new Box3(), matrix = new Matrix4();
    const collect = batches.collect.get(mesh);
    let version = -1, count = 0;
    return function intersectsFrustum(view) {
      if (!original.call(this, view)) return false;
      // Three invokes the same hook for the directional shadow camera.
      // Never drop an off-camera caster or replace it with a visible batch.
      if (!active || !view.planes[5].equals(frustum.planes[5])) return true;
      if (version !== this.instanceMatrix.version || count !== this.count) {
        this.computeBoundingBox();
        version = this.instanceMatrix.version;
        count = this.count;
        box.makeEmpty();
      }
      if (!this.boundingBox || this.boundingBox.isEmpty()) return true;
      if (box.isEmpty() || !matrix.equals(this.matrixWorld)) {
        matrix.copy(this.matrixWorld);
        box.copy(this.boundingBox).applyMatrix4(matrix).expandByScalar(.0001);
      }
      if (!view.intersectsBox(box)) return false;
      for (const panel of blockers) if (panel.covers(box)) return false;
      return !(combine && collect && collect());
    };
  }
  corner.traverse(node => {
    for (const points of node.userData.opaquePanels ?? []) panels.push(new Panel(node, points));
    if (!node.isInstancedMesh || !node.frustumCulled) return;
    originals.set(node, node.intersectsFrustum);
    node.intersectsFrustum = test(node, node.intersectsFrustum);
  });

  return {
    begin(camera, overrideMaterial) {
      active = camera.isPerspectiveCamera && !camera.isArrayCamera && !camera.reversedDepth;
      if (!active) return;
      combine = !overrideMaterial;
      if (combine) batches.begin();
      eye.setFromMatrixPosition(camera.matrixWorld);
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      blockers.length = 0;
      for (const panel of panels) if (panel.update(eye, frustum)) blockers.push(panel);
    },
    end() {
      active = false;
      batches.end();
    },
    dispose() {
      for (const [mesh, original] of originals) mesh.intersectsFrustum = original;
    },
  };
}
