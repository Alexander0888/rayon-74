import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Model } from '../src/features/visit/model.js';
import { carrotStand, crateTypes } from '../src/features/visit/carrot/layout.js';
import { saladStand } from '../src/features/visit/salads/layout.js';
import { shiftMarket } from '../src/features/visit/salads/marketPosition.js';
import { localOffset } from '../src/features/visit/floorGeometry.js';
import { finishDisplay } from '../src/features/visit/room/champignons/surface.js';
import { packCarrots } from '../src/features/visit/room/emballages/carrots.js';
import { inRoom, roomPlan, roomViews } from '../src/features/visit/room/plan.js';

test('both carrot varieties retain six separate bags per crate at both detail levels', () => {
  const skin = new THREE.MeshStandardMaterial(), wrap = new THREE.MeshStandardMaterial();
  const matrix = new THREE.Matrix4();
  for (const type of ['bag', 'organic']) {
    const fill = packCarrots(skin, wrap, type === 'organic');
    const indices = crateTypes.flatMap((t, i) => t === type ? [i] : []);
    assert.equal(indices.length, 2);
    for (const index of indices) {
      const model = new Model();
      fill(model, index);
      const crate = finishDisplay(model, type, {}, true);
      const lod = crate.children.find((node) => node.isLOD);
      for (const { object } of lod.levels) {
        const boxes = [];
        for (const mesh of object.children.filter((item) => item.material === wrap)) {
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            const box = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position.clone().applyMatrix4(matrix));
            assert.ok(Math.abs(box.min.y - .0265) < 1e-6 && box.max.y < .143);
            assert.ok(box.min.x > -.18 && box.max.x < .18);
            assert.ok(box.min.z > -.278 && box.max.z < .278);
            assert.ok(boxes.every((other) => !box.intersectsBox(other)));
            boxes.push(box);
          }
        }
        assert.equal(boxes.length, 6);
        const carrots = object.children.find((mesh) => mesh.material === skin);
        const counts = boxes.map(() => 0);
        for (let i = 0; i < carrots.count; i++) {
          carrots.getMatrixAt(i, matrix);
          const box = new THREE.Box3().setFromBufferAttribute(carrots.geometry.attributes.position.clone().applyMatrix4(matrix));
          const packet = boxes.findIndex((other) => other.clone().expandByScalar(1e-6).containsBox(box));
          assert.ok(packet >= 0);
          counts[packet]++;
        }
        assert.deepEqual(counts, Array(6).fill(15));
      }
    }
  }
});

test('pack close-ups follow the correct rack, with a separate walking start in its aisle', () => {
  for (const pitch of [.58, .60, .624]) {
    const room = roomPlan(pitch), views = roomViews(room);
    for (const [id, source, keys] of [
      ['carrot-stand', shiftMarket(carrotStand), ['carottesEmballage', 'carottesSuisse', 'carottesBio', 'haricotsExtra']],
      ['salad-stand', saladStand, ['endivesEmballage', 'endivesDiva', 'endivesCrunchi']],
    ]) {
      const stand = inRoom(source, false, room);
      for (const key of keys) {
        const { fixture, followYaw, target, frameWidth, start } = views[key];
        assert.equal(fixture, id);
        assert.ok(followYaw && frameWidth > .36);
        const aim = localOffset(stand, target[0], target[2]);
        assert.ok(Math.abs(aim.x) < source.w / 2 && Math.abs(aim.z) < source.d / 2);
        assert.ok(localOffset(stand, start.x, start.z).z > source.d / 2 + .4);
      }
    }
  }
});
