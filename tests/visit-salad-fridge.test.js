import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { roomPlan } from '../src/features/visit/room/plan.js';
import { createSaladSection } from '../src/features/visit/room/takeAway/saladEditor.js';
import { extraction, fridgeSource, shelfIndex } from '../src/features/visit/room/takeAway/saladInspection.js';
import { samplePieces as pieces, cellAt, packageSize, slotId } from '../src/features/visit/room/takeAway/saladSample.js';
import { initialPositions, poseAt } from '../src/features/visit/room/takeAway/saladMoves.js';
import { caseProfile } from '../src/features/visit/room/takeAway/shelves.js';
import { placement } from '../src/features/visit/room/saladBowls/inspection/view.js';

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7, a+' != '+b);

function route(stock, positions, index) {
  const root = new Matrix4().makeRotationY(Math.PI).setPosition(6.292,0,16.238);
  const seat = positions[index], bowl = stock[index], size = packageSize(bowl);
  const {tier,level,left,depth} = cellAt(bowl,seat.slot);
  const {x,y,z} = poseAt(bowl,seat);
  const clearance = extraction(stock,positions,index,root);
  const inverse = root.clone().invert();
  for (const yaw of [0, -.89, Math.PI/2, 3.13]) {
    const world=root.clone().multiply(new Matrix4().makeRotationY(yaw).setPosition(x,y,z));
    const target={world,clearance};
    let prior=depth;
    for(let k=0;k<=200;k++) {
      const actual=placement(target,k/200);
      const offset=new Vector3().setFromMatrixPosition(actual).applyMatrix4(inverse);
      const d=-offset.z;
      close(offset.x,x);
      close(actual.elements[0],world.elements[0]);
      assert.ok(d <= prior+.000001);
      prior=d;
      if (d+size.diameter/2>level.front+level.exposed) {
        assert.ok(offset.y+size.height<=level.y+level.clearance+1e-7);
      }
      if (d-size.diameter/2 <= (tier ? level.lip+.004 : caseProfile.glass.back)) {
        assert.ok(offset.y >= (tier ? level.y+.044 : caseProfile.glass.top));
      }
      positions.forEach((other,j)=>{
        const c=cellAt(stock[j],other.slot),otherSize=packageSize(stock[j]);
        if (c.tier!==tier || c.left!==left || c.depth>=depth) return;
        if (c.depth+otherSize.depth/2>d-size.diameter/2) {
          assert.ok(offset.y>=level.y+other.layer*otherSize.stackStep+otherSize.height);
        }
      });
    }
    if (clearance.blocked) close(prior,depth);
    else assert.ok(prior+size.diameter/2<level.lip);
    assert.ok(placement(target,0).equals(world));
  }
  return clearance;
}

test('shelf withdrawal follows the facade regardless of label angle, with a safe foreground transition for blocked lanes',()=>{
  const positions=initialPositions();
  const check=(id)=>route(pieces,positions,pieces.findIndex(p=>p.id==='takeaway-'+id));
  assert.equal(check('rampon-004').blocked,false);
  const rear=check('rampon-010');
  close(rear.headroom,.0414);
  assert.ok(rear.blocked && rear.lift<rear.headroom && !rear.forward);
  check('rampon-018');
  check('bianca-018');
  check('bianca-022');
  for(let tier=0;tier<4;tier++)for(let row=0;row<[3,3,2,1][tier];row++) {
    const pile=Array.from({length:tier===1?3:2},()=>({type:'rampon'}));
    const locations=pile.map((_,layer)=>({slot:slotId(tier,0,row),layer,yaw:0}));
    for(let i=0;i<pile.length;i++) assert.equal(route(pile.slice(0,i+1),locations.slice(0,i+1),i).blocked,false);
  }
});

test('a pickup masks only its own stock, lens ranges and shadow, including after exchange, reload and copying',()=>{
  const plan=roomPlan(.60).takeAway;
  const section=createSaladSection(plan,new Group());
  const editor=section.editors[0],display=editor.display;
  const camera=new PerspectiveCamera(50,1.46,.023,68),canvas={height:980};
  camera.position.set(plan.origin.x-1.1,1.57,plan.origin.z-1.25);
  camera.lookAt(plan.origin.x-1.1,.91,plan.origin.z+.27);
  const matr=new Matrix4();
  function snapshot(){
    return display.pieces.map((p,i)=>{
      const a=[];
      display.stock.forEachInstance(i,(mesh,slot)=>{
        mesh.getMatrixAt(slot,matr);a.push(matr.toArray());
      });
      display.shadow(i).getMatrixAt(i,matr);
      return {parts:a,foot:matr.toArray()};
    });
  }
  function pickup(id){
    const src=fridgeSource(editor,camera,canvas);
    const index=editor.ids.indexOf(id),pose=display.readPose(index),before=snapshot(),layout=editor.record();
    display.prepareView(camera,canvas.height);
    const item=src.take(id);
    assert.ok(item);
    assert.equal(item.index,index);
    assert.equal(item.template.recipe.variant,item.piece.variant);
    assert.equal(item.template.recipe.type,item.type);
    assert.ok(item.world.equals(display.root.matrixWorld.clone().multiply(pose)));
    const hidden=snapshot();
    assert.ok(hidden[index].parts.every(m=>m[13]<-999));
    assert.equal(hidden[index].foot[0],0);
    hidden[index]=before[index];
    assert.deepEqual(hidden,before);
    display.stock.forEachInstance(index,(mesh,slot)=>{
      if(!mesh.geometry.userData.detailOffsets)return;
      display.root.traverseVisible(node=>{
        if(node.geometry===mesh.geometry&&node.userData.slots)
          assert.ok(!node.userData.slots.slice(0,node.count).includes(slot));
      });
    });
    assert.equal(src.take(id),undefined);
    item.restore();item.restore();
    assert.deepEqual(snapshot(),before);
    assert.deepEqual(editor.record(),layout);
    assert.equal(src.held,undefined);
  }
  try {
    const eligible=editor.ids.filter(id=>shelfIndex(editor,id)!==-1);
    assert.equal(eligible.length,17);
    assert.equal(shelfIndex(editor,'takeaway-rampon-003'),-1);
    assert.equal(shelfIndex(editor,'takeaway-terre-1'),-1);
    assert.equal(shelfIndex(editor,'unknown'),-1);
    const variants=new Set();
    for(const id of eligible){
      const p=display.pieces[shelfIndex(editor,id)];
      variants.add(p.type+p.variant);pickup(id);
    }
    assert.equal(variants.size,6);
    const stale=fridgeSource(editor,camera,canvas);
    const id='takeaway-rampon-004',index=editor.ids.indexOf(id),b='takeaway-bianca-006';
    editor.commit(editor.planMove(index,editor.positions[editor.ids.indexOf(b)].slot,b,false));
    editor.commit(editor.rotate(index,1));editor.load(editor.record());
    assert.equal(stale.take(id),undefined);
    pickup(id);
    const previous=display.stock,record=editor.record();
    editor.load({...record,'copy-1':editor.copyDestination(index)},{'copy-1':id});
    assert.notEqual(previous,display.stock);
    pickup('copy-1');
    editor.load(record);pickup(id);
  }finally{section.dispose()}
});
