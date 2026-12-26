import * as THREE from 'three';

const { lerp, smoothstep } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const tau = 2 * PI;
const counts = [6, 12, 18, 24];
const rates = [.298, .202, .158, .119];

export const specialIndex = 49;
export const specialId = 'goldenLocal/2:4/49';
export const tagCenter = new THREE.Vector3(-.115, .272, -.233);
export const crateCenter = new THREE.Vector3(0, .07, 0);

// Distribute three loose arms over four nested ellipses.
export const slots = counts.flatMap((count, ring) => Array.from({ length: count }, (_, i) => {
  const arm = Math.floor(i / (count / 3)), index = i % (count / 3);
  const u = (index + .5) / (count / 3);
  const lead = [1.92, 1.08, .37, 0][ring];
  const jitter = sin(i * 17.7 + ring) * .032;
  const angle = 1.12 + lead + arm * tau / 3 + u * 1.812 + jitter;
  return { ring, angle, special: ring === 3 && !i };
}));

export function layoutFor(aspect) {
  // Turn the long axis towards the vertical in portrait instead of
  // squeezing the disc into a flat, tiny band across the phone.
  const vertical = 1 - smoothstep(aspect, .48, 1.28);
  const width = smoothstep(aspect, 1.08, 2.1);
  const bank = .159 + vertical * 1.106;
  const y = .24, distance = 2.06;
  const rings = counts.map((_, i) => {
    const a = [.17, .421, .704, 1][i] * lerp(.737, 1.213, width) + vertical * .048 * i;
    const b = [.086, .18, .277, .392][i] * (1 - .04 * vertical);
    const depth = [.147, .294, .471, .644][i];
    const roll = bank + [.098, .035, -.016, 0][i];
    // Compensate for perspective at the reference view. Each path is
    // still a planar ellipse in 3D, with more space along its far side.
    const e = depth / distance;
    const u = new THREE.Vector3(a * cos(roll), a * sin(roll), 0).multiplyScalar(Math.sqrt(1 - e * e));
    const v = new THREE.Vector3(b * sin(roll), -b * cos(roll), depth);
    const origin = new THREE.Vector3(-v.x * e, y - v.y * e, 0);
    v.y -= y * e;
    return { u, v, origin, rate: rates[i], e };
  });
  const edge = rings[3];
  const extent = Math.hypot(edge.u.y / Math.sqrt(1 - edge.e ** 2), edge.v.y + y * edge.e);
  const floorY = y - extent - .302;
  return {
    rings, y, vertical, distance,
    crate: new THREE.Vector3(.032, floorY, -.126),
    tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(.664, .973 - .45 * vertical, -.052)),
    tag: new THREE.Vector3(-.535 + .115 * vertical, floorY + .062, .018),
  };
}

function ellipse(ring, a, out) {
  const k = 1 / (1 + ring.e * sin(a));
  return out.copy(ring.origin).addScaledVector(ring.u, cos(a) * Math.sqrt(1 - ring.e * ring.e) * k)
    .addScaledVector(ring.v, (sin(a) + ring.e) * k);
}

export function orbitPoint(layout, slot, time, out) {
  const ring = layout.rings[slot.ring];
  const phase = slot.angle + ring.rate * (time - 4.8);
  const a = phase + .067 * cos(phase + slot.ring) + .023 * sin(slot.angle * 11 + time * .41);
  ellipse(ring, a, out);
  out.y += .0095 * sin(slot.angle * 7 + time * .52);
  if (slot.special) {
    // A longer, closer pass along the front lip of the outer ellipse.
    const near = smoothstep(sin(a), .57, 1);
    out.z += near * .281;
    out.y += near * .043;
  }
  return out;
}

// Match each packed position to a destination in its own sector. Swaps
// minimise crossing, with the high fruit leading the upward wave.
export function distribute(fruit, layout) {
  const goals = slots.map((slot) => orbitPoint(layout, slot, 2.6, new THREE.Vector3()));
  const order = slots.map((_, i) => i);
  const featured = slots.findIndex((s) => s.special);
  [order[featured], order[specialIndex]] = [order[specialIndex], order[featured]];
  const score = (i, j) => {
    const p = fruit[i].start, q = goals[j];
    return p.x * q.x + p.y * q.y * 1.32 + p.z * q.z * .83;
  };
  for (let n = 0; n < 10; n++) {
    let swaps = 0;
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
      if (i === specialIndex || j === specialIndex) continue;
      const a = order[i], b = order[j];
      if (score(i, b) + score(j, a) > score(i, a) + score(j, b)) {
        order[i] = b;
        order[j] = a;
        swaps++;
      }
    }
    if (!swaps) break;
  }
  return order.map((i) => slots[i]);
}

// Fit the complete paths, not the apples' current positions. These
// bounds only change with aspect or manual rotation, never with time.
export function envelope(layout) {
  const points = [];
  for (let j = 0; j < 64; j++) {
    const a = tau * j / 64;
    const p = ellipse(layout.rings[3], a, new THREE.Vector3());
    points.push({ p, radius: .114 });
    const front = smoothstep(sin(a), .57, 1);
    if (front) points.push({ p: p.clone().add(new THREE.Vector3(0, .043 * front, .281 * front)), radius: .114 });
  }
  for (const x of [-.2, .2]) for (const y of [-.075, .073]) for (const z of [-.30, .30]) {
    const p = new THREE.Vector3(x, y, z).applyQuaternion(layout.tilt).add(layout.crate);
    points.push({ p, radius: .018 });
  }
  points.push({ p: layout.tag, radius: .126 },
    { p: layout.tag.clone().add(new THREE.Vector3(-.03, -.066, -.135)), radius: .075 });
  return points;
}
