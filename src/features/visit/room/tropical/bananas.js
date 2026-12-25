import * as THREE from 'three';
import { Model, randomSource, tau } from '../../model.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { covered, finishDisplay, withDetailLevels } from '../champignons/surface.js';
import { stretchWrap } from './stretch.js';
import { artwork, peel, print, glaze, shade } from './surface.js';

const { cos, sin, PI } = Math;
const smooth = THREE.MathUtils.smoothstep;

// Skin sections from the small green neck to the dry flower tip. Each
// finger follows its own arc from the same cut stalk, in two staggered fans.
const contour = [
  [0, 0.03],
  [0.012, 0.298],
  [0.064, 0.356],
  [0.102, 0.504],
  [0.152, 0.74],
  [0.235, 0.934],
  [0.38, 1.032],
  [0.542, 1.022],
  [0.68, 0.985],
  [0.786, 0.921],
  [0.864, 0.802],
  [0.918, 0.699],
  [0.953, 0.498],
  [0.977, 0.269],
  [0.984, 0.223],
  [0.997, 0.194],
  [1, 0],
];
const simplified = [0, 2, 4, 6, 8, 10, 12, 13, 14, 16].map((i) => contour[i]);

function finger(slot, under, curve, plantain = false, form) {
  const offset = slot * 0.0383;
  const length = form?.length ?? (plantain ? 0.281 : under ? 0.225 : 0.242) - 0.007 * Math.abs(slot);
  const thickness = form?.thickness ?? (plantain ? 0.0264 : under ? 0.0197 : 0.0194);
  const bow = plantain ? 0.024 : under ? 0.021 : 0.024;
  function axis(t) {
    if (form) return form.path(t);
    const bend = sin(t * PI);
    const spread = 0.223 + 0.792 * Math.sin((Math.min(t / 0.344, 1) * PI) / 2) - 0.137 * smooth(t, 0.734, 1);
    return new THREE.Vector3(
      offset * spread + (curve + 0.0025 * slot) * bend - curve * (0.129 + 0.058 * slot) * t,
      (under ? 0.024 : 0.059) +
        ((under ? 0.065 : 0.037) - 0.005 * slot) * (1 - t) ** 4 +
        bow * bend -
        (under ? 0.009 : 0.031) * t * t,
      -0.113 + length * t + 0.002 * slot,
    );
  }
  function point(t, angle, radius) {
    const tangent = axis(t + 0.001)
      .sub(axis(t - 0.001))
      .normalize();
    const right = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const up = new THREE.Vector3().crossVectors(tangent, right);
    const flute = (plantain ? 0.089 : 0.049) * cos(5 * angle + 0.56 * t + 0.45 * slot);
    const r = thickness * radius * (1 + flute + 0.016 * cos(3 * angle + t));
    return axis(t)
      .addScaledVector(right, r * sin(angle))
      .addScaledVector(up, 0.986 * r * cos(angle))
      .toArray();
  }
  const geometry = peel(plantain ? 'Banane plantain' : 'Banane', (add, far) => {
    const profile = far ? simplified : contour;
    add(
      plantain ? 11 : 10,
      far ? 7 : 15,
      profile.length - 1,
      (u, v) => {
        const [t, radius] = profile[Math.round(v * (profile.length - 1))];
        const angle = tau * u,
          side = 0.38 + 0.634 * smooth(cos(angle), -0.62, 0.346);
        return [...point(t, angle, radius), u, t, side * (0.941 + 0.059 * cos(5 * angle + t))];
      },
      true,
      true,
    );
  });
  glaze(geometry, (x, y, z) => {
    const t = (z + 0.113 - 0.002 * slot) / length;
    if (form) return form.color(t, x, y);
    if (t > 0.979) return shade(0x3b2635);
    const green = (plantain ? 0.42 : 0.98) * (1 - smooth(t, 0.047, 0.318 + slot * 0.073));
    return shade(plantain ? 0xf8fed7 : 0xffef8f)
      .lerp(shade(plantain ? 0x71965a : 0x819e36), green)
      .lerp(shade(0x7c8a23), 0.66 * smooth(t, 0.895, 0.98));
  });

  function sticker(organic, slogan = false) {
    return print(organic ? 'Étiquette bio' : 'Étiquette bleue', (add, far) => {
      // Project three cuts of printed stock onto the same curved peel.
      // The small green extension sits above the blue oval, only on the left.
      function piece(tile, center, w, h, inset, ellipse, lift) {
        add(
          artwork[tile],
          ellipse ? (far ? 9 : 20) : far ? 3 : 7,
          far ? 2 : 5,
          (u, v) => {
            const sx = ellipse ? 0.5 * sin(tau * u) * v : u - 0.5;
            const sy = ellipse ? 0.5 * cos(tau * u) * v : v - 0.5;
            const t = center + (form?.stamp ?? 0) + (sy * h) / length;
            const a = 0.098 * slot + (form?.side ?? 0) + (sx * w) / thickness;
            const base = t < 0.542 ? 1.032 - (0.01 * (t - 0.38)) / 0.162 : 1.022 - (0.032 * (t - 0.542)) / 0.138;
            return [...point(t, a, base + lift), 0.5 + (1 - inset * 2) * sx, 0.5 + (1 - inset * 2) * sy];
          },
          true,
          ellipse,
        );
      }
      if (organic) piece('organic', 0.481, 0.016, 0.0124, 0.036, false, 0.022);
      if (!slogan) piece('packing', 0.633, 0.016, 0.0154, 0.012, false, 0.026);
      piece(slogan ? 'snack' : 'chiquita', 0.553, 0.0227, 0.0261, 0.043, true, 0.046);
    });
  }
  return { geometry, sticker };
}

const miniFront = [-1, 0, 1].map((slot) => finger(slot, false, 0.029));
const miniBack = [-1.5, -0.5, 0.5, 1.5].map((slot) => finger(slot, true, 0.029));
const plantain = finger(0, true, 0.036, true).geometry;

const crown = peel('Coupe du régime', (add, far) => {
  add(
    9,
    far ? 7 : 17,
    5,
    (u, v) => {
      const a = u * tau;
      const r = (1 - smooth(v, 0.78, 1)) * (0.721 + 0.164 * cos(3 * a) + 0.28 * v + 0.086 * sin(7 * a));
      return [r * sin(a), v + 0.134 * sin(2 * a) * r, r * cos(a), u, v, 1.48 - 0.93 * v];
    },
    false,
    true,
  );
});
const band = peel('Protection de la couronne', (add, far) => {
  add(
    13,
    far ? 9 : 26,
    far ? 4 : 10,
    (u, v) => {
      const a = tau * u,
        wrinkle = sin(6 * a + 4 * v) * cos(25 * v - 2 * a);
      const r = (0.856 + 0.18 * sin(v * PI) + 0.145 * wrinkle + 0.109 * sin(3 * a)) * (1 - smooth(v, 0.74, 1));
      return [r * sin(a), v + 0.11 * cos(a * 5) * (1 - v), r * cos(a), u, v, 0.851 + 0.47 * wrinkle];
    },
    false,
    true,
  );
});

// Fingers in a hand do not follow parallel arcs. The top tier and bottom
// tier emerge from a common cut but change bearing, length and pitch.
const forms = [
  // Front / back count, mean length, bend, gauge, outward sweep, rake.
  [3, 4, 0.244, 0.034, 0.0195, 0.009, 0.021],
  [2, 3, 0.205, -0.046, 0.0182, 0.006, -0.032],
  [4, 4, 0.235, -0.012, 0.0188, 0.016, 0.028],
  [3, 3, 0.254, 0.046, 0.0199, 0.003, -0.013],
  [2, 4, 0.222, -0.031, 0.0201, 0.014, 0.031],
  [3, 5, 0.251, -0.036, 0.0194, -0.004, -0.027],
  [3, 4, 0.221, 0.014, 0.0193, 0.013, -0.014],
  [2, 3, 0.236, 0.029, 0.0186, 0.004, 0.032],
  [4, 5, 0.26, 0.042, 0.0198, 0.007, -0.018],
  [3, 4, 0.246, -0.048, 0.0189, 0.002, 0.024],
  [2, 3, 0.196, 0.009, 0.0192, 0.018, -0.025],
  [4, 4, 0.258, -0.019, 0.0201, 0.011, -0.036],
  // Compact hands sold by weight and wrapped individually.
  [3, 3, 0.245, 0.056, 0.0194, 0.001, 0.007],
  [3, 2, 0.231, -0.044, 0.0197, -0.002, -0.029],
  [3, 3, 0.226, 0.037, 0.0198, 0.003, -0.024],
  [2, 3, 0.248, -0.053, 0.0204, 0.004, 0.024],
];

function combine(name, parts) {
  const join = (list) => {
    const surface = mergeGeometries(list);
    surface.name = name;
    return surface;
  };
  return withDetailLevels(join(parts), join(parts.map(covered)));
}

function specimen(index) {
  const [front, back, size, curve, gauge, sweep, rake] = forms[index];
  const random = randomSource(4451 + 197 * index),
    skins = [],
    labels = [[], []];
  const spare = front === 2 && random() > 0.53 ? 4 : Math.floor(random() * (front + 1));
  const bend = 0.023 + 0.017 * random();
  for (const under of [true, false]) {
    const count = under ? back : front;
    for (let j = 0; j < count; j++) {
      const slot = j - (count - 1) / 2 + (under ? 0 : 0.096 * Math.sin(index));
      const length =
        size * ((under ? 0.942 : 1.016) - 0.035 * Math.abs(slot) + 0.087 * (random() - 0.5)) +
        0.006 * slot * Math.sign(rake);
      const thickness = gauge * (0.93 + random() * 0.127);
      const reach = 0.004 + 0.008 * random();
      const lift = (under ? 0.013 : 0.049) + random() * 0.012;
      const curl = curve + (random() - 0.5) * 0.007;
      const direction = rake + (random() - 0.5) * 0.013 + slot * sweep * 0.69;
      const shadow = (under ? 0.68 : 0.917) + random() * 0.149;
      const ripeness = 0.23 + random() * 0.212;
      const form = {
        length,
        thickness,
        stamp: (random() - 0.5) * 0.114,
        side: (random() - 0.5) * 0.395,
        path(t) {
          const fan = 0.211 + 0.898 * (1 - (1 - t) ** 4) - 0.174 * t ** 2;
          return new THREE.Vector3(
            1.97 * gauge * slot * fan + curl * sin(PI * t) + direction * t,
            lift +
              (0.094 - lift - 0.003 * slot) * (1 - t) ** 4 +
              bend * sin(PI * t) -
              (under ? 0.002 : reach) * t * t,
            -0.113 + length * t + 0.002 * slot,
          );
        },
        color(t) {
          if (t > 0.971) return shade(0x413027);
          const tint = shade(0xffef9d).lerp(shade(0x809b3e), 1 - smooth(t, 0.056, ripeness));
          return tint.lerp(shade(0x9a8b41), 0.594 * smooth(t, 0.874, 0.968)).multiplyScalar(shadow);
        },
      };
      const piece = finger(slot, under, curve, false, form);
      skins.push(piece.geometry);
      if (under || j === spare) continue;
      labels[0].push(piece.sticker(true));
      labels[1].push(piece.sticker(false, random() < 0.22));
    }
  }
  return {
    width: gauge * 2 * Math.max(back, front + 0.28),
    fruit: combine('Bananes • ' + skins.length, skins),
    bio: combine('Étiquette bio', labels[0]),
    regular: combine('Étiquette bleue', labels[1]),
  };
}

const hands = new Map();
function handModel(index) {
  if (!hands.has(index)) hands.set(index, specimen(index));
  return hands.get(index);
}

export function bunch(root, m, random, type, index = 0, row = 2) {
  const organic = type === 'bananaBio';
  const model = handModel(index);
  const green = random() ** 1.52;
  const ripe = shade(0xffe39f).lerp(shade(0xfffbc8), 0.09 + random() * 0.864);
  const tint = ripe
    .lerp(shade(0xc1f677), green * 0.859)
    .multiplyScalar((0.888 + random() * 0.159) * (row === 4 ? 0.941 : 1));
  root.put(model.fruit, m.produce, [0, 0, 0], undefined, undefined, tint);
  root.put(organic ? model.bio : model.regular, m.print, [0, 0, 0]);
  const cut = root.child(
    [0.001, 0.086, -0.111],
    [0.326, random() * 0.814 - 0.48, random() * 0.278 - 0.139],
    [0.846 + 0.326 * random(), 0.817 + 0.38 * random(), 0.867 + 0.245 * random()],
  );
  cut.put(
    crown,
    m.produce,
    [0, 0, 0],
    [0.027, 0.025, 0.0174],
    undefined,
    shade(0xdebeb0).lerp(shade(0xf1ebd4), 0.5 + 0.47 * sin(index * 1.37 + row)),
  );
  if (!organic) {
    cut.put(band, m.film, [0, -0.003, 0], [0.032, 0.034, 0.025]);
    cut.put(band, m.paper, [0, -0.003, 0], [0.028, 0.028, 0.021], undefined, 0xdedbd6);
  }
}

function smallBunch(root, m, random) {
  const green = random() ** 1.61;
  const ripe = shade(0xffdfab).lerp(shade(0xfff8c2), 0.248 + random() * 0.724);
  const tint = ripe.lerp(shade(0xc9ffae), green * 0.22).multiplyScalar(0.916 + random() * 0.162);
  const skip = random() < 0.177 ? (random() < 0.5 ? 0 : 3) : -1;
  function segment() {
    const stretch = 0.953 + 0.046 * random(),
      turn = (random() - 0.5) * 0.039;
    return root
      .child(
        [0, 0.093, -0.113],
        [(random() - 0.5) * 0.068, turn, (random() - 0.5) * 0.13],
        [0.959 + random() * 0.083, 1, stretch],
      )
      .child([0, -0.09, 0.113]);
  }
  for (const [i, { geometry }] of miniBack.entries()) {
    if (i !== skip)
      segment().put(geometry, m.flesh, [0, 0, 0], undefined, undefined, tint.clone().multiplyScalar(0.859));
  }
  random(); // Keep the established spacing of the mini packs and their ties.
  for (const { geometry } of miniFront) segment().put(geometry, m.flesh, [0, 0, 0], undefined, undefined, tint);
  const cut = root.child([0.001, 0.086, -0.111], [0.245, random() * 0.81 - 0.48, random() * 0.364 - 0.182]);
  cut.put(crown, m.flesh, [0, 0, 0], [0.027, 0.027, 0.0174]);
}

export function greenBanana(root, m, random) {
  const tint = shade([0xb1c98c, 0xb5ca9c, 0xe4ebbb, 0xdfe6ad][Math.floor(random() * 4)], 0.942);
  root.put(plantain, m.flesh, [0, 0, 0], undefined, undefined, tint);
  root.put(crown, m.flesh, [0, 0.083, -0.115], [0.012, 0.022, 0.013], [-0.56, 0, 0]);
}

// Align the actual curved geometry with its pad before instancing. Fitting
// the hand as a unit preserves the shared stem and the sticker positions.
function seat(model, hand, x, z, width, depth, floor = 0, span = width) {
  const p = new THREE.Vector3(),
    bounds = new THREE.Box3();
  for (const { geometry, entries } of hand.batches.values()) {
    const positions = geometry.attributes.position;
    for (const [matrix] of entries) {
      for (let i = 0; i < positions.count; i++) {
        bounds.expandByPoint(p.fromBufferAttribute(positions, i).applyMatrix4(matrix));
      }
    }
  }
  // The two halves meet at the centre seam. Use the full outline,
  // including the collars, when aligning the first and last column.
  const range = bounds.getSize(new THREE.Vector3());
  const left = (width - 0.002) / 2;
  const sx = Math.min(1, Math.min(span, left * 2) / range.x);
  const sz = depth ? Math.min(1, depth / range.z) : 1;
  const gap = Math.max(0, left - (sx * range.x) / 2);
  const center = THREE.MathUtils.clamp(x, -gap, gap);
  const dz = THREE.MathUtils.clamp(
    z,
    -(depth ? depth / 2 : 0.534) - sz * bounds.min.z,
    (depth ? depth / 2 : 0.602) - sz * bounds.max.z,
  );
  const align = model.child(
    [center - (sx * (bounds.max.x + bounds.min.x)) / 2, floor - bounds.min.y, dz],
    undefined,
    [sx, 1, sz],
  );
  for (const { geometry, material, entries } of hand.batches.values()) {
    for (const [matrix, tint] of entries) {
      const part = new Model(model.batches, align.matrix.clone().multiply(matrix));
      part.put(geometry, material, [0, 0, 0], undefined, undefined, tint);
    }
  }
}

// A few low hands show through the spaces between the crowns. They stay
// in shadow under the label-bearing tier and use only the coarse peel.
function lowerHands(model, spec, m) {
  const rng = randomSource(spec.type === 'bananaBio' ? 1849 : 4787);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const index = [3, 8, 11, 6][Math.floor(4 * rng())];
      const low = new Model().child(
        [0, 0, 0],
        [0, 0.43 * (rng() - 0.5), 0.15 * (rng() - 0.5)],
        [1, 0.591, 0.938],
      );
      const tint = shade(0xffe798)
        .lerp(shade(0xd8ee92), rng() * 0.674)
        .multiplyScalar(0.751);
      low.put(covered(handModel(index).fruit), m.produce, [0, 0, 0], undefined, undefined, tint);
      low.put(covered(crown), m.produce, [0, 0.083, -0.111], [0.022, 0.023, 0.015]);
      seat(
        model,
        low,
        (col - 1.5) * 0.15 + 0.044 * (rng() - 0.5),
        (row - 2) * 0.209 + 0.013 + 0.034 * (rng() - 0.5),
        spec.width,
      );
    }
  }
}

export function bananaMat(spec, m) {
  const model = new Model(),
    rng = randomSource(spec.type === 'bananaBio' ? 40128 : 82552);
  lowerHands(model, spec, m);
  // Four, five or three hands can span the same 60 cm shelf. The spacing
  // follows their actual gauge and finger count, not a rectangular cell.
  const rows =
    spec.type === 'bananaBio'
      ? [
          [7, 0, 2, 4],
          [6, 3, 9, 1],
          [8, 11, 5],
          [10, 7, 0, 6, 1],
          [9, 2, 4, 6],
        ]
      : [
          [6, 3, 0, 11],
          [7, 1, 4, 10, 3],
          [9, 5, 7, 6],
          [11, 5, 8],
          [4, 6, 2, 9],
        ];
  for (const [j, row] of rows.entries()) {
    const total = row.reduce((w, index) => w + handModel(index).width, 0);
    let left = -spec.width / 2;
    for (const index of row) {
      const width = (handModel(index).width * spec.width) / total;
      const x = left + width / 2 + 0.014 * (rng() - 0.5);
      left += width;
      const z = (j - 2) * 0.218 + 0.029 + 0.029 * (rng() - 0.5) + (0.239 - forms[index][2]) * 0.373;
      const lean = (rng() - 0.5) * 0.388;
      // Keep cuts facing out of the fan, away from the next stem.
      const splay = THREE.MathUtils.clamp(lean, -0.161, 0.161);
      const hand = new Model().child(
        [0, 0, 0],
        [(rng() - 0.5) * 0.179, splay, (rng() - 0.5) * 0.67, 'YXZ'],
        [((0.947 + 0.066 * rng()) * spec.width) / total, 0.872 + 0.198 * rng(), 0.938 + 0.102 * rng()],
      );
      bunch(hand, m, rng, spec.type, index, j);
      seat(model, hand, x, z, spec.width, undefined, 0.04 + 0.013 * rng(), width * 1.127);
    }
  }
  return finishDisplay(model, spec.type, m);
}

// Mini bananas are in a loose, tied bag, unlike the weighed packs below.
function wrapPoint(a, t, extra = 0) {
  const tip = smooth(t, 0.816, 1);
  const arc = sin(t * PI);
  const width = (0.026 + 0.054 * smooth(t, 0.015, 0.266)) * (1 - 0.282 * tip);
  const height = 0.018 + 0.032 * smooth(t, 0.04, 0.23) - 0.021 * tip;
  const x = sin(a),
    y = cos(a);
  const crease = 0.0023 * sin(a * 11 + 23 * t) * sin(54 * t - 3 * a);
  return [
    0.0283 * arc - 0.0046 * t + Math.sign(x) * Math.abs(x) ** 0.71 * (width + extra + crease),
    0.042 +
      0.055 * (1 - t) ** 4 +
      0.022 * arc -
      0.014 * t ** 2 +
      Math.sign(y) * Math.abs(y) ** 0.7 * (height + extra + crease),
    -0.123 + 0.256 * t,
  ];
}
const wrap = peel('Film étirable', (add, far) => {
  add(null, far ? 9 : 26, far ? 10 : 23, (u, v) => wrapPoint(u * tau, v), true, true);
  for (const t of [0, 1]) {
    add(
      null,
      far ? 9 : 26,
      3,
      (u, v) => {
        const [x, y, z] = wrapPoint(u * tau, t);
        return [x * (1 - v), y * (1 - v) + v * (t ? 0.019 : 0.085), z + (t ? 1 : -1) * v * 0.007];
      },
      t === 1,
      true,
    );
  }
});
const tag = print('miniPack', (add, far) => {
  add(
    artwork.miniPack,
    far ? 4 : 14,
    far ? 3 : 10,
    (u, v) => {
      const a = (u - 0.5) * 0.97 + 0.062 * (v - 0.5);
      const t = 0.51 + (v - 0.5) * 0.352 - 0.079 * (u - 0.5);
      return [...wrapPoint(a, t, 0.002), u, v];
    },
    true,
  );
});
const seam = peel('Pli du sachet', (add, far) => {
  for (const side of [-1, 1]) {
    add(
      null,
      far ? 6 : 19,
      6,
      (u, v) => {
        const x = (u - 0.5) * (0.07 + v * 0.103);
        return [
          x,
          0.082 + 0.028 * v + 0.011 * sin(27 * u) * v,
          -0.118 - 0.047 * v + side * v * 0.014 * sin(6 * u),
        ];
      },
      side > 0,
    );
  }
});

const parcels = new Map();
function wrappedPack(root, m, random, bottom, index) {
  const fruit = handModel(12 + index).fruit;
  if (!parcels.has(index)) {
    const stalk = crown.clone().scale(0.022, 0.023, 0.016).translate(0, 0.082, -0.111);
    const form = combine('Bananes sous film', [fruit, stalk]);
    const cover = stretchWrap([fruit, stalk], index % 2 ? 0.054 : -0.061);
    parcels.set(index, { form, ...cover });
  }
  const parcel = parcels.get(index);
  const scale = 0.977 + 0.049 * random();
  const packet = root.child([0, 0, 0], undefined, [1.171 * scale, 0.822 * scale, 0.879 * scale]);
  const tint = shade(0xffe095)
    .lerp(shade(0xfff2b5), random())
    .multiplyScalar(bottom ? 0.838 : 0.981);
  packet.put(parcel.form, m.flesh, [0, 0, 0], undefined, undefined, tint);
  if (!bottom) {
    packet.put(parcel.paper, m.stretch, [0, 0, 0]);
    packet.put(parcel.label, m.print, [0, 0, 0]);
  }
}

export function bananaPack(root, m, random, type, bottom = false, index = 0) {
  if (type === 'wrapped') return wrappedPack(root, m, random, bottom, index);
  const fruit = root.child([0, 0, 0], undefined, [0.664, 0.629, 0.517]);
  smallBunch(fruit, m, random);
  if (bottom) return;
  fruit.put(wrap, m.film, [0, 0, 0]);
  fruit.put(seam, m.film, [0, 0, 0]);
  fruit.put(tag, m.print, [0, 0, 0]);
}

export function packetCrate(root, m, random, type) {
  const small = type === 'mini',
    cols = small ? 3 : 2,
    rows = small ? 2 : 3;
  for (let layer = 0; layer < 2; layer++)
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = (i - (cols - 1) / 2) * (small ? 0.114 : 0.173);
        const z = (j - (rows - 1) / 2) * (small ? 0.13 : 0.18);
        const yaw = ((j + i + layer) % 2) * PI + (random() - 0.5) * (small ? 0.749 : 0.801);
        const hand = new Model().child(
          [0, 0, 0],
          [(random() - 0.5) * 0.224, yaw, 0.271 * (random() - 0.5), 'YXZ'],
        );
        bananaPack(hand, m, random, type, !layer, (i * 3 + j + layer) % 4);
        seat(root, hand, x, z, 0.363, small ? 0.275 : 0.553, 0.027 + layer * (small ? 0.059 : 0.073));
      }
  if (!small) {
    const top = new Model().child([0, 0, 0], [-0.138, -0.492, 0.123, 'YXZ']);
    wrappedPack(top, m, random, false, 0);
    seat(root, top, -0.008, -0.032, 0.355, 0.551, 0.158);
  }
}

export function plantains(root, m, random) {
  for (let layer = 0; layer < 3; layer++) {
    const count = layer === 2 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const sign = (i + layer) % 2 ? 1 : -1;
      const slope = (layer === 1 ? -0.284 : 0.212) + (random() - 0.5) * 0.321;
      const yaw = (sign * PI) / 2 + slope;
      const z = (i - (count - 1) / 2) * 0.058 + 0.017 * sign;
      const hand = new Model().child([0, 0, 0], [-0.235, yaw, (random() - 0.5) * 0.844, 'YXZ']);
      greenBanana(hand, m, random);
      seat(root, hand, (random() - 0.5) * 0.058, z, 0.358, 0.27, 0.027 + layer * 0.05);
    }
  }
}
