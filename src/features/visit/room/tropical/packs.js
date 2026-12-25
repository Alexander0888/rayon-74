import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { fruit } from './fruit.js';
import { artwork, peel, print } from './surface.js';

const { sin, cos, PI, abs, sqrt, max } = Math;
const sizes = {
  duo: [0.087, 0.134, 0.041, 0.0276],
  baby: [0.123, 0.182, 0.026, 0.031],
  litchiPack: [0.17, 0.103, 0.049, 0.009],
};

// Inset the four corners, taper the base and turn the edge over twice.
// Litchis have a clear ridged clamshell, avocados sit in unprinted kraft.
function tray(type) {
  const [w, d, h] = sizes[type],
    clear = type === 'litchiPack';
  const rim = clear ? 0.0037 : 0.0014;
  return peel(type, (add, far) => {
    const n = far ? 16 : 56;
    function corner(u, inset) {
      const a = u * tau;
      const radius = (v) => Math.sign(v) * abs(v) ** 0.25;
      return [radius(sin(a)) * (w / 2 - inset), radius(cos(a)) * (d / 2 - inset)];
    }
    add(
      12,
      n,
      1,
      (u, v) => {
        const [x, z] = corner(u, 0.006);
        return [x * (1 - v), 0, z * (1 - v), u, v, 0.61];
      },
      true,
      true,
    );
    add(
      clear ? null : 12,
      n,
      far ? 3 : 8,
      (u, v) => {
        const tuck = clear ? 0.0011 * sin(PI * v) * cos(u * 28 * tau) : 0;
        const [x, z] = corner(u, rim * v + 0.006 * (1 - v) + tuck);
        return [x, h * v, z, u, v, 0.66 + 0.337 * v];
      },
      false,
      true,
    );
    add(
      clear ? null : 12,
      n,
      4,
      (u, v) => {
        const [x, z] = corner(u, rim * (1 - v));
        return [x, h + 0.0011 * sin(v * PI), z, u, v, 1.05];
      },
      true,
      true,
    );
  });
}

function sheet([w, d, h, rise], u, v, soft) {
  const a = 2 * u - 1,
    b = 2 * v - 1,
    end = (a * b) ** 4;
  const t = max(0, (1 - a ** 8) * (1 - b ** 8));
  const pinch = sin(21 * u + 8 * v) * cos(44 * v + 15 * u);
  const y = h + 0.0012 + rise * t ** 0.401 + (soft ? (0.0017 + 0.0034 * end) * pinch : 0);
  return [(w * 0.5 - 0.0073 * end) * a, y, (d * 0.5 - 0.008 * end) * b];
}

function film(type) {
  const clear = type === 'litchiPack',
    bag = type === 'baby';
  const [w, d, h] = sizes[type];
  const shell = shape('Film • ' + type, (add, far) => {
    add(null, far ? 7 : 20, far ? 8 : 22, (u, v) => sheet(sizes[type], u, v, !clear), true);
    if (!clear) {
      for (const sign of [-1, 1]) {
        add(
          null,
          far ? 5 : 16,
          5,
          (u, v) => {
            const [x, y] = sheet(sizes[type], u, 0.5 + sign * 0.5, true);
            const t = sin(PI * v) * sin(27 * u + 4 * v);
            return [x + 0.002 * t, y * v, sign * (d / 2 - 0.006 * (1 - v) + 0.001 * t)];
          },
          sign < 0,
        );
        add(
          null,
          far ? 6 : 20,
          5,
          (u, v) => {
            const [, y, z] = sheet(sizes[type], 0.5 + sign * 0.5, u, true);
            const dx = 0.002 * sin(41 * u + 5 * v) * sin(PI * v);
            return [sign * (w / 2 - 0.003 * (1 - v) + dx), y * v, z];
          },
          sign > 0,
        );
        add(null, far ? 6 : 18, 4, (u, v) => [
          w * (u - 0.5),
          0.014 + v * (0.004 * sin(u * 31) - 0.007),
          sign * (d * 0.5 - 0.002 + v * (bag ? 0.012 : 0.005)),
        ]);
      }
      if (bag) add(null, 5, 5, (u, v) => [(u - 0.5) * w, 0.0002, (v - 0.5) * d]);
    }
  });
  const label =
    type === 'duo'
      ? null
      : print('Étiquette • ' + type, (add, far) => {
          add(
            artwork[type],
            far ? 3 : 9,
            far ? 3 : 10,
            (u, v) => {
              const x = 0.5 + (u - 0.5) * (clear ? 0.395 : 0.524),
                z = (clear ? 0.49 : 0.568) + (v - 0.5) * (clear ? 0.49 : 0.281);
              const [a, b, c] = sheet(sizes[type], x, z, !clear);
              return [a, b + 0.00048, c, u, v];
            },
            true,
          );
        });
  return { shell, label };
}
const cases = { duo: tray('duo'), litchiPack: tray('litchiPack') };
const covers = Object.fromEntries(Object.keys(sizes).map((key) => [key, film(key)]));

export function trayPack(root, m, type, random, bottom = false) {
  const duo = type === 'duo',
    lychees = type === 'litchiPack';
  if (cases[type]) root.put(cases[type], lychees ? m.film : m.paper, [0, 0, 0]);
  if (lychees) {
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          fruit(root, m, 'litchi', random, {
            pos: [(i - 2) * 0.0313 + (layer - 0.5) * 0.004, 0.0137 + 0.0271 * layer, (j - 1) * 0.0304],
            rotation: [random(), random() * tau, 0],
            size: [0.0144, 0.01356, 0.0153],
            basket: true,
            buried: !layer || bottom,
          });
        }
    }
  } else {
    for (let i = 0; i < (duo ? 1 : 2); i++)
      for (const side of [-1, 1]) {
        const angle = (random() - 0.5) * 0.417;
        fruit(root, m, 'hass', random, {
          pos: [duo ? 0 : (i - 0.5) * 0.058, duo ? 0.0322 : 0.0264, side * (duo ? 0.0316 : 0.041)],
          size: duo ? [0.0306, 0.0311, 0.0389] : [0.0263, 0.026, 0.0393],
          rotation: [0, (duo ? PI / 2 : 0) + (side > 0 ? PI : 0) + angle, 0.13 * random()],
          basket: !duo,
          buried: bottom,
        });
      }
  }
  const { shell, label } = covers[type];
  if (!bottom) root.put(shell, m.film, [0, 0, 0]);
  if (label && !bottom) root.put(label, m.print, [0, 0, 0]);
}

export function avocadoDuos(root, m, random) {
  for (let level = 0; level < 2; level++) {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const pack = root.child(
          [(i - 1.5) * 0.0891, 0.027 + 0.069 * level, (j - 1.5) * 0.1367],
          [(random() - 0.5) * 0.053, (random() - 0.5) * 0.039, (random() - 0.5) * 0.07],
        );
        trayPack(pack, m, 'duo', random, !level);
      }
  }
}

// The Kiwi Passion carton narrows between the four fruit. Its rolled
// shoulders, die-cut vents and the cut edges of the board are separate
// from the dish: the fruit remain visible through both ends of the pack.
const aperture = (u, center, radius) => sqrt(max(0, 1 - ((u - center) / radius) ** 2));
const shoulder = (t) => Math.max(0, Math.abs(t - 0.5) * 2 - 0.62) / 0.38;
const rim = (t) => 0.065 - 0.0081 * sin(PI * t) ** 2;
function cartonTop(u, v) {
  const s = 0.064 + 0.876 * u;
  const back = 0.018 + 0.097 * aperture(s, 0.262, 0.15) + 0.167 * aperture(s, 0.763, 0.128);
  const front = 0.018 + 0.179 * aperture(s, 0.215, 0.132) + 0.082 * aperture(s, 0.737, 0.154);
  const t = back + v * (1 - back - front);
  const fold = shoulder(t);
  const edge = Math.min(u, 1 - u, v, 1 - v);
  const y = 0.062 - fold * (0.007 + 0.014 * fold) - 0.0041 * (2 * u - 1) ** 2;
  return [
    (2 * u - 1) * rim(t),
    y,
    0.102 * (t - 0.5),
    s,
    t,
    (0.256 + 0.651 * Math.min(1, edge * 23)) * (1 - 0.57 * fold),
  ];
}
const sleeve = print('Kiwi Passion', (add, far) => {
  add(artwork.sleeve, far ? 22 : 52, far ? 10 : 22, (u, v) => cartonTop(u, v), true);
  for (const s of [-1, 1]) {
    // A scallop in the upright flap exposes two kiwis end-on.
    add(artwork.sleeveSide, far ? 12 : 28, 5, (u, v) => {
      const cut = aperture(u, 0.5, 0.44);
      const h = 0.041 - 0.015 * cut;
      return [
        s * (0.058 + 0.005 * v),
        0.002 + v * h,
        (0.5 - u) * 0.096 * s,
        u,
        1 - v,
        (0.51 + 0.285 * v) * (0.48 + 0.52 * Math.min(1, 18 * Math.min(u, 1 - u))),
      ];
    });
    // The two front lips are folded down from the top. Continue the same
    // vents down the face instead of painting dark spots on a flat lid.
    add(
      artwork.sleeve,
      far ? 22 : 52,
      6,
      (u, v) => {
        const point = cartonTop(u, s === 1 ? 1 : 0);
        const opening = (0.049164 - abs(point[2])) / 0.0183;
        const y = Math.min(point[1], 0.046 - 0.0041 * (2 * u - 1) ** 2) - 0.027 * opening;
        // Use only the plain band below the brand mark for the folded
        // return. The text and fruit illustration belong to the lid.
        return [
          (2 * u - 1) * (0.0648 - 0.0035 * v),
          0.002 * v + y * (1 - v),
          s * (0.049164 - 0.0022 * v + 0.0014 * sin(v * PI)),
          s > 0 ? 0.104 + 0.794 * u : 0.898 - 0.794 * u,
          0.664 + v * 0.106,
          (0.53 + 0.34 * sin(v * PI)) * (0.4 + 0.6 * Math.min(1, 14 * Math.min(u, 1 - u))),
        ];
      },
      s > 0,
    );
  }
});
const inner = peel('Carton découpé', (add, far) => {
  add(12, 1, 1, (u, v) => [(0.5 - u) * 0.122, 0.001, (v - 0.5) * 0.094, u, v, 0.48]);
  for (const side of [-1, 1]) {
    add(12, far ? 9 : 22, 3, (u, v) => {
      const h = 0.043 - 0.015 * aperture(u, 0.5, 0.44);
      return [side * (0.057 + 0.0055 * v), v * h, (u - 0.5) * 0.096, u, v, 0.55];
    });
    // The narrow kraft edge reads against the adjacent red sleeve.
    add(12, far ? 12 : 24, 1, (u, v) => {
      const [x, y, z] = cartonTop(side > 0 ? 1 : 0, u);
      return [x - 0.00038 * side * v, y - 0.0016 * v, z, u, v, 1.13];
    });
    add(12, far ? 22 : 52, 1, (u, v) => {
      const [x, y, z] = cartonTop(u, side > 0 ? 1 : 0);
      return [x, y - 0.00154 * v, z + 0.00026 * side, u, v, 0.79];
    });
  }
});
export function redPack(root, m, random, bottom = false) {
  root.put(inner, m.paper, [0, 0, 0]);
  root.put(sleeve, m.carton, [0, 0, 0], undefined, undefined, bottom ? 0xa46562 : 0xffffff);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      fruit(root, m, 'redKiwi', random, {
        pos: [x * 0.02965, 0.026, z * 0.0234],
        size: [0.0234, 0.0244, 0.0292],
        rotation: [0, (PI * x) / 2, random() * 0.33],
        sleeve: true,
        buried: bottom,
      });
    }
}

export function redPacks(root, m, random) {
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 5; j++) {
      for (let k = 0; k < 2; k++) {
        // The fourth carton on the left is turned through 90 degrees.
        // Share its extra depth between the gaps of the other four boxes.
        const turned = i === 0 && j === 3;
        const roll = (random() - 0.5) * 0.132 * k;
        const tilt = (random() - 0.5) * 0.135 * k;
        const yaw = (random() - 0.5) * 0.088 + (turned ? PI / 2 : i === 0 && j === 4 ? PI : 0);
        const z = i === 0 ? [-0.223, -0.117, -0.011, 0.109, 0.229][j] : (j - 2) * 0.11;
        const box = root.child(
          [
            -0.11 + 0.143 * i + (random() - 0.5) * 0.005,
            0.027 + k * (0.063 + Math.abs(roll + tilt) * 0.034),
            z + (random() - 0.5) * 0.002,
          ],
          [tilt, yaw, roll, 'YXZ'],
        );
        redPack(box, m, random, !k);
      }
    }
  for (let j = 0; j < 4; j++) {
    const yaw = PI / 2 + (random() - 0.5) * 0.061;
    const side =
      j === 1
        ? root.child([0.178, 0.092, -0.069], [0, yaw - PI / 2, PI / 2, 'YXZ'])
        : root.child([0.178, 0.079, (j - 1.5) * 0.138], [-PI / 2, yaw, 0.011, 'YXZ']);
    redPack(side, m, random);
  }
}

const cup = peel('Gobelet kraft', (add, far) => {
  const profile = [
    [0.0001, 0],
    [0.043, 0],
    [0.046, 0.003],
    [0.056, 0.095],
    [0.058, 0.098],
    [0.057, 0.101],
    [0.054, 0.101],
    [0.053, 0.097],
    [0.044, 0.006],
    [0, 0.006],
  ];
  add(
    12,
    far ? 14 : 44,
    profile.length - 1,
    (u, v) => {
      const [r, y] = profile[Math.round(v * (profile.length - 1))];
      return [r * sin(u * tau), y, r * cos(u * tau), u, v, v > 0.67 ? 0.69 : 0.978];
    },
    false,
    true,
  );
});
const lid = shape('Couvercle', (add, far) => {
  const profile = [
    [0.059, 0.094],
    [0.06, 0.098],
    [0.06, 0.103],
    [0.058, 0.105],
    [0.052, 0.105],
    [0.051, 0.103],
    [0.05, 0.102],
    [0.048, 0.104],
    [0.002, 0.104],
  ];
  add(
    null,
    far ? 16 : 48,
    profile.length - 1,
    (u, v) => {
      const [r, y] = profile[Math.round(v * (profile.length - 1))];
      return [r * sin(u * tau), y, r * cos(u * tau), 0.5 + r * 8 * sin(u * tau), 0.5 + r * 8 * cos(u * tau)];
    },
    false,
    true,
  );
});
const husk = peel('Calice de physalis', (add, far) => {
  add(
    16,
    far ? 8 : 20,
    far ? 4 : 10,
    (u, v) => {
      const a = u * tau,
        p = cos(5 * a);
      const r = (0.85 * sin(v * PI) + 0.15 * v) * (0.86 + 0.124 * p + 0.04 * sin(16 * a));
      return [sin(a) * r + 0.16 * v, v * (1.96 + 0.25 * p * v), cos(a) * r, u, v, 0.61 + 0.33 * v + 0.158 * p];
    },
    false,
    true,
  );
});
export function physalis(root, m, random) {
  root.put(cup, m.paper, [0, 0, 0]);
  for (let i = 0; i < 21; i++) {
    const a = i * 2.4,
      r = 0.038 * sqrt((i % 7) / 6);
    const item = root.child([r * sin(a), 0.019 + Math.floor(i / 7) * 0.031, r * cos(a)], [0, a, 0]);
    item.put(
      husk,
      m.flesh,
      [0, -0.012, 0],
      [0.016, 0.0147, 0.016],
      [random() * 0.72, a, random() * 0.52],
      random() < 0.19 ? 0xb6d978 : 0xffefaa,
    );
  }
  root.put(lid, m.film, [0, 0, 0]);
}

export function cups(root, m, random) {
  for (let i = -1; i <= 1; i++)
    for (const j of [-1, 1]) {
      physalis(root.child([i * 0.12, 0.028, j * 0.062]), m, random);
    }
}
