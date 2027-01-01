import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { Box3, Group, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import { decemberVisit } from '../src/content/fr.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { roomSpaceFactory } from '../src/features/visit/mobile/obstacles.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { room, roomViews } from '../src/features/visit/room/plan.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { inTakeAway } from '../src/features/visit/room/takeAway/layout.js';
import { spindle, spits } from '../src/features/visit/room/takeAway/kitchen/spits.js';

const plan=room.takeAway;
const root=new Group(), overhead=new Group();
const {place,fixtures}=roomFixtures(root);
const material=options=>new MeshStandardMaterial(options);
const shared=Object.fromEntries('frame satin tile pack wood cool led interior cream glass charcoal'
  .split(' ').map(key=>[key,material()]));
shared.letters=()=>{};
placeTakeAway({material},shared,place,overhead,room);
const editor=createFixtureEditor(root,fixtures,room.bounds,{});
const space=roomSpaceFactory({room,overhead},editor,new Map(),()=>[])();
const unit=id=>editor.entries.get('emporter-'+id);
const spec=id=>plan.units.find(s=>s.id==='emporter-'+id);
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
after(()=>editor.dispose());

// Inspect actual transformed vertices, including the lower detail indices.
// A rotated axis-aligned envelope alone overstates the height of angled rods.
function parts(id,prefix='') {
  const node=id==='hotte'?overhead.children[0]:unit(id).node;
  const matrix=new Matrix4(),p=new Vector3(),list=[];
  node.traverse(mesh=>{
    mesh.userData.parts?.forEach((name,index)=>{
      if(!name.startsWith('emporter-'+prefix))return;
      mesh.getMatrixAt(index,matrix);
      const box=new Box3(),pos=mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)box.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(matrix));
      list.push({name,box,mesh,at:new Vector3().setFromMatrixPosition(matrix)});
    });
  });
  assert.ok(list.length,id+'/'+prefix);
  return list;
}
function bounds(id,prefix='') {
  return parts(id,prefix).reduce((all,p)=>all.union(p.box),new Box3());
}

test('the juice cart, press, drawers and wheels leave the 910 mm entrance clear',()=>{
  const table=spec('plancha'), bin=spec('bac'), press=spec('presse-agrumes');
  near(table.depth-table.d/2-bin.depth-bin.d/2,.91);
  near(press.depth-press.d/2,3.554);
  for(const id of ['plancha','bac','presse-agrumes','four','rotissoire']){
    const box=bounds(id),s=spec(id);
    near(box.min.y,0);
    assert.ok(box.max.y<=s.height+.00001,id+' upper edge '+box.max.y);
    assert.ok(box.max.z<=s.d/2+.00001 && box.min.z>=-s.d/2-.00001,id+' depth '+box.min.z+' / '+box.max.z);
    assert.ok(unit(id).fixed);
  }
  near(bounds('plancha','gril-contact').min.y,.906);
  near(bounds('plancha','caisse-pliante').min.y,bounds('plancha','plateau-blanc').max.y);
  near(bounds('presse-agrumes','reservoir').min.y,.722);
  assert.equal(parts('plancha','tiroir-entree').filter(p=>p.box.max.y-p.box.min.y>.2).length,3);
  assert.ok(bounds('presse-agrumes','croix').max.z<bounds('presse-agrumes','capot').max.z);
  const aisle=inTakeAway(plan,5.62,2.99);
  assert.ok(editor.pathOpen(aisle.x,aisle.z)&&space.clear(new Vector3(aisle.x,1.57,aisle.z),true));
});

test('the rotisserie has a real axle, pairs of hubs, suspended spits and a clear front pane',()=>{
  const name='rotissoire';
  const axis=bounds(name,'axe'),discs=parts(name,'disque').filter(p=>p.mesh.geometry.type==='ExtrudeGeometry');
  assert.equal(discs.length,2);
  near(axis.min.x,spindle.x-spindle.half);
  near(axis.max.x,spindle.x+spindle.half);
  for(const {at} of discs){near(at.y,spindle.y);near(at.z,spindle.z);}
  const birds=parts(name,'poulet-'),portions=parts(name,'pilons');
  assert.equal(birds.length,14);
  assert.equal(portions.length,1);
  const pane=parts(name,'vitre-gril').find(p=>p.mesh.material.transparent);
  const post=bounds(name,'support-avant');
  assert.equal(spits.length,6);
  for(const item of birds){
    const {box,at}=item;
    const row=spits[Number(item.name.split('-')[2])];
    near(at.y,spindle.y+row.y);
    near(at.z,spindle.z+row.z);
    assert.ok(box.containsPoint(at));
    assert.ok(parts(name,'broche').some(p=>p.box.containsPoint(at)));
  }
  const food=[...birds,...portions];
  for(const [i,{box,name}] of food.entries()){
    assert.ok(!box.intersectsBox(axis)&&!box.intersectsBox(post),name);
    assert.ok(box.min.x>axis.min.x+.012&&box.max.x<axis.max.x-.012,name);
    assert.ok(box.max.z<pane.box.min.z-.035&&box.min.z>-.338,name+' door');
    assert.ok(box.min.y>1.04&&box.max.y<1.727,name+' tray and lights');
    for(const j of food.slice(i+1))assert.ok(!box.intersectsBox(j.box),name+' vs '+j.name);
  }
  assert.ok(bounds('rotissoire','panier-broche').intersectsBox(portions[0].box));
  assert.equal(parts(name,'manique').filter(p=>p.mesh.geometry.type==='SphereGeometry').length,4);
});

test('the control panels face opposite edges, the oven has racks in front of its fan and supported supplies',()=>{
  const upper=parts('four','vitre-four').find(p=>p.mesh.material.transparent);
  assert.ok(bounds('four','panneau-four').max.x<upper.box.min.x);
  assert.ok(bounds('rotissoire','panneau-gril').min.x>spindle.x+.36);
  const fan=bounds('four','ventilateur'),slide=bounds('four','glissieres');
  assert.ok(fan.max.z<slide.min.z&&slide.max.z<upper.box.min.z);
  near(bounds('four','stock-four').min.y,.121);
  assert.ok(bounds('four','stock-four').max.y<.806);
  assert.ok(bounds('four','pinces').min.y<=bounds('four','four').max.y+.001);
});

test('three mesh intakes and two lamps share a hood, leaving the grill to its own flue',()=>{
  const filters=parts('hotte','filtre'),lamps=parts('hotte','spot-hotte');
  assert.equal(filters.length,3);
  assert.equal(lamps.filter(p=>p.mesh.material===shared.led).length,2);
  for(const [i,{at}] of filters.entries()){
    near(at.x,plan.hood.filterCenters[i]);near(at.z,-plan.hood.filterDepth);
  }
  const pipe=bounds('hotte','conduit-rotissoire');
  near(pipe.min.y,spec('rotissoire').height);near(pipe.max.y,room.ceiling);
  assert.ok(pipe.max.x<plan.hood.u0);
  assert.equal(parts('hotte','conduits').filter(p=>p.box.max.y-p.box.min.y>.1&&p.mesh.geometry.type==='CylinderGeometry').length,2);
});

const kitchenViews=['presseAtelier','planchaAtelier','fourAtelier','rotissoireAtelier','pouletsBroche','hotteAtelier'];
test('every authored kitchen close-up has a clear lens, a walkable return and a French name',()=>{
  const views=roomViews();
  for(const key of kitchenViews){
    const {eye,start}=views[key];
    assert.ok(decemberVisit.views[key]);
    assert.ok(space.clear(new Vector3(...eye)),key+' lens');
    assert.ok(editor.pathOpen(start.x,start.z),key+' walking start');
    assert.ok(space.clear(new Vector3(start.x,1.57,start.z),true),key+' touch start');
  }
  assert.deepEqual(Object.keys(views).slice(Object.keys(views).indexOf('sortieAtelier')+1,
    Object.keys(views).indexOf('gifts')),kitchenViews);
});
