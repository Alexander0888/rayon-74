import * as THREE from 'three';
import { tau, tubes } from '../../model.js';
import { covered, withDetailLevels } from '../champignons/surface.js';
import { peel, shade, glaze, fold, oval } from './surface.js';
import { pile, packing } from './pile.js';

const { sin, cos, sqrt, PI, abs, max } = Math;
const smooth = THREE.MathUtils.smoothstep;
const sticker = {
  mango: ['premiumSticker', 0.89, 0.425, -0.22],
  premium: ['premiumSticker', 0.82, 0.388, -0.42],
  xl: ['xlSticker', 0.77, 0.373, -0.16],
  tropicalAvocado: ['tropicalSticker', 0.86, 0.409, -0.08],
  hass: ['avocadoSticker', 0.966, 0.421, 0.073],
  redKiwi: ['redSticker', 0.463, 0.481, -0.052],
  gold: ['goldSticker', 0.449, 0.478, 0.03],
  greenKiwi: ['greenSticker', 0.488, 0.481, 0.022],
};
const skins = {
  hass: 0,
  tropicalAvocado: 1,
  mango: 2,
  manga: 2,
  premium: 2,
  xl: 17,
  grenade: 3,
  redKiwi: 4,
  gold: 5,
  greenKiwi: 6,
  litchi: 7,
  charentais: 8,
};
const variations = {
  hass: [0xaea696, 0xa68691, 0xe2cc81, 0x98839b, 0xc2d77c, 0xbe9485],
  tropicalAvocado: [0x93c984, 0xdee688, 0x9cd491, 0xf3eea5, 0xb9d389],
  redKiwi: [0xd4cc87, 0xe9e3bb, 0xc7cc7d, 0xc0ae88, 0xdddab4],
  gold: [0xffe3a6, 0xe4d8bc, 0xdbbe9a, 0xfdf3d5],
  greenKiwi: [0xffe8c8, 0xe4e3d8, 0xe3d6c8, 0xf7d3a5],
  charentais: [0xfffdf8, 0xf2f5fc, 0xfff9e8, 0xf9f5dd],
  grenade: [0xffbea9, 0xf79886, 0xfecb90, 0xffd796, 0xffacd3],
  litchi: [0xffced0, 0xe6a8b2, 0xfeb1df, 0xffedd8, 0xc797a1, 0xf9eacb, 0xf6bec1, 0xffe4f3],
};

function dimensions(kind, z) {
  const ring = sqrt(max(0, 1 - z * z));
  if (kind === 'hass' || kind === 'tropicalAvocado') {
    const pear = kind === 'hass' ? 0.256 : 0.15;
    return [0.987 * ring * (1 + pear * z), -0.092 * z * z];
  }
  if (['manga', 'premium', 'mango', 'xl'].includes(kind)) {
    return [1.009 * ring * (1 - 0.133 * z), 0.072 - 0.228 * z * z - 0.085 * z];
  }
  if (kind === 'litchi') return [ring * (0.976 - 0.116 * z), 0.074 * z * z];
  if (kind === 'grenade') return [ring * (0.993 + 0.037 * z), 0];
  if (kind === 'charentais') return [ring * 0.994, 0];
  return [ring * (0.996 + z * z * 0.154 - 0.055 * z), 0.046 * z];
}

function modelFruit(kind, variant) {
  const melon = kind === 'charentais',
    lychee = kind === 'litchi',
    pomegranate = kind === 'grenade';
  const mango = ['manga', 'premium', 'mango', 'xl'].includes(kind);
  const kiwi = kind.endsWith('Kiwi') || kind === 'gold';
  const ratio = mango ? 0.916 : 0.974;
  const body = peel(kind, (add, far) => {
    const segments = melon ? (far ? 30 : 60) : lychee ? (far ? 6 : 13) : far ? 9 : 24;
    const rings = lychee ? (far ? 4 : 9) : far ? 6 : 16;
    add(
      skins[kind],
      segments,
      rings,
      (u, v) => {
        const a = tau * u - (melon ? 0.051 * sin(10 * tau * u) : 0),
          z = cos(PI * v),
          [ring, offset] = dimensions(kind, z);
        const rib = melon ? 0.004 * cos(10 * a) : pomegranate ? 0.024 * cos(6 * a) : 0.009 * cos(3 * a + z);
        const bump = lychee
          ? 0.038 * sin(13 * a + v * 14) * sin(v * 32 + a)
          : kind === 'hass'
            ? 0.013 * sin(16 * a + z * 29) * cos(7 * a - z * 10)
            : 0;
        const r = ring * (1 - rib + 0.012 * sin(5 * a - z) + bump);
        const x = offset + r * sin(a),
          y = ratio * r * cos(a);
        const pole = smooth(abs(z), 0.909, 1);
        const cut = pomegranate || kiwi || melon ? 0.061 : 0.029;
        const light = (0.51 + 0.512 * smooth(y, -0.84, 0.24)) * (1 - pole * (far ? 0.584 : 0.134));
        return [x, y, z * (1 - cut * pole ** 3), fold(u * 4), fold(v * 2), light];
      },
      false,
      true,
    );
    if (lychee || (far && !pomegranate && !melon)) return;

    // Recessed peduncle and the little dark scar at the flower end.
    for (const end of kiwi || melon ? [-1, 1] : [-1]) {
      const radius = kiwi ? 0.191 : melon ? 0.121 : 0.085;
      add(
        9,
        far ? 6 : 13,
        3,
        (u, v) => {
          const a = u * tau,
            r = radius * (1 - v) * (1 + 0.11 * sin(a * 5));
          const dz = kiwi || melon ? 0.963 : 0.981;
          return [
            dimensions(kind, end)[1] + r * sin(a),
            r * cos(a),
            end * (dz + 0.028 * sin(v * PI) + 0.006 * sin(a * 5) * (1 - v)),
            u,
            v,
            melon ? 1.69 : 0.84,
          ];
        },
        end > 0,
        true,
      );
    }
    if (pomegranate) {
      // Six curled sepals around a hollow calyx.
      add(
        9,
        far ? 12 : 30,
        5,
        (u, v) => {
          const a = tau * u,
            tooth = 0.5 + 0.5 * cos(a * 6);
          const radius = 0.155 - 0.056 * sin(v * PI) + 0.087 * v ** 2 * tooth;
          return [radius * sin(a), radius * cos(a), 0.928 + v * (0.128 + 0.137 * tooth), u, v, 0.95 + tooth];
        },
        true,
        true,
      );
      add(9, 12, 2, (u, v) => [0.132 * v * sin(tau * u), 0.132 * v * cos(tau * u), 0.982, u, v, 0.39]);
    }
  });
  if (mango || melon || pomegranate) {
    const colors = {
      manga: [0xfec632, 0xffe947, 0xf57d43],
      mango: [0x87ab24, 0xfca32c, 0xbb1335],
      premium: [0xf6a62a, 0xff771e, 0xca062c],
      xl: [0x779931, 0xaec032, 0xfd4c23],
    };
    const [base, middle, red] = (colors[kind] ?? [0xffffff, 0xffffff, 0xffffff]).map((c) => shade(c));
    glaze(body, (x, y, z) => {
      if (abs(z) > 0.944 && x * x + y * y < 0.069) return;
      const a = Math.atan2(x, y);
      if (melon) return shade(0xfffaff, 1.072).lerp(shade(0x66885c), 0.746 * smooth(cos(a * 10), 0.907, 1));
      const t = 0.48 + 0.49 * x - 0.328 * z + 0.107 * sin(a * 2 + z * 5) + 0.28 * (variant - 1);
      if (pomegranate) return shade(0xfff0d5).lerp(shade(0xbd2041), smooth(t, 0.26, 1.16));
      const strength = kind === 'xl' ? 0.31 : kind === 'manga' ? 0.74 : 1;
      return base
        .clone()
        .lerp(middle, smooth(t, -0.12, 0.72))
        .lerp(red, strength * smooth(t, 0.45, 1.05));
    });
  }
  let label;
  if (sticker[kind]) {
    const [tile, w, d, center] = sticker[kind];
    label = oval(
      tile,
      w,
      d,
      (x, z) => {
        z += center;
        const [ring, offset] = dimensions(kind, z);
        return [x + offset, ratio * sqrt(max(0, ring * ring - x * x)) + 0.023, z];
      },
      kiwi ? 0.07 : 0.05,
    );
  }
  return { body, label };
}

const cache = new Map();
function reference(type, variant) {
  const key = type + variant;
  if (!cache.has(key)) cache.set(key, modelFruit(type, variant));
  return cache.get(key);
}

function netting(far) {
  const strands = [],
    count = far ? 10 : 15,
    segments = far ? 7 : 14;
  for (const side of [-1, 1])
    for (let i = 0; i < count; i++) {
      strands.push(
        Array.from({ length: segments + 1 }, (_, j) => {
          const t = j / segments,
            a = (i * tau) / count + (side * t * tau) / 3;
          const z = -0.093 + t * 1.193 + 0.105 * cos(a - 0.4) * (1 - t) ** 3;
          const [r, offset] = dimensions('premium', Math.min(0.966, z));
          const f = r + 0.043 + 0.019 * sin(a * 5 + z) + max(z - 0.87, 0) * 0.647;
          return [offset + f * sin(a), f * 0.928 * cos(a), z];
        }),
      );
    }
  return tubes(strands, far ? 0.053 : 0.039, far ? 3 : 4);
}
const foam = withDetailLevels(netting(false), netting(true));

export function fruit(
  root,
  m,
  type,
  random,
  { pos, rotation, size, label = false, buried = false, basket = false, sleeve = false },
) {
  const variant = ['mango', 'xl', 'premium', 'manga', 'grenade'].includes(type) ? Math.floor(random() * 3) : 0;
  const ref = reference(type, variant);
  const tones = variations[type] ?? [0xffffff, 0xfff1d8, 0xfdedd3, 0xdffe9e];
  const tint = shade(
    tones[Math.floor(random() * tones.length)],
    (0.92 + random() * 0.184) * (buried ? 0.712 : 1),
  );
  // The kraft cover shields the four kiwis from the overhead light.
  if (sleeve) tint.multiply(shade(0xb8ce83, 0.75));
  const item = root.child(pos, rotation, size);
  item.put(
    buried ? covered(ref.body) : ref.body,
    basket ? m.produce : m.flesh,
    [0, 0, 0],
    undefined,
    undefined,
    tint,
  );
  if (type === 'premium' && !buried) item.put(foam, m.foam, [0, 0, 0]);
  if (label && ref.label && !buried) item.put(ref.label, m.print, [0, 0, 0]);
}

function branches(root, m, items, random) {
  const twigs = [],
    branches = [];
  const top = items.filter((p) => p.y > 0.119);
  const nearest = (x, z) => {
    let d = Infinity,
      best;
    for (const point of top) {
      const dist = (x - point.x) ** 2 + (z - point.z) ** 2 - 0.031 * (point.y - 0.125);
      if (dist < d) {
        d = dist;
        best = point;
      }
    }
    return best;
  };
  for (let i = 0; i < 15; i++) {
    const x = (random() - 0.5) * 0.216,
      z = (random() - 0.5) * 0.362;
    const a = random() * tau;
    const branch = [];
    for (let j = -2; j <= 2; j++) {
      const px = x + sin(a) * j * 0.044 + 0.012 * sin(j),
        pz = z + cos(a) * j * 0.048 + 0.009 * cos(j * 0.81);
      const y = nearest(px, pz).y + 0.022 + 0.003 * random();
      branch.push([px, y, pz]);
      const sign = j % 2 ? 1 : -1;
      const p = nearest(px + sign * 0.042 * cos(a), pz - sign * 0.042 * sin(a));
      twigs.push([
        [px, y, pz],
        [(px + p.x) / 2, y + 0.003, (pz + p.z) / 2],
        [p.x, p.y + 0.009, p.z],
      ]);
    }
    branches.push(branch);
  }
  root.put(tubes(branches, 0.00212, 5), m.reed, [0, 0, 0], undefined, undefined, 0xbb8956);
  root.put(tubes(twigs, 0.00109, 4), m.reed, [0, 0, 0], undefined, undefined, 0xd9a163);
}

export function loose(root, m, type, random) {
  const spec = packing[type],
    items = pile(random, spec);
  if (type === 'litchi') {
    root.box(m.charcoal, [0, 0.052, 0], [0.355, 0.053, 0.551]);
    branches(root, m, items, random);
  }
  for (const { x, y, z, rotation, r, l } of items) {
    const rate = { premium: 0.95, xl: 0.67, mango: 0.45, hass: 0.33, tropicalAvocado: 0.24 }[type] ?? 0.4;
    const buried = y + r < (type === 'litchi' ? 0.128 : 0.106);
    fruit(root, m, type, random, {
      pos: [x, y, z],
      rotation,
      size: [r, r, l],
      buried,
      label: random() < rate,
    });
  }
}
