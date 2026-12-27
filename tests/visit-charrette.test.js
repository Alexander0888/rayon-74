import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createSubject } from '../src/features/visit/focus/subject.js';
import { createTargetPicker, visibleObstruction } from '../src/features/visit/focus/targets.js';
import { decemberFocusObjects } from '../src/features/visit/room/focusObjects.js';
import { wheels } from '../src/features/visit/room/exotics/assembly.js';
import { exoticCart } from '../src/features/visit/room/exotics/display.js';
import { bowls, deck, floorY } from '../src/features/visit/room/exotics/layout.js';
import { piles } from '../src/features/visit/room/exotics/piles.js';
import { wheelAngle } from '../src/features/visit/room/exotics/inspection.js';
import { impactSamples } from '../src/features/visit/room/exotics/sound.js';

function setup() {
  const names = ['oak','pine','wire','steel','iron','brass','dark','plain','net','produce','mesh','film','sachet','ink'];
  const materials = Object.fromEntries(names.map(name => [name, new THREE.MeshStandardMaterial()]));
  const source = exoticCart(materials, {});
  const world = new THREE.Scene();
  source.name = 'charrette';
  world.add(source);
  const camera = new THREE.PerspectiveCamera(41.6, 2, .023, 68);
  camera.position.set(.11, 1.672, 2.86);
  camera.lookAt(.266, .734, .035);
  camera.updateMatrixWorld();
  world.updateMatrixWorld();
  const targets = decemberFocusObjects(world);
  assert.equal(targets.length, 1, 'cart without Golden');
  const pick = createTargetPicker(targets, (item, ray, distance) =>
    visibleObstruction(world, item.source, ray, distance, camera));
  const at = (x, y, z = 2, dx = 0) => pick(new THREE.Ray(
    source.localToWorld(new THREE.Vector3(x,y,z)),
    new THREE.Vector3(dx,0,-Math.sign(z)).transformDirection(source.matrixWorld)));
  const target = at(.498, .398);
  return { source, world, camera, at, target, materials };
}

const near = (a,b,eps = 2e-6) => assert.ok(Math.abs(a-b) < eps, a + ' ≠ ' + b);
const matrixOf = ({ mesh, index }) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(index, matrix);
  return matrix;
};
function snapshot(model) {
  const batches = new Map();
  model.traverse(mesh => {
    if (mesh.isInstancedMesh) batches.set(mesh, mesh.instanceMatrix.array.slice());
  });
  return batches;
}

test('real rim, hub and spoke triangles on all four wheels survive a turn, with gaps and exact occlusion', () => {
  const { at, source, world } = setup();
  for (const turn of [0, .67, -Math.PI]) {
    source.rotation.y = turn;
    source.position.set(2*turn, 0, -turn);
    world.updateMatrixWorld();
    for (const { id, x, y, z } of wheels) {
      const sign = Math.sign(z);
      const hit = at(x,y,2*sign);
      assert.equal(hit?.wheel, id);
      assert.equal(at(x,y+.22,2*sign), hit, 'spoke');
      assert.equal(at(x,y-.389,2*sign), hit, 'rim');
      assert.equal(at(x+.07,y+.24,2*sign), null, 'gap');
      assert.equal(at(x+.18,y-.11,2*sign), null, 'gap');
    }
    assert.equal(at(.22,.15,.6,.27)?.wheel, 'wheel/rear-right', 'rear spoke visible through front opening');
    for (const [x,y] of [[0,.864],[.6,.88],[.1,1.3],[.26,.41],[.2,.019],[.96,.334]]) assert.equal(at(x,y), null);
    const obstruction = new THREE.Mesh(new THREE.BoxGeometry(.08,.08,.04), new THREE.MeshBasicMaterial());
    obstruction.position.copy(source.localToWorld(new THREE.Vector3(.498,.398,.77)));
    world.add(obstruction);
    world.updateMatrixWorld();
    assert.equal(at(.498,.398), null);
    obstruction.visible = false;
    assert.equal(at(.498,.398)?.wheel, 'wheel/front-right');
    obstruction.removeFromParent();
  }
  const copy = source.clone();
  copy.name = 'copy-1';
  world.add(copy);
  assert.equal(decemberFocusObjects(world).length, 1);
  source.visible = false;
  assert.equal(at(.498,.398), null);
});

test('cart map includes every fitting, both LODs, 19 supported baskets, 723 exact poses and separate edge packs', () => {
  const { source, target, materials } = setup();
  const asset = target.createSubject({ source });
  const { nodes } = asset.assembly;
  const ids = [...nodes.keys()];
  for (const [pattern, expected] of [[/^wheel\/[^/]+$/,4],[/\/spoke\//,56],[/^deck\//,7],[/^axle\//,2],
    [/^spring\/[^/]+$/,2],[/^cross\/[^/]+$/,3],[/^side\//,4],[/^corner\//,4],[/^crate\//,2],
    [/^bowl\/[^/]+$/,19],[/\/wire$/,19],[/\/stand$/,9],[/\/price$/,20],[/\/fruit\/\d+$/,723],
    [/^edge\/lemongrass\/\d+$/,5],[/^edge\/tamarind\//,4]]) {
    assert.equal(ids.filter(id => pattern.test(id)).length, expected, String(pattern));
  }
  assert.deepEqual(nodes.get('bowl/mangosteen').support, ['crate/left','crate/right']);
  assert.deepEqual(nodes.get('plate').support, ['side/front']);
  for (const node of nodes.values()) {
    assert.ok(node.instances.length && node.label && node.anchor.every(Number.isFinite), node.id);
    for (const support of node.support) assert.ok(nodes.has(support), support);
    for (const slot of node.instances) {
      const owner = slot.mesh.userData.parts[slot.index];
      assert.ok(owner === node.id || owner.startsWith(node.id + '/'), node.id + ' / ' + owner);
    }
  }
  asset.model.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    assert.equal(mesh.count, mesh.userData.parts.length);
    for (const owner of mesh.userData.parts) assert.ok(nodes.has(owner));
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
  });
  for (const { type, x, y, z, raised } of bowls) {
    const id = 'bowl/' + type;
    assert.ok(nodes.get(id).support.length);
    assert.equal(nodes.has(id + '/stand'), raised);
    const holder = nodes.get(id + '/price').instances;
    assert.equal(holder.filter(slot => slot.mesh.material === materials.ink).length, 1);
    for (const [i, [dx,dy,dz,a,b,c,d,scale]] of piles[type].entries()) {
      const piece = nodes.get(id + '/fruit/' + i);
      assert.equal(piece.parent, id);
      const skins = piece.instances.filter(slot => slot.mesh.material === materials.produce);
      assert.equal(skins.length, 2);
      const expected = new THREE.Matrix4().compose(new THREE.Vector3(x+dx/1e4,y-deck+dy/1e4,z+dz/1e4),
        new THREE.Quaternion(a,b,c,d).normalize(), new THREE.Vector3().setScalar(scale/1000));
      for (const entry of skins) matrixOf(entry).elements.forEach((v,j) => near(v, expected.elements[j], 1e-7));
      if (['kiwano','yellow','cherimoya','formosa','guava','starfruit'].includes(type)) {
        assert.equal(nodes.get(piece.id + '/pack').parent, piece.id);
      }
    }
  }
  asset.dispose();
});

test('one wheel, a plank and a whole loaded kiwano basket can each move and restore bit for bit', () => {
  const { source, target } = setup();
  const original = snapshot(source);
  const asset = target.createSubject({ source });
  const { nodes, spin, pose } = asset.assembly;
  const rest = snapshot(asset.model);
  function unchanged(batches) {
    for (const [mesh, array] of batches) assert.deepEqual(mesh.instanceMatrix.array, array);
  }
  function independent(id) {
    let changed = 0;
    for (const [mesh, before] of rest) {
      const after = mesh.instanceMatrix.array;
      mesh.userData.parts.forEach((owner, i) => {
        const modified = !after.subarray(16*i, 16*i+16).every((value, j) => value === before[16*i+j]);
        assert.equal(modified, owner === id || owner.startsWith(id + '/'), owner);
        if (modified) changed++;
      });
    }
    assert.equal(changed, nodes.get(id).instances.length);
    unchanged(original);
    pose(id);
    unchanged(rest);
  }
  for (const { id, x, y, z } of wheels) {
    const centre = new THREE.Vector3(x,y-deck,z);
    const ring = nodes.get(id + '/rim').instances.find(({mesh}) => mesh.geometry.type === 'LatheGeometry');
    const hub = nodes.get(id + '/hub').instances[0];
    for (let j = 0; j <= 28; j++) {
      spin(id, j * Math.PI / 14);
      for (const slot of [ring, hub]) near(new THREE.Vector3().setFromMatrixPosition(matrixOf(slot)).distanceTo(centre),0);
    }
    spin(id, .62);
    independent(id);
  }
  for (const id of ['deck/4', 'bowl/kiwano', 'plate', 'bowl/yellow/fruit/2']) {
    const delta = new THREE.Matrix4().makeTranslation(.04, .081, -.056);
    pose(id, delta);
    for (const slot of nodes.get(id).instances) {
      const m = new THREE.Matrix4().fromArray(slot.rest, slot.index * 16).premultiply(delta);
      matrixOf(slot).elements.forEach((v,i) => near(v, m.elements[i]));
    }
    independent(id);
  }
  asset.dispose();
});

test('contact, projection, the assembled silhouette and the wheel runout remain correct at both ends', () => {
  const { source, target, camera } = setup();
  const originalPose = source.matrixWorld.clone(), shelf = camera.projectionMatrix.clone();
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(3,2));
  pad.userData.floorContact = true;
  source.add(pad);
  const subject = createSubject(target,camera,new AbortController().signal);
  const { model, pivot, view, assembly } = subject;
  assert.equal(model.children.length,1);
  function position(progress, options = {}) {
    subject.place({ width: 1200, height: 600, inset: { left:0, bottom:0 }, orientation: subject.hero, dt: 0,
      zoom: 1, bob: 0, settings: target.profile.settings, phase: 'opening', reduced: false, progress, ...options });
    pivot.updateMatrixWorld(true);
    view.updateMatrixWorld();
  }
  const tile = new THREE.Vector3();
  const minY = slot => {
    const matrix = matrixOf(slot).premultiply(slot.mesh.matrixWorld);
    const points = slot.mesh.geometry.attributes.position;
    let lowest = Infinity;
    for (let i=0; i<points.count; i++) lowest = Math.min(lowest, tile.fromBufferAttribute(points,i).applyMatrix4(matrix).y);
    return lowest;
  };
  for (const t of [0,.023,.061,.106,.112,.17,.45,.78,1,.88,.41,.119,.092,.045,.001,0]) {
    position(t);
    if (t === 0) {
      model.matrixWorld.elements.forEach((v,i) => near(v,originalPose.elements[i],1e-11));
      view.projectionMatrix.elements.forEach((v,i) => near(v,shelf.elements[i],1e-11));
    }
    if (t <= .17) for (const {id} of wheels) {
      const tyre = assembly.nodes.get(id + '/rim').instances[0];
      if (t <= .112) near(minY(tyre),floorY);
      else assert.ok(minY(tyre) > floorY);
    }
  }
  for (const [width,height,top,bottom,left] of [[1374,686,0,0,0],[366,295,0,0,0],[320,275,0,0,0],
    [390,844,66,68,0],[844,390,63,62,0],[1024,640,0,0,263],[390,844,64,290,0]]) {
    for (let i=0; i<14; i++) {
      const orientation = i ? new THREE.Quaternion().setFromEuler(
        new THREE.Euler(1.57*Math.sin(i*1.31),i*Math.PI/5,0)) : subject.hero;
      position(1,{width,height,top,bottom,inset:{left,bottom:0},orientation,bob:i%2 ? .012 : -.012});
      const m = new THREE.Matrix4(), bounds = new THREE.Box3();
      model.traverseVisible(mesh => {
        if (!mesh.isInstancedMesh) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const {min,max} = mesh.geometry.boundingBox;
        for (let j=0;j<mesh.count;j++) {
          mesh.getMatrixAt(j,m);
          m.premultiply(mesh.matrixWorld);
          for (const x of [min.x,max.x]) for(const y of [min.y,max.y]) for(const z of [min.z,max.z]) {
            bounds.expandByPoint(tile.set(x,y,z).applyMatrix4(m).project(view));
          }
        }
      });
      assert.ok(bounds.min.x > -1 + 2*left/width && bounds.max.x < 1 &&
        bounds.min.y > -1 + 2*bottom/height && bounds.max.y < 1 - 2*top/height,
      JSON.stringify({width,height,i,bounds}));
    }
  }
  subject.dispose();
  assert.ok(source.matrixWorld.equals(originalPose));
  assert.ok(camera.projectionMatrix.equals(shelf));
  assert.ok(pad.parent === source && pad.visible);
});

test('spokes coast to rest and both short impact envelopes decay without discontinuities', () => {
  for (let i=0; i<=15; i++) assert.equal(wheelAngle(i/100),0);
  assert.ok(wheelAngle(.48)>0 && wheelAngle(1) < wheelAngle(1.6));
  assert.equal(wheelAngle(2), wheelAngle(20));
  for (let i=0; i<200; i++) assert.ok(wheelAngle(i/100) <= wheelAngle((i+1)/100));
  for (const landing of [true,false]) for (const rate of [44100,48000]) {
    const sound = impactSamples(rate,landing);
    const peak = values => values.reduce((a,v)=>Math.max(a,Math.abs(v)),0);
    assert.ok(sound.length/rate <= .33 && sound[0] === 0);
    assert.ok(peak(sound) > .1 && peak(sound) < .95);
    assert.ok(peak(sound.slice(-rate*.02)) < .003);
  }
});
