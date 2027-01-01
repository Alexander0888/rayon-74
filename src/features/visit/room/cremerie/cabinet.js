import * as THREE from 'three';
import { Model, cylinder, plane } from '../../model.js';
import { atlasBatch } from '../fourM/surface.js';
import { back, bayWidth, bayX, dairy, levels, run } from './layout.js';
import { dairyLanes } from './stock.js';
import { fillDairy } from './packages.js';

const half = Math.PI / 2;
const sides = [-1, 1];
const end = run * 1.5;
// Folded stainless corner, open towards the toe kick. Taper the free
// edge as well as the bend, leaving the frame inside the return.
const profile = new THREE.Shape()
  .moveTo(-0.088, -0.084).lineTo(0.072, -0.084).lineTo(0.084, -0.072)
  .lineTo(0.084, 0.088).lineTo(0.080, 0.088).lineTo(0.080, -0.070)
  .lineTo(0.070, -0.080).lineTo(-0.088, -0.080).closePath();
const guard = new THREE.ExtrudeGeometry(profile, { depth: 0.29, bevelEnabled: false });
const points = guard.attributes.position;
for (let i = 0; i < points.count; i++) {
  if (points.getZ(i) > 0) points.setXY(i, points.getX(i) * 0.51, points.getY(i) * 0.51);
}
guard.rotateX(-half);
guard.computeVertexNormals();
const bracket = new THREE.ExtrudeGeometry(new THREE.Shape()
  .moveTo(0, 0).lineTo(1, 0).lineTo(1, -0.023).lineTo(0.10, -0.098).lineTo(0, -0.098).closePath(),
{ depth: 0.004, bevelEnabled: false }).translate(0, 0, -0.002);

function shell(model, m) {
  for (const offset of [-run, 0, run]) {
    const unit = model.child([offset, 0, 0]);
    unit.box(m.black, [0, 0.099, -0.073], [run - 0.002, 0.208, 0.88]);
    unit.box(m.anodized, [0, 0.198, -0.043], [run - 0.002, 0.078, 0.934]);
    unit.box(m.frame, [0, 0.134, 0.383], [run - 0.002, 0.082, 0.039]);
    unit.box(m.guard, [0, 0.135, 0.407], [run - 0.006, 0.049, 0.015]);
    unit.box(m.aluminium, [0, 0.157, 0.416], [run - 0.006, 0.003, 0.003]);
    unit.box(m.anodized, [0, 0.064, 0.369], [run - 0.001, 0.029, 0.005]);
    unit.box(m.black, [0, 1.149, -0.412], [run - 0.001, 1.825, 0.198]);
    unit.box(m.anodized, [0, 2.097, -0.088], [run - 0.001, 0.126, 0.846]);
    unit.box(m.anodized, [0, 2.078, 0.372], [run - 0.002, 0.063, 0.074]);
    unit.box(m.black, [0, 2.029, 0.371], [run - 0.002, 0.035, 0.057]);
    unit.box(m.black, [0, 2.025, 0.004], [run - 0.004, 0.018, 0.62]);
    unit.box(m.cool, [0, 2.017, 0.314], [run - 0.024, 0.014, 0.031]);
    unit.put(plane, m.vents, [0, 2.015, 0.216], [run - 0.01, 0.099, 1], [half, 0, 0]);
    const meter = unit.child([-run / 2 + 0.153, 2.132, 0.369]);
    meter.box(m.frame, [0, 0, 0], [0.127, 0.056, 0.072]);
    meter.put(plane, m.display, [-0.012, 0, 0.037], [0.079, 0.041, 1]);
    for (const s of sides) meter.box(m.satin, [0.044, s * 0.01, 0.037], [0.011, 0.006, 0.003]);
  }
  for (const s of sides) {
    const x = s * (end + 0.018);
    model.box(m.anodized, [x, 0.117, -0.05], [0.036, 0.244, 0.919]);
    model.box(m.frame, [x, 1.136, -0.423], [0.036, 1.796, 0.178]);
    model.box(m.anodized, [x, 1.145, 0.39], [0.036, 1.811, 0.035]);
    model.box(m.black, [x, 2.015, 0.02], [0.035, 0.132, 0.71]);
    model.box(m.anodized, [x, 2.083, -0.047], [0.036, 0.05, 0.916]);
    model.box(m.black, [x, 0.26, 0.021], [0.035, 0.042, 0.731]);
    model.put(plane, m.pane, [x, 1.115, 0.02], [0.71, 1.668, 1], [0, s * half, 0]);
    const shoe = model.child([s * (end + 0.013), 0, 0.401]);
    shoe.put(guard, m.guard, [0, 0.003, 0], undefined, [0, s > 0 ? 0 : -half, 0]);
    shoe.box(m.satin, [0, -0.001, 0], [0.171, 0.008, 0.236]);
    for (const side of sides) {
      shoe.put(cylinder, m.steel, [side * 0.058, 0.008, 0.107], [0.007, 0.01, 0.007]);
    }
  }
}

function doors(bay, m) {
  for (const s of sides) {
    const edge = s * (bayWidth / 2 - 0.008);
    bay.box(m.satin, [edge, 1.125, 0.382], [0.013, 1.77, 0.017]);
    bay.box(m.aluminium, [edge, 1.125, 0.394], [0.006, 1.77, 0.008]);
    bay.box(m.chrome, [edge - s * 0.004, 1.125, 0.399], [0.006, 1.77, 0.004]);
    const leaf = bay.child([s * bayWidth / 4, 1.125, 0.385]);
    leaf.put(plane, m.pane, [0, 0, 0], [bayWidth / 2 - 0.006, 1.772, 1]);
    for (const edge of sides) {
      const x = edge * (bayWidth / 4 - 0.005);
      leaf.box(m.chrome, [x, 0, 0], [0.008, 1.772, 0.014]);
      leaf.box(m.aluminium, [x - edge * 0.004, 0, 0.007], [0.0013, 1.769, 0.002]);
      leaf.box(m.black, [0, edge * 0.882, 0], [bayWidth / 2 - 0.018, 0.008, 0.014]);
      leaf.box(m.steel, [s * 0.281, edge * 0.874, 0.001], [0.036, 0.01, 0.02]);
    }
    // The long handles are clear, with two small blocks bonded to the door.
    const grip = leaf.child([-s * 0.249, -0.021, 0]);
    for (const h of [-0.104, 0.104]) {
      grip.box(m.handle, [0, h, 0.027], [0.034, 0.035, 0.054]);
      grip.box(m.chrome, [0, h, 0.055], [0.035, 0.034, 0.004]);
      grip.box(m.aluminium, [0, h + 0.015, 0.058], [0.032, 0.002, 0.002]);
    }
    grip.box(m.handle, [0, 0, 0.049], [0.023, 0.174, 0.015]);
    for (const edge of sides) grip.box(m.chrome, [edge * 0.012, 0, 0.055], [0.002, 0.176, 0.003]);
  }
}

function tickets(bay, m, index, tier, width) {
  const local = index === 6 && (tier === 3 || tier === 4);
  const action = index === 6 && (tier === 1 || tier === 2);
  const count = local ? 14 : action ? 8 : index < 3 ? 10 : 11;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * width;
    bay.put(plane, m.ticket, [x, -0.018, 0.01], [0.066, 0.028, 1]);
    if (local || action || (index > 4 && i === 0 && tier === 2)) {
      const tag = local ? 0 : action ? 1 : 2;
      bay.put(plane, m.tags[tag], [x, 0.009, 0.011], [0.069, 0.026, 1]);
    } else if (index < 6 && (index + tier * 3 + i) % 5 === 0) {
      bay.box(m.pack, [x + 0.044, -0.018, 0.01], [0.019, 0.026, 0.001], undefined, 0x8bb7df);
    }
  }
}

function shelves(bay, m, index) {
  bay.put(plane, m.back, [0, 1.125, back + 0.0005], [bayWidth - 0.005, 1.752, 1]);
  for (const s of sides) {
    bay.box(m.frame, [s * 0.615, 1.13, back + 0.009], [0.016, 1.765, 0.018]);
  }
  const width = bayWidth - 0.044;
  for (const [tier, { y, front }] of levels.entries()) {
    const deck = bay.child([0, y, front]);
    const depth = front - back - 0.002;
    deck.box(m.black, [0, -0.011, -depth / 2], [width, 0.022, depth]);
    deck.box(m.shelfMetal, [0, -0.018, 0.004], [width, 0.034, 0.009]);
    deck.box(m.chrome, [0, -0.018, 0.014], [width, 0.032, 0.002]);
    deck.box(m.aluminium, [0, -0.003, 0.008], [width - 0.002, 0.003, 0.003]);
    deck.box(m.aluminium, [0, -0.035, 0.008], [width - 0.002, 0.002, 0.003]);
    if (tier < 6) {
      for (const s of sides) {
        const x = s * 0.609;
        deck.put(bracket, m.satin, [x, -0.002, -depth + 0.016], [depth - 0.016, 1, 1], [0, -half, 0]);
        deck.box(m.satin, [x, 0.008, -depth / 2 + 0.007], [0.011, 0.058, depth - 0.019]);
      }
    } else {
      deck.box(m.frame, [0, -0.038, -depth / 2], [width, 0.031, depth]);
      deck.put(plane, m.vents, [0, -0.046, 0.03], [width, 0.038, 1], [-half, 0, 0]);
    }
    const lip = tier === 0 ? 0.058 : 0.025;
    deck.box(m.clear, [0, lip / 2, -0.002], [width, lip, 0.002]);
    deck.box(m.chrome, [0, lip, -0.002], [width, 0.0014, 0.002]);
    tickets(deck, m, index, tier, width);
  }
}

function coffeeTrays(model, m, lanes) {
  const batch = atlasBatch();
  const cups = lanes.filter((lane) => lane.tray != null);
  for (let i = 0; i < cups.length; i++) {
    const a = cups[i], b = cups[i + 1];
    const pair = a.tray === b?.tray && a.tier === b.tier;
    const x = pair ? (a.x + b.x) / 2 : a.x;
    const width = pair ? a.w * 2 + 0.006 : a.w + 0.002;
    const { front, y } = levels[a.tier];
    const depth = front - back - 0.018;
    const tint = a.tray === 16 ? 0xc0c84d : a.tray === 17 ? 0x976c4c : 0xe7701d;
    model.box(m.pack, [x, y + 0.001, front - 0.01 - depth / 2], [width, 0.002, depth], undefined, tint);
    model.box(m.pack, [x, y + 0.021, front - 0.009], [width, 0.042, 0.002], undefined, tint);
    batch.put(model, plane, m.printDairy, a.tray, [x, y + 0.021, front - 0.0075], [width, 0.041, 1]);
    if (pair) i++;
  }
  batch.finish();
}

function header(m, ceiling) {
  const rig = new Model();
  const sign = rig.child([dairy.x + run, 2.717, dairy.z + 0.365]);
  sign.box(m.black, [0, 0, 0], [2.046, 0.517, 0.052]);
  sign.put(plane, m.sign, [0, 0, 0.027], [2.038, 0.51, 1]);
  for (const x of [-0.81, 0.81]) {
    sign.rod(m.steel, [x, 0.256, 0], [x, ceiling - 2.717, 0], 0.004);
    sign.box(m.frame, [x, 0.266, 0], [0.018, 0.022, 0.009]);
  }
  return rig.finish('Enseigne de la crèmerie', false);
}

export function placeDairy(m, place, overhead, ceiling) {
  const model = new Model();
  shell(model, m);
  for (let i = 0; i < 9; i++) {
    const bay = model.child([bayX(i), 0, 0]);
    shelves(bay, m, i);
    doors(bay, m);
  }
  const lanes = dairyLanes();
  coffeeTrays(model, m, lanes);
  for (const { x, y, z, w, d, length, pitch } of lanes) {
    for (let i = 0; i < length; i++) {
      m.contact(model, x, y - 0.0005, z - pitch * i,
        Math.min(w + 0.018, w * 1.38), Math.min(d + 0.022, d * 1.38));
    }
  }
  const cabinet = model.finish(dairy.id, false);
  fillDairy(cabinet, lanes, m.printDairy);
  place(dairy.id, cabinet, dairy, dairy.width, dairy.depth, dairy.height, { fixed: true });
  overhead.add(header(m, ceiling));
}
