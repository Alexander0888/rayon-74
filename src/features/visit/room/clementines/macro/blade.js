import { bladePoint } from '../profile.js';

const { PI, sin, abs, exp, sqrt, min, max } = Math;
export const halfBlade = 40;
const bell = x => exp(-x * x);
function smoothstep(x, a, b) {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function grid(nx, ny, sample) {
  const length = (nx + 1) * (ny + 1);
  const positions = new Float32Array(length * 3), uv = new Float32Array(length * 2);
  const index = new Uint16Array(nx * ny * 6);
  let cursor = 0;
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i, u = i / nx, v = j / ny;
      const [x, y, z, s = u, t = v] = sample(u, v);
      positions[3 * k] = x; positions[3 * k + 1] = y; positions[3 * k + 2] = z;
      uv[2 * k] = s; uv[2 * k + 1] = t;
      if (i === nx || j === ny) continue;
      index[cursor++] = k; index[cursor++] = k + 1; index[cursor++] = k + nx + 1;
      index[cursor++] = k + nx + 1; index[cursor++] = k + 1; index[cursor++] = k + nx + 2;
    }
  }
  return { positions, uv, index };
}

// Midrib in the original frame, all the way into the socket.
export function midrib({ twist, order }, u) {
  const [x, y] = bladePoint(twist, u, 0);
  const bend = sin(PI * u) * .008 * sin(8.4 * u + order);
  const tip = smoothstep(u, .778, 1);
  const curl = .039 * tip * (order === 1 ? 1 : -1) * sin(16 * u - 1.2 * order);
  return [x + tip * .076 * sin(17 * u), y + bend + curl, u];
}

export function bladeGrid(part) {
  const { twist, order } = part;
  const nx = 162, ny = halfBlade * 2;
  const face = new Float32Array((nx + 1) * (ny + 1));
  const { length } = part;
  let n = 0;
  // Follow the upper surface from margin to margin and return along
  // the underside. Round off the rim of the 0.16 mm lamina.
  const g = grid(nx, ny, (s, v) => {
    const u = .049 + .951 * s;
    const t = v < .5 ? 4 * v - 1 : 3 - 4 * v;
    const leafSide = v < .5 ? 1 : -1;
    const w = sin(PI * s), sign = t < 0 ? -1 : 1;
    const [mx, my] = midrib(part, u);
    const [x0, y0] = bladePoint(twist, u, 0);
    const notch = bell(91 * (u - .674 + order * .085));
    const irregular = .025 * sin(37 * u + order + sign * 1.7) + .009 * sin(128 * u - sign * .83)
      + .005 * sin(233 * u + t) - (sign < 0 ? .036 : .067) * notch;
    const margin = abs(t) ** 3;
    const [x, y] = bladePoint(twist, u, t * (1 + margin * irregular));
    const fold = .007 * w * margin * (sin(19 * u + t * 3.7) + .48 * sin(48 * u + sign));
    const taper = smoothstep(s, 0, .072);
    const axis = .067 * sin(4.7 * u + .21 + order) * w * t;
    const root = smoothstep(s, 0, .013);
    const width = (x - x0) * (.91 + .043 * sin(10.3 * u + t * .9)) * (.44 + .56 * taper) * root;
    const camber = (y - y0) * (order === 2 ? .73 : .395) + axis * (order === 0 ? .61 : .34)
      + w * (.012 * t * sin(9.2 * u - 1.8 * order) + .009 * sin(6 * t + 11 * u) * abs(t));
    const roll = .016 * w * margin * sin(7.3 * u + 2.97 * t + order);
    const edge = sqrt(max(0, 1 - t ** 10)) * min(1, .39 + 29 * s, 143 * (1 - s)) * root;
    const rib = (.00022 * bell(20 * t) + .00014 * bell(9 * t)) * (1 - u);
    const wall = (.000081 + rib * (leafSide < 0 ? .98 : .34)) * edge / length;
    face[n++] = leafSide * edge;
    return [mx + width, my + (camber + fold + roll) * taper + wall * leafSide, u, u, .5 + .5 * t];
  });
  const along = new Float32Array(face.length * 3);
  for (let i = 0; i < face.length; i++) {
    const left = i % (nx + 1) ? i - 1 : i;
    const right = i % (nx + 1) === nx ? i : i + 1;
    for (let axis = 0; axis < 3; axis++) {
      along[3 * i + axis] = g.positions[3 * right + axis] - g.positions[3 * left + axis];
    }
  }
  return { ...g, face, along };
}

// Lay the macro mesh on the exact triangles currently visible on the
// shelf, including their diagonal. This also handles the distant LOD.
// Only when the old surface is gone may a rolled margin relax to its
// free shape. A dissolve between unmatched silhouettes doubles the tips.
export function restingBlade({ uv }, { positions, columns }) {
  const stride = columns + 1, rows = positions.length / (3 * stride) - 1;
  const folded = new Float32Array(uv.length * 1.5);
  for (let i = 0; i < uv.length / 2; i++) {
    const x = uv[2 * i] * columns, y = uv[2 * i + 1] * rows;
    const col = min(columns - 1, Math.floor(x)), row = min(rows - 1, Math.floor(y));
    const u = x - col, v = y - row;
    const j = 3 * (row * stride + col);
    for (let k = 0; k < 3; k++) {
      const a = j + k, b = a + 3, c = a + 3 * stride, d = c + 3;
      folded[i * 3 + k] = u + v <= 1
        ? positions[a] * (1 - u - v) + positions[b] * u + positions[c] * v
        : positions[d] * (u + v - 1) + positions[b] * (1 - v) + positions[c] * (1 - u);
    }
  }
  return folded;
}
