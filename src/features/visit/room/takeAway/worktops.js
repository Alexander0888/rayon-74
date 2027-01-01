import { cutter } from './kitchen/cutter.js';
import { supplies } from './kitchen/ledge.js';
import { wrapping } from './kitchen/wrapping.js';
import { scaleDisplays, weighingStation } from './kitchen/scales.js';
import { blender, mixer } from './kitchen/mixers.js';
import { cupboards, upstand } from './kitchen/bench.js';
import { frontSink } from './kitchen/sinks.js';
import { caseProfile } from './shelves.js';
import { Model, cylinder } from '../../model.js';

// Both sinks are real openings. The deck stops at each rim and the well
// closes below it. The taller hose identifies the sink on the tiled side.
function sink(model, m, span, depth, spring) {
  const length = span - .16, bowl = (length - .04) / 2;
  const front = depth / 2 - .092, back = front - .41;
  const center = (front + back) / 2;
  function deck(x, z, w, d) {
    model.box(m.steel, [x, -.023, z], [w, .046, d]);
  }
  deck(0, front + .046, span, .092);
  deck(0, (back - depth / 2) / 2, span, depth / 2 + back);
  deck(0, center, .04, .41);
  for (const side of [-1, 1]) {
    const x = side * (.02 + bowl / 2);
    deck(side * (span / 2 - .04), center, .08, .41);
    model.box(m.satin, [x, -.158, center], [bowl, .012, .41]);
    model.put(cylinder, m.frame, [x, -.15, center - .08], [.028, .005, .028]);
    for (const sign of [-1, 1]) {
      model.box(m.steel, [x + sign * (bowl / 2 - .004), -.074, center], [.008, .155, .41]);
      model.box(m.steel, [x, -.074, center + sign * .201], [bowl, .155, .008]);
    }
  }
  const z = back - .08;
  for (const x of spring ? [0] : [-.19, .19]) {
    const height = spring ? .35 : x > 0 ? .24 : .175;
    model.rod(m.steel, [x, 0, z], [x, height, z], .018);
    model.rod(m.steel, [x, height, z], [x, height, center], .014);
    model.rod(m.steel, [x, height, center], [x, height - .065, center], .014);
  }
  if (!spring) {
    model.box(m.cream, [.28, .365, -depth / 2 - .088], [.154, .244, .123]);
    return;
  }
  model.rod(m.steel, [0,.32,z], [0,.64,z], .017);
  let last = [0,.64,z];
  for (let i = 1; i <= 16; i++) {
    const t = i * Math.PI / 16;
    const next = [.206 * (1 - Math.cos(t)), .64 + .206 * Math.sin(t), z + .096 * (1 - Math.cos(t))];
    model.rod(i % 2 ? m.satin : m.frame, last, next, .017);
    last = next;
  }
  model.rod(m.frame, last, [.412,.38,z + .192], .019);
  model.put(cylinder, m.steel, [.412,.36,z + .192], [.036,.06,.036]);
}

export function cupboard(model, m, w, d, h, panels, vent = -1) {
  model.box(m.frame, [0,.058,0], [w - .052,.116,d - .076]);
  model.box(m.satin, [0,(h - .068) / 2,-.014], [w - .01,h - .268,d - .028]);
  for (const side of [-1,1]) {
    model.box(m.satin, [side * (w / 2 - .009),h - .107,-.015], [.018,.123,d - .031]);
  }
  const pitch = w / panels;
  for (let i = 0; i < panels; i++) {
    const x = (i - (panels - 1) / 2) * pitch;
    model.box(m.steel, [x, (h + .058) / 2, d / 2 - .019], [pitch - .008,h - .159,.032]);
    model.box(m.frame, [x,h - .079,d / 2 - .002], [pitch - .018,.031,.004]);
    if (i === vent) for (let j = 0; j < 9; j++) {
      model.box(m.frame, [x, .174 + .024 * j, d / 2 - .0025], [pitch * .78, .009, .005]);
    }
  }
}

export function preparation(m, spec, plan) {
  const model = new Model().part(spec.id);
  const { w, d, u, depth } = spec;
  const h = plan.top;
  const steel=m.kitchen;
  const wash=1.11;
  const deck=model.child([0,h,0]);
  cupboards(model,steel,w,d,h,[-w/2,-2.26,wash-w/2,-1.205,-.772,-.197,.363,.91,1.297,1.708,2.198,w/2],[3,8]);
  upstand(deck,steel,spec,caseProfile.rear);
  deck.box(steel.inox,[wash/2,-.023,0],[w-wash,.046,d]);
  frontSink(deck.child([(wash-w)/2,0,0]),steel,wash,d,caseProfile.rear+.008-depth);
  const displays=scaleDisplays(steel);
  for (const item of plan.prep) {
    const part = model.part('emporter-' + item.id).child([u - item.u,h,item.depth - depth]);
    if (item.id.startsWith('balance-')) weighingStation(part,steel,displays);
    else if (item.id==='blender') blender(part,steel);
    else if (item.id==='robot') mixer(part,steel);
    else if (item.id==='emballage') wrapping(part,steel);
    else if (item.id==='coupe-legumes') cutter(part,steel);
    else throw new Error('Unknown appliance '+item.id);
  }
  supplies(deck,steel,spec);
  return model;
}

export function washingUp(model, m, { w, d }, h) {
  cupboard(model, m, w, d, h, 3, 2);
  sink(model.child([0,h,0]), m, w, d, true);
}
