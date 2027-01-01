import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Model } from '../src/features/visit/model.js';
import { bowlDimensions, bowlSize, stackHeight } from '../src/features/visit/room/saladBowls/dimensions.js';
import { createBowlKit, releaseBowls } from '../src/features/visit/room/saladBowls/packaging.js';
import { barcodePattern } from '../src/features/visit/room/saladBowls/printing.js';

function near(actual, expected, tolerance = .0000001) {
  assert.ok(Math.abs(actual-expected) <= tolerance, actual + ' vs ' + expected);
}

const kit = createBowlKit();
const label = {title:'Essai'}, band = {side:'left'};
const dressed = kit.create({ label, band });
const empty = kit.create();
test.after(() => kit.dispose());

test('closed blank, both paper folds, arbitrary filling and common geometry', () => {
  const geometry = new THREE.SphereGeometry(.008), material = new THREE.MeshStandardMaterial();
  const filled = kit.create({ label, band, fill: (model) => model.put(geometry,material,[0,.02,0]) });
  assert.ok(empty instanceof Model);
  assert.deepEqual(new Set(empty.components.map(p => p.name)), new Set(['bowl','stamp','lid']));
  assert.deepEqual(new Set(dressed.components.map(p => p.name)), new Set(['bowl','stamp','lid','label','band','seal']));
  assert.equal(filled.batches.size,dressed.batches.size+1);
  for (const [key,batch] of dressed.batches) {
    assert.equal(filled.batches.get(key).geometry,batch.geometry);
    assert.equal(filled.batches.get(key).material,batch.material);
  }
  const copy = filled.finish('essai');
  const part = name => copy.children.find(m => m.userData.parts[0] === name);
  assert.ok(part('food').geometry === geometry);
  part('label').computeBoundingBox();
  assert.ok(part('label').boundingBox.max.z > .084);
  assert.ok(part('lid').material.transparent && !part('lid').material.depthWrite);
  assert.equal(part('lid').renderOrder,2);
  releaseBowls(copy);
  assert.equal(copy.children.length,0);
  geometry.dispose();
  material.dispose();
});

test('uniform and independent diameter / height changes keep the complete envelope and stack pitch', () => {
  assert.throws(() => bowlDimensions({diameter:0}));
  assert.throws(() => stackHeight(0));
  const v = new THREE.Vector3();
  for (const options of [{}, {diameter:.172, bodyHeight:.056}]) {
    const box = createBowlKit(options), size = box.size;
    for (const side of ['left','right']) {
      const model = box.create({label:{short:side==='right'},band:{side}});
      let radius=0, top=0, bottom=1;
      for (const {geometry,entries} of model.batches.values()) {
        const p = geometry.attributes.position;
        for (const [matrix] of entries) {
          for (let i=0; i<p.count; i++) {
            v.fromBufferAttribute(p,i).applyMatrix4(matrix);
            radius = Math.max(radius,Math.hypot(v.x,v.z));
            bottom = Math.min(bottom,v.y);
            top = Math.max(top,v.y);
          }
        }
      }
      near(radius*2,size.diameter);
      near(bottom,0);
      near(top,size.height);
      near(size.bodyHeight+size.lidRise,top);
      for (const n of [1,2,3]) {
        const stack = new THREE.Group();
        for (let i=0; i<n; i++) {
          const bowl = model.finish('n'+i);
          bowl.position.y = i*size.stackStep;
          bowl.rotation.y = i*1.63;
          stack.add(bowl);
        }
        const bounds = new THREE.Box3().setFromObject(stack,true);
        near(bounds.min.y,0);
        near(bounds.max.y,stackHeight(n,size));
        releaseBowls(stack);
      }
    }
    box.dispose();
  }
});

test('contact around the full curl and the foot, relief clears a rotated upper ticket', () => {
  const group = dressed.finish('profil');
  const body = group.children.find(m=>m.userData.parts[0]==='bowl');
  const lid = group.children.find(m=>m.userData.parts[0]==='lid' && m.count===1);
  const down = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const up = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,1,0));
  const {stackStep,height,supportRadius,underside} = bowlSize;
  assert.ok(height > stackStep && height < stackStep+underside);
  let contacts=0;
  for (let i=0; i<128; i++) {
    const a = (i+.37)*Math.PI/64;
    const sample = (caster,mesh,r) => {
      caster.ray.origin.set(r*Math.sin(a),caster===down ? .07 : -.01,r*Math.cos(a));
      return caster.intersectObject(mesh,false)[0].point.y;
    };
    const curl = sample(down,body,.0883);
    near(curl,.050,.00006);
    near(sample(down,lid,.0883)-curl,.00035,.00007);
    near(sample(up,body,supportRadius),0);
    const contact = sample(down,lid,supportRadius);
    assert.ok(contact <= stackStep+1e-7);
    if (Math.abs(contact-stackStep)<1e-7) contacts++;
  }
  // Two shallow channels on the ledge prevent pressure on the seal.
  assert.ok(contacts>=110 && contacts<128, String(contacts));
  const v = new THREE.Vector3();
  for (const { geometry,entries } of dressed.batches.values()) {
    for (const [m] of entries) for (let i=0; i<geometry.attributes.position.count; i++) {
      v.fromBufferAttribute(geometry.attributes.position,i).applyMatrix4(m);
      const r = Math.hypot(v.x,v.z);
      // Rotational envelope covers every relative yaw, including the bottom
      // sticker bridging the folded cardboard. No solids above the foot ring.
      if (r < .075) assert.ok(v.y >= .0072);
      if (r >= .075) assert.ok(v.y <= stackStep+1e-7);
    }
  }
  releaseBowls(group);
});

test('the two levels of simplification preserve valid buffers and EAN artwork rejects invented check digits', () => {
  assert.equal(barcodePattern('2166660005958').length,95);
  assert.throws(() => barcodePattern('2166660005950'));
  for (const {geometry} of dressed.batches.values()) {
    for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    const {medium,distant} = geometry.userData;
    if (!distant) continue;
    assert.ok(geometry.index.count>medium.length && medium.length>distant.length);
    for (const indices of [medium,distant]) {
      assert.equal(indices.length%3,0);
      assert.ok(indices.every(i => i<geometry.attributes.position.count));
    }
  }
});
