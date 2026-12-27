import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { decemberVisit, departmentVisit } from '../src/content/fr.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { makeScale, scaleBounds } from '../src/features/visit/equipment/balance.js';
import { islandRolls, scaleSize } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { defaultDecemberLayout, parseLayout } from '../src/features/visit/layoutStorage.js';
import { room, roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { bays, bottom, bulbViews, positions } from '../src/features/visit/room/bulbes/layout.js';
import { bulbMaterials } from '../src/features/visit/room/bulbes/materials.js';
import { fillBulbs } from '../src/features/visit/room/bulbes/display.js';
import { netStock } from '../src/features/visit/room/bulbes/nets.js';
import { packets } from '../src/features/visit/room/bulbes/recipe.js';
import { meshWidth, meshDepth, tray } from '../src/features/visit/room/bulbes/tray.js';
import harvest from '../src/features/visit/room/bulbes/harvest.json' with { type: 'json' };
import { checkPiles, checkStacks } from '../scripts/settle-bulbs.js';

const stock = {
  material: (options) => new THREE.MeshStandardMaterial(options),
  paint: (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }),
  textures: {},
};
const map = new THREE.Texture();
const m = bulbMaterials(stock, { skins: map, packs: map, slates: map, onions: new THREE.Texture() });
const [x, z, yaw, columns] = room.stands.potatoes;
const stand = { id: 'potatoes', x, z, yaw, columns, w: 2.5, d: 1.25, y: 0.68, slope: 0.35,
  openBase: true, pickStructure: true, lowerShelf: bottom, cheek: [0.611, 1.063], dispensers: islandRolls.potatoes };
const { group, proxy, overhangs } = makeRack(stock, null, stand);
const root = new THREE.Group();
root.add(group);
const { editors, copyStock, overhangs: extra = [], overhangDistance } = fillBulbs(root, group, stand, proxy, room.bounds, m);
const node = (p) => root.getObjectByName(p.productId);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + ' ≠ ' + b);

test('the six bays run from loose potatoes at the tomatoes to garlic at the scale', () => {
  assert.deepEqual(bays[0], ['racletteVrac', 'chairFerme', 'patateDouce']);
  assert.deepEqual(bays[5], [['ailBio', 'ailFilet'], ['ailFrais', 'ailNoir'], 'filetBlanc']);
  assert.deepEqual(bays.map((bay) => bay[2]),
    ['patateDouce', 'echaloteBio', 'echalote', 'sunions', 'filetRouge', 'filetBlanc']);
  assert.equal(new Set(positions.map((p) => p.id)).size, 26);
  assert.equal(new Set(positions.map((p) => p.type)).size, 25);
  assert.equal(new Set(editors.flatMap((e) => e.ids)).size, 26);
  assert.deepEqual(editors.map((e) => e.ids.length), [4, 16, 6]);
  assert.equal(group.children.filter((n) => n.name === 'Distributeur de sacs').length, 2);
  assert.equal(overhangs.length, 4);
  for (const p of positions) {
    assert.ok(departmentVisit.crateTypes[p.type]);
    assert.equal(root.getObjectsByProperty('name', p.productId).length, 1);
    const { slope, y } = p.foot ? bottom : stand;
    const pos = node(p).position;
    near(pos.y, y - p.z * Math.sin(slope) + 0.0045 * Math.cos(slope));
    near(pos.x, x - p.z * Math.cos(slope) - 0.0045 * Math.sin(slope));
    near(pos.z, z + p.x);
  }
});

test('the actual surfaces touch the bed or the previous layer in every saved pile and stack', async () => {
  assert.deepEqual(checkPiles(harvest), harvest);
  assert.equal(Object.keys(await checkStacks()).length, 15);
  for (const p of positions) if (harvest[p.id]) assert.ok(harvest[p.id].length >= 25);
});

test('the dry onion skins and their contact lighting stay local to the three loose bins', () => {
  assert.notEqual(m.onions.flesh.map, m.flesh.map);
  assert.ok(m.onions.flesh.roughness > m.flesh.roughness);
  const onions = [];
  for (const p of positions) {
    const skins = [];
    node(p).traverseVisible((mesh) => {
      if (mesh.material === m.onions.flesh) skins.push(mesh);
    });
    if (!skins.length) continue;
    onions.push(p.type);
    assert.equal(skins.length, 4);
    assert.equal(skins.reduce((sum, mesh) => sum + mesh.count, 0), harvest[p.id].length);
    for (const { geometry, count } of skins) assert.equal(geometry.attributes.binOrigin.count, count);
  }
  assert.deepEqual(onions, ['oignonRouge', 'oignonRouge', 'oignonJaune']);
});

test('all nine Miss Mignonne trays have a dense second layer with film tensioned over it', () => {
  const display = node(positions.find((p) => p.type === 'mignonne'));
  const wraps = [], pieces = [], matrix = new THREE.Matrix4();
  display.traverseVisible((mesh) => {
    if (mesh.material !== m.wrap && mesh.material !== m.flesh) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const item = { position: mesh.geometry.attributes.position, pose: matrix.clone() };
      (mesh.material === m.wrap ? wraps : pieces).push(item);
    }
  });
  assert.equal(wraps.length, 9);
  const vertex = new THREE.Vector3(), stride = meshWidth + 1;
  for (const wrap of wraps) {
    const inverse = wrap.pose.clone().invert();
    let count = 0, gap = Infinity;
    for (const { position, pose } of pieces) {
      matrix.multiplyMatrices(inverse, pose);
      const { x, z } = vertex.setFromMatrixPosition(matrix);
      if (Math.abs(x) > tray.width / 2 || Math.abs(z) > tray.depth / 2) continue;
      count++;
      for (let i = 0; i < position.count; i++) {
        vertex.fromBufferAttribute(position, i).applyMatrix4(matrix);
        if (vertex.y < tray.rim) continue;
        const u = (vertex.x / tray.width + 0.5) * meshWidth;
        const v = (vertex.z / tray.depth + 0.5) * meshDepth;
        const a = Math.floor(u) + stride * Math.floor(v);
        const s = u % 1, t = v % 1, p = wrap.position;
        const height = s + t <= 1
          ? p.getY(a) * (1 - s - t) + s * p.getY(a + 1) + t * p.getY(a + stride)
          : p.getY(a + stride + 1) * (s + t - 1) + p.getY(a + 1) * (1 - t) + p.getY(a + stride) * (1 - s);
        gap = Math.min(gap, height - vertex.y);
      }
    }
    assert.ok(count >= 23 && count <= 26, 'potatoes per tray: ' + count);
    assert.ok(gap > 0 && gap < 0.001, 'clearance below the film: ' + gap);
  }
});

test('the moulded feet rest inside the steel guides, even on the half-depth crates', () => {
  for (const item of positions) {
    const shell = node(item).children.find((mesh) => mesh.material === m.bin);
    const position = shell.geometry.attributes.position;
    const matrix = new THREE.Matrix4(), point = new THREE.Vector3();
    shell.getMatrixAt(0, matrix);
    const corners = new Set();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(matrix);
      if (point.y > 0.024) continue;
      assert.ok(Math.abs(point.x) < 0.1945 && Math.abs(point.z) < (item.half ? 0.143 : 0.293), item.id);
      if (Math.abs(point.y) < 1e-6 && Math.abs(point.x) < 0.17) {
        corners.add([Math.sign(point.x), Math.sign(point.z)].join(','));
      }
    }
    assert.equal(corners.size, 4, item.id);
  }
});

function visibleStock(p) {
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3(), mat = new THREE.Matrix4();
  const counts = {};
  node(p).traverseVisible((mesh) => {
    if (![m.flesh, m.onions.flesh, m.net, m.wrap, m.seal, m.window, m.paper].includes(mesh.material)) return;
    const { name, attributes: { position } } = mesh.geometry;
    if (name === 'Plaquette IFCO') return;
    counts[name] = (counts[name] ?? 0) + mesh.count;
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, mat);
      for (let i = 0; i < position.count; i++) bounds.expandByPoint(point.fromBufferAttribute(position, i).applyMatrix4(mat));
    }
  });
  return { bounds, counts };
}

test('full crates, half crates, windows and wrapped trays keep their stock at both detail levels', () => {
  const camera = new THREE.PerspectiveCamera();
  for (const p of positions) {
    let close;
    for (const distance of [0, 8]) {
      camera.position.copy(node(p).position);
      camera.position.y += distance;
      camera.updateMatrixWorld();
      node(p).traverse((n) => { if (n.isLOD) n.update(camera); });
      const { bounds, counts } = visibleStock(p);
      assert.ok(!bounds.isEmpty(), p.type);
      const width = Math.max(-bounds.min.x, bounds.max.x), depth = Math.max(-bounds.min.z, bounds.max.z);
      assert.ok(width < 0.18 && depth < (p.half ? 0.139 : 0.278), p.type + ' ' + width + ' / ' + depth);
      assert.ok(bounds.max.y < 0.235 && bounds.max.y > 0.141, p.type);
      if (!distance) {
        near(bounds.min.y, 0.0265);
        close = counts;
      } else assert.deepEqual(counts, close);
      if (p.type in netStock) {
        const [cols, rows, layers] = netStock[p.type];
        assert.equal(counts['Filet • ' + p.type], cols * rows * layers);
        assert.ok(packets[p.type]);
      }
      if (p.type.startsWith('sac')) assert.equal(counts['Maille de la fenêtre'], 2);
      if (p.type === 'mignonne') {
        assert.equal(counts['Barquette en carton'], 27);
        assert.equal(counts['Film tendu'], 9);
        assert.equal(counts['Pastille Miss Mignonne'], 9);
      }
      if (p.type === 'ailNoir') assert.equal(counts['Étui plié • ail noir'], 20);
    }
  }
});

test('all 26 crates are pickable on their own deck and can swap, turn, save and reload', () => {
  for (const editor of editors) {
    const [a, b] = editor.ids;
    for (const id of editor.ids) {
      const target = root.getObjectByName(id);
      const point = target.localToWorld(new THREE.Vector3(0, 0.076, 0));
      const direction = editor.kind === 'bulb-lower-crate' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, -1, 0);
      const ray = new THREE.Ray(point.sub(direction), direction);
      assert.deepEqual(editor.pick(ray)?.item, editor.itemById(id), id);
      for (const other of editors) if (other !== editor) assert.equal(other.pick(ray), null);
      if (id === b) {
        const next = editor.destination(ray, 0, () => false, []);
        assert.ok(next.swapping);
        editor.commit(next.locations);
        editor.commit(editor.rotate(0, 1, []));
        const saved = editor.record();
        assert.equal(saved[a].slot, positions.find((p) => p.productId === b).id);
        assert.equal(saved[a].yaw, Math.PI);
        const layout = parseLayout(JSON.stringify({ ...defaultDecemberLayout(), crates: saved }), true);
        editor.load({});
        assert.deepEqual(editor.record(), {});
        editor.load(layout.crates);
        assert.deepEqual(editor.record(), saved);
        editor.load({});
      }
    }
  }
});

test('the lower prices follow the occupied cells, and old stand copies retain the photographed arrangement', () => {
  const lower = editors[2];
  const [a, b] = lower.ids;
  const price = 'Prix du bas • patateDouce';
  const label = group.getObjectByName(price), home = label.position.x;
  lower.load({ [a]: { slot: 'bulbes:2:3:1' }, [b]: { slot: 'bulbes:1:3:1' } });
  near(label.position.x, home + 0.4);
  const pose = { x: -2, z: 3, yaw: 0 };
  lower.load({ 'copy-1': pose }, { 'copy-1': a });
  assert.equal(lower.floorCrates().length, 1);
  assert.ok(root.getObjectByName('copy-1'));
  lower.load({ [a]: pose });
  assert.equal(label.visible, false);
  const follow = (value) => editors.forEach((e) => e.setStandPose(value));
  const fixture = createFixtureEditor(root, [{ ...stand, node: group, proxy, follow, copyStock, overhangs, height: 1.23 }], room.bounds, {});
  const copy = { x: 2, z: 4, yaw: Math.PI / 2 };
  fixture.apply({ 'copy-2': copy }, { 'copy-2': stand.id });
  const clone = fixture.entries.get('copy-2').node;
  assert.equal(clone.getObjectByName(price).visible, true);
  for (const p of positions) assert.ok(clone.getObjectByName('copy-2-' + p.productId));
  fixture.commit(stand.id, { x: x + 2, z, yaw: 0 });
  near(node(positions[0]).position.x, x + 1);
  near(root.getObjectByName(a).position.x, pose.x);
  lower.load({});
  near(root.getObjectByName(a).position.x, x + 1);
  near(label.position.x, home);
  fixture.apply({});
  fixture.dispose();
});

test('the French viewpoints track the stand while their walking starts stay in front of it', () => {
  for (const tile of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(tile), views = roomViews(plan);
    const ids = Object.keys(bulbViews(plan, () => ({})));
    assert.equal(ids.length, 18);
    for (const key of ids) {
      assert.ok(decemberVisit.views[key]);
      assert.equal(views[key].fixture, 'potatoes');
      assert.equal(views[key].followYaw, true);
      assert.ok(views[key].start.x < plan.stands.potatoes[0] - 1, key);
    }
  }
});

const rack = { ...stand, node: group, proxy, height: 1.23, overhangs: [...overhangs, ...extra], overhangDistance };

test('clicks and exchanges reach the visible crate beside a sign, below the slope and past the tilted scale', (t) => {
  const scale = makeScale({ scaleSteel: stock.material(), scaleBody: stock.material(), scaleScreen: new THREE.MeshBasicMaterial() });
  scale.position.set(room.scale.x, 0, room.scale.z);
  scale.rotation.y = room.scale.yaw;
  root.add(scale);
  const fixtures = createFixtureEditor(root, [rack, {
    id: 'choux-scale', node: scale, ...scaleBounds, ...scaleSize, height: scaleSize.y, pickSurfaces: true,
  }], room.bounds, {});
  t.after(() => { fixtures.dispose(); root.remove(scale); });
  const camera = new THREE.PerspectiveCamera(), orbit = new OrbitControls(camera);
  const nav = createCameraNavigation({ camera, orbit, fixtures, bounds: room.bounds, showDepartment: true, views: roomViews() });
  nav.resize(1440, 1000);
  const caster = new THREE.Raycaster();
  for (const [view, x, y, number] of [
    ['oignons', 624, 456, 15], ['missMignonne', 384, 456, 1], ['pommesDeTerre', 768, 456, 15],
    ['filetsOignons', 960, 456, 26], ['ail', 672, 408, 24], ['basPommesDeTerre', 768, 312, 14],
    ['patatesDouces', 672, 120, 3], ['coteBalance', 1152, 360, 22],
  ]) {
    nav.setPose('free', view, 1440);
    camera.updateMatrixWorld();
    root.traverse((node) => { if (node.isLOD) node.update(camera); });
    caster.setFromCamera({ x: x / 720 - 1, y: 1 - y / 500 }, camera);
    const ray = caster.ray, id = positions[number - 1].productId;
    const editor = editors.find((e) => e.ids.includes(id));
    const target = editor.ids.indexOf(id), source = target === 0 ? 1 : 0;
    const hits = editors.map((e) => e.pick(ray)).filter(Boolean).sort((a, b) => a.distance - b.distance);
    assert.deepEqual(hits[0]?.item, editor.itemById(id), view);
    assert.ok(hits[0].distance < (fixtures.pick(ray)?.distance ?? Infinity), view);
    const swap = editor.destination(ray, source, () => false, []);
    assert.equal(swap?.locations[source].slot, target, view);
    assert.equal(swap.locations[target].slot, source, view);
  }
});

test('floor drops keep the end plates and the rear price clip of each crate and copy clear of the wall', (t) => {
  t.after(() => editors.forEach((editor) => editor.load({})));
  const wall = { x: 0.49, z: -0.03, w: 2, d: 0.06 };
  for (const { productId, type, half } of positions) {
    const editor = editors.find((e) => e.ids.includes(productId));
    const drop = (z, id = productId) => editor.destination(
      new THREE.Ray(new THREE.Vector3(0.49, 3, z), new THREE.Vector3(0, -1, 0)),
      editor.ids.indexOf(id), () => false, [wall]);
    const pose = { x: 0.49, z: 0.8, yaw: 0 };
    editor.load({ [productId]: pose });
    assert.equal(drop(half ? 0.1463 : 0.2924), null, type);
    assert.ok(drop(half ? 0.171 : 0.311), type);
    if (type === 'rougeBio' || type === 'mignonne') {
      const tight = half ? 0.165 : 0.305;
      assert.equal(drop(tight), null, type);
      editor.load({ [productId]: { ...pose, yaw: Math.PI } });
      assert.ok(drop(tight), type);
      editor.load({ 'copy-1': pose }, { 'copy-1': productId });
      assert.equal(drop(tight, 'copy-1'), null, type);
    }
    editor.load({});
  }
});

test('the front price rail and both loose bags block moving the stand into the stockroom wall', (t) => {
  const fixtures = createFixtureEditor(root, [rack], room.bounds, {});
  t.after(() => fixtures.dispose());
  const z = -1.894;
  const fits = (x, offset) => fixtures.fitsAmong(fixtures.entries.get(stand.id), { x, z, yaw: -Math.PI / 2 },
    [{ x: 0.03, z: z + offset, w: 0.06, d: 0.35 }]);
  assert.equal(fits(0.71458, 0), false);
  assert.equal(fits(0.76, 0), true);
  for (const side of [-1, 1]) {
    assert.equal(fits(0.76, side * 1.268), false);
    assert.equal(fits(0.81057, side * 1.268), true);
  }
  assert.equal(fixtures.floorObstacles().length, 1);
});
