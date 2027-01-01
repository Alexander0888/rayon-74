import { Vector3, Quaternion, Euler, MathUtils, Matrix4 } from 'three';
import { aboutY } from './inventory.js';
import { shortest } from '../view.js';
const { smoothstep: s, smootherstep: e, lerp, clamp } = MathUtils;
const { min, max, PI, log, exp } = Math;
export const logLerp = (a, b, t) => exp(lerp(log(a), log(b), t));
export const clean = () => ({ yaw: 0, elevation: 0, zoom: 1, x: 0, y: 0 });
const samples = 48;
const eye = new Vector3(),
  v = new Vector3(),
  q = new Quaternion(),
  basis = new Matrix4(),
  mm = new Matrix4();
const orient = (camera, yaw, pitch) => camera.setFromEuler(new Euler(-pitch, yaw, 0, 'YXZ'));

function heading(t, data, frame, from) {
  const scan = e(t, 0, 0.88);
  return {
    yaw: from.yaw + shortest(from.yaw, data.angle) * scan,
    pitch: lerp(from.elevation, frame.pitch, s(t, 0.03, 0.939)),
  };
}

// Preframe a continuous shot once per layout. Sample the real contours
// throughout the lift. Padding and temporal filtering keep minor leaf
// movements from changing focus or pulsing the zoom.
const rim = [];
for (const [r, h] of [
  [93, 48],
  [81, 0],
])
  for (let i = 0; i < 64; i++)
    rim.push(new Vector3(r * Math.cos((i * PI) / 32), h, r * Math.sin((i * PI) / 32)).multiplyScalar(0.001));
function track(source, motion, origin) {
  const { data, layout: f } = motion;
  const { size } = source.template;
  const aspect = f.aspect,
    spin = aboutY(data.angle),
    pivot = f.focus.clone().applyQuaternion(spin).multiplyScalar(0.001);
  const from = new Vector3(0, size.height * 0.563, 0);
  const poses = [],
    silhouette = [];
  for (let k = 0; k <= samples; k++) {
    const t = k / samples;
    motion.seek(t, 0, 0);
    const { yaw, pitch } = heading(t, data, f, origin);
    const distance = logLerp(size.diameter * 2.34, f.distance * 0.001, s(t, 0.0, 0.94));
    const center = from.clone().lerp(pivot, s(t, 0.018, 0.768));
    orient(q, yaw, pitch).invert();
    basis.makeRotationFromQuaternion(q);
    basis.setPosition(eye.copy(center).negate().applyQuaternion(q));
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    function include(v) {
      const magnify = distance / (distance - v.z);
      x0 = min(x0, v.x * magnify);
      x1 = max(x1, v.x * magnify);
      y0 = min(y0, v.y * magnify);
      y1 = max(y1, v.y * magnify);
    }
    for (const a of rim) {
      include(v.copy(a).applyMatrix4(basis));
      if (k === samples) silhouette.push(a.x, a.y, a.z);
    }
    for (const p of data.all) {
      if (p.fold) continue;
      mm.multiplyMatrices(basis, p.mesh.matrixWorld);
      const position = p.mesh.geometry.attributes.position,
        step = max(1, Math.floor(position.count / (p.id === undefined ? 43 : 225)));
      for (let j = 0; j < position.count; j += step) {
        include(v.fromBufferAttribute(position, j).applyMatrix4(mm));
        if (k === samples) {
          v.fromBufferAttribute(position, j).applyMatrix4(p.mesh.matrixWorld);
          silhouette.push(v.x, v.y, v.z);
        }
      }
    }
    const bottom = 0.0037,
      top = 0.0058;
    const span = max((x1 - x0 + 0.013) / aspect, y1 - y0 + top + bottom);
    const height = span * (1.056 - 0.025 * f.narrow + 0.03 * (1 - s(t, 0.64, 0.997)));
    const midX = (x0 + x1) * 0.5,
      midY = (y0 + y1 + top - bottom) * 0.5;
    poses.push({ height, midX, midY, x0, x1, y0, y1 });
  }
  // Smooth the extremal support curves rather than interpolating bounds
  // inside a display frame. The guide never reads back the rendered depth.
  for (let pass = 0; pass < 5; pass++) {
    const source = poses.map((p) => ({ ...p }));
    for (let i = 0; i < poses.length; i++)
      for (const key of ['height', 'midX', 'midY']) {
        const a = source[max(0, i - 1)],
          c = source[min(samples, i + 1)];
        poses[i][key] = 0.53 * source[i][key] + 0.235 * (a[key] + c[key]);
      }
  }
  // Build a smooth upper envelope of the margin lost to temporal
  // filtering, e.g. when the back corner of a cut crosses the crest.
  const correction = poses.map((p) => {
    const x = max(p.x1 - p.midX, p.midX - p.x0) / aspect;
    const y = max(p.y1 - p.midY, p.midY - p.y0);
    return max(0, (2 * max(x, y)) / (0.924 + 0.022 * f.narrow) - p.height);
  });
  for (let i = 0; i <= samples; i++) {
    let need = 0;
    for (let j = max(0, i - 7); j <= min(samples, i + 7); j++)
      need = max(need, correction[j] * (1 - s(Math.abs(i - j), 0, 7)));
    poses[i].height += need;
  }
  f.silhouette = Float32Array.from(silhouette);
  return poses;
}
function guideAt(track, k, key) {
  const i = min(samples - 1, Math.floor(k)),
    f = k - i,
    h = f * f,
    g = h * f;
  return (
    track[max(0, i - 1)][key] * (-0.5 * f + h - 0.5 * g) +
    track[i][key] * (1 - 2.5 * h + 1.5 * g) +
    track[i + 1][key] * (0.5 * f + 2 * h - 1.5 * g) +
    track[min(samples, i + 2)][key] * (-0.5 * h + 0.5 * g)
  );
}

export function lensGuide(source, motion, origin) {
  const layout = motion.layout;
  if (!layout.track || layout.yaw !== origin.yaw || layout.el !== origin.elevation) {
    layout.track = track(source, motion, origin);
    layout.yaw = origin.yaw;
    layout.el = origin.elevation;
  }
  return layout.track;
}
export function field(source, motion, t, from) {
  const { layout: f, data } = motion,
    aspect = f.aspect,
    { size } = source.template;
  const { yaw, pitch } = heading(t, data, f, from);
  const b = s(t, 0, 0.153);
  const span0 = size.diameter / (0.821 * from.zoom * min(1, aspect));
  const distance = logLerp(size.diameter * 2.34, f.distance * 0.001, s(t, 0, 0.94));
  const mid = f.focus.clone().applyQuaternion(aboutY(data.angle)).multiplyScalar(0.001);
  const pivot = new Vector3(0, size.height * 0.563, 0).lerp(mid, s(t, 0.018, 0.768));
  const height = logLerp(span0, guideAt(f.track, t * samples, 'height'), b);
  const offsetX = lerp(from.x, (-2 * guideAt(f.track, t * samples, 'midX')) / (height * aspect), b);
  const offsetY = lerp(from.y, (-2 * guideAt(f.track, t * samples, 'midY')) / height, b);
  return { pivot, yaw, pitch, distance, height, offsetX, offsetY };
}
// Keep the empty bowl and the nearest leaves in frame on a steep orbit.
// Fit to the settled surface, never the hovering one. Manual zoom and
// pan apply after this correction and keep their full useful ranges.
export function fitOrbit(f, layout, view, t) {
  const amount = s(t, 0.638, 1) * s(Math.hypot(view.yaw, view.elevation), 0.012, 0.24);
  if (!amount) return f;
  const { aspect, silhouette } = layout;
  const inverse = orient(q, f.yaw + view.yaw, clamp(f.pitch + view.elevation, -1.569, 1.569)).invert();
  let left = Infinity,
    top = -Infinity,
    right = -Infinity,
    bottom = Infinity;
  for (let i = 0; i < silhouette.length; i += 3) {
    v.fromArray(silhouette, i).sub(f.pivot).applyQuaternion(inverse);
    const ratio = f.distance / (f.distance - v.z);
    left = min(left, v.x * ratio);
    right = max(right, v.x * ratio);
    bottom = min(bottom, v.y * ratio);
    top = max(top, v.y * ratio);
  }
  const height = lerp(
    f.height,
    max(f.height, ((right - left + 0.015) * 1.055) / aspect, (top - bottom + 0.014) * 1.055),
    amount,
  );
  f.offsetX = lerp(f.offsetX, -(left + right) / (aspect * height), amount);
  f.offsetY = lerp(f.offsetY, -(top + bottom) / height, amount);
  f.height = height;
  return f;
}
export function useLens(camera, f, view) {
  orient(camera.quaternion, view.yaw + f.yaw, clamp(view.elevation + f.pitch, -1.569, 1.569));
  camera.position.set(0, 0, f.distance).applyQuaternion(camera.quaternion).add(f.pivot);
  camera.zoom = (2 * f.distance * Math.tan((camera.fov * PI) / 360) * view.zoom) / f.height;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] -= view.x + f.offsetX * view.zoom;
  camera.projectionMatrix.elements[9] -= view.y + f.offsetY * view.zoom;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
  return f.distance;
}
export function flyCamera(camera, source, motion, t, origin, offset = clean()) {
  return useLens(camera, fitOrbit(field(source, motion, t, origin), motion.layout, offset, t), offset);
}
