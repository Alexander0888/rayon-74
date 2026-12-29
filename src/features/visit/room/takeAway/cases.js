import { BufferGeometry, Float32BufferAttribute } from 'three';
import { Model, cylinder } from '../../model.js';
import { counterLabels } from './layout.js';
import { caseProfile, saladBay, saladShelves } from './shelves.js';

// At a joint each edge moves by depth * tan(half the change in bearing).
// Continue all five profiles to the same cut plane, including the inset
// upper shelf and the projecting sill. Batch the slabs by material.
function profile(model, { span, a, b }) {
  const groups = new Map();
  function slab(mat, low, high, front, back) {
    if (!groups.has(mat)) groups.set(mat, { vertices: [], uv: [], colors: [] });
    const { vertices, uv, colors } = groups.get(mat);
    const points = [front, back].flatMap(t => {
      const left = -span / 2 + a * t, right = span / 2 - b * t;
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
      uv.push(0,0, 1,0, 1,1, 0,0, 1,1, 0,1);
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

// Removable size checks, deliberately independent of the salad packaging.
function gauges(model, m) {
  const [deck, second] = saladShelves;
  for (let i = 0; i < 6; i++) {
    const u = deck.left + (i + .5) * deck.width / 6;
    for (const level of [deck, second]) {
      if (level === second && i) continue;
      for (let j = 0; j < (level === deck ? 3 : 1); j++) {
        const depth = level.front + .096 + .193 * j;
        const count = level === second ? 3 : (j || i % 3 ? 2 : 1);
        for (let k = 0; k < count; k++) {
          const y = level.y + k * .060;
          model.put(cylinder, m.pack, [u, y + .025, -depth], [.089, .05, .089], undefined, 0xbb9067);
          model.put(cylinder, m.cream, [u, y + .055, -depth], [.092, .010, .092]);
        }
      }
    }
  }
  for (const [l, r] of saladBay.baskets) {
    for (const { y, front } of saladShelves) {
      for (const lift of [.009, .072]) {
        model.box(m.frame, [(l + r) / 2, y + lift, -front], [r - l, .005, .005]);
        for (const u of [l, r]) model.box(m.frame, [u, y + lift, -front - .154], [.005, .005, .308]);
      }
      for (const u of [l, r]) for (const t of [front, front + .308]) {
        model.box(m.frame, [u, y + .04, -t], [.005, .075, .005]);
      }
    }
  }
}

export function coldCounter(m, section) {
  const model = new Model();
  const { id, span, a, b, label, shift, offset } = section;
  const { rear, height, fascia, underside, lightDrop, bumper, glass, grille, shelfThickness } = caseProfile;
  const bay = model.part(id).child([-shift, 0, offset]);
  const { slab, finish } = profile(bay, section);
  const half = span / 2;
  function strip(mat, y, h, t, d) {
    // Fit both rear corners of each rail to the mitre.
    const back = t + d / 2;
    bay.box(mat, [(a - b) * back / 2, y, -t], [span - (a + b) * back - .004, h, d]);
  }
  slab(m.frame, 0, .09, 0, rear);
  slab(m.wood, .09, .465, -.048, rear);
  slab(m.steel, .465, .492, -bumper, rear);
  slab(m.wood, .492, .519, -.08, rear);
  slab(m.shelf, .519, .555, -.065, rear);
  slab(m.backPanel, .555, underside, .907, rear);
  slab(m.wood, underside, height, fascia, rear);
  strip(m.satin, .488, .006, -bumper + .001, .002);
  strip(m.cool, underside - lightDrop / 2, lightDrop, fascia + .027, .032);
  strip(m.frame, .557, .004, (grille[0] + grille[1]) / 2, grille[1] - grille[0]);
  const slots = Math.floor((span - .06) / .018);
  for (let i = 0; i < slots; i++) {
    bay.box(m.satin, [(i - (slots - 1) / 2) * .018, .56, -.024], [.006, .004, .041]);
  }
  slab(m.glass, .555, glass.top, glass.front, glass.back);
  strip(m.steel, glass.top, .005, glass.front + .005, .011);
  for (let i = 1; i < saladShelves.length; i++) {
    const { y, lip } = saladShelves[i];
    slab(m.shelf, y - shelfThickness, y, lip, .907);
    strip(m.steel, y - .016, caseProfile.priceRail, lip, .017);
    strip(m.cool, y - .030, .008, lip + .037, .029);
    strip(m.glass, y + .022, .044, lip + .017, .006);
    strip(m.frame, y + .044, .003, lip + .017, .006);
  }
  finish();
  const straight = id === 'traiteur';
  const seams = straight ? [.55, 1.80, 3.05, 4.30, 5.55] : [span * .5];
  for (const u of seams) {
    bay.box(m.frame, [u - half, .274, .048], [.004, .37, .002]);
    bay.box(m.steel, [u - half, .635, .04], [.006, .16, .015]);
    bay.box(m.satin, [u - half, .54, .068], [.102, .015, .008]);
  }
  if (straight || label) {
    for (const u of straight ? [.72, 3.23, 5.69] : [span * .3]) {
      bay.box(m.satin, [u - half, .387, .05], [.128, .099, .006]);
      bay.box(m.frame, [u - half, .382, .054], [.069, .031, .005]);
    }
  }
  if (straight) {
    for (const { id: key, text, from, to } of counterLabels) {
      m.letters(bay.part(key), text, [(from + to) / 2 - half, 1.516, -fascia + .002],
        text.length * .068, .128, 'wood');
    }
    gauges(bay.part('emporter-gabarits').child([-half, 0, 0]), m);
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
  model.box(m.charcoal, [0, height / 2, -d / 2 + .02], [w, height - .06, .04]);
  for (const side of [-1, 1]) {
    model.box(m.glass, [side * (w / 2 - .016), 1.05, 0], [.011, 1.68, d - .045]);
    for (const z of [-1, 1]) model.box(m.steel, [side * (w / 2 - .021), 1.05, z * (d / 2 - .02)], [.042, 1.69, .04]);
  }
  for (let i = 0; i < 6; i++) {
    const y = .242 + .277 * i;
    model.box(m.warm, [0, y, .01], [w - .051, .039, d - .079], undefined, 0xbc9277);
    model.box(m.steel, [0, y, d / 2 - .027], [w - .05, .046, .02]);
    model.box(m.warmLamp, [0, y + (i < 5 ? .251 : .233), d / 2 - .103], [w - .095, .012, .023]);
  }
  return model;
}
