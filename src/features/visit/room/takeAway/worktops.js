import { ExtrudeGeometry, Shape } from 'three';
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

function scale(model, m) {
  model.box(m.frame, [0,.044,.043], [.385,.088,.395]);
  model.box(m.steel, [0,.103,.051], [.362,.03,.305]);
  model.box(m.frame, [0,.265,-.194], [.055,.53,.052]);
  const monitor = model.child([0,.418,-.158], [-.14,0,0]);
  monitor.box(m.frame, [0,0,0], [.41,.244,.058]);
  monitor.box(m.interior, [0,0,.031], [.375,.206,.006], undefined, 0x98c8bc);
}

function equipment(model, m, id) {
  switch (id) {
    case 'balance-entree':
    case 'balance-fond':
      scale(model, m);
      break;
    case 'blender':
      model.put(cylinder, m.cream, [0,.064,0], [.106,.128,.106]);
      model.put(cylinder, m.glass, [0,.268,0], [.09,.276,.09]);
      model.put(cylinder, m.cream, [0,.414,0], [.10,.02,.10]);
      model.put(cylinder, m.frame, [0,.065,.106], [.026,.012,.026], [Math.PI/2,0,0]);
      break;
    case 'robot':
      model.box(m.frame, [0,.025,0], [.26,.05,.356]);
      model.put(cylinder, m.frame, [0,.217,-.104], [.067,.36,.067]);
      model.put(cylinder, m.steel, [0,.148,.051], [.131,.197,.131]);
      model.put(cylinder, m.charcoal, [0,.244,.051], [.117,.009,.117]);
      model.put(cylinder, m.frame, [0,.365,0], [.082,.343,.082], [Math.PI/2,0,0]);
      break;
    case 'emballage':
      model.box(m.frame, [0,.022,.022], [.38,.044,.408]);
      model.rod(m.cream, [-.18,.063,-.16], [.18,.063,-.16], .062);
      break;
    case 'coupe-legumes': {
      model.box(m.satin, [0,.058,0], [.36,.116,.462]);
      const body = model.child([0,.11,0], [.28,0,0]);
      body.put(cylinder, m.pack, [0,.126,0], [.164,.281,.164], undefined, 0x2d806b);
      body.put(cylinder, m.steel, [0,.29,0], [.172,.069,.172]);
      body.put(cylinder, m.satin, [0,.34,0], [.125,.09,.125]);
      break;
    }
  }
}

export function preparation(m, spec, plan) {
  const model = new Model().part(spec.id);
  const { w, d, u, depth } = spec;
  const h = plan.top;
  cupboard(model, m, w, d, h, 10, 3);
  const wash = 1.11;
  // Close the two triangular notches between the backsplash and the mitres.
  const ledge = depth - d / 2 - caseProfile.rear;
  const shape = new Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2 - ledge, ledge);
  shape.lineTo(-w / 2 + ledge, ledge);
  shape.closePath();
  const filler = new ExtrudeGeometry(shape, { depth: .046, bevelEnabled: false });
  model.put(filler, m.steel, [0,h - .046,-d / 2], undefined, [-Math.PI / 2,0,0]);
  model.box(m.steel, [wash / 2,h - .023,0], [w - wash,.046,d]);
  sink(model.part('emporter-evier').child([(wash - w) / 2,h,0]), m, wash, d, false);
  for (const item of plan.prep) {
    const part = model.part('emporter-' + item.id).child([u - item.u,h,item.depth - depth]);
    equipment(part, m, item.id);
  }
  for (const x of [-.12, .092, .306]) {
    model.box(m.cream, [x,1.30,caseProfile.rear + .002 - depth], [.196,.266,.003]);
  }
  return model;
}

export function washingUp(model, m, { w, d }, h) {
  cupboard(model, m, w, d, h, 3, 2);
  sink(model.child([0,h,0]), m, w, d, true);
}
