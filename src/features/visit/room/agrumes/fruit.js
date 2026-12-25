import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { covered, shape } from '../champignons/surface.js';
import { sprig } from '../clementines/fruit.js';
import { surface } from '../clementines/materials.js';
import { loosePile } from './packing.js';
import { offsets } from './seating.js';
import { lemonSprig } from './leaves.js';

const { abs, sin, cos, exp, PI } = Math;
const toPole = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2);
const flip = new THREE.Quaternion(1, 0, 0, 0);
const up = new THREE.Vector3(0, 1, 0);
const towardShopper = new THREE.Vector3(0, 1, 0.52).normalize();

// Equator, stem and blossom end vary independently. The last two entries
// select a sticker from the print sheet and its frequency on exposed fruit.
const varieties = {
  navelBio:       ['navel', 0xf77d08, 0xffaa13, 17, 0.13],
  chocolat:       ['navel', 0x60691a, 0x96761d, 18, 0.21],
  navelFeuilles:  ['navel', 0xff6f04, 0xff9a0b],
  grapefruit:     ['pink', 0xff9a45, 0xffbe57, 23, 0.19],
  navel:          ['navel', 0xff7108, 0xff970b, 20, 0.32],
  orangePremium:  ['navel', 0xf56b0a, 0xff990e, 19, 0.31],
  tarocco:        ['round', 0xff8910, 0xffad15, 21, 0.4],
  moro:           ['moro', 0xf37c04, 0xffac10],
  citronFeuilles: ['lemon', 0xffbd01, 0xffd818, 22, 0.14],
  lime:           ['lime', 0x3b7906, 0xabca11],
  citron:         ['lemon', 0xffb200, 0xffd406],
  citronBio:      ['lemon', 0xeac30c, 0xffe339, 17, 0.32],
  bergamote:      ['bergamot', 0x75a208, 0xe8c515, 22, 0.27],
  cedrat:         ['cedrat', 0xdab632, 0xffe57d, 22, 0.18],
  orangeFilet:    ['navel', 0xfc7806, 0xffa615],
  limeFilet:      ['lime', 0x31701a, 0xa0c921],
  citronFilet:    ['lemon', 0xffba01, 0xffd70a],
};

function rind(form, a, b) {
  const r = cos(b), t = sin(b), rr = r * r;
  const lemon = form === 'lemon' || form === 'cedrat';
  const lobes = sin(9 * a + t) + 0.53 * sin(13 * a + b * 2);
  const uneven = 0.008 * sin(a * 3 + b) + 0.004 * cos(a * 5 - b * 3);
  const rough = form === 'cedrat' ? 0.014 * sin(6 * a - 3 * b) + 0.012 * sin(12 * a + 9 * b) : 0;
  const radius = r * (1 + uneven + lobes * (0.0016 + 0.019 * t ** 6) + rough);
  // The lemon's narrow tip stands proud of a recessed collar. A navel
  // has a ring of folded rind around the scar at the opposite pole.
  let dip;
  if (t > 0) dip = 0.078 * exp(-22 * rr);
  else if (lemon) dip = 0.177 * exp(-5.6 * rr) * (1 - exp(-59 * rr));
  else if (form === 'navel') dip = 0.105 * exp(-84 * rr) - 0.022 * exp(-1300 * (rr - 0.032) ** 2);
  else dip = 0.049 * exp(-31 * rr);
  const y = t * (1 - dip + 0.016 * lobes * r * t ** 6 + rough * r);
  return [radius * sin(a), y, radius * cos(a)];
}

// Colour belongs to the fruit, so the warm side of a grapefruit and the
// green neck of a lemon turn with it even under the same shop lights.
function pigment(mesh, form) {
  const { color, position, uv } = mesh.attributes;
  for (let i = 0; i < position.count && uv.getY(i) > 1 / 3; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const cheek = (0.5 + 0.5 * (0.71 * x + 0.63 * z - 0.27 * y)) ** 3;
    const stem = Math.max(0, y + 0.14 * x) ** 6;
    const tip = Math.max(0, -y) ** 8;
    const patch = 0.5 + 0.5 * sin(4 * x + 2 * y) * cos(4 * z - y);
    const value = color.getX(i);
    let r = 1, g = 1, b = 1;
    if (form === 'pink' || form === 'moro') {
      const blush = (form === 'pink' ? 1 : 0.55) * cheek * (0.84 + 0.37 * patch);
      g -= 0.57 * blush;
      b += 0.68 * blush;
    } else if (form === 'lemon' || form === 'cedrat') {
      r -= 0.19 * stem + 0.37 * tip + 0.14 * cheek;
      g -= 0.12 * (1 - patch);
    } else if (form === 'lime' || form === 'bergamot') {
      r += 0.71 * cheek - 0.37 * patch;
      g += 0.23 * cheek - 0.095 * stem;
    } else {
      r -= 0.056 * stem;
      g += 0.24 * cheek - 0.13 * patch;
    }
    color.setXYZ(i, r * value, g * value, b * value);
  }
}

const bodies = new Map();
function body(form, full) {
  const key = form + full;
  if (bodies.has(key)) return bodies.get(key);
  const mesh = shape('Écorce • ' + form, (add, far) => {
    const [cols, rows] = full ? (far ? [12, 8] : [26, 20]) : (far ? [7, 4] : [13, 9]);
    add(null, cols, rows, (u, v) => {
      const a = tau * u, b = PI * (v - 0.5), t = sin(b);
      const light = 1.036 - 0.21 * abs(t) ** 20 + 0.018 * sin(3 * a + 2 * b);
      return [...rind(form, a, b), ...surface('peel', u, 1 - v, light)];
    }, false, true);
    if (!full) return;
    // Five pointed sepals and a small dry cross section of the stalk.
    add(null, far ? 6 : 25, far ? 1 : 4, (u, v) => {
      const a = u * tau, r = (1 - v) * (0.117 + 0.037 * cos(5 * a));
      const y = 0.929 + v * 0.034 + r * r * 0.94;
      return [r * sin(a), y, r * cos(a), ...surface('stem', u, v, 0.61 + 0.37 * v)];
    }, false, true);
    if (!far) add(null, 12, 2, (u, v) => {
      const r = v === 1 ? 0 : 0.048 - 0.018 * v;
      return [r * sin(tau * u), v === 0 ? 0.939 : 0.992, r * cos(tau * u),
        ...surface(v === 1 ? 'kraft' : 'stem', u, v, 0.73)];
    }, false, true);
  });
  pigment(mesh, form);
  pigment(covered(mesh), form);
  bodies.set(key, mesh);
  return mesh;
}

const labels = new Map();
function sticker(form, tile) {
  const key = form + tile;
  if (!labels.has(key)) labels.set(key, shape('Pastille • ' + tile, (add, far) => {
    add(tile, far ? 9 : 24, far ? 2 : 5, (u, v) => {
      const x = v * sin(tau * u), y = v * cos(tau * u);
      const point = rind(form, 0.267 * x, 0.516 - 0.176 * y);
      return [...point.map((c) => c * 1.009), 0.5 + x * 0.49, 0.5 + y * 0.49];
    }, true, true);
  }, 8));
  return labels.get(key);
}

export function fruit(model, m, type, p, random, full, badge = false) {
  const [form, a, b, tile] = varieties[type];
  const tint = new THREE.Color(a).lerp(new THREE.Color(b), random()).multiplyScalar(0.906 + 0.195 * random());
  const obj = model.child([p.x, p.y, p.z], p.rotation, [p.r, p.l, p.r]);
  obj.put(body(form, full), m.flesh, [0, 0, 0], undefined, undefined, tint);
  if (badge) obj.put(sticker(form, tile), m.ribbon, [0, 0, 0]);
}

// Only put a label on an accessible face. Roll the fruit about its own
// polar axis, leaving its ellipsoid and its neighbours in place.
function showBadge(p, items, random) {
  const local = towardShopper.clone().applyQuaternion(p.rotation.clone().invert());
  const spin = Math.atan2(local.x, local.z) + (random() - 0.5) * 1.46;
  p.rotation.multiply(new THREE.Quaternion().setFromAxisAngle(up, spin));
  const face = new THREE.Vector3(0, 0.49, 0.87).applyQuaternion(p.rotation);
  if (face.dot(towardShopper) < 0.46) return false;
  const q = new THREE.Vector3(p.x, p.y, p.z).addScaledVector(face, p.r + 0.004);
  return items.every((b) => p === b || Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) > b.r + 0.009);
}

export function fruitPoses({ type, seed }, trim = offsets[seed]) {
  const items = loosePile(type, seed);
  const random = randomSource(seed + 4723);
  const rate = type === 'citronFeuilles' ? 0.96 : type === 'navelFeuilles' ? 0.62 : 0;
  const badgeRate = varieties[type][4] ?? 0;
  for (const p of items) {
    const top = p.y + p.ry;
    p.full = top > 0.104;
    // Leave a narrow allowance for lobes, especially on the rough cédrat.
    p.r *= type === 'cedrat' ? 0.974 : 0.987;
    p.l *= 0.992;
    p.branch = rate && top > 0.133 && abs(p.axis.y) > 0.36 && random() < rate;
    const badge = !p.branch && top > 0.14 && random() < badgeRate;
    p.rotation.multiply(toPole);
    if ((p.branch || badge) && p.axis.dot(towardShopper) < 0) p.rotation.multiply(flip);
    p.badge = badge && showBadge(p, items, random);
  }
  if (trim) items.forEach((p, i) => { p.y += trim[i] * 0.0001; });
  return items;
}

export function fillLoose(model, m, spec) {
  const items = fruitPoses(spec);
  const random = randomSource(spec.seed + 731);
  const shoot = spec.type === 'citronFeuilles' ? lemonSprig : sprig;
  for (const p of items) {
    fruit(model, m, spec.type, p, random, p.full, p.badge);
    if (p.branch) shoot(model, m, p, items, random);
  }
}
