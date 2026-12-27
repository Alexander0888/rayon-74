import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { islandRolls } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { randomSource } from '../src/features/visit/model.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { fillClementines } from '../src/features/visit/room/clementines/display.js';
import { fillPile, seatedPile } from '../src/features/visit/room/clementines/fruit.js';
import { clementineViews, lower, positions } from '../src/features/visit/room/clementines/layout.js';
import { clementineMaterials } from '../src/features/visit/room/clementines/materials.js';
import { offsets } from '../src/features/visit/room/clementines/seating.js';
import { bagSizes } from '../src/features/visit/room/clementines/net.js';

const stock = {
  material: (o) => new THREE.MeshStandardMaterial(o),
  paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  textures: {},
};
const skins = new THREE.Texture(), relief = new THREE.Texture();
skins.colorSpace = relief.colorSpace = THREE.SRGBColorSpace;
const m = clementineMaterials(stock, { skins, relief, print: new THREE.Texture() });
const [x, z, yaw, columns] = room.stands.mandarins;
const stand = {
  id: 'mandarins', x, z, yaw, columns, w: 2.5, d: 1.25, y: 0.68, slope: 0.35,
  dispensers: islandRolls.mandarins, openBase: true, lowerShelf: lower, cheek: [0.611, 1.063],
};
const { group, proxy, overhangs } = makeRack(stock, null, stand);
const root = new THREE.Group();
root.add(group);
const { editors, copyStock, overhangs: extra = [], overhangDistance } = fillClementines(root, group, stand, proxy, room.bounds, m);
const rack = { ...stand, node: group, proxy, height: 1.23, copyStock, overhangs: [...overhangs, ...extra], overhangDistance };
const nodes = positions.map((p) => root.getObjectByName(p.productId));
const camera = new THREE.PerspectiveCamera();
function detail(distance) {
  camera.position.set(x, 0.57, z + distance);
  camera.updateMatrixWorld();
  for (const model of nodes) model.traverse((n) => { if (n.isLOD) n.update(camera); });
}
function count(node, name) {
  let total = 0;
  node.traverseVisible((mesh) => { if (mesh.geometry?.name === name) total += mesh.count; });
  return total;
}

test('the clementine end has two six-wide slopes, six permanent bottom crates and both dispensers', () => {
  const row = ['calabria', 'calabria', 'calabria', 'calabria', 'espagne', 'tacle'];
  assert.deepEqual(positions.map((s) => s.type),
    [...row, ...row, 'peanutBio', 'peanutGold', 'peanutGold', 'alixBio', 'corse', 'corse']);
  assert.equal(new Set(positions.map((p) => p.productId)).size, 18);
  assert.equal(new Set(positions.map((p) => p.id)).size, 18);
  assert.equal(group.children.filter((n) => n.name === 'Distributeur de sacs').length, 2);
  assert.equal(overhangs.length, 4);
  for (const spec of positions) {
    assert.ok(departmentVisit.crateTypes[spec.type]);
    assert.equal(root.getObjectsByProperty('name', spec.productId).length, 1);
    const deck = spec.foot ? lower : stand;
    const y = deck.y + 0.0045 - spec.z * Math.sin(deck.slope);
    assert.ok(Math.abs(nodes[spec.index].position.y - y) < 1e-7);
  }
});

test('the fruit, shells, mesh and pierced cartons stay stocked at both detail levels', () => {
  let previous;
  for (const distance of [0, 8]) {
    detail(distance);
    const numbers = nodes.map((model, i) => {
      const { type, foot } = positions[i];
      const fruit = count(model, 'Écorce de clémentine');
      const leaves = count(model, 'Feuille de clémentinier');
      if (!foot) {
        assert.ok(fruit > (type === 'tacle' ? 72 : 100));
        assert.equal(leaves > 0, type === 'calabria');
        assert.equal(count(model, 'Pastille Tacle') > 0, type === 'tacle');
      } else if (type === 'alixBio') {
        assert.equal(count(model, 'Filet rouge à mailles losangées'), 6);
        assert.equal(count(model, 'Étiquette Alix Bio'), 6);
        assert.equal(fruit, 2 * bagSizes.reduce((a, b) => a + b, 0));
      } else if (type === 'corse') {
        assert.equal(count(model, 'Étui ajouré • Corse 500 g'), 20);
        assert.equal(count(model, 'Feuille sous le rabat'), 80);
        assert.equal(fruit, 200);
      } else {
        assert.equal(fruit, 0);
        assert.equal(count(model, 'Film soudé'), 8);
        assert.equal(count(model, 'Sachet • ' + (i === 12 ? 'green' : 'black')), 8);
        assert.ok(count(model, 'Arachide en coque') > 650);
      }
      return [fruit, leaves, count(model, 'Arachide en coque')];
    });
    if (previous) assert.deepEqual(numbers, previous);
    previous = numbers;
  }
  detail(0);
  assert.ok(stock.textures['clementine-contact'].image.data.some((v) => v > 65));
});

test('citrus varieties keep their relief, atlas and local contact data at both distances', () => {
  assert.equal(m.flesh.map, skins);
  assert.equal(skins.colorSpace, THREE.SRGBColorSpace);
  assert.equal(m.flesh.normalMap, relief);
  assert.equal(relief.colorSpace, THREE.NoColorSpace);
  assert.equal(relief.wrapS, THREE.RepeatWrapping);
  const bands = { calabria: 2, alixBio: 2, corse: 2, espagne: 4, tacle: 6 };
  for (const spec of positions) {
    const levels = nodes[spec.index].children.find((n) => n.isLOD).levels;
    for (const { object } of levels) {
      for (const mesh of object.children) {
        if (mesh.material !== m.flesh) continue;
        const { attributes, name } = mesh.geometry;
        for (const key of ['binOrigin', 'adjacent0', 'adjacent1', 'adjacent2', 'adjacent3']) {
          assert.equal(attributes[key].count, mesh.count);
        }
        if (name !== 'Écorce de clémentine') continue;
        const band = bands[spec.type];
        assert.equal(attributes.uv.getX(0), band);
        assert.ok(attributes.adjacent0.getW(0) > 0);
        const { uv } = attributes;
        for (let i = 0; i < uv.count; i++) {
          assert.ok(uv.getX(i) >= band && uv.getX(i) <= band + 1);
          assert.ok(uv.getY(i) >= 0 && uv.getY(i) <= 1);
        }
      }
    }
  }
});

test('each loose leaf starts on a twig and stays clear of neighbouring fruit', () => {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3(), nearest = new THREE.Vector3();
  for (const spec of positions.filter((s) => s.type === 'calabria')) {
    const fruit = seatedPile(spec, randomSource(spec.seed));
    const levels = nodes[spec.index].children.find((n) => n.isLOD).levels;
    for (const { object } of levels) {
      const stems = object.children.find((m) => m.geometry.name === 'Rameau');
      const axes = Array.from({ length: stems.count }, (_, i) => {
        stems.getMatrixAt(i, matrix);
        return new THREE.Line3(new THREE.Vector3().applyMatrix4(matrix), new THREE.Vector3(0, 1, 0).applyMatrix4(matrix));
      });
      for (const leaf of object.children.filter((n) => n.geometry.name === 'Feuille de clémentinier')) {
        const { position } = leaf.geometry.attributes;
        for (let i = 0; i < leaf.count; i++) {
          leaf.getMatrixAt(i, matrix);
          const root = point.fromBufferAttribute(position, 0).applyMatrix4(matrix);
          assert.ok(axes.some((a) => a.closestPointToPoint(root, true, nearest).distanceTo(root) < 0.00001));
          for (let j = 0; j < position.count; j++) {
            point.fromBufferAttribute(position, j).applyMatrix4(matrix);
            for (const f of fruit) {
              const x = point.x - f.x, y = point.y - f.y, z = point.z - f.z;
              const d2 = x * x + y * y + z * z;
              if (d2 > f.r * f.r) continue;
              const h = x * f.axis.x + y * f.axis.y + z * f.axis.z;
              assert.ok((d2 - h * h) / (f.r * f.r) + h * h / (f.l * f.l) >= 1);
            }
          }
        }
      }
    }
  }
});

test('the nominal packing has no detached layer and the mesh corrections only move fruit vertically', () => {
  for (const spec of positions.slice(0, 12)) {
    const fruit = fillPile(spec.type, randomSource(spec.seed));
    const seated = seatedPile(spec, randomSource(spec.seed));
    assert.equal(offsets[spec.seed].length, fruit.length);
    for (const [i, a] of fruit.entries()) {
      assert.equal(seated[i].x, a.x);
      assert.equal(seated[i].z, a.z);
      assert.equal(seated[i].y, a.y + offsets[spec.seed][i] * 0.0001);
      assert.ok(Math.abs(seated[i].y - a.y) < a.r / 2);
      let gap = a.y - a.ry - 0.0265;
      assert.ok(gap >= -1e-7 && Math.abs(a.x) + a.rx <= 0.17901 && Math.abs(a.z) + a.rz <= 0.27701);
      for (const b of fruit) {
        if (b === a || b.y > a.y) continue;
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        const d = Math.hypot(dx, dy, dz);
        const extent = (p) => Math.sqrt(p.r ** 2 + p.stretch *
          ((dx * p.axis.x + dy * p.axis.y + dz * p.axis.z) / d) ** 2);
        gap = Math.min(gap, d - extent(a) - extent(b));
      }
      assert.ok(gap < 0.0005 && gap > -0.0015, spec.productId + ' gap ' + gap);
    }
  }
});

test('top and lower crates can be selected, swapped, turned and reloaded on their own decks', () => {
  for (const [level, editor] of editors.entries()) {
    const [a, b] = editor.ids;
    for (const id of editor.ids) {
      const node = root.getObjectByName(id);
      const point = node.localToWorld(new THREE.Vector3(0, 0.08, 0));
      const offset = new THREE.Vector3(level, 1 - level, 0);
      const ray = new THREE.Ray(point.add(offset), offset.negate());
      assert.deepEqual(editor.pick(ray)?.item, editor.itemById(id), id);
      assert.equal(editors[1 - level].pick(ray), null);
      if (id !== b) continue;
      const swap = editor.destination(ray, 0, () => false, []);
      assert.equal(swap.swapping, true);
      editor.commit(swap.locations);
      editor.commit(editor.rotate(0, 1, []));
      const saved = editor.record();
      assert.equal(saved[a].slot, positions.find((p) => p.productId === b).id);
      assert.equal(saved[a].yaw, Math.PI);
      assert.deepEqual(editors[1 - level].record(), {});
      const layout = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: saved }), true);
      editor.load({});
      assert.deepEqual(editor.record(), {});
      editor.load(layout.crates);
      assert.deepEqual(editor.record(), saved);
      editor.load({});
    }
  }
});

test('clicks and swaps reach the visible clementine crate at seams and through the open rack', (t) => {
  const fixtures = createFixtureEditor(root, [rack], room.bounds, {});
  t.after(() => fixtures.dispose());
  const orbit = new OrbitControls(camera), caster = new THREE.Raycaster();
  const nav = createCameraNavigation({ camera, orbit, fixtures, bounds: room.bounds, showDepartment: true, views: roomViews() });
  nav.resize(1440, 1000);
  for (const [view, x, y, number] of [
    ['filetsBio', 1200, 264, 17], ['clementinesCorse', 192, 408, 16], ['arachidesSachets', 528, 456, 13],
    ['clementinesCorse', 1008, 312, 18], ['clementinesEtAgrumes', 912, 456, 6], ['clementinesEtAgrumes', 768, 504, 12],
  ]) {
    nav.setPose('free', view, 1440);
    camera.updateMatrixWorld();
    root.traverse((node) => { if (node.isLOD) node.update(camera); });
    caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, camera);
    const { ray } = caster;
    const id = positions[number - 1].productId;
    const editor = editors.find((e) => e.ids.includes(id));
    const target = editor.ids.indexOf(id), source = target === 0 ? 1 : 0;
    const hits = [fixtures.pick(ray), ...editors.map((e) => e.pick(ray))].filter(Boolean);
    assert.deepEqual(hits.sort((a, b) => a.distance - b.distance)[0]?.item, editor.itemById(id), view);
    const swap = editor.destination(ray, source, () => false, []);
    assert.equal(swap?.locations[source].slot, target, view);
    assert.equal(swap.locations[target].slot, source, view);
  }
});

test('the clementine rim and each rear price frame stay clear of walls after moves, copies and swaps', (t) => {
  t.after(() => editors.forEach((e) => e.load({})));
  const wall = { x: 0.48, z: -0.09, w: 1.6, d: 0.18 };
  const pose = { x: 0.48, z: 0.96, yaw: 0 };
  const at = (z) => new THREE.Ray(new THREE.Vector3(pose.x, 3, z), new THREE.Vector3(0, -1, 0));
  for (const { productId, foot, index } of positions) {
    const editor = editors[foot ? 1 : 0];
    const drop = (z, id = productId) => editor.destination(at(z), editor.ids.indexOf(id), () => false, [wall]);
    editor.load({ [productId]: pose });
    assert.equal(drop(0.2924), null, productId);
    assert.ok(drop(0.324), productId);
    if ([0, 4, 5].includes(index)) {
      assert.equal(drop(0.305), null);
      editor.load({ [productId]: { ...pose, yaw: Math.PI } });
      assert.ok(drop(0.305));
      editor.load({ 'copy-1': pose }, { 'copy-1': productId });
      assert.equal(drop(0.305, 'copy-1'), null);
    } else assert.ok(drop(0.305));
    editor.load({});
  }
  // A plain crate fits here. Exchanging it for the Spanish crate would put the frame in the wall.
  const upper = editors[0];
  upper.load({ [upper.ids[1]]: { ...pose, z: 0.305 } });
  assert.equal(upper.destination(at(0.305), 4, () => false, [wall]), null);
  assert.ok(upper.destination(at(0.305), 2, () => false, [wall])?.swapping);
});

test('moving the clementine rack checks the rail and both loose sheets above the floor', (t) => {
  const fixtures = createFixtureEditor(root, [rack], room.bounds, {});
  t.after(() => fixtures.dispose());
  const z = -1.894;
  const fits = (x, offset) => fixtures.fitsAmong(fixtures.entries.get(stand.id), { x, z, yaw: -Math.PI / 2 },
    [{ x: 0.03, z: z + offset, w: 0.06, d: 0.35 }]);
  assert.equal(fits(0.7146, 0), false);
  // At 70 cm from the wall the rail clears it, but the film still catches on either end.
  assert.equal(fits(0.76, 0), true);
  for (const side of [-1, 1]) {
    assert.equal(fits(0.76, side * 1.268), false);
    assert.equal(fits(0.7786, side * 1.268), true);
  }
  assert.equal(fixtures.floorObstacles().length, 1);
});

test('the rail follows the packaged product and floor copies keep their contents', () => {
  const lowerEditor = editors[1];
  const card = group.getObjectByName('Prix • alixBio');
  const home = card.position.x;
  const [a, b] = lowerEditor.ids.slice(3, 5);
  lowerEditor.load({ [a]: { slot: 'clementines:3:5' }, [b]: { slot: 'clementines:3:4' } });
  assert.ok(Math.abs(card.position.x - home - 0.4) < 1e-7);
  const floor = { x: room.citrusEnd + 1.5, z, yaw: 0 };
  lowerEditor.load({ [a]: floor });
  assert.equal(card.visible, false);
  lowerEditor.load({ 'copy-alix': floor }, { 'copy-alix': a });
  assert.equal(card.visible, true);
  assert.equal(count(root.getObjectByName('copy-alix'), 'Filet rouge à mailles losangées'), 6);
  assert.equal(lowerEditor.floorCrates().length, 1);
  lowerEditor.load({});
  assert.equal(root.getObjectByName('copy-alix'), undefined);
  assert.equal(card.position.x, home);
});

test('an older whole-stand copy keeps its full stock, independent of edits to the original', () => {
  const follow = (pose) => editors.forEach((e) => e.setStandPose(pose));
  const fixture = createFixtureEditor(root, [{ ...rack, follow }], room.bounds, {});
  const copy = { x: 1.5, z: 2, yaw: -Math.PI / 3 };
  const lowerEditor = editors[1], net = lowerEditor.ids[3];
  lowerEditor.load({ [net]: { x: 2, z: 4, yaw: 0 } });
  fixture.apply({ 'copy-end': copy }, { 'copy-end': stand.id });
  const duplicate = fixture.entries.get('copy-end').node;
  assert.equal(duplicate.getObjectByName('Prix • alixBio').visible, true);
  assert.equal(group.getObjectByName('Prix • alixBio').visible, false);
  for (const { productId, foot } of positions) {
    const crate = duplicate.getObjectByName('copy-end-' + productId);
    assert.ok(crate);
    assert.ok(foot ? crate.position.y < 0.2 : crate.position.y > 0.5);
  }
  assert.equal(count(duplicate, 'Étui ajouré • Corse 500 g'), 40);
  assert.equal(count(duplicate, 'Filet rouge à mailles losangées'), 6);
  assert.equal(count(duplicate, 'Film soudé'), 24);
  fixture.commit(stand.id, { x: x + 2, z: z - 1, yaw: 0 });
  assert.equal(nodes[15].position.x, 2);
  assert.equal(nodes[15].position.z, 4);
  assert.ok(Math.abs(nodes[0].position.x - (x + 1)) < 1e-7);
  assert.ok(Math.abs(nodes[12].position.x - (x + 1)) < 1e-7);
  assert.deepEqual(fixture.location('copy-end'), copy);
  lowerEditor.load({});
  fixture.apply({});
  fixture.dispose();
});

test('the gap above Tacle leaves the orange behind it selectable from Fnac', () => {
  const { eye, target, fov } = roomViews().agrumesDepuisFnac;
  const view = new THREE.PerspectiveCamera(fov, 1440 / 1000);
  view.position.set(...eye);
  view.lookAt(...target);
  view.updateMatrixWorld();
  root.traverse((node) => { if (node.isLOD) node.update(view); });
  const caster = new THREE.Raycaster();
  const pick = (x, y) => {
    caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, view);
    return editors[0].pick(caster.ray);
  };
  assert.equal(pick(240, 536), null);
  assert.equal(pick(166, 469)?.item.type, 'tacle');
});

test('the twelve clementine views follow the end cap while starting walks in the aisle', () => {
  for (const tile of [0.58, 0.60, 0.624]) {
    const plan = roomPlan(tile), views = roomViews(plan);
    const names = Object.keys(views);
    const keys = names.slice(names.indexOf('clementines'), names.indexOf('barquetteCorse') + 1);
    assert.equal(keys.length, 12);
    assert.deepEqual(keys, Object.keys(clementineViews(plan, () => ({}))));
    for (const id of keys) {
      assert.ok(decemberVisit.views[id]);
      assert.equal(views[id].fixture, 'mandarins');
      assert.equal(views[id].followYaw, true);
      assert.ok(views[id].start.x > plan.citrusEnd + 0.25);
    }
  }
});
