import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, MeshStandardMaterial, Ray, Vector3 } from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { createLayoutHistory } from '../src/features/visit/layoutHistory.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { bowlSize, stackHeight } from '../src/features/visit/room/saladBowls/dimensions.js';
import { findSalad } from '../src/features/visit/room/saladBowls/shelf.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { createSaladSection } from '../src/features/visit/room/takeAway/saladEditor.js';
import { fitsCell, freeEnvelope, packageSize, samplePieces as pieces, sampleSlots as slots }
  from '../src/features/visit/room/takeAway/saladSample.js';
import { encodePosition, initialPositions, moveOne, poseAt, readSample, sampleRecord, validPositions, withoutCopy }
  from '../src/features/visit/room/takeAway/saladMoves.js';
import { saladShelves as levels } from '../src/features/visit/room/takeAway/shelves.js';

const close = (a, b) => assert.ok(Math.abs(a-b)<1e-6, a + ' != ' + b);
const cell = name => slots.findIndex(s => s.id === 'ta-' + name);
const item = (name, layer = 0) => pieces.findIndex(p => p.slot === cell(name) && p.layer === layer);
const first = item('deck-1-1',1), second = item('deck-2-1',1), third = item('deck-3-1',1);
const swap = (positions, index, other, stack = false) =>
  moveOne(pieces, positions, index, { other, slot: positions[other].slot, stack });

test('the sample reserves the full footprint, tray recess and all six columns', () => {
  assert.ok(slots.every(freeEnvelope));
  assert.equal(new Set(slots.map(s => s.id)).size, slots.length);
  assert.equal(new Set(pieces.map(p => p.id)).size, pieces.length);
  assert.ok(validPositions(pieces, initialPositions()));
  for (const type of ['rampon', 'bianca']) {
    assert.deepEqual([...new Set(pieces.filter(p => p.type === type).map(p => p.variant))].sort(), [0,1,2]);
  }
  for (let col = 1; col <= 6; col++) {
    const seat = slots[cell('deck-' + col + '-1')];
    close(seat.u, .4 + .2*col);
    close(seat.depth, .148);
    assert.equal(seat.capacity, 2);
    close(seat.level.y + stackHeight(2), .6656);
  }
  close(slots[cell('avocado-1')].u, 1.786);
  const last = slots[cell('square-4')];
  for (const key of ['rear-1', 'rear-2']) {
    const seat = slots[cell(key)];
    close(seat.depth - bowlSize.diameter/2 - last.depth - last.d/2, .005);
    close(.967 - seat.depth - bowlSize.diameter/2, .014);
    for (const layer of [0,1]) assert.equal(pieces[item(key,layer)].type, 'bianca');
  }
  close(levels[1].clearance - stackHeight(3),.0364);
  close(levels[3].depth/2 - bowlSize.diameter/2,.0095);
  for (const p of pieces) {
    const size = packageSize(p), seat = slots[p.slot];
    const { y } = poseAt(p,p);
    close(y,seat.level.y+p.layer*(size.stackStep ?? 0));
    assert.ok(y+size.height < seat.level.y+seat.level.clearance);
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
    const index = item('middle-1',layer);
    const next = moveOne(pieces,original,index,{ slot:cell('middle-3') });
    assert.ok(validPositions(pieces,next));
    assert.equal(next[index].layer,0);
    const formerTop = item('middle-1',2);
    assert.equal(next[formerTop].layer,1);
    close(poseAt(pieces[formerTop],next[formerTop]).y, levels[1].y+.052);
    const onTop = swap(next,index,formerTop,true);
    assert.equal(onTop[index].layer,2);
    assert.equal(swap(onTop,first,index,true),null);
    assert.equal(swap(original,index,first,true),null);
  }
  assert.equal(swap(original,first,item('square-1')),null);
  assert.equal(swap(original,item('avocado-1'),first,true),null);
  assert.equal(swap(original,item('square-1'),item('avocado-1')),null);
  assert.equal(moveOne(pieces,original,first,{ slot:-1 }),null);
  assert.deepEqual(original,initialPositions());
});

test('all four corners must fit after a rotation, including during manual import', () => {
  for (const name of ['square-1','avocado-1','deck-2-1']) {
    const p = pieces[item(name)];
    for (let n=0; n<24; n++) {
      const location = { ...p, yaw:n*Math.PI/12 };
      const good = name.startsWith('deck') || n % (name.startsWith('square') ? 6 : 12) === 0;
      assert.equal(fitsCell(p,location),good);
      assert.equal(!!readSample({ [p.id]:encodePosition(location) }),good);
    }
  }
  for (const entry of [{ x:1,z:1 }, { slot:'ta-nope:2' }, { slot:'ta-middle-3:2' },
    { slot:'ta-square-1:1' }, { slot:'ta-deck-3-1:2' }, { slot:'ta-deck-1-1:3' },
    { slot:'ta-deck-1-1:1',yaw:NaN }]) {
    assert.equal(readSample({ [pieces[first].id]:entry }),null);
  }
  assert.equal(readSample({ 'takeaway-unknown':{slot:'ta-middle-3:1'} }),null);
  assert.equal(readSample({}, { 'copy-1':pieces[first].id }),null);
});

test('a rotated copy keeps the source recipe and removal settles its upper neighbour', () => {
  const id = 'copy-55', original = pieces[first];
  const { positions, pieces: all } = readSample({ [id]:{slot:'ta-middle-3:1',yaw:.57} },{[id]:original.id});
  assert.equal(all.at(-1).variant,original.variant);
  const next = moveOne(all,positions,second,{ other:all.length-1,slot:cell('middle-3'),stack:true });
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
  const display = createSaladSection(room.takeAway,proxy,m);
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

test('the open case lets the editor hit real shells, without seeing through steel or an earlier item', () => {
  const { editor, fixture, display, ray, proxy } = cabinet();
  const origin = [1.1,-1.25,1.57];
  const before = editor.record();
  for (let i=0; i<6; i++) {
    const name = 'deck-' + (i+1) + '-1';
    const u = .6 + .2*i;
    const r = ray(origin,[u,.148,.659]);
    const hit = editor.pick(r);
    assert.equal(hit.item.id,item(name,1));
    assert.ok((fixture.pick(r)?.distance ?? Infinity) > hit.distance);
    assert.equal(editor.pick(ray([u,1.51,.64],[u,.148,.64])),null);
    assert.equal(editor.destination(ray([u,1.51,.64],[u,.148,.64]),first,()=>false),null);
    assert.equal(editor.pick(ray([u,-.42,.589],[u,.148,.589])).item.id,item(name));
    // The square bounding box would catch these two empty corners.
    assert.equal(editor.pick(ray([u+.084,.064,.93],[u+.084,.064,.56])),null);
    assert.equal(editor.pick(ray([u+.092,.148,.93],[u+.092,.148,.56])).item.id,item(name,1));
  }
  const samples = [
    [[.675,-.3,.92],[.675,.588,.92],item('middle-1',2)],
    [[1.49,-.1,1.21],[1.49,.86,1.121],item('rear-1',1)],
    [[1.398,-.2,1.407],[1.398,.7845,1.366],item('top-2',1)],
    [[1.184,-.2,1.19],[1.184,.679,1.067],item('square-1')],
    [[.6,-.3,.633],[.6,.53,.633],first],
    [[.55,-.4,.63],[.55,.148,.63],null],
    [[.675,.574,1.51],[.675,.574,.934],null],
  ];
  for (const [from,to,expected] of samples) {
    assert.equal(editor.pick(ray(from,to))?.item.id ?? null,expected,JSON.stringify([from,to]));
  }
  const targetRay = ray(origin,[.8,.148,.659]);
  const target = editor.destination(targetRay,first,()=>false);
  assert.equal(target.action,'swap');
  assert.equal(editor.destination(targetRay,first,()=>true),null);
  editor.preview(first,target);
  assert.equal(editor.destination(targetRay,first,()=>false).other,second);
  assert.deepEqual(editor.record(),before);
  close(editor.display.readPose(first).elements[12],.8);
  editor.preview(first,null);
  close(editor.display.readPose(first).elements[12],.6);
  assert.equal(editor.destination(ray(origin,[1.075,.624,.798]),first,()=>false).action,'move');
  let wires = 0;
  proxy.traverse(node => { wires += node.userData.parts?.filter(tag=>tag==='emporter-paniers').length ?? 0; });
  assert.equal(wires,207);
  display.dispose();
  fixture.dispose();
});

test('the current pose, stock buffers, side print and contact shadow follow the same stable ID', () => {
  const { editor, fixture, display } = cabinet();
  const life = editor.display;
  const oldStock = life.stock;
  const original = life.pieces[first];
  const pos = editor.rotate(first,1);
  editor.commit(swap(pos,first,item('rear-2',1)));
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
  close(matrix.elements[12],1.685);
  close(matrix.elements[13],1.083);
  close(matrix.elements[14],-.860);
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
  close(contact.elements[13],1.0834);
  editor.load({});
  assert.deepEqual(editor.record(),{});
  assert.equal(Object.keys(roomViews()).length,299);
  display.dispose();
  fixture.dispose();
});
