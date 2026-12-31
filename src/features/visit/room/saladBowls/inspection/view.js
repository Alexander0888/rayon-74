import * as T from 'three';

const { clamp, lerp, smoothstep: s, smootherstep: e } = T.MathUtils;
const pi = Math.PI;
export function portraitView() {
  return { yaw: 0, elevation: 0.885, zoom: 1, x: 0, y: 0 };
}
export const shortest = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function mixView(a, b, t) {
  return {
    yaw: a.yaw + t * shortest(a.yaw, b.yaw),
    elevation: lerp(a.elevation, b.elevation, t),
    zoom: Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), t)),
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
  };
}
export function framed(view) {
  return (
    view.elevation > 0.52 &&
    view.elevation < 1.36 &&
    view.zoom >= 0.88 &&
    view.zoom <= 1.09 &&
    Math.hypot(view.x, view.y) < 0.068
  );
}
export function rotateView(view, dx, dy) {
  const precision = 1 / Math.max(1, view.zoom * 0.65);
  view.yaw -= dx * precision;
  view.elevation = clamp(view.elevation + dy * precision, -pi * 0.5 + 0.002, pi * 0.5 - 0.002);
}
export function magnify(view, factor, x = 0, y = 0) {
  const next = clamp(view.zoom * factor, 0.76, 12),
    ratio = next / view.zoom;
  view.x = ratio * view.x + (1 - ratio) * x;
  view.y = ratio * view.y + (1 - ratio) * y;
  view.zoom = next;
}
export function clampPan(view, aspect) {
  const extent = Math.max(0, view.zoom - 1) * 0.864;
  view.x = clamp(view.x, -extent * Math.min(1, 1 / aspect), extent * Math.min(1, 1 / aspect));
  view.y = clamp(view.y, -extent * Math.min(1, aspect), extent * Math.min(1, aspect));
  return view;
}

// The vertical segment clears the highest obstacle before the transverse
// component starts. The camera tracks the bowl after they have separated.
export function placement(source, progress, track = false) {
  const { lift, forward } = source.clearance;
  const t = track && progress > 0.33 ? 0.33 + 0.067 * Math.tanh((progress - 0.33) / 0.067) : progress;
  if (source.clearance.place) return source.clearance.place(source.world, t);
  const h = lift * e(t, 0, 0.55);
  const z = forward * e(t, 0.52, 1);
  return source.world.clone().multiply(new T.Matrix4().makeTranslation(0, h, z));
}

export function frameCamera(camera, shelfCamera, source, progress, view, scale = 1) {
  const { size } = source.template;
  const center = new T.Vector3(0, size.height * 0.563, 0);
  const start = placement(source, progress, true).invert().multiply(shelfCamera.matrixWorld);
  const startRotation = new T.Quaternion().setFromRotationMatrix(start);
  const initial = center.clone().applyMatrix4(start.clone().invert());
  const distance = size.diameter * 2.34;
  const hero = new T.Quaternion().setFromEuler(new T.Euler(-view.elevation, view.yaw, 0, 'YXZ'));
  const tracking = e(progress, 0.328, 1);
  const anchor = initial.lerp(new T.Vector3(0, 0, -distance), tracking);
  const fov = shelfCamera.fov,
    aspect = shelfCamera.aspect / scale;
  const fit = (2 * Math.tan((fov * pi) / 360) * distance * Math.min(1, aspect) * 0.821) / size.diameter;
  camera.quaternion.slerpQuaternions(startRotation, hero, tracking);
  camera.position.copy(center).sub(anchor.applyQuaternion(camera.quaternion));
  camera.aspect = aspect;
  camera.fov = fov;
  camera.zoom = lerp(shelfCamera.zoom, fit * view.zoom, tracking);
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] -= view.x * tracking;
  camera.projectionMatrix.elements[9] -= view.y * tracking;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
  return distance;
}
