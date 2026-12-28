import * as THREE from 'three';

const { smootherstep } = THREE.MathUtils;
const { sin, cos, exp, tanh } = Math;
const pulse = (x, a, b, c) => smootherstep(x, a, b) * (1 - smootherstep(x, b, c));

// Fractions of the 2.3 s lift. The free end moves first. Travel toward
// the camera starts only after a full fruit radius of vertical clearance.
export function flight(p) {
  return {
    lift: .071 * smootherstep(p, .109, .424),
    approach: smootherstep(p, .316, 1),
    turn: smootherstep(p, .337, .987),
  };
}

// A scripted turn owns the same quaternion as the controls, up to the
// first interaction. It can never overwrite a manual drag, zoom or reset.
export function coast(angle) {
  const euler = new THREE.Euler(...angle), rotation = new THREE.Quaternion();
  let shot, time = 0;
  return (controls, phase, dt, reduced, paused) => {
    if (phase === 'closing') { shot = null; return false; }
    if (!shot) { shot = controls.beginShot(); time = 0; }
    if (shot.revision !== controls.revision || time >= 2.18) return false;
    if (reduced) time = 2.18;
    else if (phase === 'inspect' && !paused) time = Math.min(2.18, time + dt);
    const t = time / 2.18;
    euler.y = angle[1] - .32 * (1 - t) ** 3 * (1 + 2.54 * t);
    euler.x = angle[0] - .012 * (1 - smootherstep(t, 0, 1));
    controls.compose(shot, rotation.setFromEuler(euler), 1, shot.pan);
    return !paused && time < 2.18;
  };
}

// Exact damped oscillator between impulses. An angular velocity change
// travels through the twig first. The longer blades recover more slowly.
function spring(frequency, loss) {
  let x = 0, v = 0;
  return {
    get moving() { return x !== 0 || v !== 0; },
    reset() { x = v = 0; },
    step(dt, impulse, threshold) {
      v += impulse;
      const damping = exp(-loss * dt), a = cos(frequency * dt), b = sin(frequency * dt) / frequency;
      const next = damping * (x * a + (v + loss * x) * b);
      v = damping * (v * a - (v * loss + (frequency ** 2 + loss ** 2) * x) * b);
      x = next;
      if (Math.abs(x) + Math.abs(v) / frequency < threshold) this.reset();
      return x;
    },
  };
}

// The original and close-up blades share longitudinal parameter u and
// a local normalised flex axis. Zero displacement and slope at the base.
export function flexible(mesh, folded) {
  const { position, normal, uv } = mesh.geometry.attributes;
  const rest = position.array.slice(), normals = normal.array.slice();
  let last, prior;
  return (bend, open = 1) => {
    if (last === bend && prior === open) return;
    const changing = folded && prior !== open;
    last = bend;
    prior = open;
    for (let i = 0; i < position.count; i++) {
      const j = i * 3;
      const u = folded ? uv.getX(i) : rest[j + 2];
      const slope = bend * u * (2.7 * u + .2);
      if (changing) {
        position.setX(i, folded[j] * (1 - open) + rest[j] * open);
        position.setZ(i, folded[j + 2] * (1 - open) + rest[j + 2] * open);
      }
      const base = folded && open < 1 ? folded[j + 1] * (1 - open) + rest[j + 1] * open : rest[j + 1];
      position.setY(i, base + bend * u * u * (.1 + .9 * u));
      normal.setZ(i, normals[j + 2] - slope * normals[j + 1]);
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
}

export function movement({ picked, local }, touched) {
  const twig = spring(24, 9.6);
  const blades = [spring(15.2, 4.75), spring(12.8, 3.95), spring(14.4, 4.52)];
  const axes = [], flex = [];
  const origin = new THREE.Vector3().setFromMatrixPosition(picked.twig.relative);
  for (let i = 0; i < 3; i++) {
    const { copy, relative } = picked['leaf' + i];
    flex.push(flexible(copy));
    const axis = new THREE.Vector3(1, 0, 0).transformDirection(relative);
    axes.push(axis);
  }
  const before = new THREE.Quaternion(), delta = before.clone();
  const rate = new THREE.Vector3(), previous = rate.clone(), acceleration = rate.clone();
  const rotate = new THREE.Matrix4(), pivot = new THREE.Matrix4().makeTranslation(origin);
  const back = new THREE.Matrix4().makeTranslation(origin.clone().negate());
  const hinge = new THREE.Matrix4();
  let initialized = false, last = 0, p0 = 0;
  const bends = [0, 0, 0];
  return ({ pose, dt, progress: p, paused, reduced, phase, zoom = 1, action }, detail) => {
    const frozen = paused && phase === 'inspect';
    // The directed peel already includes the physical acceleration of
    // the crown. Camera travel must not inject a second impulse.
    if (!initialized || reduced || p === 0 || frozen || action?.directed) {
      initialized = true;
      before.copy(pose);
      previous.setScalar(0);
      if (!frozen || reduced) {
        twig.reset();
        blades.forEach(blade => blade.reset());
      }
    }
    if (frozen && !reduced && p0 === 1) return false;
    p0 = p;
    delta.copy(before).invert().multiply(pose);
    before.copy(pose);
    rate.set(delta.x, delta.y, delta.z).multiplyScalar((delta.w < 0 ? -2 : 2) / Math.max(.012, dt)).clampLength(0, 4);
    acceleration.subVectors(rate, previous);
    previous.copy(rate);
    // Stop when the remaining tip travel is below a fraction of a
    // screen pixel. Resolve a finer residual in manual macro views.
    const threshold = .000151 / Math.max(1, zoom);
    const lift = pulse(p, .109, .21, .285) - .7 * pulse(p, .265, .362, .49);
    const contact = phase === 'closing' ? -.57 : 1;
    const snap = contact * (pulse(p, 0, .041, .116) - .47 * pulse(p, .072, .128, .201));
    const strain = reduced ? 0 : .048 * contact * pulse(p, .058, .106, .184)
      + .033 * tanh(twig.step(dt, acceleration.dot(axes[touched]) * -.13, threshold) / .033) - .021 * lift;
    hinge.copy(pivot).multiply(rotate.makeRotationAxis(axes[touched], strain)).multiply(back);
    let changed = last !== strain;
    last = strain;
    for (const part of Object.values(picked)) {
      if (part === picked.twig || part.order != null) {
        part.copy.matrix.multiplyMatrices(hinge, local);
        part.copy.matrixWorldNeedsUpdate = true;
      }
    }
    for (let i = 0; i < 3; i++) {
      const kick = acceleration.dot(axes[i]) * .49;
      const first = touched === i ? -.046 * snap : .01 * pulse(p, .076, .139, .22);
      const bend = reduced ? 0 : first - (.033 + .006 * i) * lift +
        .068 * tanh(blades[i].step(dt, kick, threshold) / .068);
      if (bend !== bends[i]) changed = true;
      bends[i] = bend;
      flex[i](bend);
    }
    detail?.bend(hinge, bends, smootherstep(p, .328, .583));
    return changed || twig.moving || blades.some(blade => blade.moving) || rate.lengthSq() > 1e-10;
  };
}
