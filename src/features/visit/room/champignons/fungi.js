import * as THREE from 'three';
import { tau } from '../../model.js';
import { covered, shape } from './surface.js';
import { settle } from './trays.js';

const { sin, cos, PI } = Math;
const polar = (r, y, a) => [r * sin(a), y, r * cos(a)];

// The axis passes through the cap. Turning a mushroom over exposes
// the fibrous veil, a paler stalk and a flat, slightly ochre cut.
function stalk(add, far, kind, cols) {
  const trumpet = kind === 'chanterelle',
    fan = kind === 'oyster';
  const button = kind === 'white' || kind === 'brown';
  const length = fan ? 1.133 : trumpet ? 1.18 : button ? 1.015 : 1.13;
  const width = fan ? 0.314 : trumpet ? 0.242 : button ? 0.383 : 0.278;
  const tilt = fan ? -0.36 : trumpet ? 0.19 : -0.045;
  const join = button ? -0.375 : trumpet ? -0.472 : -0.41;
  // Follow one perimeter at each joint, including the slightly slanted cut.
  // The skin, underside and cut have independent normals and UVs.
  function section(a, v) {
    const f = 1 - v;
    const grain = 0.023 * sin(9 * a + 0.32 * v) + 0.028 * cos(3 * a - v) + 0.019 * cos(5 * a);
    const r = width * (0.846 + 0.154 * f * f + 0.142 * v ** 4 + grain);
    const x = r * sin(a) + tilt * f ** 1.55;
    const y = -length + v * (length + join) + f * 0.038 * sin(a) + 0.011 * sin(5 * a + v);
    const z = r * cos(a) + 0.069 * f;
    return [x, y, z, grain];
  }
  add(
    trumpet ? 4 : 6,
    cols,
    far ? 2 : 5,
    (u, v) => {
      const [x, y, z, grain] = section(tau * u, v);
      const light = (0.99 + grain * 3.58) * (1 - 0.354 * v ** 2 - 0.16 * (1 - v) ** 6);
      return [x, y, z, u, v, light];
    },
    false,
    true,
  );
  add(
    7,
    cols,
    far ? 1 : 4,
    (u, v) => {
      const [x, y, z] = section(tau * u, 0);
      const px = (x - tilt) * v,
        pz = (z - 0.069) * v;
      return [
        px + tilt,
        (y + length) * v - length,
        pz + 0.069,
        0.5 + px,
        0.5 + pz,
        1.19 - 0.41 * v ** 4 - 0.217 * Math.exp(-((v - 0.78) ** 2) / 0.008),
      ];
    },
    false,
    true,
  );
  return (a) => section(a, 1);
}

function button(kind, tile) {
  return shape(kind, (add, far) => {
    const cols = far ? 10 : 24;
    const neck = stalk(add, far, kind, cols);
    function surface(a, rad, h, edge) {
      const shell = rad * (1 + 0.032 * sin(3 * a - 0.44) + 0.014 * sin(5 * a + tile) + 0.029 * cos(2 * a + tile));
      const tooth = sin(11 * a + 0.1) + sin(7 * a + 0.43);
      const [x, y, z] = polar(shell, h, a);
      return [x + 0.051 * h, y + rad * (0.038 * cos(3 * a) + 0.033 * sin(a) + 0.013 * tooth * edge), z * 0.952, tooth];
    }
    // Join the stem to the turned-in edge with a gently scalloped veil.
    add(
      6,
      cols,
      far ? 1 : 4,
      (u, v) => {
        const a = tau * u;
        const [x, y, z] = neck(a);
        const [tx, ty, tz] = surface(a, 0.71, -0.421, 1);
        const fold = sin(PI * v);
        const fibre = sin(10 * a + 0.83);
        return [
          x + (tx - x) * v,
          y + (ty - y) * v - fold * (0.052 + 0.018 * fibre),
          z + (tz - z) * v,
          u,
          v,
          0.61 + 0.289 * v + 0.182 * fibre * fold,
        ];
      },
      false,
      true,
    );
    const profile = far
      ? [
          [0.71, -0.421],
          [1, -0.08],
          [0.86, 0.352],
          [0.49, 0.646],
          [0, 0.754],
        ]
      : [
          [0.71, -0.421],
          [0.79, -0.442],
          [0.881, -0.396],
          [0.958, -0.285],
          [0.998, -0.138],
          [1, 0.022],
          [0.943, 0.243],
          [0.825, 0.455],
          [0.621, 0.611],
          [0.401, 0.701],
          [0.2, 0.744],
          [0, 0.754],
        ];
    // Map the photographed skin by distance along the curved cap. Planar
    // projection folds back at the widest part and streaks the rolled edge.
    const distance = [0];
    for (let i = 1; i < profile.length; i++) {
      const [r, y] = profile[i],
        [r0, y0] = profile[i - 1];
      distance.push(distance[i - 1] + Math.hypot(r - r0, y - y0));
    }
    add(
      tile,
      cols,
      profile.length - 1,
      (u, v) => {
        const a = tau * u,
          row = Math.round(v * (profile.length - 1)),
          [rad, h] = profile[row];
        const t = distance[row] / distance.at(-1);
        const uv = 0.479 * (1 - t) * (1 + 0.29 * t);
        const edge = Math.max(0, 1 - v * 4);
        const [x, y, z, tooth] = surface(a, rad, h, edge);
        return [x, y, z, 0.5 + sin(a) * uv, 0.5 + cos(a) * uv, 0.821 + 0.203 * v - 0.27 * edge + tooth * 0.093 * edge];
      },
      false,
      true,
    );
  });
}

function wild(kind, tile, variant = 0) {
  const trumpet = kind === 'chanterelle',
    fan = kind === 'oyster';
  return shape(kind, (add, far) => {
    const ribs = trumpet ? 28 : 24;
    const cols = far ? (trumpet ? 16 : 12) : 2 * ribs;
    const neck = stalk(add, far, kind, cols);
    function surface(a, r) {
      // A flatter funnel with an off-centre dimple, uneven folds and a
      // lightly frilled outer lip. The gills share the same outline.
      const lobe =
        sin((3 + variant) * a + 0.3) +
        0.59 * cos(5 * a + 1.6 + variant) +
        0.44 * sin((8 - variant) * a - 0.75) +
        0.14 * cos(12 * a);
      const ripple = trumpet ? sin(14 * a + variant + 0.83 * sin(5 * a)) * r ** 4 : 0;
      const radius = r * (1 + lobe * (trumpet ? 0.086 : 0.043) + 0.022 * ripple);
      const x = radius * sin(a),
        z = radius * cos(a);
      const wave =
        r * r * (lobe * (trumpet ? 0.102 : fan ? 0.065 : 0.034) + 0.084 * sin(a - 0.32 + variant)) + 0.038 * ripple;
      const y = trumpet
        ? 0.384 - (0.393 + 0.089 * variant) * (1 - r) ** 2.2 + (variant - 1) * 0.108 * r ** 3
        : fan
          ? 0.127 + 0.239 * sin(PI * r) - 0.092 * x
          : 0.646 * Math.sqrt(Math.max(0, 1 - r * r));
      return [x + (fan ? 0.527 : trumpet ? 0.139 : 0.04) * r, y + wave, z * (fan ? 0.864 : 0.962)];
    }
    // Gills radiate from the stalk. Thicker decurrent ridges on the girolles.
    add(
      trumpet ? 4 : 6,
      cols,
      far ? 2 : 6,
      (u, v) => {
        const a = tau * u,
          ridge = 0.5 + 0.5 * cos(a * ribs),
          r = 0.23 + 0.77 * v;
        const [x, y, z] = surface(a, r);
        const root = -0.41 + v * (fan ? 0.494 : 0.35);
        const t = v ** 3;
        const groove = ridge * sin(PI * v);
        const h = trumpet
          ? y - (y + 0.416) * (1 - v) ** 1.8 - 0.056 - groove * 0.05
          : root * (1 - t) + (y - 0.042) * t - groove * 0.062;
        const [nx, ny, nz] = neck(a);
        const base = (1 - v) ** 4;
        return [
          x + (nx - x) * base,
          v === 1 ? y - 0.068 : h + (ny - h) * base,
          z + (nz - z) * base,
          u,
          v,
          (0.91 + 0.22 * v) * (0.65 + 0.46 * groove),
        ];
      },
      false,
      true,
    );
    add(
      tile,
      cols,
      far ? 4 : 9,
      (u, v) => {
        const a = u * tau,
          r = Math.cos(v * PI * 0.5);
        const [x, y, z] = surface(a, r);
        const curl = (1 - Math.min(1, v * 11)) * 0.068;
        const shade = trumpet
          ? 0.59 + 0.435 * Math.sqrt(r) + 0.068 * sin(9 * a + r * 3) * r
          : fan
            ? 0.47 + 0.587 * r
            : 0.86 + 0.18 * sin(a * 7.0 + v * 0.6) * r * r;
        return [x, y - curl, z, 0.5 + (x - (fan ? 0.49 : 0)) * 0.386, 0.5 + z * 0.4, shade];
      },
      false,
      true,
    );
  });
}

const bodies = {
  white: [button('white', 0)],
  brown: [button('brown', 1), button('brown', 2)],
  shiitake: [wild('shiitake', 3)],
  chanterelle: [0, 1, 2].map((variant) => wild('chanterelle', 4, variant)),
  oyster: [wild('oyster', 5)],
};

export function mushroom(model, m, random, kind, position, radius, tilt, brightness = 1, tray, hidden = false) {
  const choices = bodies[kind],
    body = choices[Math.floor(random() * choices.length)];
  const geometry = hidden ? covered(body) : body;
  const variation = (0.809 + random() * 0.315) * brightness;
  const tint = new THREE.Color(
    variation,
    variation * (kind === 'chanterelle' ? 0.758 + random() * 0.224 : 0.938 + random() * 0.078),
    variation * (0.889 + random() * 0.144),
  );
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, tau * random(), 0, 'YXZ'));
  rotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tau * random()));
  const s = radius,
    height = (0.858 + 0.195 * random()) * s;
  const scale = [s, height, (0.91 + random() * 0.188) * s];
  if (tray) settle(geometry, position, scale, rotation, tray);
  model.put(geometry, m.flesh, position, scale, rotation, tint);
}
