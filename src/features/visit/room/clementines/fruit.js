import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import { pile } from '../tropical/pile.js';
import { offsets } from './seating.js';
import { ink, surface } from './materials.js';
import { bladePoint, rind } from './profile.js';
import { piece, specimen } from './specimen.js';

const { PI, cos, sin, abs, min } = Math;
const axisY = new THREE.Vector3(0, 1, 0);
const toPole = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2);

function peelShape(band, small) {
  return shape('Écorce de clémentine', (add, far) => {
    const [cols, rows] = small ? (far ? [8, 5] : [15, 10]) : (far ? [11, 7] : [26, 18]);
    add(null, cols, rows, (u, v) => {
      // Concentrate rings at the two dimples without adding vertices.
      const rings = small ? 0.057 : far ? 0.085 : 0.062;
      const a = tau * u, b = (v - 0.5 - rings * sin(tau * v)) * PI;
      const light = 1.02 - 0.37 * abs(sin(b)) ** 33 + 0.028 * sin(3 * a + b);
      return [...rind(a, b), band + u, b / PI + 0.5, light];
    }, false, true);
  });
}

// Each pair uses one UV band to select its finish, even in nets and cartons.
function variety(band, shade, sun) {
  return { peel: peelShape(band, false), inside: peelShape(band, true), shade, sun };
}
const varieties = {
  calabria: variety(2, 0xf87c04, 0xff9f08),
  espagne: variety(4, 0xf76702, 0xff8703),
  tacle: variety(6, 0xee7502, 0xfc9303),
};

const crown = shape('Calice et pédoncule', (add, far) => {
  add(null, far ? 5 : 20, far ? 1 : 3, (u, v) => {
    const a = tau * u, r = (1 - v) * (0.101 + 0.019 * cos(5 * a) + 0.014 * sin(3 * a) - 0.009 * sin(a));
    // Seat the pointed green sepals on the shoulder, with their centres
    // tucked against the short cut stem inside the depression.
    const y = 0.9 + 0.027 * v + 1.26 * r * r + 0.044 * r * sin(4 * a) + 0.012 * sin(PI * v);
    return [r * sin(a), y, r * cos(a), ...surface('stem', u, v, 0.55 + 0.63 * v + 0.22 * sin(5 * a + 2 * v))];
  }, false, true);
  if (!far) add(null, 10, 2, (u, v) => {
    const r = v === 1 ? 0 : 0.047 - 0.021 * v;
    return [r * sin(tau * u) + 0.012 * v, 0.907 + 0.117 * min(v, 0.5) + r * 0.135 * sin(tau * u),
      r * cos(tau * u), ...surface(v === 1 ? 'kraft' : 'stem', u, v, 0.55 + 0.48 * v)];
  }, false, true);
});

const sticker = shape('Pastille Tacle', (add, far) => {
  // Fit the paper to the actual triangles of each LOD. A constant offset
  // from the analytic surface leaves a visible gap above the coarse mesh.
  const body = varieties.tacle.peel;
  const shell = new THREE.Mesh(far ? covered(body) : body);
  const ray = new THREE.Raycaster();
  add(ink.badge, far ? 12 : 24, far ? 4 : 6, (u, v) => {
    const s = v * sin(tau * u), t = v * cos(tau * u);
    const point = new THREE.Vector3(...rind(0.013 + 0.18 * s, 0.725 - 0.185 * t));
    ray.ray.origin.copy(point).multiplyScalar(2);
    ray.ray.direction.copy(point).normalize().negate();
    const hit = ray.intersectObject(shell)[0]?.point ?? point;
    hit.multiplyScalar(far ? 1.009 : 1.004);
    return [...hit.toArray(), 0.5 + 0.49 * s, 0.5 + 0.49 * t];
  }, false, true);
});

const twig = shape('Rameau', (add, far) => {
  add(null, far ? 4 : 8, 3, (u, v) => {
    const r = v === 1 ? 0 : 1 - 0.54 * v;
    return [r * sin(tau * u), min(v * 1.5, 1), r * cos(tau * u),
      ...surface(v === 1 ? 'kraft' : 'stem', u, v, 0.62)];
  }, false, true);
});

function bladeShape(twist, curled) {
  return shape('Feuille de clémentinier', (add, far) => {
    add(null, far ? 5 : curled ? 21 : 12, far ? 2 : 6, (u, v) => {
      const t = 2 * v - 1;
      return [...bladePoint(twist, u, t, curled), ...surface('leaf', u, v, 0.92 + 0.11 * t - 0.105 * cos(PI * u))];
    });
  });
}
const turns = [-1.35, 0.68, 1.43];
const blades = turns.map((twist) => bladeShape(twist, false));
const curledBlades = turns.map((twist) => bladeShape(twist, true));

const packing = {
  calabria: { cols: 5, rows: 9, layers: [1, 1, 0.52], r: 0.0316, length: 0.919 },
  espagne: { cols: 6, rows: 8, layers: [1, 1, 0.51], r: 0.0314, length: 0.839 },
  tacle: { cols: 5, rows: 7, layers: [1, 1, 0.32], r: 0.0365, length: 0.823 },
};

export function fillPile(type, random) {
  return pile(random, { ...packing[type], pitch: 2.3, floor: 0.0265, relax: 72 });
}

export function clementine(model, m, random, type, p, top = true, badge = false) {
  const { shade, sun, peel, inside } = varieties[type];
  const tint = new THREE.Color(shade).lerp(new THREE.Color(sun), random()).multiplyScalar(0.921 + random() * 0.171);
  const fruit = model.child([p.x, p.y, p.z], p.rotation, [p.r, p.l, p.r]);
  piece(fruit, 'peel').put(top && p.r > 0.024 ? peel : inside, m.flesh, [0, 0, 0], undefined, undefined, tint);
  if (top) piece(fruit, 'calyx').put(crown, m.flesh, [0, 0, 0]);
  if (badge) fruit.put(sticker, m.paper, [0, 0, 0]);
}

// Check both edges and the folded tip against the actual orientation of
// nearby fruit. The check runs when building the display, never per frame.
function clear(point, neighbours) {
  const belowLip = point.y < 0.134;
  if (abs(point.x) > (belowLip ? 0.179 : 0.19) || abs(point.z) > (belowLip ? 0.277 : 0.287)) return false;
  for (const b of neighbours) {
    const x = point.x - b.x, y = point.y - b.y, z = point.z - b.z;
    const d = x * x + y * y + z * z;
    if (d > (b.r + 0.001) ** 2) continue;
    const h = x * b.axis.x + y * b.axis.y + z * b.axis.z;
    if ((d - h * h) / (b.r * b.r) + h * h / (b.l * b.l) < 1.036) return false;
  }
  return true;
}

// Reserve a narrow clearance around the foliage already placed in this
// crate. A cell is about one step along a full-size blade. The grid only
// lives during assembly. The neighbouring Navel display uses its own poses.
function foliageGrid() {
  const cells = new Set();
  const density = 180, width = 80, depth = 112;
  const key = (p) => Math.floor(p.x * density)
    + width * (Math.floor(p.z * density) + depth * Math.floor(p.y * density));
  return {
    blocked: (p) => cells.has(key(p)),
    mark(p) {
      const centre = key(p);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const row = centre + width * (a + depth * b);
        cells.add(row - 1).add(row).add(row + 1);
      }
    },
  };
}

export function sprig(model, m, p, items, random, occupied) {
  const axis = axisY.clone().applyQuaternion(p.rotation);
  const base = new THREE.Vector3(p.x, p.y, p.z).addScaledVector(axis, p.l * 0.943);
  const end = base.clone().addScaledVector(axis, 0.011 + random() * 0.016);
  const neighbours = items.filter((b) => abs(b.x - end.x) < 0.138 && abs(b.z - end.z) < 0.138 &&
    b.y + b.ry > end.y - 0.048);
  if (!clear(end, neighbours) || !clear(end.clone().lerp(base, 0.6), neighbours)) return;
  const point = new THREE.Vector3();
  if (occupied) {
    for (let i = 0; i <= 6; i++) {
      if (occupied.blocked(point.lerpVectors(base, end, i / 6))) return;
    }
  }
  const leavesByTwist = occupied ? curledBlades : blades;
  const yaw = Math.atan2(axis.x, axis.z) + 1.58 * (random() - 0.5);
  const count = random() < 0.52 ? 1 : random() < 0.87 ? 2 : 3;
  const q = new THREE.Quaternion();
  let leaves = 0;
  for (let k = 0; k < 8 && leaves < count; k++) {
    const a = yaw + 2.4 * k + (random() - 0.5) * 0.86;
    const length = 0.043 + random() * 0.052;
    const size = new THREE.Vector3(length * (0.111 + 0.073 * random()), length, length);
    const root = end.clone().lerp(base, 0.268 * leaves);
    const bladeIndex = Math.floor(random() * leavesByTwist.length);
    const blade = leavesByTwist[bladeIndex];
    const pos = blade.attributes.position;
    const fold = (random() - 0.5) * 2.24;
    for (let pitch = 0.37 - 0.41 * random(); pitch > -0.48; pitch -= 0.165) {
      q.setFromEuler(new THREE.Euler(pitch, a, fold, 'YXZ'));
      let safe = true;
      for (let j = 0; j < pos.count; j++) {
        point.fromBufferAttribute(pos, j).multiply(size).applyQuaternion(q).add(root);
        // Several blades can share the same stalk at their narrow bases.
        if (!clear(point, neighbours) || (occupied && pos.getZ(j) > 0.13 && occupied.blocked(point))) {
          safe = false;
          break;
        }
      }
      if (!safe) continue;
      const tone = new THREE.Color(0x989aa8).lerp(new THREE.Color(0xd8f4fd), random());
      const owner = piece(model, 'leaf/' + leaves + '/' + turns[bladeIndex]);
      owner.put(blade, m.flesh, root.toArray(), size.toArray(), q, tone.multiplyScalar(1.05 + random() * 0.41));
      if (occupied) {
        for (let j = 0; j < pos.count; j++) {
          if (pos.getZ(j) <= 0.13) continue;
          occupied.mark(point.fromBufferAttribute(pos, j).multiply(size).applyQuaternion(q).add(root));
        }
      }
      leaves++;
      break;
    }
  }
  if (occupied) {
    for (let i = 0; i <= 6; i++) occupied.mark(point.lerpVectors(base, end, i / 6));
  }
  const radius = occupied ? 0.00148 : 0.00175;
  piece(model, 'twig').put(twig, m.flesh, base.toArray(), [radius, leaves ? base.distanceTo(end) : 0.006, radius], p.rotation);
}

// Seat the modelled skins, including their dimples, on the layers below.
export function seatedPile(spec, random) {
  const items = fillPile(spec.type, random);
  const trim = offsets[spec.seed];
  items.forEach((p, i) => {
    p.top = p.y + p.ry;
    if (trim) p.y += trim[i] * 0.0001;
  });
  return items;
}

export function looseClementines(model, m, spec, random) {
  const items = seatedPile(spec, random);
  const occupied = spec.type === 'calabria' ? foliageGrid() : null;
  // A rejected leaf must not change the orientations of later fruit.
  const leaves = randomSource(spec.seed + 417);
  const leafRate = [0.36, 0.9, 0.94, 0.74][spec.index % 6];
  const selected = spec.productId === specimen.crate && spec.seed === specimen.seed && spec.type === 'calabria';
  for (const [index, p] of items.entries()) {
    const visible = p.top > 0.108;
    const branch = visible && spec.type === 'calabria' && p.top > 0.134
      && abs(p.axis.y) > 0.44 && random() < leafRate;
    const sticker = visible && spec.type === 'tacle' && p.top > 0.14 && random() < 0.182;
    p.rotation.multiply(toPole);
    if ((branch || sticker) && p.axis.y < 0) p.rotation.multiply(new THREE.Quaternion(1, 0, 0, 0));
    if (sticker || branch) p.rotation.multiply(new THREE.Quaternion().setFromAxisAngle(axisY, random() * tau));
    const owner = selected && index === specimen.index ? model.part(specimen.id) : model;
    clementine(owner, m, random, spec.type, p, visible, sticker);
    if (branch) sprig(owner, m, p, items, leaves, occupied);
  }
}
