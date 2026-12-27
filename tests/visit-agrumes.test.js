import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { islandRolls } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { positions } from '../src/features/visit/room/agrumes/layout.js';
import { fillCitrus } from '../src/features/visit/room/agrumes/display.js';
import { fruitPoses } from '../src/features/visit/room/agrumes/fruit.js';
import { citrusMaterials } from '../src/features/visit/room/agrumes/materials.js';
import { lemonBody, lemonProfile } from '../src/features/visit/room/agrumes/lemon.js';
import { roundBody, roundPoint, roundProfile } from '../src/features/visit/room/agrumes/roundFruit.js';
import { covered } from '../src/features/visit/room/champignons/surface.js';
import { bagPattern, placements } from '../src/features/visit/room/agrumes/nets.js';
import { offsets } from '../src/features/visit/room/agrumes/seating.js';

const store = {
  textures: {},
  material: (params) => new THREE.MeshStandardMaterial(params),
  paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
};
const zest = new THREE.Texture(), flavedo = new THREE.Texture();
const m = citrusMaterials(store, { skins: new THREE.Texture(), print: new THREE.Texture(), zest, flavedo });
const [x, z, yaw, columns] = room.stands.citrus;
const stand = { id: 'citrus', x, z, yaw, columns, w: 4.9, d: 1.25, y: 0.68, slope: 0.35, dispensers: islandRolls.citrus };
const { group, proxy, overhangs } = makeRack(store, null, stand);
const root = new THREE.Group();
root.add(group);
const { editors: [editor], copyStock, overhangDistance } = fillCitrus(root, group, stand, proxy, room.bounds, m);
const nodes = editor.ids.map((id) => root.getObjectByName(id));
const local = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b);

function count(node, name) {
  let total = 0;
  node.traverseVisible((o) => { if (o.isInstancedMesh && o.geometry.name.startsWith(name)) total += o.count; });
  return total;
}

test('only lemons and cédrats use the original lemon relief, including under the yellow nets', () => {
  assert.equal(zest.colorSpace, THREE.NoColorSpace);
  assert.equal(zest.wrapS, THREE.RepeatWrapping);
  const bands = { citron: 2, citronFilet: 2, citronFeuilles: 4, citronBio: 6, cedrat: 8 };
  let total = 0;
  for (const { type, index } of positions) {
    nodes[index].traverseVisible((o) => {
      if (!o.geometry?.name.startsWith('Écorce')) return;
      const u = o.geometry.attributes.uv.getX(0);
      if (!bands[type]) return assert.ok(u >= 10);
      assert.equal(u, bands[type]);
      total += o.count;
    });
  }
  assert.equal(total, 58 + 88 + 78 + 87 + 72 + 24);
});

test('all other citrus use their own peel bands, including the fruit under both nets', () => {
  assert.equal(flavedo.colorSpace, THREE.NoColorSpace);
  assert.equal(flavedo.wrapS, THREE.RepeatWrapping);
  const bands = {
    navel: 10, orangePremium: 10, orangeFilet: 10, navelBio: 12, navelFeuilles: 12,
    tarocco: 14, moro: 14, chocolat: 16, grapefruit: 18, lime: 20, limeFilet: 20, bergamote: 22,
  };
  let total = 0;
  for (const { type, index } of positions) {
    if (!bands[type]) continue;
    nodes[index].traverseVisible((mesh) => {
      if (!mesh.geometry?.name.startsWith('Écorce')) return;
      assert.equal(mesh.geometry.attributes.uv.getX(0), bands[type]);
      total += mesh.count;
    });
  }
  assert.equal(total, 809 + 38 + 244 + 60);
});

test('citrus profiles close at the seam and distinguish a recessed navel from a lime tip', () => {
  for (const type of ['navel', 'moro', 'chocolat', 'grapefruit', 'lime', 'bergamote']) {
    const profiles = [0.035, 0.03501].map((r) => roundProfile(type, { r }));
    assert.notEqual(profiles[0].phase, profiles[1].phase);
    for (const profile of profiles) {
      for (const t of [0, 0.08, 0.4, 0.7, 0.95, 1]) {
        roundPoint(profile, 0, t).forEach((c, i) => local(c, roundPoint(profile, 2 * Math.PI, t)[i]));
      }
      const near = roundBody(profile, true);
      for (const mesh of [near, covered(near)]) {
        const end = mesh.attributes.position.getY(0);
        if (profile.navel) assert.ok(end > -0.9);
        if (profile.lime) assert.ok(end < -0.99);
        assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
      }
    }
  }
});

test('a projecting tip and narrow collar remain visible on both levels of lemon detail', () => {
  for (const type of ['citron', 'citronFeuilles', 'citronBio', 'citronFilet', 'cedrat']) {
    const profiles = [0.031, 0.032, 0.033].map((r) => lemonProfile(type, { r }));
    assert.equal(new Set(profiles.map((profile) => profile.collar)).size, 3);
    for (const profile of profiles) {
      const near = lemonBody(profile, true);
      for (const geometry of [near, covered(near)]) {
        const { position, uv } = geometry.attributes;
        let neck = 0, equator = 0;
        for (let i = 0; i < position.count; i++) {
          if (uv.getX(i) < 1) continue;
          const y = position.getY(i);
          const radius = Math.hypot(position.getX(i), position.getZ(i));
          if (y < -0.9) neck = Math.max(neck, radius);
          if (Math.abs(y) < 0.12) equator = Math.max(equator, radius);
        }
        assert.ok(position.getY(0) < -0.99 && neck > 0.1 && neck < 0.29 && equator > 0.94);
      }
    }
  }
});

test('the two citrus rows follow the photos from the clementine end towards the scale', () => {
  assert.deepEqual(positions.map((p) => p.type), [
    'navelBio', 'chocolat', 'navelFeuilles', 'grapefruit', 'navel', 'orangePremium',
    'tarocco', 'citronFeuilles', 'lime', 'citron', 'citronBio', 'bergamote',
    'navelBio', 'chocolat', 'navelFeuilles', 'moro', 'navel', 'orangePremium',
    'tarocco', 'orangeFilet', 'limeFilet', 'citron', 'citronFilet', 'cedrat',
  ]);
  assert.equal(new Set(editor.ids).size, 24);
  assert.equal(new Set(positions.map((p) => p.id)).size, 24);
  assert.equal(group.children.filter((c) => c.name === 'Distributeur de sacs').length, 1);
  assert.equal(count(group, 'Écorce'), 0);
  assert.equal(count(root, 'Prix •'), 17);
  for (const p of positions) {
    assert.ok(departmentVisit.crateTypes[p.type]);
    const node = nodes[p.index];
    assert.equal(root.getObjectsByProperty('name', p.productId).length, 1);
    assert.equal(count(node, 'Prix • ' + p.type), Number(p.priced));
    const centre = group.worldToLocal(node.position.clone()).sub(new THREE.Vector3(0, stand.y, 0));
    centre.applyAxisAngle(new THREE.Vector3(1, 0, 0), -stand.slope);
    local(centre.x, p.x);
    local(centre.y, 0.0045);
    local(centre.z, p.z);
  }
});

test('loose fruit and netted packs keep their contents, shade and leaves at each distance', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const spec of positions) {
    const { type, index, seed } = spec, node = nodes[index];
    const packets = placements[type];
    const expected = packets
      ? packets.reduce((n, entry) => {
        const bag = bagPattern(type, entry[3]);
        assert.equal(offsets[bag.seed].length, bag.items.length);
        return n + bag.items.length;
      }, 0)
      : fruitPoses(spec).length;
    if (!packets) assert.equal(offsets[seed].length, expected);
    assert.ok(expected >= 24);
    for (const distance of [8, 1.8, 0.6]) {
      camera.position.copy(node.position).addScalar(distance / Math.sqrt(3));
      camera.updateMatrixWorld();
      node.traverse((o) => { if (o.isLOD) o.update(camera); });
      assert.equal(count(node, 'Caisse à agrumes'), 1);
      assert.equal(count(node, 'Écorce •'), expected);
      assert.equal(count(node, 'Filet •'), packets?.length ?? 0);
      assert.equal(count(node, 'Bandeau •'), packets?.length ?? 0);
      assert.equal(count(node, 'Feuille') > 0, type.endsWith('Feuilles'));
      node.traverseVisible((o) => {
        if (o.material !== m.flesh) return;
        for (const key of ['binOrigin', 'adjacent0', 'adjacent1', 'adjacent2', 'adjacent3']) {
          assert.equal(o.geometry.attributes[key].count, o.count);
        }
      });
    }
  }
  assert.ok(store.textures['agrumes-contact'].image.data.some((v) => v > 110));
});

test('the actual fruit and packaging vertices clear the walls and rest at the crate floor', () => {
  const point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  for (const spec of positions) {
    let minY = Infinity, maxY = 0, wall = -Infinity, edge = -Infinity;
    nodes[spec.index].traverseVisible((o) => {
      if (![m.flesh, m.net, m.ribbon, m.crimp].includes(o.material)) return;
      const vertices = o.geometry.attributes.position;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix);
        for (let j = 0; j < vertices.count; j++) {
          point.fromBufferAttribute(vertices, j).applyMatrix4(matrix);
          minY = Math.min(minY, point.y);
          maxY = Math.max(maxY, point.y);
          const outer = Math.max(Math.abs(point.x) - 0.194, Math.abs(point.z) - 0.292);
          edge = Math.max(edge, outer);
          if (point.y < 0.131) wall = Math.max(wall, outer + 0.014);
        }
      }
    });
    assert.ok(edge <= 0 && wall <= 0, spec.productId);
    assert.ok(Math.abs(minY - 0.0265) < 0.00014, spec.productId);
    assert.ok(maxY > 0.17 && maxY < 0.30, spec.productId);
  }
});

test('every crate can be picked, exchanged between rows, turned and restored', () => {
  assert.deepEqual(editor.record(), {});
  let target;
  for (const [i, id] of editor.ids.entries()) {
    const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(nodes[i].quaternion);
    const ray = new THREE.Ray(nodes[i].position.clone().add(normal), normal.negate());
    assert.deepEqual(editor.pick(ray)?.item, editor.itemById(id), id);
    if (i === 19) target = ray;
  }
  const move = editor.destination(target, 8, () => false, []);
  assert.equal(move.swapping, true);
  editor.commit(move.locations);
  editor.commit(editor.rotate(19, -1, []));
  const record = editor.record();
  assert.deepEqual(record, {
    'lime-agrumes:1:9': { slot: 'agrumes:2:8', yaw: 0 },
    'orangeFilet-agrumes:2:8': { slot: 'agrumes:1:9', yaw: Math.PI },
  });
  const saved = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: record }), true);
  editor.load({});
  assert.deepEqual(editor.record(), {});
  editor.load(saved.crates);
  assert.deepEqual(editor.record(), record);
  assert.equal(count(nodes[19], 'Filet • orangeFilet'), 6);
  assert.equal(count(nodes[19], 'Prix • orangeFilet'), 1);
  editor.load({});
});

test('picking and swapping follow visible citrus through gaps in netting and beside the dispenser', (t) => {
  const fixtures = createFixtureEditor(root, [{
    ...stand, node: group, height: 1.23, proxy, overhangs, overhangDistance,
  }], room.bounds, {});
  t.after(() => fixtures.dispose());
  const camera = new THREE.PerspectiveCamera(), orbit = new OrbitControls(camera);
  const nav = createCameraNavigation({ camera, orbit, fixtures, bounds: room.bounds, showDepartment: true, views: roomViews() });
  nav.resize(1440, 1000);
  const caster = new THREE.Raycaster();
  function point(view, x, y) {
    nav.setPose('free', view, 1440);
    camera.updateMatrixWorld();
    root.traverse((node) => { if (node.isLOD) node.update(camera); });
    caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, camera);
    return caster.ray;
  }
  for (const [view, x, y, target] of [
    ['agrumes', 240, 408, 0], // Navel BIO rim
    ['agrumesDepuisBalance', 432, 280, 1],
    ['agrumesDepuisBalance', 432, 312, 2],
    ['bergamotesEtCedrats', 336, 472, 9],
    ['oranges', 656, 280, 3], // grapefruit slate
    ['citrons', 688, 184, 9], // lemon slate
    ['filetsCitrons', 1072, 120, 23], // through the net
    ['agrumesDepuisBalance', 1008, 664, 23], // below the roll
    ['agrumesDepuisBalance', 1136, 728, 23],
  ]) {
    const ray = point(view, x, y);
    const hit = editor.pick(ray);
    assert.equal(hit?.item.id, target, view);
    assert.ok(hit.distance < (fixtures.pick(ray)?.distance ?? Infinity), view);
    const swap = editor.destination(ray, 19, () => false, []);
    assert.equal(swap?.locations[19].slot, target, view);
    assert.equal(swap.locations[target].slot, 19);
  }
  // The steel lip and the mounting bracket themselves still block a drop.
  for (const [x, y] of [[1040, 578], [1157, 587]]) {
    const ray = point('agrumesDepuisBalance', x, y);
    assert.equal(fixtures.pick(ray)?.item.id, 'citrus');
    assert.equal(editor.pick(ray), null);
    assert.equal(editor.destination(ray, 0, () => false, []), null);
  }
});

test('only the 17 priced crates need an extra millimetre behind the rear clip', (t) => {
  t.after(() => editor.load({}));
  const wall = { x: 0.5, z: -0.09, w: 1, d: 0.18 };
  const floor = (z) => ({ x: 0.5, z, yaw: 0 });
  const drop = (index, z) => editor.destination(
    new THREE.Ray(new THREE.Vector3(0.5, 2, z), new THREE.Vector3(0, -1, 0)), index, () => false, [wall]);
  for (const { index, priced, productId } of positions) {
    editor.load({ [productId]: floor(1) });
    assert.equal(Boolean(drop(index, 0.2924)), !priced, productId);
    assert.ok(drop(index, 0.2931));
    const [box] = editor.floorCrates();
    local(box.z + box.d / 2, 1.292);
    local(box.z - box.d / 2, priced ? 0.707 : 0.708);
  }
  const [priced] = editor.ids, plain = editor.ids[12];
  editor.load({ 'copy-bio': floor(1) }, { 'copy-bio': priced });
  assert.equal(drop(editor.ids.indexOf('copy-bio'), 0.2924), null);
  // A swap must not move a priced crate into a gap only the plain one fits.
  editor.load({ [plain]: floor(0.2924) });
  assert.equal(drop(0, 0.2924), null);
  editor.load({ [plain]: floor(0.2931) });
  assert.equal(drop(0, 0.2931)?.swapping, true);
});

test('old fixture copies retain the full slope while moved and copied crates remain independent', () => {
  const fixture = createFixtureEditor(root, [{
    ...stand, node: group, height: 1.23, overhangs, proxy, copyStock, follow: editor.setStandPose,
  }], room.bounds, {});
  const floor = { x, z: z - 1.7, yaw: 0 };
  const first = editor.ids[19];
  editor.load({ [first]: floor, 'copy-bag': { ...floor, x: x + 0.6 } }, { 'copy-bag': first });
  assert.equal(editor.floorCrates().length, 2);
  assert.equal(count(root.getObjectByName('copy-bag'), 'Filet • orangeFilet'), 6);
  const copy = { x: x - 1, z: z - 3, yaw: -Math.PI / 2 };
  fixture.apply({ 'copy-agrumes': copy }, { 'copy-agrumes': 'citrus' });
  const replica = fixture.entries.get('copy-agrumes').node;
  assert.equal(count(replica, 'Caisse à agrumes'), 24);
  assert.equal(count(replica, 'Filet •'), 26);
  assert.equal(count(replica, 'Prix •'), 17);
  assert.ok(replica.getObjectByName('copy-agrumes-' + first).position.y > 0.5);
  fixture.commit('citrus', { x: x + 2, z, yaw: 0 });
  local(nodes[0].position.x, x + 2 + positions[0].x);
  local(nodes[19].position.z, floor.z);
  assert.deepEqual(fixture.location('copy-agrumes'), copy);
  fixture.apply({});
  editor.load({});
  assert.equal(root.getObjectByName('copy-bag'), undefined);
  assert.deepEqual(editor.record(), {});
  fixture.dispose();
});

test('sixteen views follow the citrus side and enter the walk in the pastry aisle', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch), views = roomViews(plan);
    const named = Object.entries(views).filter(([, shot]) => shot.fixture === 'citrus');
    assert.equal(named.length, 16);
    for (const [id, { start, followYaw, frameWidth }] of named) {
      assert.ok(decemberVisit.views[id]);
      assert.ok(followYaw && frameWidth > 0.4);
      assert.ok(start.z < plan.stands.citrus[1] - 0.95);
      assert.ok(start.z > plan.face + 0.2);
    }
  }
});
