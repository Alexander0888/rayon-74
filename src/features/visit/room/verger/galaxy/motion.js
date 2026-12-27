import * as THREE from 'three';
import { randomSource } from '../../../model.js';
import { crateSize } from '../../../carrot/layout.js';
import { distribute, orbitPoint, specialIndex, tagCenter } from './orbits.js';

const { clamp, smoothstep, smootherstep } = THREE.MathUtils;
const { sin, cos, PI } = Math;
export const impulseAt = .92;
export const settledAt = 4.88;
export const gatheringSeconds = 2.76;

// Integrate a short acceleration followed by drag. A second, much
// longer tail hands the velocity over to the moving orbits.
export function impulse(age) {
  if (age <= 0) return 0;
  if (age >= 3.5) return 1;
  const t = age < .105 ? age * age / .21 : age - .0525;
  return .776 * (1 - Math.exp(-5.16 * t)) + .224 * (1 - (1 - t / 3.4475) ** 2);
}

function pose() {
  return { position: new THREE.Vector3(), orientation: new THREE.Quaternion() };
}

// Resolve only close pairs. A packed fruit has zero mobility. The
// authored poses, including close skin contacts, are exact at both ends.
function separate({ fruit, caseFrame, inverseCase }, delta) {
  for (let pass = 0; pass < 5; pass++) {
    let overlap = false;
    for (let i = 0; i < fruit.length; i++) {
      const a = fruit[i];
      for (let j = 0; j < i; j++) {
        const b = fruit[j], weight = a.released + b.released;
        if (!weight) continue;
        const d2 = a.position.distanceToSquared(b.position);
        if (d2 > .0081) continue;
        const gap = (a.radius + b.radius) * (.935 + .116 * Math.min(weight, 1));
        if (d2 >= gap * gap) continue;
        const d = Math.sqrt(d2);
        delta.subVectors(a.position, b.position).multiplyScalar((gap - d) * Math.min(1 / weight, 4) / Math.max(d, 1e-6));
        a.position.addScaledVector(delta, a.released);
        b.position.addScaledVector(delta, -b.released);
        overlap = true;
      }
    }
    // Close pairs can push a low apple into a rail during an interrupted
    // take-off. Leave space for its curved shoulder until it clears the lip.
    for (const f of fruit) {
      if (!f.released) continue;
      delta.copy(f.position).applyMatrix4(inverseCase);
      const above = Math.max(0, delta.y - crateSize.height);
      if (above >= f.radius || Math.abs(delta.x) > .245 || Math.abs(delta.z) > .345) continue;
      const clearance = .014 + Math.sqrt(f.radius ** 2 - above ** 2);
      const x = Math.max(Math.abs(f.home.position.x), crateSize.width / 2 - clearance);
      const z = Math.max(Math.abs(f.home.position.z), crateSize.depth / 2 - clearance);
      if (Math.abs(delta.x) <= x && Math.abs(delta.z) <= z) continue;
      delta.x = clamp(delta.x, -x, x);
      delta.z = clamp(delta.z, -z, z);
      f.position.copy(delta).applyMatrix4(caseFrame);
      overlap = true;
    }
    if (!overlap) break;
  }
}

export function choreography(rig) {
  const { fruit, hero, crateHome, caseFrame } = rig;
  const crate = pose(), tag = pose(), fromCase = pose(), fromTag = pose();
  const up = new THREE.Vector3(), destination = new THREE.Vector3(), delta = new THREE.Vector3();
  const axis = new THREE.Quaternion(), angle = new THREE.Euler();
  const tagInverse = rig.slateAngle.clone().invert();
  const random = randomSource(740026);
  const layers = fruit.slice().sort((a, b) => a.home.position.y - b.home.position.y);
  const last = specialIndex;
  for (const f of fruit) {
    f.layer = clamp((f.home.position.y - .063) / .114, 0, 1);
    f.delay = impulseAt + (1 - f.layer) * .297 + .045 * random();
    f.spinAxis = new THREE.Vector3(random() - .5, random() - .5, random() - .5).normalize();
    f.twist = 1.4 + 3.75 * random();
    f.spinRate = .15 + .31 * random();
    f.wave = random() * 2 * PI;
    f.returnStart = .022 + f.layer * .12 + .055 * random();
    f.returnEnd = .603 + f.layer * .261 + .029 * random();
    if (f.index === last) { f.returnStart = .24; f.returnEnd = .997; }
    f.from = pose();
    f.drift = new THREE.Vector3();
    f.velocity = new THREE.Vector3();
    f.offset = new THREE.Vector3();
    f.previous = new THREE.Vector3();
    f.from.local = new THREE.Vector3();
  }
  // Clearance to the next layer in the original packing. A low apple
  // seen through a handle can gently carry the fruit resting on it.
  for (const f of layers) {
    f.above = [];
    for (const other of layers) {
      const a = f.home.position, b = other.home.position;
      if (b.y <= a.y) continue;
      const clearance = (.973 * (f.radius + other.radius)) ** 2 - (b.x - a.x) ** 2 - (b.z - a.z) ** 2;
      if (clearance > 0) f.above.push({ other, gap: Math.max(.001, b.y - a.y - Math.sqrt(clearance)) });
    }
  }
  let amount = 0, leaf = 0, sign = 0, gatheredFrom = 0, leafFrom = 0;

  function launch(selected, layout) {
    const pick = fruit[selected];
    const slots = distribute(fruit, layout);
    for (const f of fruit) {
      f.slot = slots[f.index];
      f.lead = 0;
      f.offset.set(0, 0, 0);
      f.velocity.set(0, 0, 0);
    }
    // Start with the exact tapped instance. Raise two or three neighbours
    // a little later, preferring the fruit above a low, partially seen one.
    pick.lead = .048;
    pick.leadAt = .015;
    const priority = (f) => f.home.position.distanceToSquared(pick.home.position) - .024 * f.layer -
      (pick.above.some(({ other }) => other === f) ? .05 : 0);
    const neighbours = fruit.filter((f) => f !== pick && f.layer > .54).sort((a, b) => priority(a) - priority(b));
    neighbours.slice(0, 3).forEach((f, i) => {
      f.lead = .034 - i * .004;
      f.leadAt = .205 + i * .094;
    });
    amount = leaf = sign = 0;
    rig.mount();
  }

  function updateCase() {
    rig.placeCase(crate.position, crate.orientation);
    up.set(0, 1, 0).applyQuaternion(crate.orientation);
  }

  function spread(t, layout) {
    const drift = Math.max(0, t - 1.3);
    const recoil = smoothstep(t, .89, 1.49);
    const drop = .72 * recoil + .28 * smootherstep(t, 1, 3.74);
    amount = .915 * smootherstep(t, .54, 1.65) + .085 * smootherstep(t, .9, 2.65);
    crate.position.lerpVectors(crateHome, layout.crate, drop);
    crate.position.y += -.047 * sin(PI * recoil) + .01 * sin(1.16 * drift) * drop;
    crate.orientation.slerpQuaternions(hero, layout.tilt, drop)
      .multiply(axis.setFromEuler(angle.set(.025 * sin(drift) * drop, .052 * sin(.55 * drift) * drop, -.048 * sin(PI * recoil))));
    updateCase();

    for (const f of fruit) f.raised = f.lead && smootherstep(t, f.leadAt, f.leadAt + .389) * f.lead;
    let clearance = 0;
    for (const f of layers) {
      if (!f.raised) continue;
      for (const { other, gap } of f.above) other.raised = Math.max(other.raised, f.raised - gap);
      if (f.home.position.z < -.154 && f.home.position.x < -.012) clearance = Math.max(clearance, f.raised);
    }
    // Pull the whole clip out over the back rail before the rear row
    // lifts. Only then let it drift towards its lower, left-hand perch.
    sign = smootherstep(t, .582, 1.796);
    destination.copy(layout.tag);
    destination.y += .024 * sin(t * .89);
    destination.z += .025 * cos(t * .74);
    tag.position.copy(tagCenter).applyMatrix4(caseFrame).lerp(destination, sign);
    tag.position.x -= .143 * sin(sign * PI);
    tag.position.y += .108 * sin(sign * PI);
    tag.position.z -= .157 * sin(sign * PI);
    tag.position.addScaledVector(up, (clearance + .092 * smoothstep(t, .51, .883)) * (1 - sign));
    axis.setFromEuler(angle.set(-.115 + .06 * sin(t), .185 + .103 * sin(.75 * t), .058 * cos(t * .83))).multiply(tagInverse);
    tag.orientation.slerpQuaternions(crate.orientation, axis, sign);

    for (const f of fruit) {
      const lead = f.raised;
      const age = t - f.delay;
      const rise = smootherstep(age, 0, .245);
      const p = impulse(age - .095);
      f.free = smoothstep(p, .035, .44);
      orbitPoint(layout, f.slot, t, destination);
      f.position.copy(f.home.position).applyMatrix4(caseFrame);
      // Clear the rim along the local bed normal, then accelerate out
      // towards a moving ellipse. A tangential kick curls the outer paths.
      f.position.lerp(destination, p);
      f.position.addScaledVector(up, (lead + rise * (.173 + .035 * sin(f.wave))) * (1 - p));
      const curl = sin(PI * p);
      f.position.x += curl * (.114 * destination.z + .022 * sin(f.wave));
      f.position.z += curl * (-.126 * destination.x + .047 * cos(f.wave));
      f.released = smoothstep(lead + rise * .12, 0, .06);
      f.orientation.multiplyQuaternions(crate.orientation, f.home.orientation);
      if (f.index === specialIndex) {
        axis.setFromEuler(angle.set(.16 + .107 * sin(.83 * t), .34 * sin(.67 * t), .082 * cos(t * .92)));
        f.orientation.slerp(axis, p);
        leaf = smootherstep(age, .28, 1.16);
      } else {
        const spin = p * f.twist + Math.max(age, 0) * p * f.spinRate + .085 * sin(f.wave + t * .88) * p;
        f.orientation.premultiply(axis.setFromAxisAngle(f.spinAxis, spin));
      }
    }
  }

  // Snapshot every live pose including hover displacement. The return
  // has its own timing and clearance curve, independent of the launch.
  function gather() {
    gatheredFrom = amount;
    leafFrom = leaf;
    fromCase.position.copy(crate.position);
    fromCase.orientation.copy(crate.orientation);
    fromTag.position.copy(tag.position);
    fromTag.orientation.copy(tag.orientation);
    const inverse = axis.copy(crate.orientation).invert();
    const toCase = caseFrame.clone().invert();
    for (const f of fruit) {
      f.from.position.copy(f.position);
      f.from.local.copy(f.position).applyMatrix4(toCase);
      f.from.orientation.multiplyQuaternions(inverse, f.orientation);
      f.from.release = f.released;
      f.drift.copy(f.velocity).clampLength(0, .39);
    }
  }

  function collect(u) {
    const catchUp = smootherstep(u, .09, .923);
    amount = gatheredFrom * (1 - smootherstep(u, .447, .984));
    crate.position.lerpVectors(fromCase.position, crateHome, catchUp);
    crate.position.y += .024 * sin(PI * catchUp) * gatheredFrom;
    crate.orientation.slerpQuaternions(fromCase.orientation, hero, catchUp);
    updateCase();
    const pin = smootherstep(u, .603, .977);
    tag.position.copy(tagCenter).applyMatrix4(caseFrame).lerp(fromTag.position, 1 - pin);
    tag.position.x -= .073 * sign * sin(pin * PI);
    tag.position.y += .124 * sign * sin(pin * PI);
    tag.position.z -= .106 * sign * sin(pin * PI);
    tag.orientation.slerpQuaternions(fromTag.orientation, crate.orientation, pin);
    leaf = leafFrom * (1 - smootherstep(u, .62, .885));
    for (const f of fruit) {
      const p = clamp((u - f.returnStart) / (f.returnEnd - f.returnStart), 0, 1);
      const align = smootherstep(p, 0, .813);
      const dock = smootherstep(p, .585, 1);
      const from = f.from;
      const flight = from.release;
      const packed = destination.copy(f.home.position).applyMatrix4(caseFrame);
      f.position.lerpVectors(from.position, packed, align)
        .addScaledVector(f.drift, u * (1 - smoothstep(p, 0, .715)) * .85)
        .addScaledVector(up, (.142 + .029 * sin(f.wave)) * flight * smoothstep(p, 0, .49) * (1 - dock));
      // An interrupted launch can leave part of the load below the rim.
      // Bring those fruit back in the moving crate's coordinate system.
      if (f.free < 1) {
        destination.lerpVectors(from.local, f.home.position, smoothstep(p, .06, .995)).applyMatrix4(caseFrame);
        f.position.lerp(destination, 1 - f.free);
      }
      f.orientation.slerpQuaternions(from.orientation, f.home.orientation, smootherstep(p, .05, .936))
        .premultiply(crate.orientation);
      f.released = from.release * (1 - smoothstep(p, .761, .993));
    }
  }

  function sample(layout, time, assembly, dt, react) {
    for (const f of fruit) f.previous.copy(f.position);
    if (assembly == null) spread(time, layout);
    else collect(assembly);
    if (assembly == null) react?.(fruit, dt);
    separate(rig, delta);
    if (dt > 0 && assembly == null) {
      for (const f of fruit) f.velocity.subVectors(f.position, f.previous).multiplyScalar(1 / dt);
    }
    rig.write(tag, leaf, time);
    return amount;
  }
  return { launch, gather, sample, crate, tag };
}
