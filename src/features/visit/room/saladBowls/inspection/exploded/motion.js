import { MathUtils, Vector3, Quaternion, Euler } from 'three';
import { aboutY, deg, inspectFood, restoreFood, variation } from './inventory.js';
import { arrange, leafTargets } from './arrangement.js';
import { glide, release, routes, swell } from './clearance.js';

const { smoothstep: s, smootherstep: e, lerp } = MathUtils;
const { sin, cos, PI, max } = Math;
const unit = new Vector3(1, 1, 1),
  shift = new Vector3(),
  vector = new Vector3(),
  q = new Quaternion();
const wave = new Quaternion(),
  angles = new Euler();
function pose(p, m) {
  const mesh = p.mesh;
  q.copy(m).multiply(p.orientation);
  vector.copy(p.now).applyQuaternion(m).multiplyScalar(0.001);
  shift.copy(p.local).multiplyScalar(p.magnification).applyQuaternion(q);
  vector.sub(shift);
  mesh.matrix.compose(vector, q, unit.setScalar(p.magnification));
  mesh.matrixWorldNeedsUpdate = true;
}
function vibrate(p, clock, amount) {
  const fine = p.family === 'greens';
  const a = clock * (0.78 + 0.28 * variation(p.seed, 12)) + p.offset;
  const b = clock * (0.67 + 0.23 * variation(p.seed, 7)) + p.offset * 1.4;
  const air = amount * (fine ? 2.4 : p.family === 'egg' ? 1.06 : 1.28);
  p.now.x += air * 0.52 * sin(a);
  p.now.y += air * cos(b);
  p.now.z += air * 0.63 * cos(a);
  const bend = deg * amount * (fine ? 2.7 : p.family === 'egg' ? 1.25 : 2.52);
  p.orientation.multiply(wave.setFromEuler(angles.set(bend * sin(b), bend * cos(a), bend * 0.69 * sin(a + 0.7))));
}
function solid(p, t) {
  const u = max(0, (t - release) / (1 - release));
  glide(p, t, p.now);
  const v = e(u, 0, (p.family === 'egg' ? 0.72 : 0.812) + p.delay);
  const twist = (p.family === 'egg' ? 0.07 : 0.19) * sin(PI * v);
  p.orientation.slerpQuaternions(p.rot, p.qGoal, v);
  if (twist) p.orientation.multiply(wave.setFromEuler(angles.set(twist * cos(p.offset), twist * sin(p.offset), 0)));
  p.magnification = swell(p, u);
}
function leaf(p, t) {
  const start = (p.lower ? 0.466 : 0.332) + variation(p.seed, 7) * 0.052;
  const stretch = s(t, start, p.lower ? 0.68 : 0.608);
  const u = e(t, p.lower ? 0.68 : 0.6, 0.97);
  const v = e(t, (p.lower ? 0.68 : 0.574) + variation(p.seed, 11) * 0.044, 0.93 + 0.065 * variation(p.seed, 12));
  const height = (p.lower ? 62 : 71) + 5 * cos(p.offset);
  p.now.copy(p.center);
  p.now.y += height * stretch;
  p.now.lerp(p.goal, v);
  p.orientation.slerpQuaternions(p.rot, p.qGoal, u);
  const bend = 0.096 * sin(PI * v) * cos(p.offset);
  p.orientation.multiply(wave.setFromEuler(angles.set(bend, 0, -0.6 * bend)));
  p.magnification = lerp(1, p.enlarge, e(t, p.lower ? 0.71 : 0.62, 0.986));
}
export function createMotion(detail, quality = true) {
  const data = inspectFood(detail, quality);
  const turn = aboutY(data.angle);
  let layout, aspect;
  function fit(ratio) {
    if (aspect === ratio) return layout;
    aspect = ratio;
    layout = arrange(data, ratio);
    routes(data.solids);
    leafTargets(data, layout);
    return layout;
  }
  function reset() {
    restoreFood(data);
    detail.materials.contact.value = 1;
    detail.model.updateMatrixWorld(true);
  }
  function seek(t, clock = 0, wind = 1) {
    if (t <= 0) return reset();
    detail.materials.contact.value = 1 - s(t, 0.055, 0.36);
    const sway = wind * s(t, 0.885, 1);
    for (const p of data.solids) {
      solid(p, t);
      if (sway) vibrate(p, clock, sway);
      pose(p, turn);
    }
    for (const p of data.leaves) {
      leaf(p, t);
      if (p.flex)
        p.mesh.morphTargetInfluences[0] =
          e(t, 0.581, 0.91) * (0.54 + 0.165 * cos(p.offset) + 0.28 * sway * sin(clock * 1.62 + p.offset));
      if (sway) vibrate(p, clock, sway);
      pose(p, turn);
    }
    for (const p of data.folds) {
      // Draw each small support into its neighbouring leaf, out of view,
      // before the green bed separates. No backing disk travels with it.
      const shrink = e(t, 0.392, 0.586);
      p.mesh.visible = p.visible && shrink < 1;
      p.now.lerpVectors(p.center, p.host.now, shrink);
      p.magnification = 1 - 0.995 * shrink;
      p.orientation.copy(p.rot);
      pose(p, turn);
    }
    detail.model.updateMatrixWorld(true);
  }
  return {
    data,
    fit,
    seek,
    reset,
    get layout() {
      return layout;
    },
  };
}
