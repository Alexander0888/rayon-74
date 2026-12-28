import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cartCleanup } from '../src/features/visit/room/exotics/cleanup.js';
import { decemberFocusObjects } from '../src/features/visit/room/focusObjects.js';
import { exoticCart } from '../src/features/visit/room/exotics/display.js';

test('cart cleanup yields between slices and flushes the remaining resources when leaving the room', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0, releases = 0;
  t.mock.method(performance, 'now', () => now);
  const cleanup = cartCleanup();
  for (let i = 0; i < 20; i++) {
    cleanup.release({ dispose() { now += 1; releases++; } });
  }
  assert.equal(releases, 0);
  t.mock.timers.tick(4);
  assert.equal(releases, 2);
  t.mock.timers.tick(4);
  assert.equal(releases, 4);
  cleanup.dispose();
  assert.equal(releases, 20);
  t.mock.timers.tick(2000);
  assert.equal(releases, 20);
  cleanup.release({ dispose() { releases++; } });
  assert.equal(releases, 21);
});

test('repeated cart inspections detach at once and release only the private buffers and materials', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(performance, 'now', () => 0);
  const names = ['oak','pine','wire','steel','iron','brass','dark','plain','net','produce','mesh','film','sachet','ink'];
  const materials = Object.fromEntries(names.map(name => [name, new THREE.MeshStandardMaterial()]));
  const source = exoticCart(materials, {});
  source.name = 'charrette';
  const world = new THREE.Scene();
  world.add(source);
  world.updateMatrixWorld();
  const shared = new Set();
  source.traverse(node => {
    if (!node.isInstancedMesh) return;
    shared.add(node);
    shared.add(node.material);
    shared.add(node.geometry);
  });
  for (const resource of shared) resource.addEventListener('dispose', () => assert.fail('disposed a shared resource'));

  const cleanup = cartCleanup();
  const [cart] = decemberFocusObjects(world, cleanup.release);
  const target = cart.forWheel('wheel/front-left');
  const disposed = new Set();
  let expected = 0;
  for (let cycle = 0; cycle < 2; cycle++) {
    const item = target.createSubject({ source });
    world.add(item.model);
    item.model.traverse(node => {
      if (!node.isInstancedMesh) return;
      expected++;
      node.addEventListener('dispose', () => {
        assert.ok(!disposed.has(node));
        disposed.add(node);
      });
    });
    item.dispose();
    assert.equal(item.model.parent, null);
    assert.equal(disposed.size, 0);
  }
  assert.ok(expected > 200);
  t.mock.timers.tick(4);
  assert.ok(disposed.size > 0 && disposed.size <= 12);
  for (let i = 0; i < 70; i++) t.mock.timers.tick(4);
  assert.equal(disposed.size, expected);
  cleanup.dispose();
  assert.equal(world.children[0], source);
});
