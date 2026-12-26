import * as THREE from 'three';
import { tau } from '../../model.js';
import { side, floor, end, patchwork, putHarvest } from './mesh.js';
import { bind, inside, point, tube, up } from './stems.js';

const { clamp, smoothstep } = THREE.MathUtils;
const { abs, cos, sin, sqrt, max, PI } = Math;

// The bottom bunches are laid lengthwise. Above them the crowns face
// alternate sides of the tray. Neighbouring bunches share the load.
function drop(bulbs, cx, cz, r, random, lower) {
  let best;
  for (let i = 0; i < 12; i++) {
    const x = clamp(cx + 0.033 * (random() - 0.5), r - side, side - r);
    const rear = !lower && x < 0.017 ? 0.233 : end;
    const z = clamp(cz + 0.033 * (random() - 0.5), r - rear, end - r);
    let y = floor + r;
    for (const b of bulbs) {
      const reach = r + b.r,
        dx = x - b.x,
        dz = z - b.z;
      const overlap = reach * reach - dx * dx - dz * dz;
      if (overlap > 0) y = max(y, b.y + sqrt(overlap));
    }
    const cost = y + 0.65 * Math.hypot(cx - x, cz - z) + 0.008 * random();
    if (!best || cost < best.cost) best = { x, y, z, r, cost };
  }
  bulbs.push(best);
  return best;
}

export function radishPile(random) {
  const bulbs = [],
    bunches = [];
  function bunch(x, z, angle, lower) {
    const dir = point(sin(angle), 0, cos(angle));
    const roots = [];
    for (let j = 0; j < 8; j++) {
      const a = tau * (j < 5 ? j / 5 : (j - 5) / 3 + 0.09) + angle;
      const radius = j < 5 ? 0.036 : 0.022;
      roots.push(drop(bulbs, x + radius * sin(a), z + radius * cos(a), 0.0184 + random() * 0.0043, random, lower));
    }
    const tie = point(x, Math.max(...roots.map((b) => b.y)) - 0.004, z).addScaledVector(dir, 0.059);
    inside(tie, 0.014);
    bunches.push({ roots, tie, dir, lower });
  }
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 3; i++) {
      const z = (row - 2) * 0.108 + 0.018 * (random() - 0.5);
      const direction = [0, PI, ((i - 1) * PI) / 2, 0, PI][row];
      bunch((i - 1) * 0.116, z, direction + (random() - 0.5) * 1.21, true);
    }
  }
  // Keep the red bulbs visible between the fans. Offset the middle
  // bunches instead of producing a continuous stripe of leaves.
  for (const [x, z, yaw] of [
    [-0.113, -0.188, 0.95],
    [0.113, -0.217, -1.21],
    [-0.012, -0.161, -1.54],
    [-0.127, -0.085, 0.51],
    [0.085, -0.102, -0.38],
    [-0.124, 0.051, 1.46],
    [0.13, 0.009, -1.28],
    [0.002, -0.014, -1.91],
    [-0.067, 0.129, -2.44],
    [0.106, 0.11, -1.71],
    [-0.12, 0.219, 2.23],
    [0.11, 0.221, -2.58],
    [0.003, 0.199, 1.71],
  ])
    bunch(x, z, yaw, false);
  return bunches;
}

const scarlet = [0xc20e32, 0xb40b32, 0xd1163b, 0xbd102e, 0xae1237].map((c) => new THREE.Color(c));
const rose = new THREE.Color(0xed8091),
  ivory = new THREE.Color(0xfce3b8);
const petiole = new THREE.Color(0xb8ca63),
  olive = new THREE.Color(0x739539);
const tint = [0x76aa34, 0x5c9536, 0x4a8b2d, 0x6da833, 0x548a27].map((c) => new THREE.Color(c));

function bulb(skin, stems, root, tie, random, lower) {
  const { x, y, z, r } = root;
  const centre = point(x, y, z);
  const axis = tie.clone().sub(centre);
  axis.y = clamp(axis.y, 0.003, 0.031);
  axis.normalize();
  const right = up.clone().cross(axis).normalize(),
    above = axis.clone().cross(right);
  const phase = random() * tau,
    pigment = scarlet[Math.floor(random() * scarlet.length)];
  const color = new THREE.Color();
  skin.grid(
    lower ? 12 : 16,
    lower ? 10 : 12,
    (u, v) => {
      const a = u * tau,
        t = PI * (v - 0.5);
      const flare = 1.008 + 0.022 * cos(3 * a + phase + t) + 0.014 * sin(2 * a - 2 * t + phase);
      const radius = r * Math.pow(max(0, cos(t)), 0.93) * flare;
      const along = r * sin(t) * (t > 0 ? 0.984 : 1.021);
      const cross = cos(a) * radius,
        height = sin(a) * radius;
      color
        .copy(pigment)
        .lerp(rose, 0.82 * (1 - smoothstep(v, 0.018, 0.179)))
        .lerp(olive, 0.59 * smoothstep(v, 0.868, 1))
        .multiplyScalar(0.844 + 0.164 * sin(a));
      return [
        x + right.x * cross + above.x * height + axis.x * along,
        y + above.y * height + axis.y * along,
        z + right.z * cross + above.z * height + axis.z * along,
        color,
      ];
    },
    { closed: true, step: 3 },
  );
  const tip = centre.clone().addScaledVector(axis, -0.989 * r);
  const bend = inside(
    tip
      .clone()
      .addScaledVector(axis, -0.012)
      .addScaledVector(right, 0.008 * cos(phase)),
    0.0016,
  );
  const tail = inside(
    bend
      .clone()
      .addScaledVector(axis, -0.009 - random() * 0.018)
      .addScaledVector(right, 0.016 * sin(phase)),
    0.0012,
  );
  tail.y = max(floor + 0.0015, tail.y - 0.011 * random());
  tube(stems, new THREE.QuadraticBezierCurve3(tip, bend, tail), 7, 5, 0.00165, 0.00013, rose, ivory);
  return centre.addScaledVector(axis, 0.9 * r);
}

// A flexible leaf folds over the bulbs beneath it. Continue the top of
// each sphere along the tangent at 45° so a blade can bridge the gap
// instead of being pierced by a bulb near the leaf tip.
function drape(bunches) {
  const caps = bunches.flatMap((b) => b.roots);
  const nearby = Array.from({ length: 15 * 24 }, () => []);
  const cell = (x, z) => Math.floor((x + 0.21) * 34) + 15 * Math.floor((z + 0.31) * 34);
  for (const b of caps) {
    const k = cell(b.x, b.z);
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) nearby[k + 15 * j + i]?.push(b);
  }
  return (p, level, gap) => {
    let top = Infinity,
      bottom = floor + 0.002;
    const neighbours = nearby[cell(p.x, p.z)];
    for (const b of neighbours) {
      const r = b.r + gap;
      const d2 = (p.x - b.x) ** 2 + (p.z - b.z) ** 2;
      const h = d2 < 0.5 * r * r ? sqrt(r * r - d2) : Math.SQRT2 * r - sqrt(d2);
      if (b.y <= level) bottom = max(bottom, b.y + h);
      else top = Math.min(top, b.y - h);
    }
    p.y = max(floor + 0.002, clamp(p.y, Math.min(top, bottom), top));
    // If two neighbouring roots close the vertical gap, allow the
    // blade to slide sideways around them instead of cutting through.
    for (let i = 0; i < 12 && bottom > top; i++) {
      let moved = false;
      for (const b of neighbours) {
        const dx = p.x - b.x,
          dy = p.y - b.y,
          dz = p.z - b.z;
        const d = dx * dx + dy * dy + dz * dz,
          r = b.r + 0.0026;
        if (d >= r * r) continue;
        const s = r / max(0.00001, sqrt(d));
        p.set(b.x + dx * s, b.y + dy * s, b.z + dz * s);
        moved = true;
      }
      if (!moved) break;
      inside(p, 0.0018);
    }
    return p;
  };
}

function foliage(mesh, base, yaw, length, width, lift, random, lower, settle, level, gap) {
  const dx = sin(yaw),
    dz = cos(yaw),
    roll = (random() - 0.5) * 0.72;
  const phase = random() * tau;
  const green = tint[Math.floor(random() * tint.length)],
    color = new THREE.Color();
  const arc = 0.008 + random() * 0.013;
  mesh.grid(
    lower ? 6 : 12,
    lower ? 9 : 18,
    (u, v) => {
      const q = 2 * u - 1;
      const scallop = 0.059 * sin(32 * v + q * 2 + phase) + 0.028 * cos(47 * v + phase);
      const terminal = Math.pow(max(0, sin(PI * v ** 1.63)), 0.43);
      const lobes = 0.207 * Math.exp(-(((v - 0.275 + 0.04 * q) / 0.09) ** 2));
      const spread = width * (0.025 + terminal + lobes) * (1 + scallop);
      const cross = spread * q + 0.009 * v * v * cos(phase);
      const wave = sin(24 * v + 4 * q + phase) * sin(5 * v - 2 * q);
      const h =
        lift * v +
        arc * sin(PI * v) +
        spread * (q * roll + q * q * (0.236 + 0.123 * wave) + 0.043 * wave - 0.064 * Math.exp(-24 * q * q));
      const along = v * length - spread * q * q * 0.18;
      const p = inside(point(base.x + dx * along + dz * cross, base.y + h, base.z + dz * along - dx * cross));
      settle(p, level, gap + 0.0013 * wave);
      color
        .copy(green)
        .lerp(petiole, 0.48 * (1 - v) ** 2)
        .multiplyScalar(0.86 + 0.13 * v + 0.094 * q);
      return [p.x, p.y, p.z, color, 0.506 + 0.488 * u, 0.504 + 0.49 * v];
    },
    { step: 3 },
  );
}

export function radishCrate(model, m, random, assets) {
  const skin = patchwork('Radis rouges'),
    leaves = patchwork('Feuilles de radis'),
    stems = patchwork('Liens et racines');
  const bunches = radishPile(random);
  const settle = drape(bunches);
  for (const { roots, tie, dir, lower } of bunches) {
    const yaw = Math.atan2(dir.x, dir.z);
    roots.forEach((root, j) => {
      const crown = bulb(skin, stems, root, tie, random, lower);
      const a = (j * tau) / roots.length;
      const knot = tie.clone().add(point(0.0068 * dir.z * cos(a), 0.0046 * sin(a), -0.0068 * dir.x * cos(a)));
      const angle = yaw + (random() - 0.5) * 1.73;
      const level = tie.y - 0.017 + 0.012 * sin(a);
      const gap = 0.0061 + 0.0019 * cos(2 * a + angle);
      const base = settle(
        inside(knot.clone().add(point(0.019 * sin(angle), 0.019 * random() - 0.015, 0.019 * cos(angle)))),
        level,
        gap,
      );
      const path = new THREE.CatmullRomCurve3([
        crown,
        crown
          .clone()
          .lerp(knot, 0.54)
          .add(point(0, 0.005, 0)),
        knot,
        base,
      ]);
      tube(stems, path, lower ? 5 : 9, 5, 0.0027, 0.0011, petiole, olive);
      const reach = (lower ? 0.079 : 0.058) + random() * 0.034;
      foliage(
        leaves,
        base,
        angle,
        reach,
        (lower ? 0.026 : 0.017) + random() * 0.013,
        0.026 * random() - 0.043,
        random,
        lower,
        settle,
        level,
        gap,
      );
    });
    bind(stems, tie, dir.x, dir.z, 0.0098);
  }
  putHarvest(model, [skin, assets.radish.skin], [leaves, m.leaf], [stems, m.stem]);
}
