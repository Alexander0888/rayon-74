import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, MeshStandardMaterial, PerspectiveCamera, Ray, Vector3 } from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { createLayoutHistory } from '../src/features/visit/layoutHistory.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { bowlSize, stackHeight } from '../src/features/visit/room/saladBowls/dimensions.js';
import { findSalad } from '../src/features/visit/room/saladBowls/shelf.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { createSaladSection } from '../src/features/visit/room/takeAway/saladEditor.js';
import { cellAt, fitsCell, formerPieces, previousPieces, packageSize, samplePieces as pieces, slotId, stackLimit }
  from '../src/features/visit/room/takeAway/saladSample.js';
import { encodePosition, initialPositions, isFormerSample, lanesFor, moveOne, openCells, poseAt, readSample, sampleRecord, validPositions, withoutCopy }
  from '../src/features/visit/room/takeAway/saladMoves.js';
import { saladPlan } from '../src/features/visit/room/takeAway/saladPlan.js';
import { pieceTemplate } from '../src/features/visit/groceries/stockMeshes.js';
import { saladShelves as levels } from '../src/features/visit/room/takeAway/shelves.js';

const close = (a, b) => assert.ok(Math.abs(a-b)<1e-6, a + ' != ' + b);
const item = (slot, layer = 0) => pieces.findIndex(p => p.slot === slot && p.layer === layer);
const first = item(slotId(0,384,0),1), second = item(slotId(0,768,0),1), third = item(slotId(0,384,1),1);
const swap = (positions, index, other, stack = false) =>
  moveOne(pieces, positions, index, { other, slot: positions[other].slot, stack });

test('the full front is packed without changing any 02.1 identity, variant, angle or grid', () => {
  assert.equal(pieces.length,97);
  assert.deepEqual(pieces.map(({id,type,variant,yaw})=>[id,type,variant,yaw]),
    previousPieces.map(({id,type,variant,yaw})=>[id,type,variant,yaw]));
  const positions=initialPositions();
  const lanes=lanesFor(pieces,positions);
  assert.deepEqual(lanes.map(s=>s.length),[7,9,8,8]);
  for(const [tier,shelf] of lanes.entries()) {
    let edge=0;
    for(const lane of shelf){
      assert.equal(lane.left,edge);
      assert.ok(lane.rows[0].length);
      edge=lane.right;
      const i=lane.rows[0][0];
      const p=cellAt(pieces[i],positions[i].slot);
      close(p.depth-p.pitch*.5,levels[tier].front);
    }
  }
  assert.equal(lanes[1][0].rows[0].length,3);
  assert.equal(lanes[1].slice(1).filter(c=>c.format==='small' && c.rows[0].length===2).length,8);
  const trays=lanes[2].slice(4).flatMap(c=>c.rows[0]);
  assert.deepEqual(trays.map(i=>pieces[i].variant).sort(),[0,1,2,3,4]);
  assert.deepEqual(sampleRecord(pieces,positions),{});
});

test('a sparse 02.1 rotation or copy starts from exactly the previous display, even on unchanged lanes',()=>{
  const id='takeaway-rampon-004', copy='copy-case';
  const old={ [id]:{slot:'ta2-1-384-1:2',yaw:.43},[copy]:{slot:'ta2-2-384-1:1',yaw:-.46} };
  const copies={ [copy]:id };
  assert.ok(isFormerSample(old));
  const loaded=readSample(old,copies);
  assert.equal(loaded.pieces.length,98);
  for(const [i,p] of previousPieces.entries()){
    assert.deepEqual(loaded.positions[i],{slot:p.slot,layer:p.layer,yaw:p.id===id?.43:p.yaw});
  }
  const current=sampleRecord(loaded.pieces,loaded.positions);
  assert.equal(isFormerSample(current),false);
  assert.deepEqual(readSample(current,copies),loaded);
  assert.equal(readSample({...current,[copy]:old[copy]},copies),null);
  assert.equal(readSample({...old,[id]:current[id]},copies),null);
  assert.equal(readSample({'unknown':{slot:'ta3-3-0-1:1'}}),null);
  assert.deepEqual(readSample({unrelated:{slot:'other',yaw:.33}}).positions,initialPositions());
  const newCopy={ [copy]:encodePosition({slot:slotId(0,1152,2),layer:0,yaw:.3}) };
  assert.deepEqual(readSample(newCopy,copies).positions.slice(0,-1),initialPositions());
});

// Free two whole lanes by legitimate one-at-a-time moves. No initial
// calibration holes are needed to test all 97 × 4 destinations.
function freeLanes(){
  const upper=swap(initialPositions(),item(slotId(3,1276,0)),item(slotId(3,1084,0)),true);
  const stacked=swap(upper,item(slotId(0,1152,1)),item(slotId(0,960,1)),true);
  const top=item(slotId(0,1152,0),1);
  const moved=moveOne(pieces,stacked,top,{slot:slotId(2,496,1)});
  return swap(moved,item(slotId(0,1152,0)),top,true);
}

test('every physical package has a permanent identity, shelf support and a destination on all four levels', () => {
  const start = freeLanes();
  assert.equal(new Set(pieces.map(p => p.id)).size, pieces.length);
  assert.equal(formerPieces.length,49);
  for (const old of formerPieces) {
    const current = pieces.find(p => p.id === old.id);
    assert.equal(current.type,old.type);
    assert.equal(current.variant,old.variant);
  }
  assert.ok(validPositions(pieces, start));
  for (const type of ['rampon', 'bianca']) {
    assert.deepEqual([...new Set(pieces.filter(p => p.type === type).map(p => p.variant))].sort(), [0,1,2]);
  }
  assert.deepEqual([...new Set(pieces.filter(p => p.type === 'square').map(p => p.variant))].sort(),[0,1,2,3,4]);
  for (const [i,p] of pieces.entries()) {
    const size = packageSize(p), seat = cellAt(p,start[i].slot);
    const { y } = poseAt(p,start[i]);
    close(y,seat.level.y+start[i].layer*size.stackStep);
    assert.ok(y+size.height < seat.level.y+seat.level.clearance);
    const empty = openCells(pieces,start,p);
    for (let tier=0; tier<4; tier++) {
      const cell = empty.find(c => c.tier === tier);
      assert.ok(cell,p.id+' shelf '+tier);
      const move = moveOne(pieces,start,i,{ slot:cell.slot });
      assert.ok(move);
      assert.deepEqual(readSample(sampleRecord(pieces,move)).positions,move);
      assert.equal(move[i].slot,cell.slot);
    }
  }
  assert.deepEqual(start,freeLanes());
});

test('row depth and layer limits are hard constraints for every package, even in front of the overhang', () => {
  for (const type of new Set(pieces.map(p=>p.type))) {
    const p = pieces.find(p=>p.type===type);
    const size = packageSize(p);
    const large = ['rampon','bianca','terre','estivale','fermiere','maison','square','avocado'].includes(type);
    assert.equal(size.format,large?'large':'small');
    for (const [tier,level] of levels.entries()) {
      const rows = (large?[3,3,2,1]:[3,4,3,2])[tier];
      const layers = large && tier===1 ? 3 : type==='carottes250' ? 1 : 2;
      assert.equal(stackLimit(p,level),layers);
      for (let row=0; row<=4; row++) for (let layer=0; layer<=3; layer++) {
        const pos = { slot:slotId(tier,0,row), layer, yaw:0 };
        assert.equal(fitsCell(p,pos),row<rows && layer<layers, type+' '+JSON.stringify(pos));
      }
      const shelf = Array(rows*layers).fill(p);
      const positions = shelf.map((_,i) => ({
        slot:slotId(tier,0,Math.floor(i/layers)), layer:i%layers, yaw:0,
      }));
      assert.ok(validPositions(shelf,positions));
      assert.ok(!validPositions([...shelf,p],[...positions,{ ...positions[0], layer:layers }]));
    }
  }
  const a = packageSize({type:'carottes150'}), b = packageSize({type:'carottes250'});
  close(a.width,b.width);
  close(a.height,packageSize({type:'taboule'}).height);
  assert.ok(a.height>bowlSize.height);
  assert.ok(a.height+a.stackStep > b.height && a.height+a.stackStep-b.height < .012);
  for (const left of [0,192,384]) {
    const cell = cellAt(pieces[first], slotId(1,left,0));
    close(cell.depth,.494);
    close(cell.depth-cell.pitch/2,levels[1].front);
    close(cell.depth-bowlSize.diameter/2-levels[1].lip,.010);
  }
});

test('a lane keeps its first footprint until the last occupant leaves, even with an empty front', () => {
  const stock = ['carottes150','carottes250','taboule','square','rampon','avocado'].map(type => ({type}));
  const pos = (x,row=0,layer=0) => ({slot:slotId(1,x,row),yaw:0,layer});
  const start = [pos(0),pos(0,1),pos(0,0,1),pos(124),pos(124,1),pos(124,2)];
  assert.ok(validPositions(stock,start));
  assert.ok(!validPositions(stock,[...start.slice(0,3),pos(120),...start.slice(4)]));
  const move = (s,i,next) => moveOne(stock,s,i,{slot:next.slot});
  const removed = move(move(start,0,pos(316)),2,pos(316,1));
  assert.equal(move(removed,3,pos(0)),null);
  assert.ok(!openCells(stock,removed,stock[3]).some(c=>c.slot===pos(0).slot));
  assert.ok(openCells(stock,removed,stock[0]).some(c=>c.slot===pos(0).slot));
  // Once both adjoining lanes are empty a bowl can occupy the old cup's position.
  const rest = [stock[0],stock[3]], loose = [pos(0),pos(316)];
  const clear = moveOne(rest,loose,0,{slot:pos(508).slot});
  assert.ok(moveOne(rest,clear,1,{slot:pos(0).slot}));
  assert.equal(moveOne(rest,loose,0,{slot:pos(316,1).slot}),null);
  assert.equal(lanesFor(rest,[pos(0,1),pos(0)]),null);
  assert.ok(moveOne(rest,loose,1,{slot:pos(0).slot,other:0}));
  const mixed = [stock[0],stock[1],stock[3]];
  assert.equal(moveOne(mixed,[pos(0),pos(0,1),pos(316)],2,{slot:pos(0).slot,other:0}),null);
});

test('the plan offers only legal moves into empty cells, compatible lids or two-way swaps', () => {
  const start = initialPositions();
  for (const type of new Set(pieces.map(p=>p.type))) {
    const index = pieces.findIndex(p=>p.type===type);
    const { levels:map } = saladPlan(pieces,start,index);
    const ids = [];
    for (const level of map) for (const cell of level.cells) {
      const slot = cell.slot;
      if (!cell.items.length) assert.equal(cell.free,!!moveOne(pieces,start,index,{slot}));
      for (const o of cell.items) {
        ids.push(o.id);
        const other = pieces.findIndex(p=>p.id===o.id);
        assert.equal(o.swap,!!moveOne(pieces,start,index,{slot,other}));
        assert.equal(o.stack,!!moveOne(pieces,start,index,{slot,other,stack:true}));
      }
    }
    assert.deepEqual(ids.sort(),pieces.map(p=>p.id).sort());
  }
});

test('two occupied layers exchange, preserving variants, support and one history step each', () => {
  const original = initialPositions(), history = createLayoutHistory();
  const state = positions => ({ ...defaultDecemberLayout(), crates: sampleRecord(pieces, positions) });
  const exchanged = swap(original, first, second);
  const variants = swap(exchanged, first, third);
  assert.notEqual(pieces[first].type, pieces[second].type);
  assert.equal(pieces[first].type, pieces[third].type);
  assert.notEqual(pieces[first].variant, pieces[third].variant);
  assert.equal(Object.keys(state(exchanged).crates).length, 2);
  assert.equal(variants[first].slot, original[third].slot);
  assert.equal(variants[third].slot, original[second].slot);
  variants.forEach((p,i) => close(p.yaw,original[i].yaw));
  history.record(state(original),state(exchanged));
  history.record(state(exchanged),state(variants));
  assert.deepEqual(history.undo(),state(exchanged));
  assert.deepEqual(history.undo(),state(original));
  assert.deepEqual(history.redo(),state(exchanged));
  const stored = parseLayout(JSON.stringify(history.redo()),true);
  assert.deepEqual(readSample(stored.crates,stored.copies),{ pieces, positions: variants });
  assert.deepEqual(readSample({ 'salad-1': { slot: 'other', yaw: .3 } }).positions,original);
});

test('extracting a bottom or middle layer settles everything above it and rejects overflow', () => {
  const original = initialPositions();
  for (const layer of [0,1]) {
    const index = item(slotId(1,0,0),layer);
    const next = moveOne(pieces,original,index,{ slot:slotId(1,0,2) });
    assert.ok(validPositions(pieces,next));
    assert.equal(next[index].layer,0);
    const formerTop = item(slotId(1,0,0),2);
    assert.equal(next[formerTop].layer,1);
    close(poseAt(pieces[formerTop],next[formerTop]).y, levels[1].y+.052);
    const onTop = swap(next,index,formerTop,true);
    assert.equal(onTop[index].layer,2);
    assert.equal(swap(onTop,first,index,true),null);
    assert.equal(swap(original,index,first,true),null);
  }
  assert.equal(swap(original,first,item(slotId(2,496,0))),null);
  assert.equal(swap(original,item(slotId(0,960,0)),first,true),null);
  assert.equal(swap(original,item(slotId(2,496,0)),item(slotId(0,960,0))),null);
  assert.equal(moveOne(pieces,original,first,{ slot:-1 }),null);
  assert.deepEqual(original,initialPositions());
});

test('square and avocado trays can take bowl lanes, with all corners inside, and cannot balance on a round lid', () => {
  for (const type of ['square','avocado','rolls','rampon']) {
    const p = pieces.find(p=>p.type===type);
    for (let n=0; n<24; n++) {
      const location = { ...p, yaw:n*Math.PI/12 };
      const good = type==='rampon' || n%6===0;
      assert.equal(fitsCell(p,location),good);
      assert.equal(!!readSample({ [p.id]:encodePosition(location) }),good);
    }
  }
  const tray = item(slotId(2,496,0)), positions = initialPositions();
  const loose = moveOne(pieces,positions,first,{slot: slotId(1,0,2)});
  assert.ok(swap(loose,first,tray));
  assert.equal(swap(loose,first,tray,true),null);
  const square = moveOne(pieces,positions,tray,{slot:slotId(1,0,2)});
  const two = swap(square,item(slotId(2,688,0)),tray,true);
  const three = swap(two,item(slotId(2,880,0)),item(slotId(2,688,0)),true);
  assert.equal(three[item(slotId(2,880,0))].layer,2);
  assert.equal(swap(three,item(slotId(2,1072,0)),item(slotId(2,880,0)),true),null);
});

test('manual inputs cannot bypass depth, layer, support or lane width checks', () => {
  for (const entry of [{x:1,z:1}, {slot:'ta-nope:2'}, {slot:'ta-middle-3:2'}, {slot:'ta-square-1:1'},
    {slot:'ta2-1-384-4:1'}, {slot:'ta2-1-384-2:2'}, {slot:'ta2-1-384-1:3'}, {slot:'ta2-1-384-1:0'},
    {slot:'ta2-1-384-1:1',yaw:NaN}, {slot:'ta2-1-100-1:1'}, {slot:'ta2-2-576-1:2'}, {slot:'ta2-4-0-2:1'}]) {
    assert.equal(readSample({ [pieces[first].id]:entry }),null);
  }
  assert.equal(readSample({ 'takeaway-unknown':{slot:'ta-middle-3:1'} }),null);
  assert.equal(readSample({ 'copy-1':{slot:'ta2-3-496-1:2'} }),null);
  assert.equal(readSample({}, { 'copy-1':pieces[first].id }),null);
});

test('old sparse exports keep all former products, edits, variants, copies and other sections', () => {
  const legacy = {
    'takeaway-rampon-002':{slot:'ta-deck-2-1:2', yaw:.21},
    'takeaway-bianca-002':{slot:'ta-deck-1-1:2', yaw:.36},
    'copy-1':{slot:'ta-middle-3:1',yaw:-.5},
    'other-crate':{slot:'test:1',yaw:.1},
  };
  const copies = {'copy-1':'takeaway-rampon-002'};
  const saved = readSample(legacy,copies);
  assert.equal(saved.pieces.length,pieces.length+1);
  assert.equal(saved.positions.find((_,i)=>saved.pieces[i].id==='takeaway-rampon-002').slot,slotId(0,192,0));
  assert.equal(saved.positions.at(-1).yaw,-.5);
  assert.equal(saved.pieces.at(-1).variant,saved.pieces.find(p=>p.id===copies['copy-1']).variant);
  const encoded = sampleRecord(saved.pieces,saved.positions);
  assert.ok(Object.values(encoded).every(p=>p.slot.startsWith('ta3-')));
  assert.deepEqual(readSample(encoded,copies),saved);
  assert.equal(readSample({...legacy,'copy-1':{slot:'ta-middle-3:3'}},copies),null);
});

test('a rotated copy keeps the source recipe and removal settles its upper neighbour', () => {
  const id = 'copy-55', original = pieces[first];
  const { positions, pieces: all } = readSample({ [id]:{slot:'ta2-2-384-1:1',yaw:.57} },{[id]:original.id});
  assert.equal(all.at(-1).variant,original.variant);
  const next = moveOne(all,positions,second,{ other:all.length-1,slot:slotId(1,384,0),stack:true });
  assert.equal(next[second].layer,1);
  const saved = withoutCopy(all,next,all.length-1);
  assert.ok(!Object.hasOwn(saved,id));
  assert.equal(readSample(saved).positions[second].layer,0);
});

function cabinet() {
  const room = roomPlan(.60), root = new Group();
  const { place, fixtures } = roomFixtures(root);
  const material = options => new MeshStandardMaterial(options);
  const m = Object.fromEntries('frame satin tile pack wood cool led interior cream glass charcoal'
    .split(' ').map(key => [key, material()]));
  m.letters = () => {};
  placeTakeAway({ material }, m, place, new Group(), room);
  const fixture = createFixtureEditor(root,fixtures,room.bounds,{});
  const { proxy } = fixture.entries.get('traiteur');
  const display = createSaladSection(room.takeAway,proxy);
  root.add(display.root);
  root.updateMatrixWorld(true);
  const {x,z} = room.takeAway.origin;
  const point = ([u,depth,y]) => new Vector3(x-u,y,z+depth);
  function ray(from,to) {
    const origin = point(from);
    return new Ray(origin,point(to).sub(origin).normalize());
  }
  return { display, fixture, ray, editor: display.editors[0], proxy };
}

test('rays reach every front pack through glass, but stop on the first shell, metal, shelf or solid back', () => {
  const { editor, fixture, display, ray, proxy } = cabinet();
  const origin = [1.1,-1.25,1.57];
  const before = editor.record();
  for (let i=0; i<6; i++) {
    const seat = slotId(0,192*i,0);
    const u = .596 + .192*i;
    const r = ray(origin,[u,.105,.659]);
    const hit = editor.pick(r);
    assert.equal(hit?.item.id,item(seat,1));
    assert.ok((fixture.pick(r)?.distance ?? Infinity) > hit.distance);
    assert.equal(editor.pick(ray([u,1.51,.64],[u,.105,.64])),null);
    assert.equal(editor.destination(ray([u,1.51,.64],[u,.105,.64]),first,()=>false),null);
    assert.equal(editor.pick(ray([u,-.42,.589],[u,.105,.589])).item.id,item(seat));
    if (i===5) continue;
    assert.equal(editor.pick(ray([u+.084,.03,.93],[u+.084,.03,.56])),null);
    assert.equal(editor.pick(ray([u+.092,.105,.93],[u+.092,.105,.56]))?.item.id,item(seat,1));
  }
  const samples = [
    [[.671,-.3,.87],[.671,.494,.87],item(slotId(1,0,0),2)],
    [[1.55,-.1,1.139],[1.551,.785,1.063],item(slotId(2,880,1),1)],
    [[.863,-.15,1.32],[.863,.72,1.268],item(slotId(3,192,0),1)],
    [[1.167,-.2,1.14],[1.167,.595,.999],item(slotId(2,496,0))],
    [[.98,-.3,.633],[.98,.53,.633],first],
    [[.55,-.4,.63],[.55,.105,.63],null],
    [[.671,.494,1.51],[.671,.494,.865],null],
    [[.637,-.15,1.042],[.637,.562,1.042],item(slotId(2,0,0),1)],
  ];
  for (const [from,to,expected] of samples) {
    assert.equal(editor.pick(ray(from,to))?.item.id ?? null,expected,JSON.stringify([from,to]));
  }
  const targetRay = ray(origin,[1.364,.105,.659]);
  const target = editor.destination(targetRay,first,()=>false);
  assert.equal(target.action,'swap');
  assert.equal(editor.destination(targetRay,first,()=>true),null);
  editor.preview(first,target);
  assert.equal(editor.destination(targetRay,first,()=>false).other,second);
  assert.deepEqual(editor.record(),before);
  close(editor.display.readPose(first).elements[12],1.364);
  editor.preview(first,null);
  close(editor.display.readPose(first).elements[12],.98);
  // The once-empty third position is now a narrow lane, not a bowl target.
  assert.equal(editor.destination(ray(origin,[1.055,.494,.741]),first,()=>false),null);
  editor.load({ 'takeaway-rampon-004':{slot:'ta2-1-384-1:2',yaw:.08} });
  assert.equal(editor.destination(ray(origin,[1.055,.494,.741]),first,()=>false)?.action,'move');
  let wires = 0;
  proxy.traverse(node => { wires += node.userData.parts?.filter(tag=>tag==='emporter-paniers').length ?? 0; });
  assert.equal(wires,207);
  display.dispose();
  fixture.dispose();
});

test('every visible variant has real contents, a selectable closed lid, and stays inside its stated profile', () => {
  const { editor, fixture, display } = cabinet();
  const cache = new Set(), vertex = new Vector3();
  for (const p of pieces) {
    const template = pieceTemplate(editor.display.templates,p);
    if (cache.has(template)) continue;
    cache.add(template);
    const size = packageSize(p);
    let min = Infinity, max = -Infinity, contents = 0, lid = 0;
    for (const { geometry, entries, parts } of template.batches.values()) {
      const vertices = geometry.attributes.position;
      for (const [i,[matrix]] of entries.entries()) {
        if (parts[i] === 'lid') lid++;
        if (parts[i] === 'food') contents += vertices.count;
        for (let j=0;j<vertices.count;j++) {
          vertex.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
          min = Math.min(min,vertex.y);
          max = Math.max(max,vertex.y);
          const bound = size.diameter ? Math.hypot(vertex.x,vertex.z)-size.diameter/2 :
            Math.max(Math.abs(vertex.x)-size.width/2,Math.abs(vertex.z)-size.depth/2);
          assert.ok(bound < .0001, p.id+' / '+parts[i]+' '+bound);
        }
      }
    }
    assert.ok(lid && contents>100);
    close(min,0);
    close(max,size.height);
  }
  display.dispose();
  fixture.dispose();
});

test('the current pose, stock buffers, side print and contact shadow follow the same stable ID', () => {
  const { editor, fixture, display } = cabinet();
  const life = editor.display;
  const oldStock = life.stock;
  const original = life.pieces[first];
  const pos = editor.rotate(first,1);
  editor.commit(swap(pos,first,item(slotId(2,1072,1),1)));
  const saved = editor.record();
  const copy = editor.copyDestination(first);
  editor.load({ ...saved, 'copy-1':copy },{ 'copy-1':original.id });
  assert.notEqual(life.stock,oldStock);
  assert.equal(editor.itemById('copy-1').variant,original.variant);
  editor.load(saved);
  assert.equal(editor.itemById('copy-1'),null);
  const { index, variant } = findSalad(life.pieces,original.id);
  assert.equal(variant,original.variant);
  const matrix = life.readPose(index);
  close(matrix.elements[12],1.743);
  close(matrix.elements[13],1.021);
  close(matrix.elements[14],-.785);
  close(matrix.elements[0],Math.cos(original.yaw+Math.PI/12));
  let parts = 0;
  life.stock.forEachInstance(index,(mesh,slot)=>{
    const instance = new Matrix4();
    mesh.getMatrixAt(slot,instance);
    const local = new Vector3().setFromMatrixPosition(instance).applyMatrix4(matrix.clone().invert());
    assert.ok(local.length()<.105);
    parts++;
  });
  assert.equal(parts,11);
  const contact = new Matrix4();
  life.shadow(index).getMatrixAt(index,contact);
  close(contact.elements[13],1.0214);
  editor.load({});
  assert.deepEqual(editor.record(),{});
  assert.equal(Object.keys(roomViews()).length,303);
  display.dispose();
  fixture.dispose();
});

test('switching lenses after a move never revives a stale instance of a lid, bowl or filling', () => {
  const { editor, fixture, display } = cabinet();
  const life = editor.display;
  const camera = new PerspectiveCamera(62,1.8,.01,35);
  const origin = life.root.position;
  camera.position.copy(origin).add(new Vector3(-1.15,1.38,-1.55));
  camera.lookAt(origin.x-1.15,.875,origin.z+.34);
  function check(index) {
    let checked = 0;
    life.stock.forEachInstance(index,(source,slot) => {
      if (!source.geometry.userData.detailOffsets) return;
      const drawn = [];
      life.root.traverseVisible(mesh => {
        if (mesh.geometry !== source.geometry) return;
        for (let j=0; j<mesh.count; j++) if (mesh.userData.slots[j] === slot) {
          const m = new Matrix4();
          mesh.getMatrixAt(j,m);
          drawn.push(m);
        }
      });
      assert.equal(drawn.length,1);
      const actual = new Matrix4();
      source.getMatrixAt(slot,actual);
      assert.deepEqual(drawn[0].elements,actual.elements,life.pieces[index].id);
      checked++;
    });
    assert.ok(checked>=2);
  }
  const cup = item(slotId(1,192,0),1);
  const moved = moveOne(pieces,freeLanes(),cup,{slot:slotId(0,1152,0)});
  const next = swap(moved,first,second);
  for (const height of [5200,1630,420]) display.prepareView(camera,height);
  editor.commit(next);
  for (const height of [420,1630,5200]) {
    display.prepareView(camera,height);
    for (const i of [cup,first,second]) check(i);
  }
  editor.load({});
  for (const height of [5200,420,1630]) {
    display.prepareView(camera,height);
    for (const i of [cup,first,second]) check(i);
  }
  display.dispose();
  fixture.dispose();
});
