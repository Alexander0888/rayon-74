import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { tau } from '../../model.js';
import { shape, withDetailLevels } from '../champignons/surface.js';
import { looseBerries, punnetFruit, traySizes } from './packing.js';

const { sin, cos, abs, PI, exp } = Math;
const up = new THREE.Vector3(0, 1, 0);
const twig = shape('Rafle', (add, far) => {
  add(13, far ? 4 : 7, 2, (u, v) => {
    const r = v === 1 ? 0 : 1 - 0.25 * v;
    return [r * sin(tau * u), Math.min(1, v * 2), r * cos(tau * u)];
  }, false, true);
});

function stem(model, m, a, b, r, tint) {
  const dir = b.clone().sub(a);
  model.put(twig, m.flesh, a.toArray(), [r, dir.length(), r],
    new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()), tint);
}

// A smooth, indexed icosahedron is enough for the small fruit seen from
// the opposite aisle. Reuse it for the drupelets on the close-up model.
const poly = new THREE.IcosahedronGeometry();
poly.deleteAttribute('normal');
poly.deleteAttribute('uv');
const seed = mergeVertices(poly);
seed.computeVertexNormals();

function bead(name, tile, brightness = 1) {
  const geometry = seed.clone();
  geometry.name = name;
  const xyz = geometry.attributes.position;
  const uv = new THREE.BufferAttribute(new Float32Array(xyz.count * 2), 2);
  const rgb = new THREE.BufferAttribute(new Float32Array(xyz.count * 3).fill(brightness), 3);
  for (let i = 0; i < xyz.count; i++) {
    uv.setXY(i, ((tile % 4) + 0.5 + 0.43 * xyz.getX(i)) / 4,
      1 - (Math.floor(tile / 4) + 0.5 - 0.43 * xyz.getY(i)) / 4);
  }
  geometry.setAttribute('uv', uv);
  geometry.setAttribute('color', rgb);
  return geometry;
}

function detail(geometry, tile) {
  return withDetailLevels(geometry, bead(geometry.name, tile));
}

// The little star is part of the blueberry's skin. Deepen the recess in
// the middle and lift the five tips into a scalloped rim around it.
const blueberry = detail(shape('Myrtille', (add) => {
  add(0, 12, 9, (u, v) => {
    const a = tau * u, b = (v - 0.5) * PI;
    const r = cos(b), t = sin(b);
    const ring = exp(-(((r - 0.275) / 0.105) ** 2));
    const crown = t > 0 ? ring * (0.097 + 0.063 * cos(a * 5)) - 0.136 * exp(-32 * r * r) : 0;
    return [sin(a) * r, t * 0.967 + crown, cos(a) * r, u, 1 - v, 1.03 - 0.26 * abs(t) ** 16];
  }, false, true);
}), 0);

// The stalk end is dimpled, the opposite pole is slightly pointed.
const cherry = detail(shape('Cerise', (add) => {
  add(5, 15, 11, (u, v) => {
    const a = tau * u, b = (v - 0.5) * PI, t = sin(b), r = cos(b);
    const lobes = 1 + 0.037 * t - 0.022 * cos(a * 2);
    const y = t - (t > 0 ? 0.235 * exp(-r * r * 12) : 0);
    return [sin(a) * r * lobes, y, cos(a) * r * lobes, u, 1 - v];
  }, false, true);
}), 5);

function berry(tile, name) {
  return detail(shape(name, (add) => {
    add(tile, tile === 4 ? 9 : 13, tile === 4 ? 6 : 9, (u, v) => {
      const a = tau * u, b = PI * (v - 0.5), r = cos(b);
      return [r * sin(a), sin(b), r * cos(a), u, 1 - v];
    }, false, true);
  }), tile);
}
const gold = berry(6, 'Grain blanc'), blush = berry(7, 'Grain rosé'), plum = berry(14, 'Grain rouge');
const currant = berry(4, 'Raisinet');

// A single instanced surface per type, including all its individual drupelets.
// The raspberry has an open receptacle, the blackberry a filled, longer core.
function bramble(dark) {
  const name = dark ? 'Mûre' : 'Framboise', tile = dark ? 3 : 2;
  const rows = dark ? [5, 8, 9, 9, 8, 5] : [5, 7, 8, 9, 10];
  const core = shape(name, (add) => {
    add(tile, 10, 6, (u, v) => {
      const b = PI * (v - 0.5), a = tau * u;
      const r = cos(b) * (dark ? 0.79 : 0.78 + 0.23 * sin(b));
      const y = dark ? sin(b) : sin(b) - 0.54 * Math.max(0, sin(b)) ** 7;
      return [r * sin(a), y, r * cos(a), u, 1 - v, 0.31];
    }, false, true);
  });
  const parts = [core];
  rows.forEach((count, j) => {
    const y = -0.742 + j * 1.45 / (rows.length - 1), radius = 0.245 + 0.017 * cos(j * 2.3);
    const width = dark ? 0.766 - 0.602 * y ** 2 : 0.743 + 0.145 * y - 0.29 * y ** 2;
    for (let i = 0; i < count; i++) {
      const a = tau * (i + 0.45 * j) / count;
      const light = 0.852 + 0.223 * sin(j * 47 + 5.1 * i);
      parts.push(bead(name, tile, light).rotateY(a).scale(radius, radius * 1.056, radius)
        .translate(width * sin(a), y, width * cos(a)));
    }
  });
  const fruit = mergeGeometries(parts);
  // Keep the outside of each drupelet inside the packing radius, even
  // when the open end of a raspberry faces the wall of its punnet.
  const p = new THREE.Vector3(), xyz = fruit.attributes.position;
  for (let i = 0; i < xyz.count; i++) {
    p.fromBufferAttribute(xyz, i);
    const d = p.length();
    if (d <= 0.93) continue;
    p.setLength(0.93 + 0.07 * Math.tanh((d - 0.93) / 0.07));
    xyz.setXYZ(i, p.x, p.y, p.z);
  }
  fruit.name = name;
  return detail(fruit, tile);
}
const blackberry = bramble(true), raspberry = bramble(false);

function grape(type, { x, z }, random) {
  const sun = 0.5 + 0.24 * sin(x * 37 + z * 11) + 0.24 * sin(z * 41 - x * 9);
  if (type === 'napoleon') {
    // The small, paler bunch beside the black cherries is visible in 11:21:27.
    if ((x - 0.103) ** 2 + (z + 0.221) ** 2 < 0.0032) return [gold, 0xfff4c4];
    const warmth = sun * 0.606 + 0.394 * random();
    if (warmth > 0.775) return [gold, 0xffc89c];
    const tint = new THREE.Color(0x9c7be8).lerp(new THREE.Color(0xffd8a8), warmth);
    return [blush, tint.multiplyScalar(0.94 + warmth * 0.85)];
  }
  if (type === 'redGrapes' || (type === 'duoGrapes' && x > 0)) return [plum, 0xf7c2e2];
  if (type === 'aledo') return [gold, new THREE.Color(0xdeffc4).lerp(new THREE.Color(0xffd9bd), sun)];
  return [gold, 0xd2ffb6];
}

// Follow the shoulder of each bunch. Every short lateral stem ends on
// a visible berry. The thicker cut end extends beyond the first fork.
function bunch(model, m, all, x, z, span, random, lid) {
  const angle = random() * tau;
  const radius = span * 0.035;
  const nearby = all.filter((p) => abs(p.x - x) < 2 * span && abs(p.z - z) < 2 * span);
  const tint = random() < 0.5 ? 0xf6f782 : 0xffce86;
  const reach = (u, v) => [x + span * (u * sin(angle) + v * cos(angle)), z + span * (u * cos(angle) - v * sin(angle))];
  const points = [], ends = [];
  const steps = span > 0.04 ? 7 : 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, u = (t - 0.5) * 1.91;
    const v = 0.223 * sin(5.2 * t) + 0.12 * (random() - 0.5);
    const [cx, cz] = reach(u, v);
    const [tx, tz] = reach(u, v + (i % 2 ? 1 : -1) * (0.26 + 0.38 * random()));
    let high = 0, end, best = -Infinity;
    for (const p of nearby) {
      const distance = Math.hypot(cx - p.x, cz - p.z);
      const score = p.y + p.r - 0.895 * Math.hypot(tx - p.x, tz - p.z);
      high = Math.max(high, p.y + p.r - 0.53 * distance);
      if (!ends.includes(p) && score > best) {
        best = score;
        end = p;
      }
    }
    if (!end) return;
    const lift = span * (i === 0 ? 0.326 : 0.154 + 0.055 * random());
    const y = Math.min(lid - radius * 1.4, Math.max(high, end.y + end.r) + lift);
    points.push(new THREE.Vector3(cx, y, cz));
    ends.push(end);
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], p = ends[i];
    const girth = radius * (1.29 - 0.77 * i / steps);
    stem(model, m, a, b, girth, tint);
    const end = new THREE.Vector3(p.x, p.y + 0.903 * p.r, p.z);
    const bend = b.clone().lerp(end, 0.64);
    bend.x += 0.121 * span * (random() - 0.5);
    bend.y = Math.min(lid - radius, bend.y + 0.085 * span);
    stem(model, m, b, bend, radius * 0.532, 0xffea9f);
    stem(model, m, bend, end, radius * 0.428, 0xffefc2);
  }
}

function cherryStalk(model, m, p, q, items, random) {
  const dir = up.clone().applyQuaternion(q);
  const centre = new THREE.Vector3(p.x, p.y, p.z);
  const start = centre.clone().addScaledVector(dir, p.r * 0.735);
  const bend = centre.clone().addScaledVector(dir, p.r + 0.011);
  const tip = bend.clone().addScaledVector(dir, 0.02 + 0.012 * random());
  tip.y -= 0.013;
  tip.x += 0.009;
  if (abs(tip.x) > 0.174 || abs(tip.z) > 0.268) return;
  for (const b of items) {
    if (b === p || abs(b.x - p.x) > 0.087 || abs(b.z - p.z) > 0.087) continue;
    const other = new THREE.Vector3(b.x, b.y, b.z);
    const hit = (a, end) => new THREE.Line3(a, end).closestPointToPoint(other, true, new THREE.Vector3())
      .distanceTo(other) < b.r + 0.001;
    if (hit(start, bend) || hit(bend, tip)) return;
  }
  stem(model, m, start, bend, 0.00083, 0xbcc765);
  stem(model, m, bend, tip, 0.0007, 0xf0d483);
}

const fruit = { blueberry, blueberryPremium: blueberry, raspberry, blackberry, currant, cherry };

export function clusters(model, m, type, random) {
  const tray = traySizes[type];
  const items = tray ? punnetFruit(type, random) : looseBerries(type, random);
  for (const p of items) {
    const [skin, color] = fruit[type] ? [fruit[type], 0xffffff] : grape(type, p, random);
    const tint = new THREE.Color(color).multiplyScalar(0.681 + 0.587 * random());
    if (type === 'blueberry') tint.multiplyScalar(0.61);
    if (type === 'cherry') tint.multiplyScalar(0.67);
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (random() - 0.5) * (skin === cherry ? 2.86 : 4.5), random() * tau, (random() - 0.5) * 1.98, 'YXZ',
    ));
    model.put(skin, m.flesh, [p.x, p.y, p.z], [p.r, p.r, p.r], rotation, tint);
    if (skin === cherry && p.y > 0.108 && random() < 0.57) cherryStalk(model, m, p, rotation, items, random);
  }
  if (!tray && type !== 'cherry') {
    for (const x of [-0.082, 0.082]) for (const z of [-0.194, -0.059, 0.064, 0.197]) {
      bunch(model, m, items, x + 0.047 * (random() - 0.5), z + 0.054 * (random() - 0.5), 0.052, random, 0.209);
    }
  } else if (type === 'currant' || type.endsWith('Grapes')) {
    for (const sign of [-1, 1]) {
      const span = type === 'currant' ? 0.015 : 0.023;
      bunch(model, m, items, sign * span, sign * 0.012, span, random, tray.height - 0.002);
    }
  }
}
