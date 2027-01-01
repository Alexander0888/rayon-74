import { kitchenFinishes } from './kitchen/finishes.js';
import { spitDetail } from './kitchen/spits.js';
import { Group, Vector3 } from 'three';
import { createCollisionSpace } from '../../mobile/collision.js';
import { fixtureVolumes, overheadObstacles } from '../../mobile/obstacles.js';
import { Model, cylinder, rounded } from '../../model.js';
import { takeAwaySurfaces } from './surfaces.js';
import { sectionPose } from './layout.js';
import { coldCounter } from './cases.js';
import { solidPanels } from './vitrines/occlusion.js';
import { hotStock } from './vitrines/roasts.js';
import { hotCounter } from './vitrines/heated.js';
import { canopy, cooking } from './cooking.js';
import { counterMaterials } from './vitrines/finishes.js';
import { coldStock, fixedStock } from './vitrines/stock.js';
import { preparation, washingUp } from './worktops.js';

function trolley(model, m, { w, d }) {
  for (const x of [-1,1]) for (const z of [-1,1]) {
    const pos = [x * (w / 2 - .036), .043, z * (d / 2 - .045)];
    model.put(cylinder, m.frame, pos, [.043,.026,.043], [0,0,Math.PI / 2]);
    model.box(m.steel, [pos[0],.492,pos[2]], [.026,.83,.026]);
  }
  for (let i = 0; i < 6; i++) {
    model.box(m.satin, [0,.14 + i * .146,0], [w,.025,d - .01]);
  }
  for (let i = 0; i < 5; i++) {
    model.box(m.pack, [.02 + i * .032,1.102,-.04], [.026,.438,d - .128], undefined,
      [0x1aab89,0xe5eee0,0x158976,0xe8f4e8,0x22454e][i]);
  }
  for (let i = 0; i < 3; i++) {
    model.put(cylinder, m.steel, [-.115,.935 + .043 * i,.114], [.105,.08,.105]);
  }
}

function cabinet(m, spec, plan) {
  const { id, w, d, height: h } = spec;
  if (id === 'emporter-vitrine-chaude') return hotCounter(m, spec);
  if (id === 'emporter-preparation') return preparation(m, spec, plan);
  const model = new Model().part(id);
  switch (id) {
    case 'emporter-mur': {
      const kick = .06, nx = Math.round(w / .10), ny = 8;
      const dx = w / nx, dy = (h - kick) / ny;
      model.box(m.satin, [0,h / 2,-.008], [w,h,d - .016]);
      model.box(m.steel, [0,kick / 2,d / 2 - .008], [w,kick,.016]);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        model.box(m.tile, [(i + .5) * dx - w / 2,kick + (j + .5) * dy,d / 2 - .008],
          [dx - .002,dy - .002,.016]);
      }
      break;
    }
    case 'emporter-planning':
      model.box(m.charcoal, [0,h / 2,-.006], [w,h,d - .012]);
      model.box(m.wood, [0,h - .032,0], [w,.064,d]);
      for (const [x,y,sw,sh] of [[.099,1.325,.36,.255],[.467,1.307,.36,.255],
        [.26,.986,.197,.266],[-.212,1.127,.195,.277]]) {
        model.box(m.cream, [x,y,d / 2 - .003], [sw,sh,.005]);
      }
      break;
    case 'emporter-armoire':
      model.box(m.satin, [0,(h - .012) / 2,-.018], [w,h - .012,d - .036]);
      model.box(m.frame, [0,h - .006,0], [w,.012,d]);
      for (const sign of [-1,1]) {
        model.box(m.steel, [sign * w / 4,h / 2,d / 2 - .024], [w / 2 - .008,h - .032,.024]);
        model.box(m.frame, [sign * .064,h * .52,d / 2 - .006], [.036,.106,.012]);
        for (const y of [.20, h / 2, h - .20]) {
          model.box(m.frame, [sign * (w / 2 - .013),y,d / 2 - .006], [.026,.062,.012]);
        }
      }
      break;
    case 'emporter-bac':
      model.put(rounded, m.charcoal, [0,.470,-.009], [w - .155,.94,d - .152]);
      model.box(m.frame, [0,.913,0], [w,.079,d]);
      model.put(rounded, m.charcoal, [0,.964,0], [w - .047,.042,d - .053]);
      model.rod(m.satin, [.06,.095,-d / 2 + .027], [.06,.095,d / 2 - .027], .015);
      for (const sign of [-1,1]) {
        model.put(cylinder, m.frame, [.06,.095,sign * (d / 2 - .023)],
          [.095,.046,.095], [Math.PI / 2,0,0]);
      }
      break;
    case 'emporter-seau':
      model.put(rounded, m.pack, [0,.289,0], [w - .03,.578,d - .028], undefined, 0xcac2b1);
      model.box(m.frame, [0,.563,0], [w,.04,d]);
      model.put(rounded, m.cream, [0,.604,0], [w,.046,d]);
      model.box(m.frame, [0,.023,d / 2 - .021], [.139,.046,.042]);
      break;
    case 'emporter-chariot':
      trolley(model, m, spec);
      break;
    case 'emporter-extincteur':
      model.put(cylinder, m.pack, [0,.663,0], [.10,.553,.10], undefined, 0xce2431);
      model.box(m.frame, [0,.974,0], [.042,.096,.173]);
      model.box(m.frame, [0,.55,-d / 4], [.15,.074,d / 2]);
      break;
    case 'emporter-plonge':
      washingUp(model, m, spec, plan.top);
      break;
    default:
      cooking(model, m, spec);
  }
  return model;
}

export function placeTakeAway(materials, shared, place, overhead, room) {
  const { takeAway: plan, ceiling } = room;
  const volumes = [];
  const m = takeAwaySurfaces(materials, shared);
  const finishes = counterMaterials(materials, shared);
  m.inscription = finishes.inscription;
  m.kitchen = kitchenFinishes(materials, m, finishes, plan);
  const stock = fixedStock(finishes);
  function put(spec, model) {
    const { id, w, d, height, hitBoxes } = spec;
    const pose = sectionPose(plan, spec);
    const options = { fixed: true, hitBoxes };
    if (spec.span) {
      // Reuse the same solid meshes for selection. The clear guards
      // stay visible in front of the PET without intercepting the ray.
      const node = model.finish(id, false);
      const proxy = new Group();
      for (const mesh of [...node.children]) {
        if (mesh.material.transparent) mesh.renderOrder = mesh.material === m.edge || mesh.material === m.glassLip ? 11 : 10;
        else proxy.add(mesh);
      }
      node.add(proxy);
      stock(node, proxy, spec, coldStock(spec));
      options.proxy = proxy;
      model = node;
    } else if (id === 'emporter-vitrine-chaude') {
      const node=model.finish(id,false);
      for(const mesh of node.children)if(mesh.material.transparent)mesh.renderOrder=10;
      stock(node,null,spec,hotStock());
      model=node;
    } else if (id==='emporter-rotissoire' || id==='emporter-four') {
      const node=model.finish(id,false);
      for(const mesh of node.children) {
        if(mesh.geometry.userData.detailOffsets) spitDetail(mesh);
        if(mesh.material.transparent) mesh.renderOrder=mesh.material===m.kitchen.pane?9:5;
      }
      model=node;
    }
    if (spec.span || id==='emporter-vitrine-chaude')model.userData.opaquePanels=solidPanels(spec);
    place(id, model, pose, w, d, height, options);
    volumes.push(...fixtureVolumes(spec, pose));
  }
  for (const spec of plan.cases) put(spec, coldCounter(m, spec));
  for (const spec of plan.units) put(spec, cabinet(m, spec, plan));
  const hood = canopy(m.kitchen, plan, ceiling);
  overhead.add(hood);

  // Free drag, wheel zoom and keyboard travel do not use the walk/Vol
  // controller. Sweep those motions against this fixed island only.
  const space = createCollisionSpace(room.bounds, ceiling, [...volumes, ...overheadObstacles(hood, room)]);
  const previous = new Vector3(), proposed = new Vector3();
  let tracked = false;
  return function constrainFree(camera, orbit, manual) {
    const p = camera.position;
    if (manual && tracked && !p.equals(previous)) {
      proposed.copy(p);
      if (space.clipOrbit(previous, p)) {
        orbit.target.sub(proposed.sub(p));
        camera.updateMatrixWorld();
      }
    }
    previous.copy(p);
    tracked = true;
  };
}
