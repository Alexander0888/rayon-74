import * as THREE from 'three';
import { Model, tau } from '../model.js';
import { wallRadius } from './olivePackage.js';
import { packedServing } from './oliveShading.js';

const up = new THREE.Vector3(0, 1, 0);

// Radius, axial position and baked occlusion. The last rings turn back
// into the fruit for the opening left by the stone.
const bowl = [[0, -1, .46], [.55, -.85, .78], [.89, -.48, .94], [1, .01, 1], [.905, .49, 1]];
const tip = [[.65, .807, .98], [.32, .958, .89], [0, .966, .35]];
const pit = [[.61, .825, 1], [.332, .953, 1.05], [.235, .905, .51], [.212, .651, .078], [0, .577, .018]];

// The end points are single vertices. Each intermediate ring has a full
// revolution of samples. The coarser silhouettes use a subset of those points.
function shellIndices(segments, last, rings, sides) {
  const indices = [];
  const top = 1 + (last - 1) * segments;
  function edge(j, i) {
    if (j === 0) return 0;
    if (j === last) return top;
    return 1 + (j - 1) * segments + Math.round(i * segments / sides) % segments;
  }
  for (let row = 1; row < rings.length; row++) {
    const y = rings[row - 1], next = rings[row];
    for (let i = 0; i < sides; i++) {
      const a = edge(y, i), b = edge(y, i + 1);
      const c = edge(next, i + 1), d = edge(next, i);
      if (y !== 0) indices.push(a, b, c);
      if (next !== last) indices.push(a, c, d);
    }
  }
  return indices;
}

function fruitMesh(profile, segments, wrinkle = 0) {
  const points = [], color = [];
  for (const [radius, height, shade] of profile) {
    const steps = radius ? segments : 1;
    for (let i = 0; i < steps; i++) {
      const angle = tau * i / segments;
      const fold = Math.sin(5 * angle + 1.8 * height) * Math.cos(3 * angle - height);
      const r = radius * (1 + .027 * Math.sin(3 * angle + height) + wrinkle * fold);
      points.push(Math.sin(angle) * r + .052 * height ** 2, height, Math.cos(angle) * r);
      const light = shade * (.946 + .054 * Math.sin(2 * angle + 1.79 * height) + wrinkle * 1.84 * fold);
      color.push(light * (1.025 - height * .022), light, light * .98);
    }
  }
  const rows = profile.map((_, i) => i);
  const last = rows.length - 1;
  const indices = shellIndices(segments, last, rows, segments);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData.medium = segments < 12 ? indices : shellIndices(segments, last, rows, segments / 2);
  const outline = last > 5 ? [0, 2, 3, 5, last] : rows;
  geometry.userData.distant = segments <= 4 ? [] : shellIndices(segments, last, outline, 5);
  return geometry;
}

export function fruitShapes() {
  return {
    whole: fruitMesh([...bowl, ...tip], 18),
    wrinkled: fruitMesh([...bowl, ...tip], 20, .142),
    pitted: fruitMesh([...bowl, ...pit], 16),
    half: fruitMesh([[0, -1, .54], [.782, -.651, .97], [1, .38, 1], [.97, .65, 1.16],
      [.742, .696, 1.4], [.586, .486, .68], [.41, -.183, .31], [0, -.317, .37]], 16),
    bean: fruitMesh([[0, -.92, .65], [.785, -.74, .85], [1, 0, 1], [.833, .735, 1], [0, .961, 1]], 12),
    pepper: fruitMesh([[0, -.97, .48], [.924, -.85, .81], [1, .24, 1], [.892, .81, 1], [0, .854, .81]], 10, .092),
    sliver: fruitMesh([[0, -.91, .62], [.71, -.49, .91], [1, .24, 1], [0, 1, .87]], 9),
    flake: fruitMesh([[0, -1, .65], [1, -.22, 1.04], [0, .96, .89]], 4),
  };
}

function reach(piece, x, z) {
  const dot = x * piece.axis.x + z * piece.axis.z;
  return Math.sqrt(piece.r * piece.r + (piece.length ** 2 - piece.r ** 2) * dot * dot);
}

// Settle an irregular layer against the tapered wall. The long axis of
// each olive affects the spacing. This runs only when creating a template.
function settle(layer, spec, y) {
  const power = spec.shape === 'tray' ? 2.55 : spec.shape === 'pot' ? 2.35 : 2;
  const wall = wallRadius(spec.shape, y) * .49;
  for (const p of layer) {
    p.rx = spec.width * wall - reach(p, 1, 0);
    p.rz = spec.depth * wall - reach(p, 0, 1);
  }
  for (let step = 0; step < 13; step++) {
    for (let i = 0; i < layer.length; i++) {
      const p = layer[i];
      for (let j = 0; j < i; j++) {
        const q = layer[j], dx = p.x - q.x, dz = p.z - q.z;
        const distance = Math.hypot(dx, dz) || .0001;
        const x = dx / distance, z = dz / distance;
        const gap = (reach(p, x, z) + reach(q, x, z)) * .986 - distance;
        if (gap <= 0) continue;
        const push = gap * .456;
        p.x += x * push;
        p.z += z * push;
        q.x -= x * push;
        q.z -= z * push;
      }
    }
    for (const p of layer) {
      const scale = (Math.abs(p.x / p.rx) ** power + Math.abs(p.z / p.rz) ** power) ** (1 / power);
      if (scale > 1) {
        p.x /= scale;
        p.z /= scale;
      }
    }
  }
}

const pick = (random, options) => options[Math.floor(random() * options.length)];

function dressing(fruit, m, spec, kind, random) {
  if (kind === 'pitted' && spec.filling) {
    fruit.put(m.sliver, m.flesh, [0, .864, 0], [.234, .195, .214], [.05, 0, .078], spec.filling);
  }
  if (!spec.herbs) return;
  const count = Math.floor((.7 + random()) * spec.herbs);
  for (let i = 0; i < count; i++) {
    const angle = tau * random(), y = random() * 1.215 - .67;
    const r = Math.sqrt(1 - y * y);
    const normal = new THREE.Vector3(r * Math.sin(angle), y, r * Math.cos(angle));
    const tilt = new THREE.Quaternion().setFromUnitVectors(up, normal);
    const size = .037 + .057 * random();
    tilt.multiply(new THREE.Quaternion().setFromAxisAngle(up, random() * tau));
    const tint = random() < .14 ? 0xffdd99 : pick(random, [0x325c0b, 0x477121, 0x21430d, 0x73522a]);
    fruit.put(m.flake, m.flesh, normal.multiplyScalar(.982).toArray(), [size, .038, size * 2.14], tilt, tint);
  }
}

export function filling(m, spec, random) {
  const model = new Model();
  const { width, height, depth, layers, radius, elongation = 1.23, kind = 'pitted' } = spec;
  const step = height * .853 / layers.length;
  for (const [level, count] of layers.entries()) {
    const layer = [];
    const y = height * .036 + (level + .5) * step;
    const phase = random() * tau;
    for (let i = 0; i < count; i++) {
      const angle = phase + i * 2.39996323, span = .395 * Math.sqrt((i + .47) / count);
      const x = width * span * Math.cos(angle), z = depth * span * Math.sin(angle);
      const addition = spec.mix && i % spec.mix.every === 2 ? spec.mix : null;
      const shape = addition?.kind ?? kind;
      const r = radius * (.894 + .212 * random()) * (addition ? .804 : 1);
      const length = r * ((shape === 'half' ? .676 : elongation) + (random() - .5) * .18);
      const yaw = random() * tau;
      const elevation = shape === 'bean' ? 1.44 : shape === 'half' ? 1.42 - 2.06 * random() : (random() - .31) * 1.72;
      const axis = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - elevation, yaw);
      const tint = pick(random, addition?.fruit ?? spec.fruit);
      layer.push({ x, z, axis, length, r, shape, tint });
    }
    settle(layer, spec, y / height);
    for (const { x, z, axis, length, r, shape, tint } of layer) {
      const rise = Math.sqrt(r * r + (length * length - r * r) * axis.y ** 2);
      const garnish = shape === 'sliver' || shape === 'pepper';
      const half = step * (.48 + .078 * random()) * (garnish ? .708 : 1);
      const scale = half / rise;
      const stagger = (random() - .55) * step * .294;
      const center = THREE.MathUtils.clamp(y + stagger, height * .032 + half, height * .928 - half);
      const color = new THREE.Color(tint).multiplyScalar(.97 - .135 * (layers.length - level - 1));
      const rotation = new THREE.Quaternion().setFromUnitVectors(up, axis);
      const root = model.child([x, center, z], [0, 0, 0], [1, scale, 1]);
      const cross = shape === 'half' ? 1.36 : garnish ? .54 : 1;
      const fruit = root.child([0, 0, 0], rotation, [r, length, r * cross]);
      fruit.put(m[shape], m.flesh, [0, 0, 0], [1, 1, 1], [0, 0, 0], color.getHex());
      dressing(fruit, m, spec, shape, random);
    }
  }
  return packedServing(model, spec);
}
