import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, Matrix4, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three';
import { createFixtureEditor } from '../src/features/visit/fixtureEditor.js';
import { containsFootprint, overlapsFootprint, worldOffset } from '../src/features/visit/floorGeometry.js';
import { eyeHeight, flightHeight } from '../src/features/visit/mobile/motion.js';
import { landing, landingAim } from '../src/features/visit/mobile/landing.js';
import { roomSpaceFactory } from '../src/features/visit/mobile/obstacles.js';
import { roomFixtures } from '../src/features/visit/room/kit.js';
import { roomPlan, roomViews } from '../src/features/visit/room/plan.js';
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { charcuterie, inTakeAway, sectionPose } from '../src/features/visit/room/takeAway/layout.js';
import { caseProfile, heatedShelves, saladBay, saladShelves, sideBaskets } from '../src/features/visit/room/takeAway/shelves.js';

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

test('six independent sizing positions clear the two side baskets and the rails', () => {
  assert.equal(saladShelves.length, 4);
  const [base, upper] = saladShelves;
  const diameter = .184, height = .06;
  assert.ok(base.front > caseProfile.grille[1] && base.front > caseProfile.glass.back);
  for (const [i, shelf] of saladShelves.entries()) {
    assert.ok(shelf.front >= shelf.lip + .02 && shelf.back < caseProfile.rear);
    assert.ok(shelf.left > saladBay.baskets[0][1] && shelf.right < saladBay.baskets[1][0]);
    assert.ok(shelf.width / 6 > diameter);
    assert.equal(Math.floor(shelf.depth / diameter), [4, 2, 1, 1][i]);
    if (i) assert.ok(shelf.depth < saladShelves[i - 1].depth);
    for (const basket of sideBaskets(shelf)) {
      assert.ok(basket.end < shelf.back && basket.front >= shelf.front);
      assert.ok(basket.left - .003 > basket.end * Math.tan(Math.PI / 8));
    }
    assert.ok(shelf.clearance > 2 * height);
  }
  assert.ok(upper.clearance > 3 * height);
  assert.ok(upper.lip - .0085 - base.front > 2 * diameter);
  assert.ok(base.back - upper.lip > 2 * diameter);
  assert.ok(saladShelves[3].depth < 1.2 * diameter);
  near(saladShelves[3].clearance, .194);
});

test('the deck extends behind the first rail and the top fits one row of lidded gauges', () => {
  const { editor, space, at, room } = scene(.60);
  const { node } = editor.entries.get('traiteur');
  const [deck, second, , top] = saladShelves;
  const matrix = new Matrix4(), point = new Vector3();
  const rows = new Set(), upper = new Set();
  node.traverse(mesh => {
    if (!mesh.userData.parts || mesh.geometry.type !== 'CylinderGeometry') return;
    for (let i = 0; i < mesh.count; i++) {
      if (mesh.userData.parts[i] !== 'emporter-gabarits') continue;
      mesh.getMatrixAt(i, matrix);
      if (Math.abs(matrix.elements[0] - .092) > 1e-6) continue;
      point.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      const depth = Math.round((point.z - room.takeAway.origin.z) * 1000);
      if (point.y < second.y) rows.add(depth);
      if (point.y > top.y) upper.add(depth);
    }
  });
  assert.deepEqual([...rows], [148, 341, 534, 727]);
  assert.ok(341 + 92 < second.lip * 1000 && 727 - 92 > second.lip * 1000);
  assert.equal(upper.size, 1);
  const [depth] = upper;
  assert.ok(depth - 92 >= top.front * 1000 && depth + 92 <= top.back * 1000);
  // The old shallow step must not block approach above the deck.
  assert.ok(space.clear(at(2, .26, .90)));
  assert.ok(!space.clear(at(2, second.front, second.y)));
  assert.ok(!space.clear(at(2, top.front, top.y)));
  editor.dispose();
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
      if (front.z - back.z > .50 && matrix.elements[0] > 1) plates.push(front.y);
    }
  });
  assert.equal(plates.length, 5);
  assert.ok(heatedShelves.slope > 0 && heatedShelves.slope < .12);
  plates.forEach((y, i) => near(y, heatedShelves.frontHeights[i]));
  editor.dispose();
});

test('walk both ways past the column, bevels and bin with the actual desktop and touch obstacles', () => {
  for (const pitch of pitches) {
    const { room, editor, space, at, labels } = scene(pitch);
    assert.deepEqual(labels, ['Plats cuisinés', 'Salades', 'Plats cuisinés', 'Desserts', 'Conveniences']);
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
