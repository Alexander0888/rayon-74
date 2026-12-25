import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeRack } from '../src/features/visit/carrot/fixtures.js';
import { carrotStand } from '../src/features/visit/carrot/layout.js';
import { createCameraNavigation } from '../src/features/visit/christmas/cameraNavigation.js';
import { makeScale, scaleBounds } from '../src/features/visit/equipment/balance.js';
import { islandRolls, islandScales, rollMounts, scaleSize } from '../src/features/visit/equipment/layout.js';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { localOffset, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { herbScale, herbColumn } from '../src/features/visit/groceries/layout.js';
import { makeLocalSign } from '../src/features/visit/pear/localSign.js';
import { room, roomPlan, roomViews, inRoom } from '../src/features/visit/room/plan.js';
import { mushroomStand } from '../src/features/visit/salads/layout.js';

const material = (props, physical = false) =>
  physical ? new THREE.MeshPhysicalMaterial(props) : new THREE.MeshStandardMaterial(props);
const stock = {
  material,
  paint: (color) => material({ color }),
  textures: {},
  scaleBody: material(),
  scaleSteel: material(),
  scaleScreen: new THREE.MeshBasicMaterial(),
};
const texture = new THREE.Texture();
const near = (x, y, eps = 1e-6) => assert.ok(Math.abs(x - y) < eps, x + ' ≠ ' + y);
function meshes(root, name) {
  const result = [];
  root.traverseVisible((mesh) => {
    if (mesh.isMesh && mesh.geometry.name === name) result.push(mesh);
  });
  return result;
}
function rack(id, pose = { x: 0, z: 0, yaw: 0 }) {
  const columns = room.stands[id][3];
  const stand = {
    id,
    ...pose,
    columns,
    w: columns * 0.4 + 0.1,
    d: 1.25,
    y: 0.68,
    slope: 0.35,
    dispensers: islandRolls[id],
  };
  const { group, proxy, overhangs } = makeRack(stock, texture, stand);
  return { ...stand, height: 1.14, node: group, proxy, overhangs };
}
const ray = (x, y, z = 1) => new THREE.Ray(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0, -1));

test('the five cabinet footprints clear their neighbours at each provisional floor pitch', () => {
  for (const pitch of [0.58, 0.6, 0.624]) {
    const plan = roomPlan(pitch);
    const scales = { ...islandScales(plan), [herbScale.id]: inRoom(herbScale, false, plan) };
    assert.deepEqual(Object.keys(scales), [
      'choux-scale',
      'fruit-scale',
      'berry-scale',
      'citrus-scale',
      'herb-scale',
    ]);
    const cases = Object.values(plan.stands).map(([x, z, yaw, n]) => ({ x, z, yaw, w: n * 0.4 + 0.1, d: 1.25 }));
    cases.push({ ...inRoom(herbColumn, false, plan), radius: herbColumn.radius });
    for (const [id, pose] of Object.entries(scales)) {
      for (const other of cases) {
        assert.equal(overlapsFootprint({ ...pose, ...scaleSize }, other), false, id);
      }
      const { x, z } = worldOffset(pose, 0, 0.6);
      assert.ok(
        cases.every((item) => !overlapsFootprint({ x, z, radius: 0.135 }, item)),
        id,
      );
    }
  }
});

test('the pressed pan has a recessed floor, continuous lip and real support, and the door is cut through', () => {
  const node = makeScale(stock, true);
  node.updateMatrixWorld();
  const [pan] = meshes(node, 'Plateau de pesée en inox');
  const [plate] = meshes(node, 'Plateforme de la balance');
  const [body] = meshes(node, 'Balance · socle et terminal');
  const [screen] = meshes(node, 'FreshWay · choix du contenant');
  assert.equal(meshes(node, 'Étiquette témoin').length, 1);
  assert.equal(meshes(makeScale(stock), 'Étiquette témoin').length, 0);
  const box = (mesh) => new THREE.Box3().setFromObject(mesh);
  near(box(body).min.y, 0);
  near(box(pan).min.y, box(plate).max.y);
  near(box(pan).max.x - box(pan).min.x, 0.4);
  near(box(pan).max.z - box(pan).min.z, 0.29);
  const cast = new THREE.Raycaster();
  const top = (x, z) => {
    cast.set(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0));
    return cast.intersectObject(pan)[0].point.y;
  };
  near(top(0, 0.06), 0.838);
  for (const s of [-1, 1]) {
    near(top(s * 0.192, 0.06), 0.884);
    near(top(0, 0.06 + s * 0.137), 0.884);
    assert.ok(top(s * 0.177, 0.06) > 0.856);
  }
  cast.ray.copy(ray(0, 0.607));
  assert.ok(cast.intersectObject(body)[0].point.z < 0.15);
  cast.ray.copy(ray(0, 0.574));
  assert.ok(cast.intersectObject(body)[0].point.z > 0.17);
  const transform = new THREE.Matrix4();
  screen.getMatrixAt(0, transform);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(transform);
  near(normal.y, Math.sin(0.426));
  assert.ok(normal.z > 0.9);
  const printed = meshes(node, 'Étiquette témoin')[0];
  assert.ok(box(screen).max.x < box(printed).min.x);
  node.traverse((part) => {
    if (!part.isMesh) return;
    for (const attr of Object.values(part.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
  });
});

test('ten dispensers mount flush on eight stands and the long bag falls outside the bins', () => {
  const stands = [carrotStand, mushroomStand, ...Object.keys(room.stands).map((id) => rack(id))];
  const sides = stands.map((stand) => rollMounts(stand).map((m) => m.side));
  assert.deepEqual(sides, [[-1], [1], [1], [-1], [-1, 1], [1], [-1], [-1, 1], [], []]);
  for (const stand of stands) {
    const holders = rollMounts(stand);
    const node = stand.node ?? makeRack(stock, texture, stand).group;
    const rolls = node.children.filter((o) => o.name === 'Distributeur de sacs');
    assert.equal(rolls.length, holders.length);
    for (const [i, holder] of rolls.entries()) {
      const { side, film } = holders[i];
      assert.equal(meshes(holder, 'Dévidoir en acier plié').length, 1);
      const [clamp] = meshes(holder, 'Étrier de fixation');
      const [spool] = meshes(holder, 'Rouleau et mandrin creux');
      const [sheet] = meshes(holder, 'Sachet · ' + film);
      const clampBox = new THREE.Box3().setFromBufferAttribute(clamp.geometry.attributes.position);
      const contact = side === 1 ? clampBox.min.x : clampBox.max.x;
      near((holder.position.x + contact) * side, stand.w / 2);
      assert.ok(holder.position.y + clampBox.max.y < 0.55);
      const roll = new THREE.Box3().setFromBufferAttribute(spool.geometry.attributes.position);
      near(roll.max.x - roll.min.x, 0.324);
      assert.ok(roll.max.y < 0.054 && roll.min.y > -0.054);
      assert.ok(sheet.material.transparent && !sheet.material.depthWrite);
      const points = sheet.geometry.attributes.position;
      let bottom = 0;
      for (let j = 0; j < points.count; j++) {
        bottom = Math.min(bottom, points.getY(j));
        assert.ok(Number.isFinite(points.getX(j) + points.getY(j) + points.getZ(j)));
        if (holder.position.y + points.getY(j) < 0.7)
          assert.ok(holder.position.z + points.getZ(j) > stand.d / 2, 'film against cheek');
      }
      if (film === 'long') assert.ok(bottom < -0.34);
      else assert.ok(bottom > -0.2);
    }
  }
});

test('a projecting roll can select its stand, stops a walker and stays bolted on rotated copies', () => {
  const stand = rack('potatoes');
  const editor = createFixtureEditor(new THREE.Group(), [stand], room.bounds, {});
  assert.equal(editor.pick(ray(1.405, 0.92)).item.id, stand.id);
  assert.equal(editor.pick(ray(1.405, 0.42)), null);
  assert.equal(editor.pathOpen(1.43, 0.57), false);
  assert.equal(editor.pathOpen(1.43, 0), true);
  const pose = { x: 4, z: 4, yaw: Math.PI / 2 };
  editor.commit(stand.id, pose);
  const copy = editor.copyDestination(stand.id, []);
  assert.ok(copy);
  editor.apply({ potatoes: pose, 'copy-1': copy }, { 'copy-1': stand.id });
  for (const [id, placement] of [
    [stand.id, pose],
    ['copy-1', copy],
  ]) {
    const instance = editor.entries.get(id);
    const mouths = instance.node.children.filter((o) => o.name === 'Distributeur de sacs');
    assert.equal(mouths.length, 2);
    for (const [index, mount] of rollMounts(stand).entries()) {
      const { x, z } = worldOffset(placement, mount.x, mount.z);
      const point = mouths[index].getWorldPosition(new THREE.Vector3());
      near(point.x, x);
      near(point.z, z);
      near(point.y, mount.y);
    }
  }
  editor.apply({});
  assert.deepEqual([...editor.entries.keys()], ['potatoes']);
  near(stand.node.rotation.y, 0);
  editor.dispose();
});

test('a sign foot below a roll is allowed but an upright in the same space is blocked in either direction', () => {
  const stand = rack('pear-stand');
  const sign = makeLocalSign(stock, texture);
  const x = -stand.w / 2 - 0.262;
  const makeScene = (z) => {
    sign.node.position.set(x, 0, z);
    sign.node.rotation.y = 0;
    return createFixtureEditor(new THREE.Group(), [stand, sign], room.bounds, {});
  };
  const low = makeScene(0.38);
  assert.ok(low.rotate(stand.id, 0, []));
  assert.ok(low.rotate(sign.id, 0, []));
  low.dispose();
  const aligned = makeScene(0.56);
  assert.equal(aligned.rotate(stand.id, 0, []), null);
  assert.equal(aligned.rotate(sign.id, 0, []), null);
  aligned.dispose();
});

test('screen, frame and tray pick the balance, daylight through the post does not', () => {
  const station = {
    id: 'fruit-scale',
    node: makeScale(stock, true),
    ...scaleSize,
    ...scaleBounds,
    height: scaleSize.y,
  };
  const editor = createFixtureEditor(new THREE.Group(), [station], room.bounds, {});
  for (const [x, y] of [
    [0, 1.21],
    [0.29, 1.2],
    [0.19, 0.86],
    [0.17, 1.02],
    [0.075, 0.99],
  ]) {
    assert.equal(editor.pick(ray(x, y)).item.id, station.id);
  }
  assert.equal(editor.pick(ray(-0.06, 1.01)), null);
  const copy = editor.copyDestination(station.id, []);
  editor.apply({ 'copy-1': copy }, { 'copy-1': station.id });
  assert.equal(editor.pick(ray(copy.x + 0.29, 1.2, copy.z + 0.3)).item.id, 'copy-1');
  editor.dispose();
});

test('both close-ups and walk entries turn with a moved fixture', () => {
  const views = roomViews();
  for (const id of ['ecranBalance', 'sacsBananes', 'sacsAil', 'balanceHerbes']) {
    const { fixture, eye, target, start } = views[id];
    const [x, z, yaw] = room.stands[fixture] ?? [];
    const initial = fixture === herbScale.id ? inRoom(herbScale) : (islandScales(room)[fixture] ?? { x, z, yaw });
    const moved = { x: 3, z: 6, yaw: initial.yaw + Math.PI / 2 };
    const camera = new THREE.PerspectiveCamera(),
      orbit = new OrbitControls(camera);
    const navigation = createCameraNavigation({
      camera,
      orbit,
      views,
      showDepartment: true,
      bounds: room.bounds,
      fixtures: { entries: new Map([[fixture, { initial }]]), location: () => moved },
      canWalk: () => true,
    });
    const check = (point, [x, y, z]) => {
      const local = localOffset(initial, x, z),
        expected = worldOffset(moved, local.x, local.z);
      near(point.x, expected.x);
      near(point.y, y);
      near(point.z, expected.z);
    };
    navigation.resize(390, 844);
    navigation.setPose('free', id, 390);
    check(camera.position, eye);
    check(orbit.target, target);
    navigation.setPose('walk', id, 390);
    check(camera.position, [start.x, 1.57, start.z]);
  }
});

test('distance changes detail, keeping the same exposed pan, roll axis, film silhouette and screen', () => {
  const scale = makeScale(stock, true);
  const dispenser = rack('potatoes').node.children.find(
    (n) => n.name === 'Distributeur de sacs' && n.position.x > 0,
  );
  const camera = new THREE.PerspectiveCamera();
  for (const fixture of [scale, dispenser]) {
    const lod = fixture.isLOD ? fixture : fixture.children.find((n) => n.isLOD);
    const inspect = (distance) => {
      camera.position.set(0, 1, distance);
      camera.updateMatrixWorld();
      fixture.updateMatrixWorld(true);
      lod.update(camera);
      const surfaces = {};
      let triangles = 0;
      fixture.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        mesh.computeBoundingBox();
        surfaces[mesh.geometry.name] = mesh.boundingBox;
        triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
      });
      return { surfaces, triangles };
    };
    const near = inspect(1),
      far = inspect(12);
    assert.ok(far.triangles < near.triangles * 0.47);
    assert.deepEqual(Object.keys(far.surfaces), Object.keys(near.surfaces));
    for (const [name, box] of Object.entries(far.surfaces)) {
      const original = near.surfaces[name];
      assert.ok(box.min.distanceTo(original.min) < 0.012 && box.max.distanceTo(original.max) < 0.012, name);
    }
  }
});
