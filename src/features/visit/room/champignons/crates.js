import { Model, randomSource } from '../../model.js';
import { crateShell } from '../../carrot/crates.js';
import { crateSize } from '../../carrot/layout.js';
import { mushroomCrateSize, mushroomIds } from '../../salads/layout.js';
import { finishDisplay } from './surface.js';
import { mushroom } from './fungi.js';
import { ticket } from './details.js';
import { trays, wrap } from './trays.js';

// Slots are read from the salads towards the aisle. The existing serialized
// IDs identify the twelve editable crates, even when their contents change.
export const selection = [
  'paris-brown-pack',
  'organic-brown',
  'organic-white',
  'paris-white-pack',
  'organic-brown',
  'oyster',
  'paris-white-500',
  'paris-white',
  'chanterelle',
  'paris-white-500',
  'paris-brown',
  'shiitake',
];

const slates = [0, 1, 2, 3, null, 4, 5, 6, 7, null, 8, 9];
const packs = {
  'paris-brown-pack': ['kraft', 'brown', 3, 2, 0.0294],
  'paris-white-pack': ['kraft', 'white', 4, 3, 0.0213],
  'organic-brown': ['veneer', 'brown', 3, 2, 0.0294, 13],
  'organic-white': ['veneer', 'white', 3, 3, 0.02485, 14],
  'paris-white-500': ['green', 'white', 3, 7, 0.0189],
  oyster: ['veneer', 'oyster', 3, 2, 0.034],
  chanterelle: ['veneer', 'chanterelle', 4, 3, 0.02375],
  shiitake: ['veneer', 'shiitake', 4, 3, 0.0236],
};

// Relax a perturbed, staggered layer of differently sized caps. There are
// no repeated gaps or empty cells in the pile, even next to the crate wall.
function layer(random, cols, rows, w, d, radius, jitter, stagger = false) {
  const caps = [];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const short = stagger && j % 2;
      if (short && i === cols - 1) continue;
      const x =
        ((i + 0.5 - (cols - Number(short)) / 2 + jitter * (random() - 0.5 + ((j % 2) - 0.5) * 0.45)) * w) / cols;
      const z = ((j + 0.5 - rows / 2 + jitter * (random() - 0.5)) * d) / rows;
      caps.push({ x, z, r: radius * (0.824 + random() * 0.325) });
    }
  for (let pass = 0; pass < 9; pass++) {
    for (let i = 0; i < caps.length; i++) {
      const a = caps[i];
      for (let k = 0; k < i; k++) {
        const b = caps[k];
        const dx = a.x - b.x,
          dz = a.z - b.z;
        const distance = Math.hypot(dx, dz);
        const gap = (a.r + b.r) * 0.925 - distance;
        if (gap <= 0) continue;
        const amount = (gap / Math.max(0.00001, distance)) * 0.5;
        a.x += dx * amount;
        a.z += dz * amount;
        b.x -= dx * amount;
        b.z -= dz * amount;
      }
    }
    for (const cap of caps) {
      const mx = w / 2 - cap.r * 0.931,
        mz = d / 2 - cap.r * 0.921;
      cap.x = Math.max(-mx, Math.min(mx, cap.x));
      cap.z = Math.max(-mz, Math.min(mz, cap.z));
    }
  }
  return caps;
}

function angle(random, kind) {
  const t = random();
  if (kind === 'oyster') return t < 0.248 ? 2.19 : 0.157 + 0.545 * t;
  if (kind === 'chanterelle') return t < 0.721 ? 0.95 * t : 1.37 + random() * 1.46;
  if (kind === 'shiitake') return t < 0.72 ? t * 1.6 : 1.7 + random() * 1.13;
  return t < 0.402 ? t * 2.59 : t < 0.751 ? 1.18 + random() * 0.73 : 2.307 + random() * 0.813;
}

function loose(model, m, kind, random) {
  for (let k = 0; k < 3; k++) {
    const caps = layer(random, 7, 7, 0.347, 0.328, 0.02785, 1.47);
    for (const { x, z, r } of caps) {
      const crown = Math.max(0, 1 - (x / 0.19) ** 2 - (z / 0.18) ** 2);
      const y = 0.049 + 0.0363 * k + k * 0.0108 * crown + (random() - 0.5) * 0.021;
      mushroom(model, m, random, kind, [x, y, z], r, angle(random, kind), [0.58, 0.979, 1][k], null, k < 2);
    }
  }
}

export function fillPack(model, m, type, random, bottom = false) {
  const [key, kind, cols, rows, size, label] = packs[type];
  const green = key === 'green',
    fan = kind === 'oyster';
  const w = green ? 0.105 : 0.161,
    d = green ? 0.253 : 0.136;
  for (let k = 0; k < 2; k++) {
    const stagger = green && k === 1;
    const caps = layer(random, cols, stagger ? 8 : rows, w, d, size, green ? 0.788 : 1.124, stagger);
    for (const { x, z, r } of caps) {
      const crown = Math.max(0, 1 - ((2 * x) / w) ** 4 - ((2 * z) / d) ** 4);
      const y = k ? 0.045 + 0.007 * crown + 0.009 * random() - (fan ? 0.002 : 0) : 0.018 + 0.007 * random();
      const tilt = green && k ? random() ** 1.09 * 1.456 : angle(random, kind);
      mushroom(model, m, random, kind, [x, y, z], r, tilt, bottom ? 0.77 : k ? 1 : 0.98, trays[key], bottom || !k);
    }
  }
  wrap(model, m, key, label, random);
}

function stock(model, m, type, random) {
  if (!packs[type]) return loose(model, m, type.slice(6), random);
  if (type === 'paris-white-500') {
    for (let k = 0; k < 2; k++)
      for (let c = -1; c <= 1; c++) {
        const tray = model.child(
          [c * 0.116, 0.026 + k * 0.078, (random() - 0.5) * 0.018],
          [(random() - 0.5) * 0.035, (random() - 0.5) * 0.038, (random() - 0.5) * 0.033],
        );
        fillPack(tray, m, type, random, !k);
      }
  } else {
    model.box(m.charcoal, [0, 0.038, 0], [0.337, 0.026, 0.322]);
    for (const row of [-1, 1])
      for (const col of [-1, 1]) {
        const tray = model.child(
          [col * 0.087, 0.054, row * 0.076 + (random() - 0.5) * 0.008],
          [(random() - 0.5) * 0.048, (random() - 0.5) * 0.077, (random() - 0.5) * 0.046],
        );
        fillPack(tray, m, type, random);
      }
  }
}

export function mushroomCrate(index, m, materials) {
  const type = selection[index],
    model = new Model(),
    random = randomSource(241207 + index * 391);
  const { height, depth } = mushroomCrateSize;
  crateShell(model.child([0, 0, 0], undefined, [1, height / crateSize.height, depth / crateSize.depth]), materials);
  stock(model, m, type, random);
  if (slates[index] != null) {
    const x = -0.116,
      z = -0.172,
      y = index === 6 ? 0.221 : 0.191;
    const yaw = (random() - 0.5) * 0.163;
    model.box(m.charcoal, [x, (y + 0.103) / 2, z - 0.007], [0.012, y - 0.117, 0.012]);
    ticket(model, m, slates[index], [x, y, z], -0.76, yaw);
  }
  return finishDisplay(model, mushroomIds[index], m, true);
}
