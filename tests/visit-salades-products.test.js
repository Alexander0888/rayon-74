import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, Vector3 } from 'three';
import { Model } from '../src/features/visit/model.js';
import { insideRadius, lidClearance } from '../src/features/visit/room/saladBowls/dimensions.js';
import { packageSize, samplePieces } from '../src/features/visit/room/takeAway/saladSample.js';
import { saladShelves, sideBaskets, wireRadius } from '../src/features/visit/room/takeAway/shelves.js';
import { upperBowl } from '../src/features/visit/room/takeAway/salads/upper.js';
import { summerRolls } from '../src/features/visit/room/takeAway/salads/rolls.js';
import { squareTray } from '../src/features/visit/room/takeAway/salads/squares.js';
import { trayMould } from '../src/features/visit/room/takeAway/salads/trays.js';
import { littleSalad } from '../src/features/visit/room/takeAway/salads/cups.js';
import { carrotPot } from '../src/features/visit/room/takeAway/salads/carrots.js';
import { potMould } from '../src/features/visit/room/takeAway/salads/pots.js';
import { avocadoTray } from '../src/features/visit/room/takeAway/salads/avocado.js';
import { largeSalad } from '../src/features/visit/room/takeAway/salads/large.js';
import { basketContents, sachetKit, stockBasket } from '../src/features/visit/room/takeAway/salads/sachets.js';

function checkMesh(mesh,size) {
  const vertices=mesh.attributes.position;
  assert.ok(vertices.count>3000 && vertices.count<=65535);
  for(const a of Object.values(mesh.attributes)) {
    assert.equal(a.count,vertices.count);
    for(let i=0;i<a.count;i++)for(let j=0;j<a.itemSize;j++)assert.ok(Number.isFinite(
      [a.getX,a.getY,a.getZ,a.getW][j].call(a,i)));
  }
  for(const range of [mesh.index.array,mesh.userData.medium,mesh.userData.distant]) {
    assert.equal(range.length%3,0);
    assert.ok(range.every(index=>index<vertices.count));
  }
  assert.ok(mesh.userData.medium.length<mesh.index.count);
  assert.ok(mesh.userData.distant.length<mesh.userData.medium.length);
  const p=new Vector3();
  for(let i=0;i<vertices.count;i++){
    p.fromBufferAttribute(vertices,i);
    if(size.support==='bowl') {
      assert.ok(p.y>=.0084 && p.y<=lidClearance());
      assert.ok(Math.hypot(p.x,p.z)<insideRadius(p.y));
    } else {
      assert.ok(p.y>=.002 && p.y<size.height-.002);
      if(size.diameter)assert.ok(Math.hypot(p.x,p.z)<.056);
      else assert.ok(Math.abs(p.x)<size.width/2-.005 && Math.abs(p.z)<size.depth/2-.005);
    }
  }
}

test('the six composed bowls have the confirmed bases, cuts, and separated parmesan sizes',()=>{
  for(const p of samplePieces.filter(p=>['terre','fermiere','estivale'].includes(p.type))){
    const size=packageSize(p),g=largeSalad(p,size);
    checkMesh(g,size);
    const spans=g.userData.spans;
    const count=kind=>spans.filter(s=>s.kind===kind).length;
    if(p.type==='terre'){
      assert.ok(count('spinach')>25 && count('lentils') && count('carrot'));
      assert.equal(count('rosette'),0);
    }else{
      assert.ok(count('lettuce') && count('rib') && count('radicchio'));
      assert.equal(count('egg')+count('mozzarella'),0);
      assert.equal(count('cherry'),4);
      if(p.type==='fermiere'){
        assert.ok(count('poulet') && count('croûtons'));
        const flakes=spans.findIndex(s=>s.kind==='parmesan flakes');
        assert.ok(flakes>=0 && spans[flakes+1].kind==='parmesan chips');
        assert.ok(spans[flakes+1].start-spans[flakes].start>=5*120);
        for(const [n,s] of spans.filter(s=>s.kind==='cherry').entries()){
          const p=new Vector3().fromBufferAttribute(g.attributes.position,s.start);
          const a=n*Math.PI/2;
          assert.ok(Math.hypot(p.x-.064*Math.sin(a),p.z+.064*Math.cos(a))<.01);
        }
      } else {
        assert.ok(count('corn') && count('carrot'));
        assert.equal(count('poulet'),0);
      }
    }
    g.dispose();
  }
});

test('each of the nine wire baskets has supported portions inside its taper, clear of the grid',()=>{
  const kit=sachetKit({material:m=>new MeshStandardMaterial(m)},{});
  const bounds=new Vector3();let frames=0;
  for(const level of saladShelves)for(const [i,b] of sideBaskets(level).entries()){
    const w=b.right-b.left,d=b.end-b.front;
    const packed=new Model();
    const count=stockBasket(packed,kit,level,i,w,d);
    assert.ok(count>=12);
    let low=Infinity,high=0;
    for(const {geometry,entries,parts} of packed.batches.values()) {
      const p=geometry.attributes.position;
      for(const [k,[m]] of entries.entries()){
        assert.equal(parts[k],'salades-portion-'+basketContents[level.index][i]);
        for(let j=0;j<p.count;j++){
          bounds.fromBufferAttribute(p,j).applyMatrix4(m);
          const inset=.028*Math.max(0,1-(bounds.y-wireRadius)/(.094-wireRadius))+wireRadius;
          assert.ok(Math.abs(bounds.x)+inset < w/2 && Math.abs(bounds.z)+inset < d/2);
          low=Math.min(low,bounds.y);high=Math.max(high,bounds.y);
        }
      }
    }
    assert.ok(low>.004 && low<.006);
    assert.ok(high>.075 && high<level.clearance);
    frames++;
  }
  assert.equal(frames,9);
});
test('batavia, two skins and sockets, cocktail shrimp and dill share one movable avocado tray',()=>{
  const stock=samplePieces.filter(p=>p.type==='avocado');
  assert.equal(stock.length,6);
  for(const item of stock.slice(0,2)){
    const size=packageSize(item),mesh=avocadoTray(item,size);
    checkMesh(mesh,size);
    const parts=mesh.userData.spans.map(s=>s.kind);
    assert.deepEqual(parts,['batavia','peel','avocado','cocktail','crevettes','peel','avocado','cocktail','crevettes','aneth']);
    mesh.dispose();
  }
});

test('both carrot sizes show separate shreds, retain the snap ridge and fit their shared footprint',()=>{
  const pots=samplePieces.filter(p=>p.type.startsWith('carottes'));
  assert.equal(pots.length,13);
  const seen=new Set();
  for(const item of pots) {
    if(seen.has(item.type+item.variant))continue;
    seen.add(item.type+item.variant);
    const size=packageSize(item),mesh=carrotPot(item,size);
    checkMesh(mesh,size);
    const [bottom,wall,cap]=mesh.userData.spans;
    assert.equal(bottom.kind,'grated core');
    assert.equal(wall.kind,'julienne on wall');
    assert.equal(cap.kind,'loose strands');
    assert.ok(cap.start-wall.start>=16000);
    mesh.dispose();
    const parts=potMould(size,g=>g);
    for(const part of Object.values(parts).filter(Boolean)){
      const p=part.attributes.position;
      for(let j=0;j<p.count;j++) {
        assert.ok(p.getY(j)>=0 && p.getY(j)<=size.height+1e-7);
        assert.ok(Math.hypot(p.getX(j),p.getZ(j))<=size.width/2+1e-7);
      }
      part.dispose();
    }
    const p=parts.plastic.attributes.position;
    if(size.support==='pot') {
      assert.ok(Array.from({length:p.count},(_,i)=>i).some(i=>
        Math.abs(p.getY(i)-size.stackStep)<1e-7 && Math.abs(p.getZ(i)-.050)<1e-7));
    }
  }
  assert.equal(seen.size,5);
});

test('all nineteen small salads retain three distinct batches per recipe and food under the seal',()=>{
  const items=samplePieces.filter(p=>['taboule','grecque','fantaisie'].includes(p.type));
  assert.equal(items.length,19);
  for(const [type,required] of Object.entries({
    taboule:['semoule','grains','menthe','poivrons','cherry'],
    grecque:['cherry','concombres','olives','feta','persil','huile de tournesol'],
    fantaisie:['farfalle','cherry','mozzarella','bresaola'],
  })){
    const variants=new Map(items.filter(p=>p.type===type).map(p=>[p.variant,p]));
    assert.deepEqual([...variants.keys()].sort(),[0,1,2]);
    const counts=new Set();
    for(const p of variants.values()){
      const size=packageSize(p),g=littleSalad(p,size);
      checkMesh(g,size);
      const kinds=g.userData.spans.map(s=>s.kind);
      for(const k of required)assert.ok(kinds.includes(k),type+' · '+k);
      g.computeBoundingBox();
      assert.ok(g.boundingBox.max.y<size.height-.0042);
      assert.ok(g.boundingBox.min.y<.004);
      counts.add(g.attributes.position.count);
      g.dispose();
    }
    assert.equal(counts.size,3);
  }
});

test('five square fillings in seven trays fit below the raised window and land on a recessed foot',()=>{
  const items=samplePieces.filter(p=>p.type==='square');
  assert.equal(items.length,7);
  const parts=[
    ['lentilles','carottes','pink','oignons'],['feuilles','pale','pink'],
    ['feuilles','lamelles','sésame'],['sauce jaune','lamelles claires','nappage'],
    ['pois chiches','touches rouges','herbes'],
  ];
  assert.deepEqual(items.map(p=>p.variant).sort(),[0,1,2,3,3,4,4]);
  for(const item of items.slice(0,5)){
    const size=packageSize(item),mesh=squareTray(item,size);
    checkMesh(mesh,size);
    const kinds=mesh.userData.spans.map(s=>s.kind);
    for(const mark of parts[item.variant])assert.ok(kinds.includes(mark));
    mesh.computeBoundingBox();
    assert.ok(mesh.boundingBox.min.y<.0047 && mesh.boundingBox.max.y<size.height-.00131);
    mesh.dispose();
  }
  for(const type of ['square','avocado','rolls']){
    const size=packageSize({type});
    const mould=trayMould(size,g=>g);
    mould.base.computeBoundingBox();
    mould.lid.computeBoundingBox();
    assert.ok(Math.abs(mould.base.boundingBox.min.y)<1e-7);
    assert.ok(Math.abs(mould.lid.boundingBox.max.y-size.stackStep)<1e-7);
    for(const part of Object.values(mould).filter(Boolean)){
      part.computeBoundingBox();
      const {min,max}=part.boundingBox;
      assert.ok(min.y>=0 && max.y<=size.height+1e-7);
      assert.ok(Math.max(-min.x,max.x)<=size.width/2+1e-7);
      assert.ok(Math.max(-min.z,max.z)<=size.depth/2+1e-7);
      part.dispose();
    }
  }
});

test('shrimp rolls keep all three wrappers and one sauce pot inside the original small parcel',()=>{
  const parcel=samplePieces.find(p=>p.type==='rolls');
  const size=packageSize(parcel);
  assert.deepEqual([size.width,size.depth,size.height],[.105,.118,.058]);
  const {food,wrap}=summerRolls(parcel,size);
  for(const g of [food,wrap]){
    checkMesh(g,size);
    g.computeBoundingBox();
    assert.ok(g.boundingBox.min.y>=.00449 && g.boundingBox.max.y<.055);
    g.dispose();
  }
  for(const kind of ['vermicelles','crevettes','coriandre']){
    assert.equal(food.userData.spans.filter(s=>s.kind===kind).length,3);
  }
  assert.deepEqual(wrap.userData.spans.map(s=>s.kind),[...Array(3).fill('galette de riz'),'coupelle']);
});

test('all three unbanded servings fit the accepted bowl with its tongue and recessed base',()=>{
  const items=samplePieces.filter(p=>p.type==='maison');
  assert.equal(items.length,3);
  const features=[['pulpe','violet','rubans violets'],['grains rouges','sésame','agrume'],
    ['tomate entière','concombre','dés jaunes','tranches claires','sauce rouge']];
  for(const p of items) {
    const size=packageSize(p),g=upperBowl(p,size);
    checkMesh(g,size);
    const parts=g.userData.spans.map(span=>span.kind);
    for(const f of features[p.variant])assert.ok(parts.includes(f));
    g.dispose();
  }
});
