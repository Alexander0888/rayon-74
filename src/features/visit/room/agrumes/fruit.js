import * as THREE from 'three';
import { randomSource, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { sprig } from '../clementines/fruit.js';
import { roundBody, roundPoint, roundProfile } from './roundFruit.js';
import { loosePile } from './packing.js';
import { offsets } from './seating.js';
import { lemonSprig } from './leaves.js';
import { lemonBody, lemonPoint, lemonProfile } from './lemon.js';

const { abs, sin, cos, PI } = Math;
const toPole = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2);
const flip = new THREE.Quaternion(1, 0, 0, 0);
const up = new THREE.Vector3(0, 1, 0);
const towardShopper = new THREE.Vector3(0, 1, 0.52).normalize();

// Equator, stem and blossom end vary independently. The last two entries
// select a sticker from the print sheet and its frequency on exposed fruit.
const varieties = {
  navelBio:       [0xf88806, 0xffa60f, 17, 0.13],
  chocolat:       [0x68720f, 0x9c8419, 18, 0.21],
  navelFeuilles:  [0xff7803, 0xff9908],
  grapefruit:     [0xff9e32, 0xffbe4d, 23, 0.19],
  navel:          [0xf98008, 0xff9e0b, 20, 0.32],
  orangePremium:  [0xf87804, 0xff970b, 19, 0.31],
  tarocco:        [0xff9004, 0xffaf10, 21, 0.4],
  moro:           [0xf28208, 0xffae0a],
  citronFeuilles: [0xffc20a, 0xffdb1b, 22, 0.14],
  lime:           [0x28720a, 0xaabb11],
  citron:         [0xffb900, 0xffcf07],
  citronBio:      [0xecc50c, 0xffe43c, 17, 0.32],
  bergamote:      [0x72990b, 0xe8c216, 22, 0.27],
  cedrat:         [0xdab632, 0xffe57d, 22, 0.18],
  orangeFilet:    [0xfc7806, 0xffa615],
  limeFilet:      [0x237411, 0x9abd12],
  citronFilet:    [0xffba01, 0xffd70a],
};

const labels = new Map();
function sticker(profile, tile, pointAt) {
  const key = profile.key + '-' + tile;
  if (!labels.has(key)) labels.set(key, shape('Pastille • ' + tile, (add, far) => {
    add(tile, far ? 9 : 24, far ? 2 : 5, (u, v) => {
      const x = v * sin(tau * u), y = v * cos(tau * u);
      const latitude = 0.516 - 0.176 * y;
      const point = pointAt(profile, 0.267 * x, 0.5 + latitude / PI);
      return [...point.map((c) => c * 1.009), 0.5 + x * 0.49, 0.5 + y * 0.49];
    }, true, true);
  }, 8));
  return labels.get(key);
}

export function fruit(model, m, type, p, random, full, badge = false) {
  const [a, b, tile] = varieties[type];
  const tint = new THREE.Color(a).lerp(new THREE.Color(b), random()).multiplyScalar(0.906 + 0.195 * random());
  const obj = model.child([p.x, p.y, p.z], p.rotation, [p.r, p.l, p.r]);
  const lemon = type.startsWith('citron') || type === 'cedrat';
  const profile = lemon ? lemonProfile(type, p) : roundProfile(type, p);
  obj.put(lemon ? lemonBody(profile, full) : roundBody(profile, full), m.flesh, [0, 0, 0], undefined, undefined, tint);
  if (badge) obj.put(sticker(profile, tile, lemon ? lemonPoint : roundPoint), m.ribbon, [0, 0, 0]);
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
  const badgeRate = varieties[type][3] ?? 0;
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
