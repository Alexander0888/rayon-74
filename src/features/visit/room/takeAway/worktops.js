import { benchNotices, washNotice } from './kitchen/board.js';
import { cutter } from './kitchen/cutter.js';
import { supplies } from './kitchen/ledge.js';
import { wrapping } from './kitchen/wrapping.js';
import { scaleDisplays, weighingStation } from './kitchen/scales.js';
import { blender, mixer } from './kitchen/mixers.js';
import { cupboards, upstand } from './kitchen/bench.js';
import { frontSink, wallSink } from './kitchen/sinks.js';
import { caseProfile } from './shelves.js';
import { Model } from '../../model.js';

export function preparation(m, spec, plan) {
  const model = new Model().part(spec.id);
  const { w, d, u, depth } = spec;
  const h = plan.top;
  const steel = m.kitchen;
  const wash = 1.11;
  const deck = model.child([0, h, 0]);
  cupboards(
    model,
    steel,
    w,
    d,
    h,
    [-w / 2, -2.26, wash - w / 2, -1.205, -0.772, -0.197, 0.363, 0.91, 1.297, 1.708, 2.198, w / 2],
    [3, 8],
  );
  upstand(deck, steel, spec, caseProfile.rear, plan.prep);
  deck.box(steel.inox, [wash / 2, -0.023, 0], [w - wash, 0.046, d]);
  frontSink(deck.child([(wash - w) / 2, 0, 0]), steel, wash, d, caseProfile.rear + 0.008 - depth);
  const displays = scaleDisplays(steel);
  for (const item of plan.prep) {
    const part = model.part('emporter-' + item.id).child([u - item.u, h, item.depth - depth]);
    if (item.id.startsWith('balance-')) weighingStation(part, steel, displays);
    else if (item.id === 'blender') blender(part, steel);
    else if (item.id === 'robot') mixer(part, steel);
    else if (item.id === 'emballage') wrapping(part, steel);
    else if (item.id === 'coupe-legumes') cutter(part, steel);
    else throw new Error('Unknown appliance ' + item.id);
  }
  supplies(deck, steel, spec);
  benchNotices(model.child([0, 0, caseProfile.rear + 0.008 - depth]), steel, u);
  return model;
}

export function washingUp(model, m, spec, h) {
  const { w, d } = spec;
  cupboards(model, m.kitchen, w, d, h, [-w / 2, 0.004, w / 2]);
  wallSink(model.child([0, h, 0]), m.kitchen, spec);
  washNotice(model.child([0, 0, -d / 2]), m.kitchen);
}
