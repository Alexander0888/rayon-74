import { tileWall } from './kitchen/wall.js';
import { trolley } from './kitchen/trolley.js';
import { cupboardDoors, extinguisher, pedalBin, utilityCorner } from './kitchen/corner.js';
import { wasteBin } from './kitchen/bench.js';
import { kitchenFinishes } from './kitchen/finishes.js';
import { spitDetail } from './kitchen/spits.js';
import { Group, Vector3 } from 'three';
import { createCollisionSpace } from '../../mobile/collision.js';
import { fixtureVolumes, overheadObstacles } from '../../mobile/obstacles.js';
import { Model } from '../../model.js';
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

function cabinet(m, spec, plan) {
  const { id, w, d, height: h } = spec;
  if (id === 'emporter-vitrine-chaude') return hotCounter(m, spec);
  if (id === 'emporter-preparation') return preparation(m, spec, plan);
  const model = new Model().part(id);
  switch (id) {
    case 'emporter-mur':
      tileWall(model,m.kitchen,spec,plan);
      break;
    case 'emporter-planning':
      model.box(m.charcoal, [0,h / 2,-.006], [w,h,d - .012]);
      model.box(m.wood, [0,h - .032,0], [w,.064,d]);
      for (const [x,y,sw,sh] of [[.099,1.325,.36,.255],[.467,1.307,.36,.255],
        [.26,.986,.197,.266],[-.212,1.127,.195,.277]]) {
        model.box(m.cream, [x,y,d / 2 - .003], [sw,sh,.005]);
      }
      break;
    case 'emporter-armoire':
      cupboardDoors(model,m.kitchen,spec);
      break;
    case 'emporter-bac':
      wasteBin(model,m.kitchen,spec);
      break;
    case 'emporter-seau':
      pedalBin(model,m.kitchen,spec);
      break;
    case 'emporter-chariot':
      trolley(model,m.kitchen,spec);
      break;
    case 'emporter-extincteur':
      extinguisher(model,m.kitchen,spec);
      break;
    case 'emporter-plonge':
      washingUp(model, m, spec, plan.top);
      break;
    default:
      cooking(model, m, spec, plan);
      if (id==='emporter-hobart') utilityCorner(model,m.kitchen);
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
