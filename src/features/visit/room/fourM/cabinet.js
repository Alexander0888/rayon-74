import * as THREE from 'three';
import { Model, cylinder, plane } from '../../model.js';
import { bayWidth, capFront, capHeight, caseBack, caseWidth, shelves, saladLanes } from './layout.js';
import { bottleLanes, dressings } from './dressings.js';
import { vegetables } from './trays.js';
import { addSaladRows } from './bags.js';
import { pizzaRows, pizzaTop } from './pizza.js';
import { atlasBatch } from './surface.js';

const half = Math.PI / 2;
const endPanel = new THREE.Shape()
  .moveTo(-0.526, 0.545).lineTo(0.521, 0.545).lineTo(0.521, 0.691)
  .lineTo(capFront, capHeight - 0.016).lineTo(-0.526, capHeight - 0.016).closePath();
const sidePane = new THREE.ShapeGeometry(endPanel);
const slimPane = new THREE.ShapeGeometry(new THREE.Shape()
  .moveTo(0, 0).lineTo(1, 0).lineTo(1, 0.40).lineTo(0.61, 0.98).lineTo(0, 1).closePath());

function base(model, m, width, modules) {
  model.box(m.frame, [0, 0.041, -0.025], [width - 0.026, 0.082, 0.973]);
  model.box(m.dark, [0, 0.303, -0.012], [width - 0.006, 0.455, 1.027]);
  const step = width / modules;
  for (let i = 0; i < modules; i++) {
    const x = (i + 0.5) * step - width / 2;
    model.box(m.woodGrain, [x, 0.278, 0.503], [step - 0.0025, 0.412, 0.048]);
    model.box(m.shelfMetal, [x, 0.563, -0.014], [step - 0.001, 0.03, 0.968]);
    model.put(plane, m.vents, [x, 0.579, 0.423], [step - 0.001, 0.086, 1], [-half, 0, 0]);
    model.box(m.steelTrim, [x, 0.572, 0.49], [step - 0.002, 0.019, 0.052]);
    model.box(m.clear, [x, 0.584, 0.491], [step - 0.0025, 0.002, 0.044]);
    model.box(m.frame, [x, 0.571, 0.468], [step - 0.003, 0.003, 0.003]);
    // Two clamps retain the low glass lip of each open bay.
    for (const side of [-1, 1]) {
      const x0 = x + side * (step / 2 - 0.061);
      model.box(m.steelTrim, [x0, 0.571, 0.521], [0.106, 0.032, 0.018]);
      model.box(m.steel, [x0, 0.565, 0.529], [0.098, 0.011, 0.007]);
      model.rod(m.satin, [x0 - 0.051, 0.59, 0.521], [x0 + 0.051, 0.59, 0.521], 0.007);
    }
    model.box(m.glass, [x, 0.634, 0.517], [step - 0.004, 0.108, 0.006]);
    model.box(m.edge, [x, 0.687, 0.517], [step - 0.004, 0.004, 0.007]);
    model.box(m.clear, [x, 0.6895, 0.517], [step - 0.004, 0.001, 0.006]);
    model.box(m.edge, [x + step / 2 - 0.002, 0.634, 0.517], [0.002, 0.108, 0.006]);
  }
  model.box(m.frame, [0, 0.485, 0.521], [width - 0.004, 0.003, 0.012]);
  model.box(m.steel, [0, 0.509, 0.502], [width - 0.002, 0.047, 0.064]);
  model.box(m.deepOak, [0, 0.544, 0.49], [width - 0.004, 0.024, 0.076]);
  model.box(m.steelTrim, [0, 0.551, 0.525], [width - 0.006, 0.007, 0.009]);
  model.box(m.frame, [0, 0.531, 0.527], [width - 0.004, 0.005, 0.009]);
  model.box(m.led, [0, 0.538, 0.529], [width - 0.007, 0.002, 0.002]);
  const control = model.child([-width / 2 + 0.151, 0.414, 0.528]);
  control.box(m.satin, [0, 0, 0], [0.104, 0.057, 0.007]);
  control.box(m.frame, [0, 0.002, 0.004], [0.092, 0.039, 0.005]);
  m.letters(control, '4.0°', [0.008, 0.002, 0.007], 0.039, 0.028, 'white');
  control.put(cylinder, m.steelTrim, [0.084, 0, 0.004], [0.014, 0.013, 0.014], [half, 0, 0]);
  control.put(cylinder, m.frame, [0.084, 0, 0.011], [0.005, 0.004, 0.005], [half, 0, 0]);
}

function shell(model, m, sections, title, width) {
  const modules = sections[0], span = width / modules;
  base(model, m, width, modules);
  const capDepth = capFront + 0.53;
  // Keep the inside at caseBack but recess the rear face under the oak cap.
  model.box(m.frame, [0, 1.025, caseBack - 0.023], [width - 0.003, 0.968, 0.046]);
  model.put(plane, m.back, [0, 1.024, caseBack + 0.0005], [width - 0.02, 0.914, 1]);
  for (let i = 0; i < modules; i++) {
    const x = (i + 0.5) * span - width / 2;
    model.box(m.counter, [x, capHeight - 0.054, capFront - capDepth / 2 - 0.001], [span - 0.0017, 0.108, capDepth - 0.002]);
    model.box(m.deepOak, [x, capHeight - 0.057, capFront - 0.001], [span - 0.0018, 0.102, 0.002]);
    model.box(m.dark, [x, capHeight - 0.1095, capFront - 0.003], [span - 0.002, 0.002, 0.005]);
    model.box(m.shelfMetal, [x, capHeight - 0.115, capFront - 0.075], [span - 0.015, 0.014, 0.12]);
    model.box(m.cool, [x, capHeight - 0.124, capFront - 0.042], [span - 0.03, 0.006, 0.036]);
    model.box(m.satin, [x - span / 2 + 0.014, 1.024, caseBack + 0.002], [0.021, 0.89, 0.005]);
  }
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.006);
    model.box(m.woodGrain, [x, 0.281, -0.001], [0.010, 0.412, 1.053]);
    model.box(m.satin, [x, 0.528, -0.001], [0.010, 0.088, 1.053]);
    model.put(sidePane, m.glass, [x, 0, 0], undefined, [0, -half, 0]);
    const trim = !title || (s === -1 && modules === 3) ? m.frame : m.steelTrim;
    model.rod(trim, [x, capHeight - 0.01, capFront], [x, 0.689, 0.521], 0.008);
    model.box(trim, [x, 0.63, 0.521], [0.015, 0.128, 0.014]);
    model.box(m.frame, [x, 1.008, -0.49], [0.015, 0.902, 0.071]);
  }
  if (title) m.letters(model, title, [0, capHeight - 0.055, capFront + 0.001], modules === 3 ? 1.135 : 0.477, 0.114, 'engraved');
  for (let tier = 1; tier < sections.length; tier++) {
    for (let i = 0; i < sections[tier]; i++) ledge(model, m, tier, width / 2 - (i + 0.5) * span, span - 0.012);
  }
}

function ledge(model, m, tier, x, width) {
  const { y, z } = shelves[tier];
  const depth = z - caseBack;
  // The rail wraps around the shelf and ends just inside the side glass.
  model.box(m.shelfMetal, [x, y - 0.012, z - depth / 2], [width - 0.004, 0.024, depth]);
  model.box(m.satin, [x, y - 0.019, z - 0.007], [width - 0.002, 0.041, 0.033]);
  model.box(m.shelfMetal, [x, y - 0.019, z + 0.01], [width - 0.004, 0.036, 0.006]);
  model.box(m.cool, [x, y - 0.035, z - 0.036], [width - 0.034, 0.006, 0.018]);
  model.box(m.steelTrim, [x, y - 0.039, z + 0.011], [width - 0.003, 0.003, 0.005]);
  model.box(m.clear, [x, y + 0.024, z - 0.006], [width - 0.006, 0.048, 0.004]);
  model.box(m.edge, [x, y + 0.048, z - 0.006], [width - 0.007, 0.0026, 0.0041]);
}

function laneStops(model, m, lanes) {
  const boundaries = [
    [3, [-1.647, -1.43, -1.22, -1.02, -0.624, -0.414]],
    [2, [-1.315, -0.622, -0.304]],
    [1, []],
  ];
  for (const [tier, cuts] of boundaries) {
    const { y, z } = shelves[tier];
    for (const lane of lanes) {
      if (lane.tier === tier && lane.divider !== null) cuts.push(lane.divider);
    }
    for (const x of cuts) {
      const pane = (x < -0.35 && tier === 3) || (tier === 2 && x > 0.5) ? m.blue : m.clear;
      model.put(slimPane, pane, [x, y, caseBack + 0.024], [z - caseBack - 0.042, 0.088, 1], [0, -half, 0]);
    }
  }
}

function paper(model, m, tier, x) {
  const floor = tier === 0;
  const { y, z } = shelves[tier];
  model.put(plane, m.ticket, [x, floor ? 0.583 : y - 0.019, floor ? 0.491 : z + 0.014],
    [0.073, 0.029, 1], floor ? [-half, 0, 0] : undefined);
}

export function juiceCase(m, width, fill) {
  const model = new Model();
  shell(model, m, [2, 2, 2, 2], '', width);
  for (const [tier, { y, z }] of shelves.entries()) {
    fill(model, m, width - 0.04, -width / 2 + 0.02, y, z, [10, 6, 5, 4][tier], tier, true);
    for (let x = 0.129; x < width; x += 0.24) paper(model, m, tier, x - width / 2);
  }
  return model;
}

export function pizzaCase(m) {
  const model = new Model(), batch = atlasBatch();
  shell(model, m, [2, 2, 2, 2], 'Pizzas', 2 * bayWidth);
  pizzaRows(model, m, batch);
  pizzaTop(model, m, batch);
  batch.finish();
  return model;
}

export function fourM(m) {
  const model = new Model(), batch = atlasBatch();
  shell(model, m, shelves.map(({ bays }) => bays), 'Herbes fraîches', caseWidth);
  const lanes = saladLanes();
  laneStops(model, m, lanes);
  for (const x of [0, bayWidth]) {
    model.put(plane, m.tape, [x, shelves[1].y - 0.019, shelves[1].z + 0.0135], [1.23, 0.035, 1]);
  }
  model.put(plane, m.tape, [0, 0.582, 0.491], [1.23, 0.041, 1], [-half, 0, 0]);
  model.put(plane, m.tape, [0, shelves[2].y - 0.019, shelves[2].z + 0.0135], [1.23, 0.035, 1]);
  for (const { x, tier, product } of lanes) {
    if (x < -0.47 || !['oak', 'rocket', 'baby', 'iceberg', 'mixed', 'winter'].includes(product) || x > 1.44) {
      paper(model, m, tier, x);
    }
  }
  for (const x of [-1.78, -1.63, -1.52, -1.33, -1.12, -0.92, -0.72, -0.54, -0.28, -0.04, 0.13]) paper(model, m, 3, x);
  for (let i = 0; i < 9; i++) paper(model, m, 2, -1.789 + i * 0.1355);
  for (const x of [-0.54, -0.39, -0.21, -0.06]) paper(model, m, 2, x);
  for (const [i, bottle] of bottleLanes().entries()) if (i % 2 === 0) paper(model, m, 0, bottle.x);
  vegetables(model, m, batch);
  batch.finish();
  const result = model.finish('4M', false);
  const stock = new THREE.LOD();
  stock.name = 'Salades et sauces';
  stock.position.set(0, 1.01, -0.05);
  for (const distant of [false, true]) {
    const items = new Model(), atlas = atlasBatch();
    dressings(items, m, atlas, distant);
    addSaladRows(items, m, atlas, distant);
    atlas.finish();
    const node = items.finish(distant ? 'Depuis l’allée' : 'En détail', false);
    node.position.copy(stock.position).negate();
    stock.addLevel(node, distant ? 4.72 : 0, 0.09);
  }
  result.add(stock);
  return result;
}
