import * as THREE from 'three';
import { releaseCopyNode } from '../sceneCopies.js';

const { lerp, smoothstep, smootherstep } = THREE.MathUtils;

// Preserve instance colours, matrices, crateTile, custom shaders and shared
// textures. Only the instance buffers and transforms belong to this copy.
export function copySubject(source) {
  const model = source.clone();
  const levels = [];
  model.traverse((node) => {
    if (!node.isLOD) return;
    node.autoUpdate = false;
    const start = node.levels.find(({ object }) => object.visible)?.object;
    if (start && start !== node.levels[0].object) levels.push([start, node.levels[0].object]);
    node.levels.forEach(({ object }, i) => { object.visible = i === 0; });
  });
  return {
    model, dispose: () => releaseCopyNode(model),
    detail(near) {
      for (const [atRest, close] of levels) {
        atRest.visible = !near;
        close.visible = near;
      }
    },
  };
}

// Keep the corners of each instance, not the empty space in a single
// bounding box around the fruit and the high, off-centre price clip.
function silhouette(model) {
  model.updateMatrixWorld(true);
  const points = [], m = new THREE.Matrix4();
  model.traverseVisible((mesh) => {
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i, m);
        m.premultiply(mesh.matrixWorld);
      } else m.copy(mesh.matrixWorld);
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        points.push(new THREE.Vector3(x, y, z).applyMatrix4(m));
      }
    }
  });
  return points;
}

export function createSubject(target, camera, signal, redraw) {
  const { source } = target;
  const asset = target.createSubject?.({ source, signal, redraw }) ?? copySubject(source);
  const { model } = asset;
  const pivot = new THREE.Group();
  const home = new THREE.Vector3(), rotation = new THREE.Quaternion();
  source.matrixWorld.decompose(home, rotation, model.scale);
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  const points = silhouette(model);
  const bounds = new THREE.Box3().setFromPoints(points);
  const center = bounds.getCenter(new THREE.Vector3());
  const span = bounds.getSize(new THREE.Vector3()).length();
  const distance = 1.65 * span;
  model.position.copy(center).negate();
  for (const point of points) point.sub(center);
  pivot.add(model);
  home.add(center.applyQuaternion(rotation)).applyMatrix4(camera.matrixWorldInverse);
  rotation.premultiply(camera.quaternion.clone().invert());
  // Minimum horizontal half-frustum needed to see the original shelf.
  // A portrait resize must not send the returning object off the side.
  const corner = new THREE.Vector3();
  let shelfWidth = 0;
  for (const p of points) {
    corner.copy(p).applyQuaternion(rotation).add(home);
    shelfWidth = Math.max(shelfWidth, Math.abs(corner.x) / Math.max(camera.near, -corner.z));
  }
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);
  const hero = new THREE.Quaternion().setFromEuler(new THREE.Euler(...target.angle));
  const inverse = hero.clone().invert();
  const pose = new THREE.Quaternion(), pt = new THREE.Vector3();
  const view = camera.clone();
  const vertical = new THREE.Vector3(0, 1, 0).applyQuaternion(view.quaternion);

  function frame(q) {
    let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
    for (const p of points) {
      pt.copy(p).applyQuaternion(q);
      const k = distance / (distance - pt.z);
      left = Math.min(left, pt.x * k);
      right = Math.max(right, pt.x * k);
      bottom = Math.min(bottom, pt.y * k);
      top = Math.max(top, pt.y * k);
    }
    return { w: right - left, h: top - bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
  }
  const initial = frame(hero);
  let last = hero.clone(), box = initial;

  function place({ width, height, inset, progress, orientation, zoom, bob, settings, reduced, phase, dt, action }) {
    const t = smootherstep(progress, .085, 1);
    const lift = reduced ? 0 : Math.min(.16, span * .25) * smootherstep(progress, .04, .47);
    const origin = pt.copy(home).addScaledVector(up, lift);
    const startDepth = Math.max(view.near * 2, -origin.z);
    const focal = height / (2 * Math.tan(camera.fov * Math.PI / 360));
    const startRatio = focal * camera.zoom / startDepth;
    const startX = origin.x * startRatio, startY = origin.y * startRatio;
    const availableW = Math.max(1, width - inset.left), availableH = Math.max(1, height - inset.bottom);
    if (!last.equals(orientation)) {
      box = frame(orientation);
      last.copy(orientation);
    }
    const fit = Math.min(availableW / initial.w, availableH / initial.h) * settings.size;
    const limit = Math.min(.92 * availableW / box.w, .91 * availableH / (box.h + 2 * settings.amplitude));
    let endRatio = Math.min(limit, fit * zoom), depth = lerp(startDepth, distance, t);
    let offsetX = box.x, offsetY = box.y, shiftY = inset.bottom / 2;
    if (action) {
      const { amount, fit: bounds } = action;
      const freeHeight = Math.max(1, height - action.top - action.bottom);
      const target = Math.min(availableW / bounds.w, freeHeight / bounds.h) *
        Math.min(.956, settings.size * 1.327 * zoom);
      shiftY = lerp(shiftY, (action.bottom - action.top) / 2, amount);
      endRatio = 1 / lerp(1 / endRatio, 1 / target, amount);
      depth = lerp(depth, bounds.distance, amount);
      offsetX = lerp(offsetX, bounds.x, amount);
      offsetY = lerp(offsetY, bounds.y, amount);
    }
    // Interpolate apparent size and perspective separately. A portrait
    // phone's very wide tour lens should not stretch the nearest apples.
    const ratio = lerp(startRatio, endRatio, t);
    // Lead with the vertical motion to clear the rail before travelling
    // sideways. Reduce the arc when the source is already high in frame.
    const arc = Math.max(0, Math.min(1, 1 - 3 * startY / height));
    const settle = reduced ? 0 : arc * smootherstep(progress, .035, .46) * (1 - t) * .13 * availableH;
    const x = startX * (1 - t), y = startY * (1 - t) + settle;
    pivot.position.set(x / ratio, y / ratio, -depth).applyMatrix4(camera.matrixWorld);
    // Undo the user's rotation relative to the hero pose. A single slerp
    // towards a moving endpoint can flip paths when crossing 180 degrees.
    pose.slerpQuaternions(rotation, hero, smoothstep(progress, .14, .98));
    pose.premultiply(inverse).premultiply(orientation);
    pivot.quaternion.multiplyQuaternions(camera.quaternion, pose);
    // Move only the inspection camera for idle levitation. The subject
    // and its lights then keep exactly the same relative shadow map.
    view.position.copy(camera.position).addScaledVector(vertical, -t * bob);
    view.fov = camera.fov;
    view.far = camera.far;
    view.zoom = depth * ratio / focal;
    // An off-axis projection keeps the same perspective if the panel
    // moves the composition to the side or above its controls.
    view.setViewOffset(width, height, (offsetX * endRatio - inset.left / 2) * t,
      (shiftY - offsetY * endRatio) * t, width, height);
    asset.detail?.(progress > .29);
    return asset.update?.({ progress, phase, model, dt, reduced });
  }

  return { model, pivot, view, span, hero, shelfWidth, place, animated: Boolean(asset.update), dispose: () => asset.dispose?.() };
}
