import { ExtrudeGeometry, Shape } from 'three';
import { Model, cylinder } from '../../model.js';
import { cupboard } from './worktops.js';

function frame(model, m, w, d, top) {
  for (const x of [-1,1]) for (const z of [-1,1]) {
    model.box(m.steel, [x * (w / 2 - .036), top / 2, z * (d / 2 - .036)], [.043, top, .043]);
  }
  for (const y of [.114, top - .018]) model.box(m.steel, [0,y,0], [w,.036,d]);
}

function juicer(model, m, { w, d }) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    model.put(cylinder, m.frame, [x * .278,.04,z * .195], [.04,.036,.04], [0,0,Math.PI / 2]);
  }
  const front = d / 2;
  model.box(m.satin, [0,.401,-.006], [w,.644,d - .012]);
  model.box(m.steel, [0,.395,front - .006], [w - .025,.59,.012]);
  model.box(m.steel, [0,.75,-.061], [w - .094,.059,d - .128]);
  model.box(m.frame, [0,1.117,-.085], [.486,.679,.331]);
  const orange = 0xfa8316;
  for (const x of [-.104,.104]) for (const y of [1.054,1.265]) {
    model.put(cylinder, m.pack, [x,y,.129], [.093,.091,.093], [Math.PI / 2,0,0], orange);
  }
  model.box(m.glass, [0,1.16,.164], [.489,.529,.146]);
  model.rod(m.pack, [0,.865,.09], [0,.865,.247], .024);
  model.put(cylinder, m.pack, [0,.838,.234], [.029,.068,.029], undefined, orange);
  model.put(cylinder, m.steel, [0,1.508,-.01], [.171,.118,.171]);
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9, b = a + Math.PI / 9;
    const p = (t, r, h) => [Math.sin(t) * r,h,Math.cos(t) * r - .01];
    model.rod(m.steel, p(a,.15,1.563), p(a,.245,1.824), .005);
    model.rod(m.steel, p(a,.245,1.824), p(b,.245,1.824), .006);
  }
}

function oven(model, m, { w, d, height }, red) {
  const bottom = red ? .876 : .696;
  if (red) frame(model, m, w, d, bottom);
  else {
    cupboard(model, m, w, d, bottom, 2);
    model.box(m.steel, [0,bottom - .023,0], [w,.046,d]);
  }
  const h = height - bottom, y = bottom + h / 2;
  const door = model.child([0,y,d / 2 - .08]);
  model.box(m.steel, [0,y,-.04], [w,h,d - .08]);
  const trim = red ? .19 : .08;
  const hand = red ? -1 : 1;
  const window = door.child([-hand * trim / 2,0,0]);
  const pane = w - trim - .094;
  window.box(m.frame, [0,0,.003], [pane + .049,h - .06,.017]);
  window.box(m.pack, [0,0,.015], [pane,h - .16,.012], undefined, 0x242628);
  for (let i = 0; i < 5; i++) {
    const dy = (i - 2) * .139;
    if (red) window.box(m.satin, [0,dy,.023], [pane - .024,.008,.005]);
    else window.rod(m.satin, [-pane / 2,dy,.03], [pane / 2,dy,.03], .009);
  }
  window.box(m.glass, [0,0,.046], [pane,h - .145,.011]);
  const side = hand * (pane / 2 - .057);
  const control = hand * (w - trim) / 2;
  door.box(m.pack, [control,0,.012], [trim - .013,h - .014,.03], undefined, red ? 0x888b8c : 0x262932);
  if (red) door.box(m.pack, [control,h * .21,.031], [trim - .025,h * .52,.008], undefined, 0xbc2035);
  for (const sign of [-1,1]) {
    window.box(m.frame, [side,sign * .22,.045], [.036,.033,.068]);
  }
  window.rod(m.frame, [side,-.24,.062], [side,.24,.062], .018);
  door.box(m.frame, [control,.15,.039], [trim * .64,.11,.009]);
}

export function cooking(model, m, spec) {
  const { w, d, height } = spec;
  switch (spec.id) {
    case 'emporter-presse-agrumes':
      juicer(model, m, spec);
      break;
    case 'emporter-plancha': {
      frame(model, m, w, d, .906);
      const drawers = model.child([w / 2 - .249,0,0]);
      for (let i = 0; i < 3; i++) {
        drawers.box(m.steel, [0,.274 + .238 * i,0], [.471,.231,d - .006]);
        drawers.box(m.satin, [0,.356 + .238 * i,d / 2 - .0075], [.43,.022,.015]);
      }
      const press = model.child([-.243,.906,-.012]);
      press.box(m.frame, [0,.047,0], [.473,.094,.413]);
      press.box(m.steel, [0,.124,0], [.46,.07,.408], [.07,0,0]);
      press.rod(m.frame, [-.195,.196,.225], [.195,.196,.225], .016);
      for (const x of [-.16,.16]) press.rod(m.steel, [x,.147,-.05], [x,.196,.225], .012);
      break;
    }
    case 'emporter-four':
    case 'emporter-rotissoire':
      oven(model, m, spec, spec.id === 'emporter-four');
      break;
    case 'emporter-meuble-bas':
      cupboard(model, m, w, d, height, 1, 0);
      model.box(m.steel, [0,height - .023,0], [w,.046,d]);
      break;
    case 'emporter-hobart':
      cupboard(model, m, w, d, .82, 1);
      model.box(m.steel, [0,1.25,-.045], [w,.94,d - .09]);
      model.box(m.frame, [0,1.617,d / 2 - .088], [.28,.096,.02]);
      model.rod(m.satin, [-w / 2,.936,d / 2 - .02], [w / 2,.936,d / 2 - .02], .02);
      for (const side of [-1,1]) model.rod(m.steel, [side * (w / 2 - .022),.936,d / 2 - .02],
        [side * (w / 2 - .022),1.52,-.24], .018);
      break;
    default:
      throw new Error('Unknown cooking module ' + spec.id);
  }
}


// The visible hood and its overhead obstacles share the same extent.
// Its front rolls over the three intakes. The narrow flue on the grill
// is independent of both black risers on top of the canopy.
export function canopy(m, { origin, hood, units }, ceiling) {
  const root = new Model().part('emporter-hotte');
  const { u0, u1, front, rear, bottom, top, filterCenters, filterDepth, filterDrop } = hood;
  const width = u1 - u0, depth = rear - front, h = top - bottom;
  const center = (u1 + u0) / 2;
  const body = root.child([center, bottom, -(front + rear) / 2]);
  const half = width / 2;
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, h - .106);
  shape.bezierCurveTo(half * .53, h + .035, -half * .53, h + .035, -half, h - .106);
  shape.closePath();
  const cover = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  body.put(cover, m.steel, [0, 0, -depth / 2]);
  body.box(m.satin, [0, -.016, 0], [width - .066, .032, depth - .066]);
  for (const sign of [-1, 1]) {
    body.put(cylinder, m.led, [sign * .568, -.038, depth / 2 - .216], [.077, .012, .077]);
    body.box(m.steel, [0, -.014, sign * (depth / 2 - .015)], [width, .028, .030]);
    body.box(m.satin, [sign * half, .282, 0], [.005, .009, depth]);
    for (const at of [-1, 1]) {
      const x = center + sign * (half - .117), z = -(front + rear) / 2 + at * (depth / 2 - .073);
      root.rod(m.steel, [x, top - .098, z], [x, ceiling, z], .006);
    }
  }
  for (const u of filterCenters) {
    const filter = root.part('emporter-filtre').child([u, bottom, -filterDepth]);
    const span = filterDrop - .056;
    filter.put(cylinder, m.satin, [0, -.038 - span / 2, 0], [.093, span, .093]);
    for (const side of [-1, 1]) {
      filter.box(m.steel, [0, -.038 - span / 2, side * .092], [.009, span, .005]);
    }
    for (const y of [-.042, -filterDrop + .013]) {
      filter.put(cylinder, m.steel, [0, y, 0], [.105, .024, .105]);
    }
    filter.put(cylinder, m.frame, [0, -filterDrop + .004, 0], [.086, .008, .086]);
  }
  const ducts = root.part('emporter-conduits');
  for (const u of hood.risers) {
    const z = -hood.riserDepth;
    ducts.rod(m.charcoal, [u, top - .035, z], [u, ceiling, z], .168);
    ducts.put(cylinder, m.frame, [u, top + .007, z], [.181, .075, .181]);
  }
  const grill = units.find(unit => unit.id === 'emporter-rotissoire');
  const pipe = root.part('emporter-conduit-rotissoire').child([grill.u - .052, grill.height, -grill.depth]);
  pipe.put(cylinder, m.steel, [0, .035, 0], [.093, .070, .093]);
  pipe.rod(m.satin, [0, .07, 0], [0, ceiling - grill.height, 0], .056);
  const node = root.finish('emporter-hotte', false);
  node.position.set(origin.x, 0, origin.z);
  node.rotation.y = origin.yaw;
  return node;
}
