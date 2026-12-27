import { tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { glaze, shade } from '../tropical/surface.js';
import { deck } from './layout.js';

const { abs, cos, sin, PI } = Math;
const halfDepth = 0.0062;
const halfLength = 0.114;
const halfWidth = 0.0178;

// A freshly trimmed stalk is thicker and ivory at the root. A shallow
// spiral at the edge of the outer sheath fades into the green cut end.
const stalk = shape('Tige de citronnelle', (add, far) => {
  const arcs = far ? 7 : 16;
  function point(u, t, scale = 1) {
    const angle = u * tau;
    const grain = cos(angle * 7 - t * 2);
    const fold = (0.5 + 0.5 * cos(angle - 8 * t)) ** 15;
    const radius = (0.00235 + 0.00235 * Math.exp(-4.1 * t) + 0.00036 * sin(PI * t))
      * (1 + 0.032 * grain + 0.088 * fold) * scale;
    return [radius * sin(angle), (t - 0.5) * 0.207, radius * cos(angle),
      u, t, (0.92 + 0.057 * grain - 0.15 * fold) * (0.89 + cos(angle) * 0.18)];
  }
  add(null, arcs, far ? 6 : 22, point, false, true);
  for (const end of [0, 1]) {
    add(null, arcs, 3, (u, v) => {
      const p = point(u, end, 1 - v);
      p[5] = v === 0 ? 0.61 : v === 1 ? 0.76 : 1.03;
      return p;
    }, end === 0, true);
  }
});
glaze(stalk, (x, y, z) => {
  const t = y / 0.207 + 0.5;
  const base = shade(0xe2bd8f).lerp(shade(0xfff5d7), Math.min(1, t * 12));
  return base.lerp(shade(0xb9d564), Math.min(1, 1.03 * t * t + 0.14 * t * sin(870 * x + 7 * z)));
});

// The film follows the three stems and flattens into a crimp at both
// ends. Its underside rests on the deck, leaving no box around the pack.
const wrap = shape('Film • citronnelle', (add, far) => {
  add(null, far ? 12 : 32, far ? 32 : 38, (u, v) => {
    const a = u * tau, t = v * 2 - 1;
    const seal = Math.max(0, (abs(t) - 0.88) / 0.12);
    const crease = sin(6 * a + 4 * t) * sin(7 * a + t * 17);
    const edge = (x) => Math.sign(x) * abs(x) ** 0.4;
    const x = halfWidth * edge(sin(a)) * (1 - 0.33 * v + 0.12 * seal + 0.03 * crease);
    const top = edge(cos(a));
    const z = halfDepth * top * (1 - seal ** 2) * (1 - 0.29 * v + 0.039 * crease);
    const creaseHeight = (seal * 0.00075 + 0.00029) * sin(9 * a + t * 22);
    return [x, t * halfLength, Math.max(-halfDepth, z + creaseHeight), u, v];
  }, false, true);
});

const band = shape('Étiquette • citronnelle', add => {
  // The printed strip folds over both shoulders of the clear wrapper.
  add(null, 16, 1, (u, v) => {
    const a = (u - 0.5) * PI;
    const x = 0.0183 * sin(a);
    const z = 0.0065 * cos(a) ** 0.53;
    return [x, -0.055 + (0.5 - v) * 0.027, z, u, 1 - v];
  }, true);
});

export function lemongrass(root, m, print) {
  // 07:53:26 and 07:53:39. Four sachets beside the kumquats and a
  // fifth across the middle two, with one of the bunches reversed.
  const packets = [
    [0.823, 0.359, -0.052, 0.982],
    [0.869, 0.346, -0.019, 1.034],
    [0.917, 0.361, PI + 0.028, 0.954],
    [0.966, 0.363, 0.087, 1.041],
    [0.899, 0.36, -0.391, 0.987],
  ];
  for (const [i, [x, z, angle, length]] of packets.entries()) {
    const y = deck + halfDepth + (i === 4 ? 0.012 : 0);
    const packet = root.part('edge/lemongrass/' + (i + 1)).child([x, y, z], [-PI / 2, angle, 0, 'YXZ'], [1, length, 1]);
    for (const j of [-1, 0, 1]) {
      const phase = 3.1 * i + j * 2.3;
      const scale = 0.953 + 0.044 * cos(phase);
      packet.put(stalk, m.mesh, [j * 0.0082, 0.0029 * sin(phase), -0.00023 * j],
        [scale, 0.982 + 0.022 * sin(3 * phase), scale], [0, phase, 0.019 * j, 'ZYX'],
        [0xe5f4ce, 0xfff5d7, 0xf1fcda][(i + j + 1) % 3]);
    }
    packet.put(wrap, m.sachet, [0, 0, 0]);
    print.put(packet, band, m.ink, 23, [0, 0, 0]);
  }
}
