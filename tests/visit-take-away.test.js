import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, Matrix4, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { containsFootprint, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { eyeHeight, flightHeight } from '../src/features/visit/mobile/motion.js';
import { landing, landingAim } from '../src/features/visit/mobile/landing.js';
import { roomSpaceFactory } from '../src/features/visit/mobile/obstacles.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { hotStock } from '../src/features/visit/room/takeAway/vitrines/roasts.js';
import { coldStock } from '../src/features/visit/room/takeAway/vitrines/stock.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { charcuterie, inTakeAway, sectionPose } from '../src/features/visit/room/takeAway/layout.js';
import { cellAt, packageSize, samplePieces } from '../src/features/visit/room/takeAway/saladSample.js';
import { bowlSize, stackHeight } from '../src/features/visit/room/saladBowls/dimensions.js';
import {
  caseProfile, formats, heatedShelves, panelJoints, saladShelves, sideBaskets, wireRadius,
} from '../src/features/visit/room/takeAway/shelves.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' ≠ ' + b);
const pitches = [.58, .6, .624];

function scene(pitch) {
  const room = roomPlan(pitch), root = new Group(), overhead = new Group();
  const { place, fixtures } = roomFixtures(root);
  // Use the real case profiles, equipment and overhead meshes. Only the
  // browser texture loader and the canvas text are absent from this fixture.
  const material = options => new MeshStandardMaterial(options);
  const shared = Object.fromEntries('frame satin tile pack wood cool led interior cream glass charcoal'
    .split(' ').map(key => [key, material()]));
  const labels = [];
  shared.letters = (_, text) => labels.push(text);
  const constrainFree = placeTakeAway({ material }, shared, place, overhead, room);
  const [, x, z, radius] = room.pillars.find(([id]) => id === 'gift-column');
  const [cx, cz] = room.stands.greens;
  place('gift-column', new Group(), { x, z }, 2 * radius, 2 * radius, room.ceiling, { radius, fixed: true });
  place('greens', new Group(), { x: cx, z: cz }, 3.7, 1.25, 1.23);
  place('choux-scale', new Group(), room.scale, .4, .41, 1.36);
  place('boissons', new Group(), { x: room.sushi.x - 2.24, z: room.sushi.z, yaw: -Math.PI / 2 },
    room.drinksWidth, 1.06, 1.59, { fixed: true });
  const wall = charcuterie(room);
  place('traiteur-retour', new Group(), wall, wall.w, wall.d, wall.height, { fixed: true });
  const editor = createFixtureEditor(root, fixtures, room.bounds, {});
  const space = roomSpaceFactory({ room, overhead }, editor, new Map(), () => [])();
  function at(u, depth, height = eyeHeight) {
    const p = inTakeAway(room.takeAway, u, depth);
    return new Vector3(p.x, height, p.z);
  }
  return { room, labels, editor, space, at, overhead, constrainFree };
}

test('the runs, plinths, shelves and cap meet on both 45° cuts', () => {
  for (const pitch of pitches) {
    const { takeAway: plan } = roomPlan(pitch);
    const { cases } = plan;
    function end(section, dir, depth) {
      const shift = dir > 0 ? section.b : section.a;
      return worldOffset(sectionPose(plan, section),
        dir * (section.span / 2 - shift * depth) - section.shift, section.offset - depth);
    }
    for (let i = 1; i < cases.length; i++) {
      const l = cases[i - 1], r = cases[i];
      near(r.turn - l.turn, Math.PI / 4);
      for (const d of [-caseProfile.bumper, 0, ...saladShelves.map(s => s.lip), caseProfile.fascia, caseProfile.rear]) {
        const a = end(l, 1, d), b = end(r, -1, d);
        near(a.x, b.x);
        near(a.z, b.z);
      }
    }
    near(cases[2].span, 6.1);
    near(cases[0].span, 1.8);
    near(cases.at(-1).span, 1.8);
  }
});

test('every glass clip, folded rail and light stays on its own side of the mitre', () => {
  const { room, editor } = scene(.6);
  const transform = new Matrix4(), point = new Vector3();
  for (const { id, a, b, span, offset, shift } of room.takeAway.cases) {
    const { node } = editor.entries.get(id);
    node.traverse(mesh => {
      if (!mesh.isInstancedMesh) return;
      const vertices = mesh.geometry.attributes.position;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, transform);
        for (let j = 0; j < vertices.count; j++) {
          point.fromBufferAttribute(vertices, j).applyMatrix4(transform);
          const depth = offset - point.z, u = point.x + span / 2 + shift;
          if (depth>caseProfile.rear+1e-6) assert.fail(id+' crosses the kitchen face');
          if (a) assert.ok(u + 1e-6 >= a * depth, id + ' left');
          if (b) assert.ok(u - 1e-6 <= span - b * depth, id + ' right');
        }
      }
    });
  }
  editor.dispose();
});

test('four ledges project by two bowls, then 70% and 90% of a small cup, under a full roof', () => {
  const [base, second, third, top] = saladShelves;
  assert.equal(saladShelves.length, 4);
  assert.ok(base.front > caseProfile.grille[1] && base.front > caseProfile.glass.back);
  assert.deepEqual(saladShelves.map(s => Math.round(s.depth * 1000)), [950,570,390,279]);
  assert.deepEqual(saladShelves.map(s => Math.round(s.clearance * 1000)), [152,194,176,160]);
  assert.deepEqual(saladShelves.map(s => sideBaskets(s).length), [4, 2, 2, 1]);
  near(base.depth / formats.large.pitch, 5);
  near(top.depth / bowlSize.diameter, 1.5);
  const cup = packageSize({ type:'taboule' });
  const target = [2*bowlSize.diameter, .7*cup.diameter, .9*cup.diameter, 0];
  const gap = base.clearance - stackHeight(2);
  assert.ok(Math.abs(gap/bowlSize.height-.7)<.01);
  assert.ok(base.clearance < stackHeight(3));
  assert.ok(second.clearance > stackHeight(3));
  assert.ok(third.clearance > stackHeight(2));
  for (const level of saladShelves) {
    assert.ok(Math.abs(level.exposed-target[level.index]) < .0002);
    assert.ok(level.front >= level.lip + .007 && level.back < level.liner && level.liner < caseProfile.rear);
    for (const b of sideBaskets(level)) {
      assert.ok(b.front - wireRadius >= level.front && b.end + wireRadius < level.liner);
      assert.ok(b.left - wireRadius > (b.end + wireRadius) * Math.tan(Math.PI / 8));
      assert.ok(b.right + wireRadius < level.left || b.left - wireRadius > level.right);
    }
  }
});

test('real package envelopes clear the grille, wires, return and neighbouring stock', () => {
  const checks = samplePieces.map(p => ({ ...cellAt(p,p.slot), p, size:packageSize(p) }));
  for (const level of saladShelves) {
    const shapes = sideBaskets(level).map(b => [b.left - wireRadius, b.right + wireRadius,
      b.front - wireRadius, b.end + wireRadius]);
    for (const { p, size, u, depth } of checks.filter(c => c.level === level)) {
      const x = u-size.width/2, right = x+size.width;
      const front = depth-size.depth/2, end = front+size.depth;
      assert.ok(p.layer*size.stackStep + size.height < level.clearance);
      assert.ok(front >= level.front && end <= level.back);
      assert.ok(x > end * Math.tan(Math.PI / 8));
      assert.ok(x >= level.left && right <= level.right);
      if (!p.layer) shapes.push([x, right, front, end]);
    }
    for (const [i,a] of shapes.entries()) for (const b of shapes.slice(i+1)) {
      assert.ok(Math.max(b[0]-a[1], a[0]-b[1], b[2]-a[3], a[2]-b[3])>.002);
    }
  }
  const pair = checks.filter(c => c.tier===2 && c.p.type==='bianca' && c.p.layer);
  assert.equal(pair.length,2);
  for (const { u, depth, size, level } of pair) {
    const front = checks.find(c => c.level === level && c.u === u && c.row === 0);
    assert.equal(front.p.type,'square');
    near(depth-size.depth/2-front.depth-front.size.depth/2,.010);
    assert.ok(stackHeight(2)+.050 < level.clearance);
  }
});

test('all 3D shelf surfaces, liners and overhead clearances agree with editable positions', () => {
  const { editor, at } = scene(.6);
  const { node } = editor.entries.get('traiteur');
  const panels = [];
  node.traverse(child => {
    if (child.geometry?.type === 'BufferGeometry' && !child.material.transparent) panels.push(child);
  });
  const ray = new Raycaster();
  function distance(pos, vec) {
    ray.set(pos, vec);
    const [hit] = ray.intersectObjects(panels, false);
    assert.ok(hit);
    return hit.distance;
  }
  const down = new Vector3(0,-1,0), back = new Vector3(0,0,1), up = new Vector3(0,1,0);
  for (const piece of samplePieces) {
    const { level, u, depth } = cellAt(piece,piece.slot);
    const { width, depth:d } = packageSize(piece);
    for (const x of [-1,1]) for (const z of [-1,1]) {
      near(distance(at(u+x*width/2,depth+z*d/2,level.y+.01),down),.01);
    }
  }
  for (const level of saladShelves) {
    const eye = at(1.25,.78,level.y+.05);
    near(distance(eye,back),level.liner-.78);
    assert.ok(Math.abs(distance(eye,up)+.05-level.clearance)<.001);
    near(distance(eye,down),.05);
  }
  // The rear two rows on the bottom are real metal, left free of stock.
  for (const d of [.675,.865]) near(distance(at(.8,d,.61),down),.055);
  editor.dispose();
});

function readStock(node,section,items) {
  const byPackage=new Map(), matrix=new Matrix4(), point=new Vector3();
  const {span,shift,offset,a,b}=section;
  node.traverse(mesh=>{
    const parts=mesh.userData.parts??[];
    for(const tag of ['emporter-gabarits','emporter-voisins']) assert.ok(!parts.includes(tag));
    parts.forEach((tag,i)=>{
      const m=tag.match(/^vitrine-(.+)-(\d+)-(\d+)$/);
      if (!m) return;
      const item=items[+m[2]], layer=+m[3];
      assert.equal(m[1],item.type);
      if (!byPackage.has(tag)) byPackage.set(tag,{item,layer,box:new Box3(),opaque:false,clear:false});
      const part=byPackage.get(tag);
      part[mesh.material.transparent?'clear':'opaque']=true;
      mesh.getMatrixAt(i,matrix);
      const vertices=mesh.geometry.attributes.position;
      for(let j=0;j<vertices.count;j++) {
        point.fromBufferAttribute(vertices,j).applyMatrix4(matrix);
        point.x+=span/2+shift;
        point.z=offset-point.z;
        // Includes all edges of the film, the writing and the distant cut.
        if (point.x<a*point.z-1e-6||point.x>span-b*point.z+1e-6)assert.fail(tag+' crossed mitre');
        part.box.expandByPoint(point);
      }
    });
  });
  assert.equal(byPackage.size,items.reduce((n,s)=>n+s.count,0));
  return [...byPackage.values()];
}

test('closed packs replace all seven gauges and leave every possible editor position and basket free', () => {
  const { editor, space, at, room } = scene(.60);
  const { node } = editor.entries.get('traiteur');
  const [base, second, , top] = saladShelves;
  const section=room.takeAway.cases[2];
  const pieces=readStock(node,section,coldStock(section));
  const neighbours=pieces.filter(({item})=>['chestnut','truffle'].includes(item.type));
  const front=neighbours.filter(p=>!p.layer&&p.box.min.z<.070).sort((a,b)=>a.box.min.x-b.box.min.x);
  assert.equal(front.length,7);
  for(const [i,{box:{min,max},clear,opaque}] of front.entries()) {
    assert.ok(clear&&opaque);
    near((min.x+max.x)/2,2.196+i*.13);
    near(max.x-min.x,.124);
    near(min.z,.062);
    near(max.z,.222);
    near(min.y,base.y);
    assert.ok(max.y>.620&&max.y<.621);
    assert.ok(min.x>base.frames[1][1]+wireRadius && max.x<panelJoints[2]);
    assert.ok(neighbours.some(other=>other.box.min.z>max.z&&Math.abs(other.box.min.x-min.x)<.002));
  }
  for (const {item:{tier},box:{min,max}} of pieces) {
    const s=saladShelves[tier];
    const blocks=[[s.left,s.right],...sideBaskets(s).map(f=>[f.left-wireRadius,f.right+wireRadius])];
    assert.ok(blocks.every(([l,r])=>min.x>r+.001||max.x<l-.001));
  }
  assert.ok(space.clear(at(2, .26, .90)));
  assert.ok(!space.clear(at(2, second.front, second.y)));
  assert.ok(!space.clear(at(2, top.front, top.y)));
  editor.dispose();
});

test('all fixed packets bear on a deck or lid, fit the mitres and clear the actual depth of the rails', ()=>{
  const {room,editor}=scene(.6);
  const probe=new Raycaster(), column=new Vector3(0,-1,0);
  const types=new Set();
  for(const s of room.takeAway.cases) {
    const {node,proxy}=editor.entries.get(s.id);
    const items=coldStock(s);
    const packs=readStock(node,s,items);
    const metal=proxy.children.filter(mesh=>mesh.material.customProgramCacheKey()==='takeaway-shelf');
    assert.equal(metal.length,1);
    for(const [i,p] of packs.entries()) {
      const {min,max}=p.box;
      const {tier,x,depth,type}=p.item;
      types.add(type);
      assert.ok(p.opaque,type);
      assert.equal(p.clear,!['gazpacho','courgette'].includes(type),type);
      const ledge=saladShelves[tier];
      assert.ok(min.z>=ledge.front-1e-6&&max.z<=ledge.back+1e-6,type);
      assert.ok(min.x>=0&&max.x<=s.span,type);
      // For the projecting neck of a bottle or tall carton the available
      // support is restricted to the deck in front of the very first rail.
      if(max.y>ledge.y+ledge.clearance) {
        assert.equal(tier,0);
        assert.ok(max.z<saladShelves[1].lip-caseProfile.nose-.002);
        assert.ok(max.y<saladShelves[2].y-caseProfile.priceRail);
      }
      if (p.layer) {
        const lower=packs.find(q=>q.item===p.item&&q.layer===p.layer-1);
        if(type==='pesto') {
          near(min.y,lower.box.min.y+bowlSize.stackStep);
          near(lower.box.max.y-lower.box.min.y,bowlSize.height);
        } else near(min.y,lower.box.max.y);
      } else {
        near(min.y,ledge.y);
        const origin=new Vector3(x-s.span/2-s.shift,ledge.y+.008,s.offset-depth).applyMatrix4(node.matrixWorld);
        probe.set(origin,column);
        const first=probe.intersectObjects(metal,false)[0];
        assert.ok(first);
        near(first.distance,.008);
      }
      for(const other of packs.slice(i+1)) {
        if(p.item===other.item||p.layer||other.layer||tier!==other.item.tier) continue;
        const {min:a,max:b}=other.box;
        assert.ok(Math.max(a.x-max.x,min.x-b.x,a.z-max.z,min.z-b.z)>.00045,
          s.id+' '+type+' / '+other.item.type);
      }
    }
  }
  for(const type of ['chestnut','cheese','canape','salmon','bio','escargot','beef','tree','noodles',
    'kiwi','pineapple','strawberry','crumble','coulis','prune','apple','mango','orange','soup',
    'courgette','gazpacho','pagnotto','panini','trancheRose','wrap','slaw','carpaccio','pesto','tall','orangeCup','mushroom','terrine'])assert.ok(types.has(type),type);
  editor.dispose();
});

test('tilted sets bear on the same edge at both distances and lean against supported acrylic',()=>{
  const {room,editor}=scene(.60);
  const section=room.takeAway.cases[2], records=coldStock(section);
  const {node}=editor.entries.get(section.id);
  const vertices=new Vector3(), frame=new Matrix4(), local=new Matrix4();
  const upright=new Map(records.filter(p=>p.tilt).map(p=>[p.index,{
    item:p,near:Infinity, far:Infinity, back:new Matrix4(), stand:[], type:p.type,
  }]));
  node.traverse(mesh=>{
    mesh.userData.parts?.forEach((name,i)=>{
      const index=Number(name.split('-').at(-1));
      mesh.getMatrixAt(i,frame);
      if(name.startsWith('emporter-appui-')) {
        upright.get(index).stand.push(frame.clone());
        return;
      }
      const m=name.match(/^vitrine-\w+-(\d+)-0$/);
      if(!m||!upright.has(+m[1]))return;
      const set=upright.get(+m[1]);
      set.back.copy(frame);
      const {attributes,index:indices,userData:{detailOffsets}}=mesh.geometry;
      for(let j=0;j<indices.count;j++){
        vertices.fromBufferAttribute(attributes.position,indices.getX(j)).applyMatrix4(frame);
        const k=j<detailOffsets[1]?'near':'far';
        set[k]=Math.min(set[k],vertices.y);
      }
    });
  });
  assert.equal(upright.size,12);
  for(const set of upright.values()){
    near(set.near,saladShelves[3].y);
    near(set.far,saladShelves[3].y);
    assert.equal(set.stand.length,3);
    const [plate,leg,foot]=set.stand;
    // Face of the acrylic touches the underside of the box.
    local.copy(set.back).invert().multiply(plate);
    for(const x of [-.5,.5])for(const z of [-.5,.5]){
      vertices.set(x,.5,z).applyMatrix4(local);
      near(vertices.y,0);
      assert.ok(Math.abs(vertices.x)<.043&&Math.abs(vertices.z)<.058);
    }
    near(new Vector3(0,-.5,0).applyMatrix4(foot).y,saladShelves[3].y);
    // Compare each Float32 transform to the shared seat separately.
    near(new Vector3(0,.5,0).applyMatrix4(foot).y,saladShelves[3].y+.002);
    near(new Vector3(0,-.5,0).applyMatrix4(leg).y,saladShelves[3].y+.002);
    vertices.set(0,.5,0).applyMatrix4(leg).applyMatrix4(local.copy(plate).invert());
    assert.ok(vertices.y>-.51&&vertices.y<.5&&Math.abs(vertices.z)<.5);
    const rear=records.find(p=>!p.tilt&&p.tier===3&&p.x===set.item.x);
    assert.ok(rear);
    const d=section.offset-foot.elements[14];
    assert.ok(d+.011<rear.depth-.076);
  }
  editor.dispose();
});

test('the cold glazing, light strips and grille reach both mitres without duplicate trim at 3050 mm',()=>{
  const {room,editor}=scene(.6);
  const point=new Vector3(),matrix=new Matrix4();
  for(const s of room.takeAway.cases){
    const {node}=editor.entries.get(s.id);
    const targets=[
      ['takeaway-clear',caseProfile.glass.front,caseProfile.glass.top],
      ...saladShelves.slice(1).map(l=>['takeaway-clear',l.lip-.002,l.y+.044]),
      ['takeaway-glass-rim',-.0785,.7155],
      ['takeaway-ticket-rail',-.035,.5552],
    ];
    const anchors=new Set();
    const posts=[];
    let grilles=0;
    node.traverse(mesh=>{
      if(!mesh.isInstancedMesh)return;
      const program=mesh.material.customProgramCacheKey();
      const p=mesh.geometry.attributes.position;
      const glass=targets.filter(t=>t[0]===program);
      for(let i=0;i<mesh.count;i++) {
        mesh.getMatrixAt(i,matrix);
        if(program==='takeaway-brushed'&&mesh.geometry.type==='ExtrudeGeometry')grilles++;
        if(program==='takeaway-brushed'&&mesh.geometry.type==='BoxGeometry'&&
           Math.abs(matrix.elements[13]-.635)<1e-6)posts.push(matrix.elements[12]+s.span/2+s.shift);
        if(!glass.length)continue;
        for(let k=0;k<p.count;k++) {
          point.fromBufferAttribute(p,k).applyMatrix4(matrix);
          const x=point.x+s.span/2+s.shift,d=s.offset-point.z;
          for(const target of glass) {
            const [,z,y]=target;
            if(Math.abs(y-point.y)>1e-6||Math.abs(d-z)>1e-6)continue;
            if(Math.abs(x-s.a*d)<1e-6)anchors.add('l'+z);
            if(Math.abs(x-s.span+s.b*d)<1e-6)anchors.add('r'+z);
          }
        }
      }
    });
    for(const [,z] of targets)for(const side of ['l','r'])assert.ok(anchors.has(side+z),s.id+side+z);
    assert.equal(grilles,Math.floor((s.span-(s.a+s.b)*caseProfile.grille[1])/.0135));
    assert.equal(posts.length,s.id==='traiteur'?5:1);
    if(s.id==='traiteur')panelJoints.forEach((u,i)=>near(posts[i],u));
  }
  editor.dispose();
});

test('the pot and the tilted lid occupy a single protected spot above Conveniences',()=>{
  const {room,editor,space}=scene(.6);
  const s=room.takeAway.cases.at(-1);
  const {node}=editor.entries.get(s.id);
  const top=s.hitBoxes.filter(b=>b.base===caseProfile.height);
  assert.equal(top.length,1);
  const [guard]=top;
  let count=0;
  const box=new Box3(), matrix=new Matrix4(),point=new Vector3();
  node.traverse(mesh=>{
    mesh.userData.parts?.forEach((key,index)=>{
      if(key!=='emporter-casserole')return;
      count++;
      mesh.getMatrixAt(index,matrix);
      const p=mesh.geometry.attributes.position;
      for(let j=0;j<p.count;j++)box.expandByPoint(point.fromBufferAttribute(p,j).applyMatrix4(matrix));
    });
  });
  assert.equal(count,2);
  near(box.min.y,caseProfile.height);
  assert.ok(box.max.y>1.96&&box.max.y<guard.height);
  assert.ok(box.min.x>guard.x-guard.w/2&&box.max.x<guard.x+guard.w/2);
  assert.ok(box.min.z>guard.z-guard.d/2&&box.max.z<guard.z+guard.d/2);
  assert.ok(s.offset-box.max.z>caseProfile.fascia&&s.offset-box.min.z<caseProfile.rear);
  const at=(z,y)=>new Vector3(guard.x,y,z).applyMatrix4(node.matrixWorld);
  assert.ok(!space.path(at(.7,1.83),at(-.65,1.83)));
  assert.ok(space.clear(at(guard.z,2.14)));
  assert.ok(!space.clear(at(s.offset-.24,.75)));
  const bounds=box.applyMatrix4(node.matrixWorld);
  for(const id of ['emporter-bac','emporter-preparation','emporter-presse-agrumes']) {
    assert.ok(!bounds.intersectsBox(new Box3().setFromObject(editor.entries.get(id).node)),id);
  }
  editor.dispose();
});

test('the lowered cabinet can be flown over while the tiled return stays solid past the juicer', () => {
  for (const pitch of pitches) {
    const { room, space, editor, at } = scene(pitch);
    const unit = id => room.takeAway.units.find(s => s.id === 'emporter-' + id);
    const cabinet = unit('armoire'), wall = unit('mur'), cart = unit('presse-agrumes');
    near(cabinet.height, 1.94);
    near(unit('vitrine-chaude').height, 1.93);
    near(wall.height, 2.46);
    near(wall.u + wall.w / 2 - cart.u - cart.w / 2, .40);
    assert.ok(space.path(at(1.4, 3.16, flightHeight), at(-1.27, 3.16, flightHeight)));
    assert.ok(!space.path(at(1.4, 3.16, 1.98), at(-1.27, 3.16, 1.98)));
    assert.ok(!space.clear(at(cabinet.u, cabinet.depth, cabinet.height)));
    assert.ok(!space.clear(at(7.81, wall.depth, 2.23)));
    assert.ok(space.clear(at(7.81, wall.depth, 2.60)));
    assert.ok(space.clear(at(8.15, wall.depth)));
    const edge = at(7.81, wall.depth);
    assert.ok(!editor.pathOpen(edge.x, edge.z));
    for (const spec of [cabinet, wall]) {
      const box = new Box3().setFromObject(editor.entries.get(spec.id).node, true);
      assert.ok(Math.abs(box.max.y - spec.height) < .00001);
    }
    editor.dispose();
  }
});

test('heated shelves and their stops tilt together towards the customer', () => {
  const { editor } = scene(.6);
  const { node } = editor.entries.get('emporter-vitrine-chaude');
  const plates = [];
  const matrix = new Matrix4();
  node.traverse(mesh => {
    if (!mesh.userData.parts) return;
    for (let i = 0; i < mesh.count; i++) {
      if (!/^emporter-vitrine-chaude-\d+$/.test(mesh.userData.parts[i])) continue;
      mesh.getMatrixAt(i, matrix);
      const front = new Vector3(0, .5, .5).applyMatrix4(matrix);
      const back = new Vector3(0, .5, -.5).applyMatrix4(matrix);
      assert.ok(front.y < back.y);
      const slope = Math.atan2(back.y - front.y, front.z - back.z);
      assert.ok(Math.abs(slope - heatedShelves.slope) < 1e-6);
      assert.ok(front.z-back.z>.59);
      near(matrix.elements[0],(.5*(1.535-.081)));
      plates.push({y:front.y,x:matrix.elements[12]});
    }
  });
  assert.equal(plates.length,10);
  assert.ok(heatedShelves.slope > 0 && heatedShelves.slope < .12);
  for(const [i,y] of heatedShelves.frontHeights.entries()){
    const pair=plates.slice(2*i,2*i+2);
    for (const p of pair)near(p.y,y);
    near(pair[0].x,-pair[1].x);
    near(pair[1].x-pair[0].x,.730);
  }
  editor.dispose();
});

test('heated trays stand on both halves of five inclined decks and clear glass, stops, rails and heaters',()=>{
  const {room,editor}=scene(.6);
  const id='emporter-vitrine-chaude', unit=room.takeAway.units.find(s=>s.id===id);
  const {node}=editor.entries.get(id);
  const items=hotStock();
  assert.equal(items.length,46);
  assert.deepEqual(heatedShelves.frontHeights,[.28,.58,.91,1.25,1.585]);
  near(heatedShelves.slope,Math.PI/40);
  const boxes=items.map(()=>new Box3());
  const feature=items.map(()=>new Set());
  const matrix=new Matrix4(),shelf=new Matrix4(),point=new Vector3();
  const elements=[],brackets=[],glass=[],feet=[],lights=[],sign=[];
  node.traverse(mesh=>{
    mesh.userData.parts?.forEach((part,i)=>{
      mesh.getMatrixAt(i,matrix);
      const center=new Vector3().setFromMatrixPosition(matrix);
      if(part==='emporter-resistance-haute')elements.push(center);
      if(part==='emporter-grille-lampe')brackets.push(center);
      if(part==='emporter-verre-chaud'&&mesh.material.customProgramCacheKey()==='emporter-chaud-vitre')glass.push(center);
      if(part==='emporter-pieds-chauds'&&center.y<.027)feet.push(center);
      if(part==='emporter-eclairage-sous-tablette')lights.push(center);
      if(part==='emporter-saucisse')sign.push(center);
      const m=part.match(/^vitrine-([a-z]+)-(\d+)-0$/);
      if(!m)return;
      const index=+m[2], item=items[index];
      assert.equal(item.type,m[1]);
      const h=heatedShelves.frontHeights[item.tier];
      const {position:p,finishCode:k}=mesh.geometry.attributes;
      shelf.makeRotationX(heatedShelves.slope).setPosition(0,h,unit.d/2-.04).invert();
      matrix.premultiply(shelf);
      const foot=new Box3();
      for(let j=0;j<p.count;j++){
        point.fromBufferAttribute(p,j).applyMatrix4(matrix);
        point.z=-point.z;
        boxes[index].expandByPoint(point);
        if(k.getX(j)>=8)feature[index].add('food');
        if(k.getX(j)<0)feature[index].add('cover');
        if(Math.abs(point.y)<1e-6)foot.expandByPoint(point);
      }
      if(!mesh.material.transparent){
        // The front and rear corners and both long sides touch the
        // inclined support. A level tray would rest on just one edge.
        assert.ok(foot.max.x-foot.min.x>.155);
        assert.ok(foot.max.z-foot.min.z>.146);
      }
    });
  });
  assert.equal(elements.length,4);
  assert.ok(elements.every(p=>p.y>1.84&&p.z>0));
  assert.equal(lights.length,4);
  assert.ok(brackets.length>400);
  assert.equal(glass.length,3);
  assert.ok(glass.some(p=>Math.abs(p.y-1.925)<1e-6));
  for(const side of [-1,1])assert.ok(glass.some(p=>p.x*side>.743));
  assert.ok(feet.length>=4);
  assert.ok(sign.length&&sign.every(p=>p.x>.48&&p.y>1.25&&p.y<1.39));
  for (const [i,{min,max}] of boxes.entries()){
    assert.ok(feature[i].has('cover')&&feature[i].has('food'));
    const tier=items[i].tier;
    near(min.y,0);
    assert.ok(min.x>-.70&&max.x<.70&&(min.x>.002||max.x<-.002));
    assert.ok(min.z>.010&&max.z<unit.d-.101);
    const y=heatedShelves.frontHeights[tier];
    if(tier===4){
      assert.ok(y+max.y*Math.cos(heatedShelves.slope)+max.z*Math.sin(heatedShelves.slope)<1.814);
    } else {
      const gap=(heatedShelves.frontHeights[tier+1]-y)*Math.cos(heatedShelves.slope);
      assert.ok(max.y<gap-(tier===3?.093:.05));
    }
    for(let j=i+1;j<items.length;j++)if(tier===items[j].tier)assert.ok(!boxes[i].intersectsBox(boxes[j]));
  }
  for(const type of ['entier','demi','cuisse','steak','moutarde']){
    assert.deepEqual(new Set(items.filter(p=>p.type===type).map(p=>p.variant)),new Set([0,1,2]));
  }
  for(let i=0;i<5;i++)for(const sign of [-1,1]) {
    const group=items.filter(p=>p.tier===i&&p.x*sign>0);
    assert.ok(group.length>=3&&group.some(p=>p.depth>.32));
  }
  editor.dispose();
});

test('Poulet sits on the cold oak rail on the hot end, with its own camera stop',()=>{
  const {room,editor,space}=scene(.60);
  const section=room.takeAway.cases[0];
  const {node}=editor.entries.get(section.id);
  const box=new Box3(),matrix=new Matrix4(),v=new Vector3();
  const guard=section.hitBoxes.find(b=>b.base===caseProfile.height);
  node.traverse(mesh=>{
    mesh.userData.parts?.forEach((key,index)=>{
      if(key!=='emporter-carte-poulet')return;
      mesh.getMatrixAt(index,matrix);
      const p=mesh.geometry.attributes.position;
      for(let j=0;j<p.count;j++)box.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(matrix));
    });
  });
  near(box.min.y,caseProfile.height);
  assert.ok(box.max.y>1.89&&box.max.y<guard.height);
  assert.ok(box.min.x>guard.x-guard.w/2&&box.max.x<guard.x+guard.w/2);
  assert.ok(box.min.z>guard.z-guard.d/2&&box.max.z<guard.z+guard.d/2);
  assert.ok(section.offset-box.max.z>caseProfile.fascia&&section.offset-box.min.z<caseProfile.rear);
  const at=(z,y)=>new Vector3(guard.x,y,z).applyMatrix4(node.matrixWorld);
  assert.ok(!space.path(at(.68,1.76),at(-.56,1.76)));
  assert.ok(space.clear(at(guard.z,2.11)));
  const hot=new Box3().setFromObject(editor.entries.get('emporter-vitrine-chaude').node);
  assert.ok(!box.applyMatrix4(node.matrixWorld).intersectsBox(hot));
  editor.dispose();
});

test('walk both ways past the column, bevels and bin with the actual desktop and touch obstacles', () => {
  for (const pitch of pitches) {
    const { room, editor, space, at, labels } = scene(pitch);
    const applied=[];
    for (const s of room.takeAway.cases)editor.entries.get(s.id).node.traverse(m=>{
      if(m.geometry?.userData.sign)applied.push(m.geometry.userData.sign);
    });
    assert.deepEqual(labels,[]);
    assert.deepEqual(applied, ['Plats cuisinés', 'Plats cuisinés', 'Desserts', 'Conveniences']);
    const { proxy } = editor.entries.get('traiteur');
    assert.ok(proxy.children.some(mesh => mesh.userData.parts?.includes('salades') && mesh.geometry.type === 'ExtrudeGeometry'));
    const path = [[-1.79, 2.81], [-1.59, .30], [-.74, -.54], [.37, -.78], [6.10, -.78],
      [7.39, .46], [7.42, 2.96], [6.2, 2.96], [5.13, 2.917], [4.15, 2.55], [1.12, 2.47]];
    let p = at(...path[0]);
    for (const step of [...path.slice(1), ...path.slice(0, -1).reverse()]) {
      const dest = at(...step);
      const samples = Math.ceil(p.distanceTo(dest) / .025);
      for (let i = 0; i <= samples; i++) {
        const q = p.clone().lerp(dest, i / samples);
        assert.ok(editor.pathOpen(q.x, q.z), 'blocked on foot ' + q.toArray());
        assert.ok(space.clear(q, true), 'blocked on touch ' + q.toArray());
      }
      space.move(p, dest.clone().sub(p), true);
      near(p.distanceTo(dest), 0);
    }
    for (const [u, depth] of [[-.36,.36],[6.46,.36],[1,-.14],[5.5,2.35],[6.45,2.37],[3.8,3.7],
      [2,1.54],[.4,2.98],[.45,2.2],[7.1,3.81],[1.33,4.12],[.94 * pitch,-2.52 * pitch]]) {
      const q = at(u, depth);
      assert.equal(editor.pathOpen(q.x, q.z), false);
      assert.equal(space.clear(q, true), false);
    }
    const obstacles = editor.footprints();
    const walls = obstacles.filter(s => ['traiteur-retour', 'boissons', 'greens', 'choux-scale', 'gift-column'].includes(s.id));
    for (const part of obstacles.filter(s => !walls.includes(s))) {
      assert.ok(containsFootprint(room.bounds, part));
      for (const wall of walls) assert.ok(!overlapsFootprint(part, wall), part.id + '/' + wall.id);
    }
    assert.ok(containsFootprint(room.bounds, charcuterie(room)));
    for (const [id, { start }] of Object.entries(roomViews(room))) {
      assert.ok(editor.pathOpen(start.x, start.z), id);
      assert.ok(space.clear(new Vector3(start.x, eyeHeight, start.z), true), id);
    }
    editor.dispose();
  }
});

test('fly over a low counter, land in the aisle and stop below the hood, filters and ducts', () => {
  for (const pitch of pitches) {
    const { at, space, room, editor, overhead } = scene(pitch);
    const { hood, units, end: returnEnd } = room.takeAway;
    const oven = units.find(m => m.id === 'emporter-four');
    const bin = units.find(m => m.id === 'emporter-bac');
    const grill = units.find(m => m.id === 'emporter-rotissoire');
    assert.ok(hood.front > Math.max(returnEnd + .015, bin.depth + bin.d / 2));
    assert.ok(Math.abs(hood.u0 - oven.u) < oven.w / 2);
    assert.ok(hood.u0 > grill.u + grill.w / 2);
    const aisle = at(5.76, 2.94);
    assert.ok(space.clear(aisle, true));
    assert.ok(!space.path(aisle, at(5.76, 2.94, 2.63)));
    assert.ok(space.path(at(5.55, 2.54, 1.6), at(5.55, 2.54, 3.08)));
    assert.ok(space.clear(at(3.83, 3.25, 2.97)));
    assert.ok(!space.clear(at(grill.u - .052, grill.depth, 2.97)));
    assert.equal(hood.filterCenters.length, 3);
    const centers = [];
    overhead.traverse(mesh => {
      if (!mesh.userData.parts) return;
      for (let i = 0; i < mesh.count; i++) {
        if (mesh.userData.parts[i] !== 'emporter-filtre') continue;
        const matrix = new Matrix4();
        mesh.getMatrixAt(i, matrix);
        if (matrix.elements[5] > .16 && matrix.elements[0] > .08) {
          centers.push(matrix.elements[12]);
          assert.ok(Math.abs(matrix.elements[14] + hood.filterDepth) < 1e-6);
        }
      }
    });
    assert.equal(centers.length, 3);
    centers.forEach((u, i) => {
      assert.ok(Math.abs(u - hood.filterCenters[i]) < 1e-6);
      assert.ok(!space.clear(at(u, hood.filterDepth, 2.10)));
    });
    for (const u of hood.risers) assert.ok(!space.clear(at(u, hood.riserDepth, 2.97)));
    assert.ok(!space.path(at(2, -.65, .62), at(2, .50, .62)));
    assert.ok(!space.path(at(5, 2.7), at(5, 3.98)));
    const from = at(2.4, .72, flightHeight);
    const aim = landingAim(space, from, at(2.4, .72, 1.5));
    const steps = landing(space, from, aim, room.ceiling, (x, z) => editor.pathOpen(x, z));
    assert.ok(steps && steps.length > 1);
    for (let i = 1; i < steps.length; i++) assert.ok(space.path(steps[i - 1], steps[i]));
    const end = steps.at(-1);
    near(end.y, eyeHeight);
    assert.ok(space.clear(end, true) && editor.pathOpen(end.x, end.z));
    editor.dispose();
  }
});

test('module heights include countertop appliances without lifting their work surface', () => {
  const { editor, room } = scene(.60);
  for (const { id, height } of room.takeAway.units) {
    const { node } = editor.entries.get(id);
    // A rotated cylinder's bounding box can extend past the wire itself.
    const box = new Box3(), point = new Vector3(), matrix = node.matrix.clone();
    node.traverse(mesh => {
      if (!mesh.isInstancedMesh) return;
      const positions = mesh.geometry.attributes.position;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        matrix.premultiply(mesh.matrixWorld);
        for (let j = 0; j < positions.count; j++) {
          box.expandByPoint(point.fromBufferAttribute(positions, j).applyMatrix4(matrix));
        }
      }
    });
    assert.ok(!box.isEmpty() && box.max.y <= height + 1e-5, id);
    if (id !== 'emporter-extincteur') assert.ok(Math.abs(box.min.y) < 1e-5, id);
  }
  const top = room.takeAway.top;
  const bench = editor.entries.get('emporter-preparation');
  near(bench.hitBoxes[0].height, top);
  const mixer = bench.hitBoxes.find(b => b.base === top && b.w === .34);
  near(mixer.height, top + .46);
  editor.dispose();
});

test('free camera travel stops before a shelf, but selecting another named view remains direct', () => {
  const { at, editor, constrainFree } = scene(.6);
  const camera = new PerspectiveCamera(), orbit = { target: at(1.35, .4, .79) };
  camera.position.copy(at(1.35, -1.1, .79));
  constrainFree(camera, orbit, false);
  camera.position.copy(at(1.35, .64, .79));
  const lens = orbit.target.clone().sub(camera.position);
  constrainFree(camera, orbit, true);
  assert.ok(camera.position.z < at(1.35, 0).z);
  near(orbit.target.clone().sub(camera.position).distanceTo(lens), 0);
  const stop = camera.position.clone();
  camera.position.z -= .35;
  constrainFree(camera, orbit, true);
  near(camera.position.z, stop.z - .35);
  const kitchen = at(5.76, 2.94);
  camera.position.copy(kitchen);
  constrainFree(camera, orbit, false);
  near(camera.position.distanceTo(kitchen), 0);
  camera.position.y = 4;
  constrainFree(camera, orbit, true);
  assert.ok(camera.position.y > 2 && camera.position.y < 2.28);
  const overview = at(5.76, 2.94, 60);
  camera.position.copy(overview);
  constrainFree(camera, orbit, false);
  camera.position.y += 3;
  constrainFree(camera, orbit, true);
  near(camera.position.y, 63);
  editor.dispose();
});

test('both aisle views can be walked straight ahead through the pinch point without steering', () => {
  for (const pitch of pitches) {
    const { room, editor, space } = scene(pitch);
    const views = roomViews(room);
    for (const key of ['entreeAtelier', 'sortieAtelier']) {
      const { start, target } = views[key];
      const from = new Vector3(start.x, eyeHeight, start.z);
      const to = new Vector3(target[0], eyeHeight, target[2]);
      const direction = new Vector3(-Math.sin(start.yaw), 0, -Math.cos(start.yaw));
      const delta = direction.multiplyScalar(from.distanceTo(to));
      const mobile = space.move(from.clone(), delta, true);
      near(mobile.distanceTo(to), 0);
      const steps = Math.ceil(delta.length() / .02);
      for (let i = 0; i <= steps; i++) {
        const sample = from.clone().lerp(to, i / steps);
        assert.ok(editor.pathOpen(sample.x, sample.z), key + ' ' + sample.toArray());
      }
      const side = room.takeAway.origin.x;
      assert.ok(Math.min(start.x, to.x) < side - room.takeAway.right);
      assert.ok(Math.max(start.x, to.x) > side - 4.0);
    }
    editor.dispose();
  }
});
