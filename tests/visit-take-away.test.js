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
import { placeTakeAway } from '../src/features/visit/room/takeAway/display.js';
import { charcuterie, inTakeAway, sectionPose } from '../src/features/visit/room/takeAway/layout.js';
import { fixedGauges, sampleSlots } from '../src/features/visit/room/takeAway/saladSample.js';
import { bowlGauge, gaugeLayout } from '../src/features/visit/room/takeAway/gauges.js';
import {
  caseProfile, heatedShelves, panelJoints, saladBay, saladShelves, sideBaskets, trayRecess, wireRadius,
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
          if (a) assert.ok(u + 1e-6 >= a * depth, id + ' left');
          if (b) assert.ok(u - 1e-6 <= span - b * depth, id + ' right');
        }
      }
    });
  }
  editor.dispose();
});

test('the four clear fields keep the open deck and a single row above the stepped rails', () => {
  const [base, second, third, top] = saladShelves;
  assert.equal(saladShelves.length, 4);
  assert.ok(base.front > caseProfile.grille[1] && base.front > caseProfile.glass.back);
  assert.deepEqual(saladShelves.map(s => s.lip), [-.065, .465, .565, .655]);
  assert.deepEqual(saladShelves.map(s => Math.round(s.depth * 1000)), [835, 395, 365, 205]);
  assert.deepEqual(saladShelves.map(s => sideBaskets(s).length), [4, 2, 2, 1]);
  near((saladBay.right - saladBay.left) / saladBay.columns, .200);
  near(second.lip - .0085 - base.front, .4045);
  assert.ok(base.back - second.lip > 2 * bowlGauge.diameter);
  assert.ok(third.back < trayRecess.liner && trayRecess.liner < caseProfile.rear);
  assert.ok(top.depth < 1.2 * bowlGauge.diameter);
  near(top.clearance, .194);
  for (const level of saladShelves) {
    assert.ok(level.front >= level.lip + .02 && level.back < caseProfile.rear);
    for (const b of sideBaskets(level)) {
      assert.ok(b.front - wireRadius >= level.front && b.end + wireRadius < caseProfile.liner);
      assert.ok(b.left - wireRadius > (b.end + wireRadius) * Math.tan(Math.PI / 8));
      assert.ok(b.right + wireRadius < level.left || b.left - wireRadius > level.right);
    }
  }
});

test('full-size envelopes clear each other, the grille, wires, returns and the next display', () => {
  const [base, second, third, top] = saladShelves;
  const checks = gaugeLayout();
  const on = (level, kind = 'bowl') => checks.filter(c => c.level === level && c.kind === kind);
  near(bowlGauge.diameter, .186);
  near(bowlGauge.height, .0586);
  near(bowlGauge.step, .052);
  for (const level of saladShelves) {
    const shapes = sideBaskets(level).map(b => [b.left - wireRadius, b.right + wireRadius,
      b.front - wireRadius, b.end + wireRadius]);
    for (const c of checks.filter(g => g.level === level)) {
      const x = c.u - c.w / 2, right = x + c.w, front = c.depth - c.d / 2, end = front + c.d;
      assert.ok(c.h < level.clearance && front >= level.front && end <= level.back);
      assert.ok(x > end * Math.tan(Math.PI / 8));
      if (c.kind === 'box') assert.ok(x > level.right && right < panelJoints[2]);
      else assert.ok(x >= level.left && right <= level.right);
      if (end > caseProfile.liner) assert.ok(x > trayRecess.left && right < trayRecess.right);
      shapes.push([x, right, front, end]);
    }
    for (const [i, a] of shapes.entries()) for (const b of shapes.slice(i + 1)) {
      assert.ok(Math.max(b[0] - a[1], a[0] - b[1], b[2] - a[3], a[2] - b[3]) > .002);
    }
  }
  const firstRow = on(base).filter(c => c.depth === on(base)[0].depth);
  assert.equal(firstRow.length, 6);
  assert.equal(on(base).length, 24);
  const avocado = on(base, 'avocado');
  assert.equal(avocado.length, 3);
  const edge = firstRow.at(-1).u + bowlGauge.diameter / 2;
  const basket = sideBaskets(base).find(b => b.left > base.right);
  assert.ok(avocado[0].u - avocado[0].w / 2 > edge);
  assert.ok(basket.left - wireRadius - edge >= .175);
  assert.equal(on(base, 'box').length, 7);
  near(on(second)[0].h, .1626);
  assert.deepEqual(on(third).map(c => c.count), [2, 2]);
  assert.equal(on(third, 'square').length, 4);
  for (const c of on(third)) {
    near(c.h, .1106);
    const front = on(third, 'square').find(g => Math.abs(c.u - g.u) < .085);
    near(c.depth - c.d / 2 - front.depth - front.d / 2, .005);
    // After the front tray is removed, the entire rear pair clears the lip.
    assert.ok(c.h + .050 < third.clearance);
  }
  assert.equal(on(top).length, 5);
  assert.ok(on(top).at(-1).u - bowlGauge.diameter / 2 > panelJoints[1]);
  assert.equal(new Set(on(top).map(c => c.depth)).size, 1);
});

test('the third shelf extends under both rear stacks, but the recess stops at the uprights', () => {
  const { editor, at } = scene(.6);
  const { node } = editor.entries.get('traiteur');
  const [, , third] = saladShelves;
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
  const down = new Vector3(0, -1, 0), back = new Vector3(0, 0, 1);
  for (const { level, u, depth, w, d } of gaugeLayout()) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      near(distance(at(u + x * w / 2, depth + z * d / 2, level.y + .01), down), .01);
    }
  }
  for (const u of [1.490, 1.685]) {
    near(distance(at(u, .8, third.y + .08), back), trayRecess.liner - .8);
    near(distance(at(u, .8, third.y - .08), back), caseProfile.liner - .8);
  }
  for (const u of [.50, 1.86]) {
    near(distance(at(u, .8, third.y + .08), back), caseProfile.liner - .8);
  }
  editor.dispose();
});

test('only the remaining gauges occupy the rear deck and unconverted upper positions', () => {
  const { editor, space, at, room } = scene(.60);
  const { node } = editor.entries.get('traiteur');
  const [, second, , top] = saladShelves;
  const matrix = new Matrix4(), point = new Vector3(), rows = new Set(), caps = [];
  node.traverse(mesh => {
    if (!mesh.userData.parts || mesh.geometry.type !== 'LatheGeometry') return;
    mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox;
    if (Math.abs(bounds.max.x - .093) > 1e-6) return;
    for (let i = 0; i < mesh.count; i++) {
      if (mesh.userData.parts[i] !== 'emporter-gabarits') continue;
      mesh.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
      const depth = Math.round((point.z - room.takeAway.origin.z) * 1000);
      if (point.y + bounds.max.y < second.y) rows.add(depth);
      caps.push([room.takeAway.origin.x - point.x, depth, point.y + bounds.max.y]);
    }
  });
  assert.deepEqual([...rows], [727]);
  for (const seat of sampleSlots) {
    if (seat.level === saladShelves[0] && seat.kind === 'bowl') rows.add(Math.round(seat.depth * 1000));
  }
  assert.deepEqual([...rows].sort(), [148, 341, 534, 727]);
  assert.ok(341 + 93 < second.lip * 1000 && 727 - 93 > second.lip * 1000);
  const bowls = fixedGauges.filter(g => g.kind === 'bowl');
  assert.equal(caps.length, bowls.reduce((n, g) => n + g.count, 0));
  for (const g of bowls) for (let k = 0; k < g.count; k++) {
    const h = g.level.y + .0586 + k * .052;
    assert.ok(caps.some(([u, d, y]) => Math.abs(u - g.u) < 1e-5 &&
      Math.abs(d - g.depth * 1000) < .51 && Math.abs(h - y) < 1e-5));
  }
  assert.ok(space.clear(at(2, .26, .90)));
  assert.ok(!space.clear(at(2, second.front, second.y)));
  assert.ok(!space.clear(at(2, top.front, top.y)));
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
    assert.deepEqual(labels, ['Plats cuisinés', 'Plats cuisinés', 'Desserts', 'Conveniences']);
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
