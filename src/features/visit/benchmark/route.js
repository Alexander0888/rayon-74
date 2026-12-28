import route from './route.json' with { type: 'json' };

export const { stages, durationSeconds: duration, version: routeVersion } = route;
export const stageById = Object.fromEntries(stages.map(stage => [stage.id, stage]));
export const normalDuration = stageById.stress.start;
export const routeRevision = 1;
export const stressRevision = 1;

const keys = [...stages.flatMap(stage => stage.keys), route.endKey];
const radians = Math.PI / 180;

// Monotone Hermite segments avoid overshooting the aisle corners. Headings
// are unwrapped, so a pass through north never adds a whole turn.
const slopes = keys.map((p, i) => p.map((_, k) => {
  if (!i || i === keys.length - 1) return 0;
  const a = keys[i - 1], b = keys[i + 1];
  const u = (p[k] - a[k]) / (p[0] - a[0]);
  const v = (b[k] - p[k]) / (b[0] - p[0]);
  return u * v > 0 ? 2 * u * v / (u + v) : 0;
}));

export function stageAt(t) {
  return stages.find(s => t < s.end) ?? stages.at(-1);
}

export function phaseAt(stage, t) {
  return stage.phases?.findLast(phase => phase.start <= t);
}

export function shotAt(t, out = []) {
  const time = Math.min(duration, Math.max(0, t));
  let i = 0, end = keys.length - 1;
  while (end - i > 1) {
    const mid = (i + end) >> 1;
    if (time >= keys[mid][0]) i = mid;
    else end = mid;
  }
  const a = keys[i], b = keys[end], dt = b[0] - a[0], u = (time - a[0]) / dt;
  for (let k = 1; k <= 6; k++) {
    out[k - 1] = a[k] + (b[k] - a[k]) * u * u * (3 - 2 * u) +
      dt * u * (1 - u) * ((1 - u) * slopes[i][k] - u * slopes[end][k]);
  }
  return out;
}

const sample = [];
export function placeCamera(camera, t) {
  const [x, y, z, azimuth, down, fov] = shotAt(t, sample);
  const heading = azimuth * radians, pitch = down * radians;
  camera.position.set(x, y, z);
  camera.lookAt(x + Math.cos(heading) * Math.cos(pitch), y - Math.sin(pitch), z + Math.sin(heading) * Math.cos(pitch));
  camera.fov = Math.min(115, 2 * Math.atan(Math.tan(fov * radians / 2) / Math.min(1, camera.aspect)) / radians);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function clockText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
}
