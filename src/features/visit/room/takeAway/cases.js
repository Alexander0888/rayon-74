import { BufferGeometry, Float32BufferAttribute } from 'three';
import { coldTrim, oakRun, seamsFor } from './coldProfile.js';
import { pouletBoard } from './vitrines/menu.js';
import { menuRails } from './vitrines/tickets.js';
import { saladSign, counterSign } from './saladSign.js';
import { Model, plane } from '../../model.js';
import { counterLabels } from './layout.js';
import { stockBasket } from './salads/sachets.js';
import { caseProfile, saladShelves, sideBaskets, wireRadius } from './shelves.js';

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
  const dir=Math.sign(x);
  side.box(m.planks,[dir*.004,.285,-.466],[1.026,.389,.009],[0,Math.PI/2,0]);
  side.box(m.cap,[dir*.004,.488,-.466],[1.026,.016,.009],[0,Math.PI/2,0]);
  side.box(m.frame,[0,.512,-.448],[.017,.03,1.05]);
  side.rod(m.frame,v[0],v[4],.008);
  // The planning panel starts flush with the kitchen face. Seat the
  // rounded rear trim inside that face, including its full radius.
  const radius=.011;
  side.rod(m.frame,[0,v[1][1],radius-rear],[0,v[2][1],radius-rear],radius);
  side.rod(m.frame, v[3], v[4], .013);
  side.rod(m.frame, [0, height - radius, radius - rear], [0, height - radius, -fascia - .002], radius);
}

// Fill the nine existing tapered frames without duplicating their wire.
function baskets(model, m) {
  const r = wireRadius, rim = .094;
  for (const level of saladShelves) {
    for (const [index,{ left, right, front, end }] of sideBaskets(level).entries()) {
      const basket = model.child([(left + right) / 2, level.y, -(front + end) / 2]);
      const x = (right - left) / 2, z = (end - front) / 2;
      basket.part('emporter-ombre-panier').put(plane, m.wireShade, [0,.00043,0],
        [x*2+.009,z*2+.009,1], [-Math.PI/2,0,0]);
      stockBasket(basket,m.sachets,level,index,x*2,z*2);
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
  const { id, span, b, label, shift, offset } = section;
  const { rear, height, fascia, underside, bumper, glass, shelfThickness } = caseProfile;
  const bay = model.part(id).child([-shift,0,offset]);
  const { slab, finish } = profile(bay, section);
  const half=span/2;

  slab(m.frame,0,.09,0,rear);
  oakRun(slab,section,m.planks,.09,.465,-.048,rear);
  slab(m.brushed,.465,.492,-bumper,rear);
  oakRun(slab,section,m.planks,.492,.519,-.08,rear);
  slab(m.deck,.519,saladShelves[0].y,saladShelves[0].lip,rear);
  saladShelves.forEach(({y,liner,lip},i)=>{
    const next=saladShelves[i+1];
    if(i)slab(m.deck,y-shelfThickness,y,lip,rear);
    slab(m.liner,y,next?next.y-shelfThickness:caseProfile.diffuser,liner,rear);
  });
  slab(m.liner,caseProfile.diffuser,underside,fascia+.012,rear);
  // The metal strip wraps under the frame, visible from below on phones.
  slab(m.frame,caseProfile.diffuser+.0006,caseProfile.diffuser+.004,fascia,fascia+.012);
  oakRun(slab,section,m.cap,underside,height,fascia,rear);
  slab(m.pane,.555,glass.top,glass.front,glass.back);
  coldTrim(bay,m,section,slab);
  finish();
  for(const x of seamsFor(section)) {
    bay.box(m.frame,[x-half,.274,.048],[.004,.37,.002]);
  }
  menuRails(bay.child([-half,0,0]), m, id);
  if(id==='emporter-plats-cote')pouletBoard(bay.child([-half,0,0]),m);
  if (id==='traiteur') {
    for (const { id: key, text, from, to } of counterLabels) {
      const centre = [(from + to) / 2 - half, (height+underside)/2, -fascia + .002];
      if (key === 'salades') saladSign(bay.part(key), m.lettering, centre);
      else counterSign(bay,m.lettering,text,centre);
    }
    const display = bay.child([-half, 0, 0]);
    baskets(display.part('emporter-paniers'), m);
  } else if (label) {
    counterSign(bay,m.lettering,label,[b?-.24:.24,(height+underside)/2,-fascia+.002]);
    slopingEnd(bay, m, (b ? -1 : 1) * (half + .002));
  }
  return model;
}
