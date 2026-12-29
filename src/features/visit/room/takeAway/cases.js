import { BufferGeometry, Float32BufferAttribute } from 'three';
import { coldTrim, finishedRun, linedProfile } from './coldProfile.js';
import { saladSign } from './saladSign.js';
import { Model, plane } from '../../model.js';
import { counterLabels } from './layout.js';
import { fixedGauges } from './saladSample.js';
import { gauges } from './gauges.js';
import { caseProfile, heatedShelves, panelJoints, saladShelves, sideBaskets, trayRecess, wireRadius } from './shelves.js';

// At a joint each edge moves by depth * tan(half the change in bearing).
// Continue all five profiles to the same cut plane, including the inset
// upper shelf and the projecting sill. Batch the slabs by material.
function profile(model, { span, a, b }) {
  const groups = new Map();
  function slab(mat, low, high, front, back, start, end, mirror = false) {
    if (!groups.has(mat)) groups.set(mat, { vertices: [], uv: [], colors: [] });
    const { vertices, uv, colors } = groups.get(mat);
    const points = [front, back].flatMap(t => {
      const left = (start ?? a * t) - span / 2, right = (end ?? span - b * t) - span / 2;
      return [[left, low, -t], [right, low, -t], [right, high, -t], [left, high, -t]];
    });
    for (const [i, j, k, l] of [[0,1,2,3], [5,4,7,6], [3,2,6,7], [4,5,1,0], [4,0,3,7], [1,5,6,2]]) {
      for (const p of [i, j, k, i, k, l]) {
        vertices.push(...points[p]);
        // The open lip catches the strip above, the back sits in shade.
        if (mat.vertexColors) {
          const value = p < 4 ? .86 : .24;
          colors.push(value, value, value);
        }
      }
      if (mirror) uv.push(1,0, 0,0, 0,1, 1,0, 0,1, 1,1);
      else uv.push(0,0, 1,0, 1,1, 0,0, 1,1, 0,1);
    }
  }
  function finish() {
    for (const [mat, { vertices, uv, colors }] of groups) {
      const mesh = new BufferGeometry();
      mesh.setAttribute('position', new Float32BufferAttribute(vertices, 3));
      mesh.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      if (colors.length) mesh.setAttribute('color', new Float32BufferAttribute(colors, 3));
      mesh.computeVertexNormals();
      model.put(mesh, mat, [0, 0, 0]);
    }
  }
  return { slab, finish };
}

function slopingEnd(model, m, x) {
  const { height, fascia, rear, glass } = caseProfile;
  const side = model.child([x, 0, 0]);
  const g = new BufferGeometry();
  const v = [[0,.50,-glass.front], [0,.50,-rear], [0,height - .011,-rear], [0,height - .011,-fascia], [0,.72,-glass.front]];
  g.setAttribute('position', new Float32BufferAttribute([0,1,2,0,2,3,0,3,4].flatMap(i => v[i]), 3));
  g.computeVertexNormals();
  side.put(g, m.endPanel, [0,0,0]);
  side.rod(m.frame, v[3], v[4], .013);
  side.rod(m.frame, v[2], v[3], .011);
}

// Keep the tapered frames with the cabinet when the sizing forms are removed.
function baskets(model, m) {
  const r = wireRadius, rim = .094;
  for (const level of saladShelves) {
    for (const { left, right, front, end } of sideBaskets(level)) {
      const basket = model.child([(left + right) / 2, level.y, -(front + end) / 2]);
      const x = (right - left) / 2, z = (end - front) / 2;
      basket.part('emporter-ombre-panier').put(plane, m.wireShade, [0,.00043,0],
        [x*2+.009,z*2+.009,1], [-Math.PI/2,0,0]);
      const taper = .028;
      for (const t of [0, .35, .68, 1]) {
        const inset = taper * (1 - t), y = r + (rim - r) * t;
        for (const side of [-1, 1]) {
          const w = x - inset, d = z - inset;
          basket.rod(m.wire, [-w,y,side*d], [w,y,side*d], r);
          basket.rod(m.wire, [side*w,y,-d], [side*w,y,d], r);
        }
      }
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        basket.rod(m.wire, [a * (x - taper), r, b * (z - taper)], [a * x, rim, b * z], r);
      }
      for (const t of [-.5, 0, .5]) {
        const u = t * (x - taper);
        basket.rod(m.wire, [u,r,taper-z], [u,r,z-taper], r);
      }
    }
  }
}

export function coldCounter(m, section) {
  const model = new Model();
  const { id, span, a, b, label, shift, offset } = section;
  const { rear, height, fascia, underside, lightDrop, bumper, glass, grille, shelfThickness } = caseProfile;
  const bay = model.part(id).child([-shift, 0, offset]);
  const { slab: panel, finish } = profile(bay, section);
  const slab = linedProfile(panel, m, section);
  const detailed = finishedRun(section);
  const straight = id === 'traiteur';
  const half = span / 2;
  const seams = straight ? panelJoints : [half];
  function strip(mat, y, h, t, d) {
    // Fit both rear corners of each rail to the mitre.
    const back = t + d / 2;
    const start = detailed || a * back;
    const end = span - b * back;
    if (end > start) bay.box(mat, [(start + end) / 2 - half, y, -t], [end - start - .004, h, d]);
  }
  slab(m.frame, 0, .09, 0, rear);
  slab(m.wood, .09, .465, -.048, rear);
  slab(m.steel, .465, .492, -bumper, rear);
  slab(m.wood, .492, .519, -.08, rear);
  slab(m.shelf, .519, .555, -.065, rear);
  const { liner } = caseProfile;
  if (straight) {
    // Recess just the third tier of the first full panel. The exterior
    // and the back of the mitred returns stay on the original planes.
    const { left, right, liner: inner } = trayRecess;
    const bottom = saladShelves[2].y, top = saladShelves[3].y;
    const floor = bottom - shelfThickness;
    slab(m.backPanel, .555, floor, liner, rear);
    slab(m.backPanel, top, underside, liner, rear);
    slab(m.backPanel, floor, top, inner, rear);
    slab(m.backPanel, floor, top, liner, inner, undefined, left);
    slab(m.backPanel, floor, top, liner, inner, right);
    slab(m.shelf, floor, bottom, liner, inner, left, right);
    slab(m.shelf, top - shelfThickness, top, liner, inner, left, right);
  } else {
    slab(m.backPanel, .555, underside, liner, rear);
  }
  slab(m.wood, underside, height, fascia, rear);
  strip(m.satin, .488, .006, -bumper + .001, .002);
  strip(m.cool, underside - lightDrop / 2, lightDrop, fascia + .027, .032);
  strip(m.frame, .557, .004, (grille[0] + grille[1]) / 2, grille[1] - grille[0]);
  const slots = Math.floor((span - detailed - .06) / .018);
  for (let i = 0; i < slots; i++) {
    bay.box(m.satin, [detailed / 2 + (i - (slots - 1) / 2) * .018, .56, -.024], [.006, .004, .041]);
  }
  slab(m.glass, .555, glass.top, glass.front, glass.back);
  strip(m.steel, glass.top, .005, glass.front + .005, .011);
  for (let i = 1; i < saladShelves.length; i++) {
    const { y, lip } = saladShelves[i];
    slab(m.shelf, y - shelfThickness, y, lip, liner);
    const rearEdge = lip + .0085;
    let start = a * rearEdge + .002;
    for (const end of [...seams, span - b * rearEdge - .002]) {
      if (end > detailed) bay.box(m.steel, [(start + end) / 2 - half, y - .016, -lip],
        [end - start - .004, caseProfile.priceRail, .017]);
      start = end;
    }
    strip(m.cool, y - .030, .008, lip + .037, .029);
    strip(m.glass, y + .022, .044, lip + .017, .006);
    strip(m.frame, y + .044, .003, lip + .017, .006);
  }
  coldTrim(bay, m, section, panel);
  finish();
  for (const u of seams) {
    bay.box(m.frame, [u - half, .274, .048], [.004, .37, .002]);
    if (u <= detailed) continue;
    bay.box(m.steel, [u - half, .635, .04], [.006, .16, .015]);
    bay.box(m.satin, [u - half, .54, .068], [.102, .015, .008]);
  }
  if (straight || label) {
    for (const u of straight ? [.72, 3.23, 5.69] : [span * .3]) {
      if (u < detailed) continue;
      bay.box(m.satin, [u - half, .387, .05], [.128, .099, .006]);
      bay.box(m.frame, [u - half, .382, .054], [.069, .031, .005]);
    }
  }
  if (straight) {
    for (const { id: key, text, from, to } of counterLabels) {
      const centre = [(from + to) / 2 - half, 1.516, -fascia + .002];
      if (key === 'salades') saladSign(bay.part(key), m.lettering, centre);
      else m.letters(bay.part(key), text, centre, text.length * .068, .128, 'wood');
    }
    const display = bay.child([-half, 0, 0]);
    baskets(display.part('emporter-paniers'), m);
    gauges(display.part('emporter-gabarits'), m, fixedGauges);
  } else if (label) {
    m.letters(bay, label, [(a - b) * fascia / 2, 1.516, -fascia + .002], label.length * .066, .128, 'wood');
    slopingEnd(bay, m, (b ? -1 : 1) * (half + .002));
  }
  return model;
}

export function hotCounter(m, unit) {
  const model = new Model().part(unit.id);
  const { w, height, d } = unit;
  model.box(m.frame, [0, .05, 0], [w - .054, .10, d - .045]);
  model.box(m.steel, [0, .16, 0], [w, .12, d]);
  model.box(m.steel, [0, height - .032, 0], [w, .064, d]);
  model.box(m.charcoal, [0, height / 2, -d / 2 + .02], [w - .084, height - .06, .04]);
  for (const side of [-1, 1]) {
    model.box(m.glass, [side * (w / 2 - .016), 1.05, 0], [.011, 1.68, d - .045]);
    for (const z of [-1, 1]) model.box(m.steel, [side * (w / 2 - .021), 1.05, z * (d / 2 - .02)], [.042, 1.69, .04]);
  }
  const { frontHeights, slope } = heatedShelves;
  const run = d - .096;
  frontHeights.forEach((y, i) => {
    const tray = model.part(unit.id + '-' + (i + 1)).child([0, y, d / 2 - .04], [slope, 0, 0]);
    tray.box(m.warm, [0, -.0195, -run / 2], [w - .068, .039, run]);
    for (const side of [-1, 1]) {
      tray.box(m.steel, [side * (w / 2 - .031), -.022, -run / 2], [.014, .044, run + .044]);
    }
    tray.box(m.steel, [0, -.015, .009], [w - .05, .052, .018]);
    if (i) tray.box(m.warmLamp, [0, -.045, -.067], [w - .095, .012, .023]);
  });
  model.box(m.warmLamp, [0, height - .070, d / 2 - .107], [w - .095, .012, .023]);
  return model;
}
