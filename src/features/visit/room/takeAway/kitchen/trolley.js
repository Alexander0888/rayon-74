import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from 'three';
import { cylinder, lathe, tau } from '../../../model.js';
import { bevel, caster, flat, frame, hoop, line, shadow, soft } from './tools.js';
import { crate } from './storage.js';

function pan(h) {
  const vertices = [],
    index = [];
  let start;
  for (const [w, d, y] of [
    [0.001, 0.001, 0],
    [0.277, 0.367, 0],
    [0.296, 0.385, 0.005],
    [0.304, 0.39, 0.015],
    [0.321, 0.417, h - 0.008],
    [0.33, 0.427, h - 0.005],
    [0.353, 0.45, h - 0.005],
    [0.355, 0.451, h],
    [0.327, 0.425, h],
    [0.316, 0.412, h - 0.008],
    [0.297, 0.385, 0.015],
    [0.284, 0.37, 0.008],
    [0.001, 0.001, 0.008],
  ]) {
    const offset = vertices.length / 3;
    const r = Math.min(0.021, w / 2);
    for (let i = 0; i < 24; i++) {
      const corner = Math.floor(i / 6),
        a = ((corner + (i % 6) / 5) * Math.PI) / 2;
      const x = (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r);
      const z = (corner < 2 ? 1 : -1) * (d / 2 - r);
      vertices.push(x + r * Math.cos(a), y, z + r * Math.sin(a));
      if (start !== undefined) {
        const j = (i + 1) % 24;
        index.push(start + i, offset + i, start + j, start + j, offset + i, offset + j);
      }
    }
    start = offset;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function rails(rack, m, d) {
  const pieces = new Map();
  for (const [i, [level, height, count]] of [
    [0.134, 0.046, 3],
    [0.264, 0.115, 1],
    [0.439, 0.062, 2],
    [0.574, 0.089, 2],
    [0.748, 0.051, 2],
  ].entries()) {
    const row = rack.part('emporter-niveau-' + i);
    for (const s of [-1, 1]) {
      row.box(m.trim, [s * 0.195, level - 0.009, 0], [0.058, 0.018, d - 0.035]);
      row.box(m.etched, [s * 0.218, level + 0.009, 0], [0.009, 0.026, d - 0.048]);
      row.box(m.inox, [s * 0.13, level - 0.005, 0], [0.081, 0.01, 0.489]);
    }
    if (!pieces.has(height)) pieces.set(height, pan(height));
    for (let j = 0; j < count; j++) {
      const depth = 0.019 * Math.sin(3 * i) + 0.001 * j,
        k = Math.pow(0.946, j);
      row
        .part('emporter-bac-inox-' + i)
        .put(
          pieces.get(height),
          j === count - 1 ? m.polished : m.inox,
          [-0.012, level + 0.012 * j, depth],
          [k, 1, k],
          [0, 0.014 * Math.cos(i), 0],
        );
    }
  }
}

function board(h, d, thickness) {
  const shape = new Shape();
  const pts = [
    [0, 0],
    [d, 0],
    [d, h - 0.014],
    [d - 0.014, h],
    [0.014, h],
    [0, h - 0.014],
  ];
  shape.setFromPoints(pts.map(([x, y]) => new Vector2(x - d / 2, y)));
  shape.closePath();
  const hole = new Path();
  hole.moveTo(-0.04, h - 0.044);
  hole.lineTo(0.04, h - 0.044);
  hole.absarc(0.04, h - 0.032, 0.012, -Math.PI / 2, Math.PI / 2, false);
  hole.lineTo(-0.04, h - 0.02);
  hole.absarc(-0.04, h - 0.032, 0.012, Math.PI / 2, (3 * Math.PI) / 2, false);
  hole.closePath();
  shape.holes.push(hole);
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 8 });
}

function boards(root, m) {
  const stack = root.part('emporter-planches');
  stack.put(bevel, m.polymer, [0.101, 0.014, 0], [0.275, 0.028, 0.522], undefined, 0x08c294);
  const stand = stack.child([0.093, 0.028, -0.024]);
  for (const side of [-1, 1]) {
    stand.box(m.trim, [0, 0.005, 0.129 * side], [0.211, 0.01, 0.016]);
    for (const x of [-0.102, -0.047, 0.066, 0.109])
      stand.rod(m.trim, [x, 0.005, 0.129 * side], [x, 0.137, 0.129 * side], 0.0035);
  }
  const shape = board(0.346, 0.37, 0.017);
  for (const [x, color] of [
    [-0.089, 0x14b585],
    [0.064, 0xebece6],
    [0.091, 0xdce1dc],
  ]) {
    stand.put(shape, m.polymer, [x, 0.01, 0], undefined, [0, Math.PI / 2, 0], color);
  }
  for (const i of [0, 1]) {
    const lid = stand.part('emporter-couvercles').child([-0.032 + 0.043 * i, 0.01, 0], [0, 0, 0.037 - i * 0.052]);
    const v = lid.child([0, 0.184, 0], [0, Math.PI / 2, 0]);
    v.put(bevel, m.pane, [0, 0, 0], [0.407, 0.366, 0.019]);
    frame(v, m.pane, 0, 0, 0.009, 0.412, 0.373, 0.008, 0.014);
    v.put(soft, m.pane, [0, 0, 0.014], [0.104, 0.036, 0.014]);
  }
}

function bowls(root, m) {
  const pile = root.part('emporter-saladiers').child([-0.132, 0, 0.103]);
  shadow(pile, m, 0, 0, 0, 0.225, 0.219);
  const bowl = lathe(
    [
      [0.001, 0],
      [0.049, 0],
      [0.066, 0.006],
      [0.083, 0.019],
      [0.097, 0.046],
      [0.104, 0.084],
      [0.108, 0.087],
      [0.108, 0.091],
      [0.102, 0.091],
      [0.098, 0.081],
      [0.092, 0.047],
      [0.081, 0.024],
      [0.061, 0.01],
      [0.001, 0.008],
    ],
    32,
  );
  pile.put(bowl, m.polished, [0, 0, 0]);
  pile.put(bowl, m.inox, [0, 0.019, -0.007], [0.885, 1, 0.885], [0.116, 0, 0]);
  const drainer = pile.part('emporter-passoire').child([0, 0.056, -0.046], [0.506, 0, 0]);
  drainer.put(bowl, m.polymer, [0, 0, 0], [0.88, 1.03, 0.88], undefined, 0x8ecb35);
  drainer.put(hoop, m.polymer, [0, 0.092, 0], [0.096, 0.096, 0.096], flat, 0x9cd02d);
  for (let i = 0; i < 23; i++) {
    const loop = drainer.child([0, 0, 0], [0, (i * tau) / 23, 0]);
    loop.put(soft, m.polymer, [0, 0.067, 0.089], [0.004, 0.029, 0.001], [0.18, 0, 0], 0x4e8b28);
  }
  for (const x of [-0.09, 0.09]) {
    line(drainer, m.polymer, 0.003, [
      [x, 0.085, -0.023],
      [1.134 * x, 0.083, -0.023],
      [1.134 * x, 0.083, 0.023],
      [x, 0.085, 0.023],
    ]);
  }
  pile.put(bowl, m.polished, [0, 0.085, -0.024], [0.769, 0.86, 0.769], [0.641, 0, -0.061]);
  const caddy = root.part('emporter-ustensiles').child([-0.134, 0, -0.138]);
  crate(caddy, m, 0, 0, 0, 0.187, 0.103, 0.165, true);
  for (let i = 0; i < 6; i++) {
    const utensil = caddy.child(
      [0.023 * i - 0.059, 0.013, 0.026 * Math.cos(i * 4)],
      [0.14 * Math.sin(i), 0, 0.18 * Math.cos(i * 0.61)],
    );
    utensil.put(cylinder, m.trim, [0, 0.071, 0], [0.006, 0.139, 0.006]);
    utensil.put(soft, i === 3 ? m.cream : m.etched, [0, 0.149, 0], [0.019, 0.063, 0.022]);
  }
}

export function trolley(model, m, { w, d }) {
  const frame = model.part('emporter-pieds-chariot');
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = s * (w / 2 - 0.027),
        z = t * (d / 2 - 0.045);
      caster(frame, m, x, z, 0.031, 0.56 * s * t, 0x5a5b5f);
      frame.box(m.inox, [x, 0.47, z], [0.028, 0.785, 0.03]);
      frame.box(m.trim, [x, 0.099, z], [0.031, 0.042, 0.034]);
    }
  frame.box(m.etched, [0, 0.106, 0], [w - 0.026, 0.02, d - 0.036]);
  frame.put(bevel, m.inox, [0, 0.865, 0], [w, 0.028, d]);
  rails(model, m, d);
  const surface = model.child([0, 0.879, 0]);
  boards(surface, m);
  bowls(surface, m);
}
