import { cylinder, lathe } from '../../model.js';
import { bowlSize } from '../saladBowls/dimensions.js';
import { panelJoints, saladBay, saladShelves } from './shelves.js';

// Temporary envelopes only. One support step, not one full closed height,
// between successive bowls. The raised centre fits inside the foot above.
export const bowlGauge = { diameter: bowlSize.diameter, height: bowlSize.height, step: bowlSize.stackStep };
const { height, step, diameter } = bowlGauge;
const body = lathe([[0,.0076], [.078,.0076], [.078,0], [.0815,0], [.082,.002],
  [.089,.049], [.089,.05], [0,.05]], 24);
const lid = lathe([[0,.05], [diameter / 2,.05], [diameter / 2,step], [.075,step],
  [.075,height], [0,height]], 24);

// Centres in u,d and support Y. These are fit checks, not product slots.
export function gaugeLayout() {
  const [base, second, trays, top] = saladShelves;
  const checks = [];
  function stack(level, u, depth, count) {
    checks.push({ level, u, depth, kind: 'bowl', w: diameter, d: diameter, count, h: height + (count - 1) * step });
  }
  function pack(level, kind, u, depth, w, d, h) {
    checks.push({ level, kind, u, depth, w, d, h });
  }
  const pitch = (saladBay.right - saladBay.left) / saladBay.columns;
  for (let i = 0; i < saladBay.columns; i++) {
    const u = saladBay.left + (i + .5) * pitch;
    for (let j = 0; j < 4; j++) stack(base, u, base.front + .096 + j * .193, j === 3 ? 1 : 2);
  }
  for (let j = 0; j < 3; j++) pack(base, 'avocado', 1.786, .148 + j * .179, .166, .170, .054);
  // The next seven narrow packs still finish before the next section.
  for (let i = 0; i < 7; i++) pack(base, 'box', panelJoints[2] - .074 - i * .130, .142, .124, .160, .066);
  stack(second, .675, second.front + .096, 3);
  for (let i = 0; i < 5; i++) pack(trays, 'cup', .627 + .105 * i, .653, .096, .096, .133);
  for (let i = 0; i < 4; i++) pack(trays, 'square', 1.184 + .172 * i, .679, .166, .166, .039);
  stack(trays, 1.490, .860, 2);
  stack(trays, 1.685, .860, 2);
  for (let i = 0; i < 5; i++) stack(top, 1.204 + .194 * i, top.front + top.depth / 2, 2);
  return checks;
}

export function trayGauge(item, m, { w, d, h, kind }) {
  item.box(m.frame, [0, (h - .012) / 2, 0], [w - .010, h - .012, d - .010]);
  item.box(m.pack, [0, h - .006, 0], [w, .012, d], undefined, kind === 'avocado' ? 0x758069 : 0x948f83);
}

export function gauges(model, m, remaining) {
  for (const { level, u, depth, kind, count, w, d, h } of remaining) {
    const item = model.child([u, level.y, -depth]);
    if (kind === 'bowl') {
      for (let k = 0; k < count; k++) {
        item.put(body, m.gauge, [0, k * step, 0], undefined, undefined, 0xab8055);
        item.put(lid, m.gauge, [0, k * step, 0], undefined, undefined, 0x8e897d);
      }
    } else if (kind === 'cup') {
      item.put(cylinder, m.gauge, [0, h / 2, 0], [w / 2, h, d / 2], undefined, 0xcf905b);
    } else {
      trayGauge(item, m, { w, d, h, kind });
    }
  }
}
