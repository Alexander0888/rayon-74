import * as THREE from 'three';
import { envelope, layoutFor, specialIndex } from './orbits.js';

const { clamp, smoothstep } = THREE.MathUtils;

export function galaxyProjection({ hero, pivot, view }) {
  const inverse = hero.clone().invert();
  const vertex = new THREE.Vector3(), relative = new THREE.Quaternion();
  const last = new THREE.Quaternion();
  const screen = new THREE.Matrix4(), camera = new THREE.Matrix4();
  const direction = new THREE.Vector3(), unturn = new THREE.Quaternion();
  let layout, aspect, paths, fit, width, height, point = null;

  function prepare({ width: w, height: h, inset, top, bottom, zoom = 1 }, orientation, collecting = false) {
    width = w;
    height = h;
    const ratio = (w - inset.left) / Math.max(1, h - top - bottom);
    // Assembly starts at the actual positions, not a newly laid out
    // disc. Fit the captured paths to the new viewport until it ends.
    if (!layout || (!collecting && aspect !== ratio)) {
      aspect = ratio;
      layout = layoutFor(aspect);
      paths = envelope(layout);
      fit = null;
    }
    relative.multiplyQuaternions(orientation, inverse);
    // A dolly-in gives the near fruit more presence even at the fit limit.
    const distance = layout.distance - .76 * Math.max(zoom - 1, 0);
    if (!fit || fit.distance !== distance || !last.equals(relative)) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const { p, radius } of paths) {
        vertex.copy(p).applyQuaternion(relative);
        const k = distance / (distance - vertex.z);
        const x = vertex.x * k, y = vertex.y * k;
        const pad = radius * k * (1.06 + .5 * (x * x + y * y) / (distance * distance));
        x0 = Math.min(x0, x - pad);
        x1 = Math.max(x1, x + pad);
        y0 = Math.min(y0, y - pad);
        y1 = Math.max(y1, y + pad);
      }
      fit = { w: x1 - x0, h: y1 - y0, x: .5 * (x0 + x1), y: .5 * (y0 + y1), distance };
      last.copy(relative);
    }
    return layout;
  }

  function repel(fruit, dt, orbit = false) {
    let front = -Infinity;
    if (point) {
      // Use the previous *visible* pose and lens, including manual rotation,
      // zoom and any off-axis framing for the developer panel.
      camera.multiplyMatrices(view.matrixWorldInverse, pivot.matrixWorld);
      camera.multiply(screen.makeRotationFromQuaternion(inverse));
      unturn.setFromRotationMatrix(camera).invert();
      for (const f of fruit) {
        vertex.copy(f.position).applyMatrix4(camera);
        f.z = vertex.z;
        const radius = clamp(.078 * height * view.projectionMatrix.elements[5] / -f.z, 28, 115);
        vertex.applyMatrix4(view.projectionMatrix);
        f.dx = (vertex.x - point.x) * width * .5 / radius;
        f.dy = (vertex.y - point.y) * height * .5 / radius;
        f.distance = Math.hypot(f.dx, f.dy);
        if (f.distance < .88) front = Math.max(front, f.z);
      }
    }
    for (const f of fruit) {
      direction.set(0, 0, 0);
      if (point && f.distance < 1 && f.z > front - .235 && Number.isFinite(front)) {
        // Leave room for the tip of the leaf while aiming. Neighbours
        // keep their usual displacement, including in front of the leaf.
        const response = orbit && f.index === specialIndex ? smoothstep(f.distance, .63, .86) : 1;
        const strength = response * (1 - smoothstep(f.distance, .09, 1)) * smoothstep(f.z - front, -.235, -.018);
        direction.set(f.dx + .047 * Math.sin(f.wave), f.dy + .066, .08)
          .setLength(strength * .076).applyQuaternion(unturn);
      }
      f.offset.lerp(direction, 1 - Math.exp(-dt * (point ? 8.2 : 5.7)));
      f.position.add(f.offset);
    }
  }
  return { prepare, get fit() { return fit; }, repel, hover(p) { point = p; } };
}
