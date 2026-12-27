import * as THREE from 'three';
import { lathe, Model } from '../model.js';
import { assembly, pressed, quarter } from './geometry.js';
import { rollMounts } from './layout.js';
import { bagFilm, filmMaterial } from './film.js';
import { powderCoat, woundPlastic } from './finish.js';

const black = 0x181a1e,
  grey = 0x30343a,
  steel = 0x414751;
const origin = [0, 0, 0];

// The stock passes through the two windows on either side of the pinching
// tabs. The ends remain open so the roll can slide out along its spindle.
function casing({ put, block, pin, far }) {
  const fold = new THREE.Shape()
    .moveTo(-0.011, 0.063)
    .lineTo(-0.06, 0.036)
    .lineTo(-0.06, -0.036)
    .lineTo(-0.011, -0.063)
    .lineTo(-0.0107, -0.0606)
    .lineTo(-0.0579, -0.0348)
    .lineTo(-0.0579, 0.0348)
    .lineTo(-0.0107, 0.0606)
    .closePath();
  put(pressed(fold, 0.304, far ? 0 : 0.00036), steel, 0, 0, 0, 0, -quarter);

  for (const s of [-1, 1]) {
    // Radiused notches in the lip and the pair of triangular tear guides.
    const lip = new THREE.Shape()
      .moveTo(-0.152, -0.058)
      .lineTo(0.152, -0.058)
      .lineTo(0.152, 0.028)
      .lineTo(0.126, 0.028)
      .lineTo(0.126, 0.014)
      .quadraticCurveTo(0.126, 0.008, 0.12, 0.008)
      .lineTo(0.058, 0.008)
      .quadraticCurveTo(0.052, 0.008, 0.052, 0.014)
      .lineTo(0.052, 0.028)
      .lineTo(-0.052, 0.028)
      .lineTo(-0.052, 0.014)
      .quadraticCurveTo(-0.052, 0.008, -0.058, 0.008)
      .lineTo(-0.12, 0.008)
      .quadraticCurveTo(-0.126, 0.008, -0.126, 0.014)
      .lineTo(-0.126, 0.028)
      .lineTo(-0.152, 0.028)
      .closePath();
    put(pressed(lip, 0.002, far ? 0 : 0.0004), steel, 0, s * 0.0418, 0.043, quarter + s * 0.363);
    const blade = new THREE.Shape()
      .moveTo(-0.052, 0.032)
      .lineTo(0.052, 0.032)
      .quadraticCurveTo(0.052, 0.018, 0.037, 0.013)
      .lineTo(0.005, 0.003)
      .quadraticCurveTo(0, 0.001, -0.005, 0.003)
      .lineTo(-0.037, 0.013)
      .quadraticCurveTo(-0.052, 0.018, -0.052, 0.032)
      .closePath();
    put(pressed(blade, 0.002, far ? 0 : 0.00045), 0x484e57, 0, 0, 0.0692, s > 0 ? 0 : Math.PI);
    const corner = new THREE.Shape()
      .moveTo(0.126, 0.032)
      .lineTo(0.152, 0.032)
      .lineTo(0.152, -0.032)
      .lineTo(0.126, -0.032)
      .lineTo(0.126, -0.019)
      .lineTo(0.136, 0)
      .lineTo(0.126, 0.019)
      .closePath();
    put(pressed(corner, 0.0022, far ? 0 : 0.00042), steel, 0, 0, 0.069, 0, s > 0 ? 0 : Math.PI);
    // Ears stop at the spindle. The circular core remains visible end-on.
    block(black, s * 0.137, 0, -0.031, 0.0032, 0.017, 0.058, 0.001);
    pin(black, s * 0.137, 0, 0, 0.014, 0.0033, 'x', 24);
  }

  // Open square post, two opposed channel clips and a short return arm.
  block(black, 0, -0.248, -0.14, 0.017, 0.599, 0.017, 0.0011);
  for (const s of [-1, 1]) {
    block(grey, 0, 0.052, -0.14 + s * 0.008, 0.017, 0.005, 0.0012);
    block(grey, s * 0.008, 0.052, -0.14, 0.0012, 0.005, 0.015);
    block(0x202329, 0, 0.012, -0.14 + s * 0.01, 0.062, 0.065, 0.003, 0.0009);
    for (const end of [-1, 1]) {
      block(black, end * 0.03, 0.012, -0.14 + s * 0.0175, 0.003, 0.065, 0.016, 0.0008);
    }
  }
  block(0x080809, 0, 0.0517, -0.14, 0.0148, 0.0006, 0.0148);
  block(black, 0, -0.019, -0.157, 0.06, 0.002, 0.015);
  block(black, 0, 0.006, -0.094, 0.036, 0.021, 0.071, 0.0014);
  block(grey, 0, 0.006, -0.062, 0.062, 0.057, 0.005, 0.0016);
  block(black, 0, -0.52, -0.14, 0.022, 0.095, 0.023, 0.001);
}

function support(side, far) {
  return assembly(
    'Étrier de fixation',
    ({ pin, block }) => {
      block(0x1d1e22, -side * 0.014, -0.52, -0.14, 0.008, 0.088, 0.049, 0.0017);
      if (far) {
        block(black, 0, -0.48, -0.116, 0.01, 0.01, 0.014);
        return;
      }
      for (const y of [-0.488, -0.551])
        for (const z of [-0.157, -0.123]) {
          pin(black, -side * 0.007, y, z, 0.005, 0.008, 'x', 12);
          pin(0x55575d, -side * 0.0025, y, z, 0.0035, 0.002, 'x', 8);
        }
      pin(black, 0, -0.48, -0.121, 0.0037, 0.019, 'z');
      pin(grey, 0, -0.48, -0.111, 0.005, 0.004, 'z', 8);
    },
    far,
  );
}

// Section through the wound film and its kraft tube. Vary the radius over
// a few turns at the ends, rather than painting a flat disc on the housing.
function roll(radius, far) {
  return assembly('Rouleau et mandrin creux', ({ put }) => {
    const turns = far ? 1 : 8;
    const profile = [[0.014, -0.13]];
    for (let i = 0; i <= turns; i++)
      profile.push([0.015 + ((radius - 0.016) * i) / turns, -0.131 + 0.00035 * (i % 2)]);
    profile.push([radius, -0.13], [radius, 0.13]);
    for (let i = turns; i >= 0; i--)
      profile.push([0.015 + ((radius - 0.016) * i) / turns, 0.131 - 0.00035 * (i % 2)]);
    profile.push([0.014, 0.13], [0.014, -0.13]);
    const wound = put(lathe(profile, far ? 14 : 40), 0xf8f6f2, 0, 0, 0, 0, 0, quarter);
    const { position, color } = wound.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const light = 0.24 + 0.51 * Math.max(0, 1 - (y / radius) ** 2) + 0.04 * Math.sin(3271 * x + 120 * y);
      color.setXYZ(i, light, light * 0.988, light * 0.967);
      position.setX(i, x + 0.00056 * Math.sin(y * 418 + z * 236));
    }
    const tube = (r, inner, length, tint) =>
      put(
        lathe(
          [
            [inner, -length],
            [r, -length],
            [r, length],
            [inner, length],
            [inner, -length],
          ],
          far ? 12 : 32,
        ),
        tint,
        0,
        0,
        0,
        0,
        0,
        quarter,
      );
    tube(0.0148, 0.0125, 0.1325, 0x836246);
    tube(0.0124, 0.0105, 0.162, black);
  });
}

const styles = { short: 0.048, split: 0.052, long: 0.041 };
const finishes = new WeakMap();
const builds = new Map();

function dispenserParts(side, style, far) {
  if (!builds.has(far))
    builds.set(far, {
      housing: assembly('Dévidoir en acier plié', casing, far),
      mounts: { '-1': support(-1, far), 1: support(1, far) },
      rolls: new Map(),
    });
  const { housing, mounts, rolls } = builds.get(far);
  if (!rolls.has(style)) {
    const radius = styles[style];
    rolls.set(style, { spool: roll(radius, far), sheet: bagFilm(style, radius, far) });
  }
  return { housing, mount: mounts[side], ...rolls.get(style) };
}

// The loose sheet changes shape with the film style and detail level.
export function dispenserExtents({ side, film, x, y, z }) {
  const bounds = new THREE.Box3();
  for (const far of [false, true]) {
    const { sheet } = dispenserParts(side, film, far);
    if (!sheet.boundingBox) sheet.computeBoundingBox();
    bounds.union(sheet.boundingBox);
  }
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  return [
    { x: x + center.x, z: z + center.z, w: size.x, d: size.z,
      base: y + bounds.min.y, height: y + bounds.max.y },
    // Include both the lower mounting plate and the wider bridge behind the housing.
    { x, z: z - 0.118, w: 0.064, d: 0.096, base: y - 0.568, height: y + 0.055 },
  ];
}

// Collision boxes cover empty gaps around the roll but miss part of its
// steel mount. Use the same visible surfaces for clicks and drop blockers.
// The loose sheet has its own drag handler.
const dispenserName = 'Distributeur de sacs';
export function dispenserDistance(group, caster) {
  const hits = [];
  for (const holder of group.children) {
    if (holder.name !== dispenserName) continue;
    holder.traverseVisible((node) => {
      if (node.isMesh && !node.material.transparent) node.raycast(caster, hits);
    });
  }
  let distance = Infinity;
  for (const hit of hits) distance = Math.min(distance, hit.distance);
  return distance;
}

export function bagDispenser(stock, side, style) {
  if (!finishes.has(stock))
    finishes.set(stock, {
      paint: powderCoat(stock.material({ vertexColors: true, roughness: 0.44, metalness: 0.38 })),
      wrap: woundPlastic(stock.material({ vertexColors: true, roughness: 0.41 })),
      film: filmMaterial(stock),
    });
  const { paint, wrap, film } = finishes.get(stock);
  const holder = new THREE.LOD();
  holder.name = dispenserName;
  for (const far of [false, true]) {
    const { housing, mount, spool, sheet } = dispenserParts(side, style, far);
    const model = new Model();
    model.put(housing, paint, origin);
    model.put(mount, paint, origin);
    model.put(spool, wrap, origin);
    model.put(sheet, film, origin);
    const level = model.finish(style);
    level.visible = !far;
    holder.addLevel(level, far ? 2.85 : 0, 0.08);
  }
  return holder;
}

export function attachDispensers(group, stock, stand) {
  const boxes = [];
  for (const { x, y, z, side, film } of rollMounts(stand)) {
    const holder = bagDispenser(stock, side, film);
    holder.position.set(x, y, z);
    group.add(holder);
    boxes.push(
      { x, z, w: 0.324, d: 0.142, base: y - 0.064, height: y + 0.064 },
      { x, z: z - 0.14, w: 0.026, d: 0.036, base: y - 0.568, height: y + 0.055 },
    );
  }
  return boxes;
}
