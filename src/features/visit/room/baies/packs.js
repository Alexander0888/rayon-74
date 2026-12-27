import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { label } from './materials.js';
import { trayFloor, trayLayout, traySizes } from './packing.js';
import { clusters } from './clusters.js';
import { trayFruit } from './fruit.js';

const { sin, cos, PI } = Math;

// Walk a rounded rectangle clockwise from the right-hand end of the
// front edge. Use one continuous surface for the walls, seam and lid.
function contour(u, steps) {
  const side = Math.floor(u * 4) % 4;
  const t = u * 4 % 1;
  const a = (side + Math.min(1, t * steps / (steps - 1))) * PI / 2;
  return [(side < 2 ? 0.39 : -0.39) + 0.11 * sin(a), (side === 0 || side === 3 ? 0.39 : -0.39) + 0.11 * cos(a)];
}

const box = shape('Barquette transparente', (add, far) => {
  // Scale in XZ, height, extra reflection at the pressing.
  const rings = far
    ? [[0, 0], [0.891, 0], [0.96, 0.64], [1, 0.69, 0.65], [0.91, 0.977], [0.84, 1], [0, 1]]
    : [[0, 0], [0.879, 0], [0.897, 0.059, 0.23], [0.943, 0.614], [0.96, 0.641, 0.38],
      [0.999, 0.652, 0.72], [1, 0.685, 0.68], [0.955, 0.697, 0.42], [0.954, 0.744],
      [0.927, 0.894], [0.902, 0.962, 0.24], [0.867, 0.992], [0.812, 0.992, 0.36],
      [0.79, 0.971, 0.21], [0.753, 1], [0, 1]];
  const steps = far ? 3 : 6;
  add(null, steps * 4, rings.length - 1, (u, v) => {
    const [s, y, edge] = rings[Math.round(v * (rings.length - 1))];
    const [x, z] = contour(u, steps);
    return [s * x, y, s * z, edge ? 1 + edge : u, y];
  }, false, true);
  if (!far) {
    // Narrow vertical flutes pressed into the lower half of each side.
    for (const side of [-1, 1]) for (const k of [-3, -2, -1, 1, 2, 3]) {
      for (const turn of [false, true]) {
        add(null, 2, 2, (u, v) => {
          const x = 0.109 * k + (u - 0.5) * 0.027;
          const z = side * (0.449 + 0.021 * v + 0.006 * sin(u * PI) * sin(v * PI));
          return [...(turn ? [z, 0.088 + 0.48 * v, x] : [x, 0.088 + 0.48 * v, z]), 1.22, v];
        }, turn !== (side < 0));
      }
    }
  }
});

// Each of the four persimmons has a moulded seat. Its centre is flat
// against the pad. An annular shoulder holds the fruit away from its peers.
const wells = shape('Alvéoles pour quatre kakis', (add, far) => {
  const profile = far
    ? [[0.026, 0, 0.2], [0.0365, 0.009, 0.3], [0.0363, 0, 0.15]]
    : [[0.019, 0, 0.22], [0.023, 0.0005, 0.38], [0.026, 0.0013, 0.07],
      [0.029, 0.0029, 0.04], [0.032, 0.0054, 0.1], [0.0355, 0.01, 0.24],
      [0.0365, 0.011, 0.52], [0.037, 0.0097, 0.27], [0.0363, 0, 0.09]];
  for (const x of [-0.039, 0.039]) for (const z of [-0.04, 0.04]) {
    add(null, far ? 10 : 24, profile.length - 1, (u, v) => {
      const [r, y, shine] = profile[Math.round(v * (profile.length - 1))];
      return [x + r * sin(tau * u), y, z + r * cos(tau * u), 1 + shine, v];
    }, true, true);
  }
});

const pot = shape('Pot en kraft', (add, far) => {
  const rings = [[0, 0], [0.425, 0], [0.478, 0.94], [0.481, 0.978], [0.461, 0.978], [0.421, 0.018], [0, 0.018]];
  add(12, far ? 16 : 36, rings.length - 1, (u, v) => {
    const [r, y] = rings[Math.round(v * (rings.length - 1))];
    return [r * sin(u * tau), y, r * cos(u * tau), u, y, v > 0.69 ? 0.56 : 1];
  }, false, true);
  if (!far) {
    for (let k = 0; k < 6; k++) {
      add(12, 5, 2, (u, v) => {
        const a = k * tau / 6 + 0.295 * u;
        const y = 0.256 + (v - 0.5) * 0.046 * (0.56 + 0.44 * sin(u * PI));
        const r = 0.43 + 0.056 * y;
        return [r * sin(a), y, r * cos(a), u, v, 0.045];
      });
    }
  }
});

const cap = shape('Couvercle de pot', (add, far) => {
  const rings = far
    ? [[0.492, -0.006], [0.489, -0.002, 0.64], [0.411, 0], [0, 0]]
    : [[0.49, -0.007], [0.5, -0.005, 0.65], [0.495, -0.002, 0.36], [0.478, -0.001, 0.77],
      [0.459, -0.001, 0.24], [0.443, -0.0028], [0.343, -0.0028], [0.334, -0.002, 0.59],
      [0.327, -0.0004, 0.33], [0.312, 0, 0.38], [0, 0]];
  add(null, far ? 16 : 40, rings.length - 1, (u, v) => {
    const [r, y, edge] = rings[Math.round(v * (rings.length - 1))];
    return [r * sin(u * tau), y, r * cos(u * tau), edge ? 1 + edge : u, v];
  }, false, true);
  if (!far) {
    for (let k = 0; k < 8; k++) {
      add(null, 10, 3, (u, v) => {
        const a = k * tau / 8 + 0.146 * sin(u * tau);
        const r = 0.396 + (0.019 + v * 0.009) * cos(u * tau);
        return [r * sin(a), -0.0029 + 0.0014 * sin(PI * v), r * cos(a), 1.42, v];
      }, true, true);
    }
  }
});

const fill = shape('Fond de myrtilles', (add) => {
  add(0, 20, 1, (u, v) => [(1 - v) * sin(tau * u), 0, (1 - v) * cos(tau * u), u, v, 0.38]);
});

// Numbers refer to the artwork on the second half of the print atlas.
// Only the varieties visible in the photographs carry a sticker.
function sticker(type, i) {
  switch (type) {
    case 'strawberry': return [16, 0.057, 0.048, PI / 2, -0.012];
    case 'raspberry': return [17, 0.066, 0.052, PI / 2];
    case 'currant': return [18, 0.068, 0.051, i % 3 ? PI / 2 : 0];
    case 'blackberry': return i % 3 === 1 ? [20, 0.057, 0.045, PI / 2] : [19, 0.058, 0.048, 0, -0.011];
    case 'redGrapes': return [i % 3 ? 21 : 22, 0.073, 0.056, PI / 2];
    case 'duoGrapes': return i % 4 === 1 || i % 4 === 2 ? [23, 0.108, 0.057, 0] : [24, 0.079, 0.063, 0];
    case 'kakiPack': return i % 6 === 1 ? [26, 0.075, 0.053, PI / 2] : [25, 0.075, 0.053, 0];
  }
}

export function packs(model, m, spec, random) {
  const { type } = spec;
  const { width, depth, height, cup } = traySizes[type];
  for (const { x, y, z, yaw, index } of trayLayout(spec, random)) {
    const tray = model.child([x, y, z], [0, yaw, 0]);
    if (cup) {
      tray.put(pot, m.kraft, [0, 0, 0], [width, height, depth]);
      tray.put(cap, m.pet, [0, height, 0], [width, 1, depth]);
      const r = width * (0.422 + 0.04 * (1 - 0.051 / height));
      tray.put(fill, m.kraft, [0, height - 0.051, 0], [r, 1, r]);
    } else {
      tray.put(box, m.pet, [0, trayFloor, 0], [width, height - trayFloor, depth]);
      if (type === 'kakiPack') tray.put(wells, m.pet, [0, trayFloor, 0]);
      const pack = sticker(type, index);
      if (pack) {
        const [tile, w, h, turn, dx = 0] = pack;
        const angle = turn + (random() - 0.5) * 0.103;
        tray.child([dx, height + 0.00022, 0], [0, angle, 0])
          .put(label(tile), m.print, [0, 0, 0], [w, h, 1], [-PI / 2, 0, 0]);
      }
    }
    if (type === 'kakiPack' || type === 'strawberry') trayFruit(tray, m, type, index, random);
    else clusters(tray, m, type, random);
  }
}
