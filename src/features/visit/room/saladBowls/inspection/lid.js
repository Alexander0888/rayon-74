import * as T from 'three';

const { smoothstep: s, clamp } = T.MathUtils;
const seat = new T.Vector3(0, 0.05035, 0);
const spring = (t) => (t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI * 2.1) * Math.sin(Math.PI * t) ** 2);

// Work on the actual returned skirt. Radial strain peaks below the shoulder,
// dies at the top of the curled paper and never scales the face or lettering.
export function releaseLid({ shell, lid, sign }) {
  const g = shell.geometry;
  const p = g.attributes.position,
    rest = p.array.slice();
  const radial = new Float64Array(p.count),
    propagation = new Float32Array(p.count),
    blend = new Float32Array(p.count);
  p.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    radial[i] = (0.00179 * s(r, 0.083, 0.089) * (1 - s(y, 0.0473, 0.05025))) / Math.max(0.001, r);
    propagation[i] = 0.223 * (1 - (sign * x) / Math.max(0.0001, r));
    blend[i] = s(r, 0.029, 0.079);
  }
  let previous = -1;
  function relax(wave) {
    const middle = s(wave, 0.36, 0.979);
    if (previous === wave) return 0.0116 * middle;
    previous = wave;
    for (let i = 0; i < p.count; i++) {
      const phase = clamp((wave - propagation[i]) / 0.554, 0, 1);
      const expand = s(phase, 0, 0.205) * (1 - s(phase, 0.695, 0.948));
      const lift = s(phase, 0.169, 0.812) + 0.046 * spring((phase - 0.601) / 0.399);
      const k = 1 + radial[i] * expand;
      p.setXYZ(i, rest[3 * i] * k, rest[3 * i + 1] + 0.0116 * (lift - middle) * blend[i], rest[3 * i + 2] * k);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return 0.0116 * middle;
  }
  const pivot = new T.Vector3();
  function pose(wave, drift, heading = 0) {
    const base = relax(wave);
    // The floating PET disk tips about its own centre, never about a hinge.
    // Delay any sideways travel until the low edge is entirely above the rim.
    const coast = s(drift, 0.138, 1),
      detach = s(drift, 0, 0.375);
    const tilt = s(drift, 0.19, 0.79);
    lid.rotation.set(
      -0.64 * tilt + 0.047 * spring((drift - 0.02) / 0.39),
      sign * 0.44 * coast,
      sign * 0.3 * tilt,
      'YXZ',
    );
    pivot.copy(seat).applyQuaternion(lid.quaternion);
    lid.position.copy(seat).sub(pivot);
    // After the skirt is clear, carry the cap diagonally behind the bowl,
    // including when the presentation started from the back of the label.
    const c = Math.cos(heading),
      sn = Math.sin(heading);
    lid.position.x -= (sign * 0.341 * c + 0.348 * sn) * coast;
    lid.position.z -= (0.348 * c - sign * 0.341 * sn) * coast;
    lid.position.y += base + 0.035 * detach + 0.323 * coast;
    lid.visible = drift < 1;
    lid.updateMatrixWorld(true);
  }
  return { pose, rest };
}
