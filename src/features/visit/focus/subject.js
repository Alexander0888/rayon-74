import * as THREE from 'three';
import { releaseCopyNode } from '../sceneCopies.js';

const { lerp, smoothstep, smootherstep } = THREE.MathUtils;

// Preserve instance colours, matrices, crateTile, custom shaders and shared
// textures. Only the instance buffers and transforms belong to this copy.
export function copySubject(source, release) {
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
    model, dispose: () => releaseCopyNode(model, release),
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
  const grounded = target.profile?.grounded;
  const macro = Boolean(target.profile?.maxZoom);
  const asset = target.createSubject?.({ source, camera, signal, redraw }) ?? copySubject(source);
  const { model } = asset;
  const pivot = new THREE.Group();
  const home = new THREE.Vector3(), rotation = new THREE.Quaternion();
  const placement = asset.basis ? source.matrixWorld.clone().multiply(asset.basis) : source.matrixWorld;
  placement.decompose(home, rotation, model.scale);
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  const points = asset.outline ?? silhouette(model);
  const bounds = new THREE.Box3().setFromPoints(points);
  const center = asset.center ?? bounds.getCenter(new THREE.Vector3());
  const span = asset.span ?? bounds.getSize(new THREE.Vector3()).length();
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
  const up = new THREE.Vector3(0, 1, 0).transformDirection(source.matrixWorld).transformDirection(camera.matrixWorldInverse);
  const angle = [...target.angle];
  if (grounded) {
    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation);
    // Choose the nearer of the two front three-quarter views. A rear
    // approach never has to unwind almost a full turn.
    angle[1] = Math.abs(angle[1]) * (facing.x > .1 ? 1 : -1);
  }
  const hero = new THREE.Quaternion().setFromEuler(new THREE.Euler(...angle));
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
  const screen = new THREE.Quaternion(), axisZ = new THREE.Vector3(0, 0, 1);
  let roll = 0, initial = frame(hero);
  let last = hero.clone(), box = initial;

  let changed = true;
  function place({ width, height, inset, progress, orientation, zoom, bob, settings, reduced, phase, dt, action,
    paused, pan, top = 0, bottom = 0 }) {
    const flight = asset.flight?.(progress);
    const t = flight?.approach ?? smootherstep(progress, grounded ? .255 : .085, 1);
    const lift = reduced ? 0 : flight ? flight.lift : grounded ? .138 * smootherstep(progress, .112, .465)
      : Math.min(.16, span * .25) * smootherstep(progress, .04, .47);
    const origin = pt.copy(home).addScaledVector(up, lift);
    const startDepth = Math.max(view.near * 2, -origin.z);
    const focal = height / (2 * Math.tan(camera.fov * Math.PI / 360));
    const startRatio = focal * camera.zoom / startDepth;
    const startX = origin.x * startRatio, startY = origin.y * startRatio;
    const availableW = Math.max(1, width - inset.left);
    const lower = macro ? Math.max(inset.bottom, bottom) : inset.bottom;
    const upper = macro ? top : 0;
    const availableH = Math.max(1, height - lower - upper);
    if (asset.roll) {
      const next = asset.roll(width / height);
      if (roll !== next) {
        roll = next;
        screen.setFromAxisAngle(axisZ, roll);
        box = initial = frame(pose.multiplyQuaternions(screen, hero));
      }
    }
    if (!asset.fixedFrame && !(action?.cart && action.amount === 1) && !last.equals(orientation)) {
      box = frame(orientation);
      last.copy(orientation);
    }
    const cart = action?.cart;
    const amount = cart ? action.amount : 0;
    const fit = Math.min(availableW / initial.w, availableH / initial.h) * settings.size;
    const limit = Math.min(.92 * availableW / box.w, .91 * availableH / (box.h + 2 * settings.amplitude));
    let endRatio = macro ? Math.min(limit, fit) * zoom : Math.min(limit, fit * zoom), depth = lerp(startDepth, distance, t);
    let offsetX = box.x, offsetY = box.y, shiftY = (lower - upper) / 2;
    if (action?.fruit) {
      const { amount,fit:bounds } = action;
      endRatio = 1 / lerp(1/endRatio,1/(bounds.unit*zoom),amount);
      depth = bounds.distance;
      offsetX = lerp(offsetX,bounds.x,amount);
      offsetY = lerp(offsetY,bounds.y,amount);
    }
    if (cart && amount > 0) {
      const bounds = action.fit;
      const target = Math.min(availableW / bounds.w, availableH / bounds.h) * Math.min(.908, settings.size*1.042);
      endRatio = 1 / lerp(1/endRatio, 1/(target*zoom), amount);
      depth = lerp(depth, bounds.distance, amount);
      offsetX = lerp(offsetX,bounds.x,amount);
      offsetY = lerp(offsetY,bounds.y,amount);
    }
    let shiftX = inset.left / 2;
    if (macro && pan && zoom > 1) {
      const bounds = cart || action?.fruit ? action.fit : box;
      const limitX = Math.max(0, (bounds.w * endRatio - availableW * .28) / 2);
      const limitY = Math.max(0, (bounds.h * endRatio - availableH * .28) / 2);
      if (cart && action.anchor) {
        const {dial,point,pan: startPan,follow} = action.anchor;
        pt.copy(point).applyQuaternion(orientation);
        const k = depth / (depth - pt.z);
        pan.set(
          (dial.start.x - width/2 - shiftX - (pt.x*k - offsetX)*endRatio) * 2/width,
          (height/2 - dial.start.y - shiftY - ((pt.y+bob/zoom)*k - offsetY)*endRatio) * 2/height,
        ).lerp(startPan,1 - smoothstep(zoom,1.12,2.4)).clampScalar(1-zoom,zoom-1);
        follow(pan);
      }
      shiftX += THREE.MathUtils.clamp(pan.x * width * .5, -limitX, limitX);
      shiftY += THREE.MathUtils.clamp(pan.y * height * .5, -limitY, limitY);
    }
    if (action && !cart && !action.fruit) {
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
    const settle = reduced || grounded || flight ? 0 : arc * smootherstep(progress, .035, .46) * (1 - t) * .13 * availableH;
    const x = startX * (1 - t), y = startY * (1 - t) + settle;
    pivot.position.set(x / ratio, y / ratio, -depth).applyMatrix4(camera.matrixWorld);
    // Undo the user's rotation relative to the hero pose. A single slerp
    // towards a moving endpoint can flip paths when crossing 180 degrees.
    pose.slerpQuaternions(rotation, hero, flight?.turn ?? (grounded
      ? smootherstep(progress, .256, .977) : smoothstep(progress, .14, .98)));
    pose.premultiply(inverse).premultiply(orientation);
    if (roll) pose.premultiply(screen.setFromAxisAngle(axisZ, roll * t));
    pivot.quaternion.multiplyQuaternions(camera.quaternion, pose);
    // Move only the inspection camera for idle levitation. The subject
    // and its lights then keep exactly the same relative shadow map.
    // Keep the idle travel small in screen space when studying a screw.
    view.position.copy(camera.position).addScaledVector(vertical, -t * bob / (macro ? Math.max(1, zoom) : 1));
    view.fov = camera.fov;
    view.far = camera.far;
    view.zoom = depth * ratio / focal;
    // An off-axis projection keeps the same perspective if the panel
    // moves the composition to the side or above its controls.
    view.setViewOffset(width, height, (offsetX * endRatio - shiftX) * t,
      (shiftY - offsetY * endRatio) * t, width, height);
    asset.detail?.(progress > (asset.blend?.[0] ?? (grounded ? .18 : .29)));
    changed = asset.update?.({ progress, phase, model, dt, reduced, paused, action, pose, settings, zoom });
    return changed;
  }

  return {
    model, pivot, view, span, distance, hero, angle, shelfWidth, place, frame,
    detail: asset.detail, assembly: asset.assembly, wheelSpeed: asset.wheelSpeed,
    prepare: asset.prepare, cancelPreparation: asset.cancelPreparation,
    capture: asset.capture, blend: asset.blend, direct: asset.direct,
    get fruitModel() { return asset.fruitModel; },
    get shadowChanged() { return asset.shadowChanged; },
    get roll() { return roll; },
    get animated() { return Boolean(asset.update) && changed; },
    dispose: () => asset.dispose?.(),
  };
}
