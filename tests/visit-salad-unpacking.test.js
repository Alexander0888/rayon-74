import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { createBowlKit } from '../src/features/visit/room/saladBowls/packaging.js';
import { dressings } from '../src/features/visit/room/saladBowls/labels.js';
import { vessel } from '../src/features/visit/room/saladBowls/inspection/vessel.js';
import { unpacking, times } from '../src/features/visit/room/saladBowls/inspection/unpack.js';
import { direction, frames } from '../src/features/visit/room/saladBowls/inspection/director.js';
import { placement, frameCamera, portraitView } from '../src/features/visit/room/saladBowls/inspection/view.js';
import { stockMeshes } from '../src/features/visit/groceries/stockMeshes.js';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/shelf.js';
import { inspectionSource } from '../src/features/visit/room/saladBowls/inspection/source.js';
import { inspectionSession } from '../src/features/visit/room/saladBowls/inspection/session.js';
import { clips, crossed, createFoley } from '../src/features/visit/room/saladBowls/inspection/sound.js';

const kit = createBowlKit();
test.after(() => kit.dispose());
const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, a + ' vs ' + b);
function forward(driver, seconds) {
  for (let j = 0; j < Math.floor(seconds * 60); j++) driver.tick(1 / 60);
}
function raised(reduced = false) {
  const d = direction(reduced);
  d.prepared();
  forward(d, 2);
  assert.equal(d.state.phase, 'closed');
  return d;
}

for (const type of ['rampon', 'bianca'])
  test(
    type +
      ' · film spreads around the entire circumference, paper rolls from the free end and goes back to the foot',
    () => {
      const root = new T.Group(),
        pack = vessel(kit.create(dressings[type]), root);
      const { paper, seek } = unpacking({ pack, materials: { cover: {} } });
      const label = pack.body.children.find((m) => m.name === 'label');
      const slot = label.geometry.attributes.position.array.slice();
      const old = paper.surface.attributes.position.array.slice();
      const badge = paper.disk.attributes.position.array.slice();
      const dome = pack.shell.geometry.attributes.position.array.slice();
      const v = new T.Vector3();
      near(paper.length, 217.4532, 0.001);
      for (let j = 0; j <= 90; j++) {
        const p = seek((j / 90) * times.paperEnd);
        let arc = 0;
        const { position } = paper.surface.attributes;
        for (let k = 0; k < paper.path.length; k++) {
          const cell = paper.path[k];
          if (k > 0) arc += Math.hypot(cell.Y - paper.path[k - 1].Y, cell.Z - paper.path[k - 1].Z);
          if (cell.dist >= p.peel * paper.length) {
            const i = 3 * (k * 11 + 5);
            for (let d = 0; d < 3; d++) near(position.array[i + d], old[i + d], 1e-8);
          }
        }
        near(arc, paper.length, 1e-7);
        const i = 50 * 19 + 9;
        v.fromBufferAttribute(paper.disk.attributes.position, i);
        const cell = paper.path.find((p) => p.dist >= paper.sealAt);
        assert.ok(Math.hypot(v.z * 1000 - cell.Z, v.y * 1000 - cell.Y) < 0.69);
        assert.deepEqual(slot, label.geometry.attributes.position.array);
      }
      // The freed tail must leave the recess underneath the cardboard ring.
      // In the middle of the exit the inside edge used to sweep through it.
      let belowFoot = 0;
      for (let k = 0; k <= 80; k++) {
        seek(times.paperEnd + (0.57 * k) / 80);
        root.updateMatrixWorld(true);
        const p = paper.surface.attributes.position;
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j).applyMatrix4(pack.tape.matrixWorld);
          const r = Math.hypot(v.x, v.z);
          if (r >= 0.0798 && r <= 0.0816) {
            belowFoot++;
            assert.ok(v.y < 0);
          }
        }
      }
      assert.ok(belowFoot > 20);
      const lid = pack.shell.geometry.attributes.position;
      for (let k = 0; k <= 164; k++) {
        seek(times.skirt + ((times.lift - times.skirt) * k) / 164);
        for (let j = 0; j < 10; j++)
          for (let i = 0; i < 128; i++) {
            v.fromBufferAttribute(lid, 128 * j + i + lid.count / 2);
            const h = v.y + pack.lid.position.y;
            if (h >= 0.046 && h <= 0.0487) assert.ok(Math.hypot(v.x, v.z) > 0.0907);
          }
      }
      for (let i = 0; i < 128; i++) {
        v.fromBufferAttribute(lid, i).applyMatrix4(pack.lid.matrixWorld);
        assert.ok(v.y > 0.0505);
      }
      seek(times.end);
      assert.ok(!pack.lid.visible && !pack.strip.visible);
      for (let i = 125; i >= 0; i--) seek((times.end * i) / 125);
      assert.deepEqual(paper.surface.attributes.position.array, old);
      assert.deepEqual(paper.disk.attributes.position.array, badge);
      assert.deepEqual(pack.shell.geometry.attributes.position.array, dome);
      assert.ok(pack.lid.visible && pack.strip.visible && label.visible);
      near(pack.lid.position.length(), 0);
      assert.equal(pack.lid.children.length, 5);
      root.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    },
  );

test('the first idle frame cannot accidentally complete an action; pausing and resuming preserve manual control', () => {
  const d = raised(),
    q = d.state;
  d.action();
  d.tick(0);
  assert.equal(q.phase, 'opening');
  d.action();
  forward(d, 0.98);
  near(q.time, 58 / 60);
  d.pause();
  forward(d, 3);
  assert.equal(q.paused, true);
  near(q.time, 58 / 60);
  d.cancelCamera();
  q.view.yaw = 1.27;
  q.view.zoom = 3;
  d.pause();
  forward(d, 6);
  assert.equal(q.phase, 'open');
  near(q.view.yaw, 1.27);
  near(q.view.zoom, 3);
  const stable = JSON.stringify(q);
  forward(d, 8);
  assert.equal(JSON.stringify(q), stable);
  assert.equal(d.needsFrame, false);
  d.action();
  forward(d, 5);
  assert.equal(q.phase, 'closed');
  near(q.time, 0);
  d.action();
  forward(d, 1);
  assert.equal(q.phase, 'opening');
});

test('an upside-down macro recovers on the short path and keeps a suitable view unchanged', () => {
  const d = raised(),
    v = d.state.view;
  v.yaw = Math.PI * 2 - 0.18;
  v.elevation = -1.47;
  v.zoom = 9;
  v.x = 2;
  d.action();
  forward(d, 0.29);
  near(d.state.time, 0);
  assert.ok(d.state.view.yaw > 6.1 && d.state.view.yaw < Math.PI * 2);
  forward(d, 0.6);
  near(d.state.view.zoom, 1);
  near(d.state.view.x, 0);
  const a = raised();
  a.state.view.yaw = 0.673;
  a.action();
  forward(a, 0.72);
  near(a.state.view.yaw, 0.673);
  near(a.state.time, 43 / 60);
});

test('exit from each beat uses the current progress and never schedules another opening', () => {
  for (const t of [0, 0.41, 1.39, 2.49, 2.88, 3.21, 5]) {
    const d = raised();
    d.action();
    forward(d, t);
    d.pause();
    const at = d.state.time;
    d.exit();
    d.exit();
    d.action();
    assert.equal(d.state.phase, 'returning');
    assert.equal(d.state.time, at);
    let previous = at;
    for (let i = 0; i < 150; i++) {
      d.tick(1 / 60);
      assert.ok(d.state.time <= previous);
      previous = d.state.time;
    }
    assert.equal(d.state.phase, 'done');
    near(d.state.progress, 0);
  }
  const d = direction();
  forward(d, 0.24);
  const progress = d.state.progress;
  d.exit();
  d.prepared();
  near(d.state.progress, progress);
  forward(d, 0.8);
  assert.equal(d.state.phase, 'done');
});

test('reduced motion has manual static steps through both directions', () => {
  const d = raised(true);
  for (const step of [...frames.slice(1), ...frames.slice(0, -1).reverse()]) {
    d.action();
    d.tick(4);
    assert.equal(d.state.time, step);
    assert.equal(d.needsFrame, false);
  }
  assert.equal(d.state.phase, 'closed');
  d.exit();
  assert.equal(d.state.phase, 'done');
});

test('a moving stock batch can hide one accessible ID and its own contact, then restore every matrix', () => {
  const shelf = createSaladShelf();
  const root = new T.Group();
  const pieces = [
    { id: 'a', type: 'bianca', variant: 0 },
    { id: 'b', type: 'bianca', variant: 1 },
    { id: 'c', type: 'rampon', variant: 2 },
    { id: 'd', type: 'bianca', variant: 0 },
  ];
  const stock = stockMeshes(root, pieces, shelf.templates);
  const matrices = [
    [-0.2, 0],
    [0, 0],
    [0.2, 0],
    [-0.2, 0.052],
  ].map(([x, y], i) => new T.Matrix4().makeRotationY(0.28 * i).setPosition(x, y, 0.06));
  matrices.forEach((m, i) => stock.set(i, m));
  stock.update(true);
  const foot = [];
  const source = inspectionSource({
    root,
    stock,
    pieces,
    templates: shelf.templates,
    readPose: (i) => matrices[i],
    accessible: (i) => i > 0,
    shadow: (i, visible) => foot.push([i, visible]),
  });
  const hit = (x) => source.pick(new T.Raycaster(new T.Vector3(x, 0.4, 0.06), new T.Vector3(0, -1, 0)));
  assert.equal(hit(-0.2), 'd');
  assert.equal(source.take('a'), undefined);
  assert.equal(hit(0.2), 'c');
  assert.equal(hit(0), 'b');
  for (const id of ['d', 'c', 'b']) {
    const before = root.children.map((m) => m.instanceMatrix.array.slice());
    const target = source.take(id);
    assert.equal(source.lookup(id).visible, false);
    assert.ok(target.local.equals(matrices[target.index]));
    assert.equal(source.take('c'), undefined);
    const changed = root.children.reduce((sum, m, j) => {
      let n = 0;
      for (let i = 0; i < m.count; i++) if (m.instanceMatrix.array[i * 16 + 13] !== before[j][i * 16 + 13]) n++;
      return sum + n;
    }, 0);
    assert.equal(changed, 11);
    target.restore();
    target.restore();
    root.children.forEach((m, j) => assert.deepEqual(m.instanceMatrix.array, before[j]));
    assert.equal(source.lookup(id).visible, true);
  }
  assert.deepEqual(foot, [
    [3, false],
    [3, true],
    [2, false],
    [2, true],
    [1, false],
    [1, true],
  ]);
  shelf.dispose();
});

test('camera projection matches the carried object during handoff and travel clears glass and neighbour', () => {
  const camera = new T.PerspectiveCamera(30, 1.71, 0.003, 7);
  camera.position.set(0, 0.45, 0.41);
  camera.lookAt(0, 0.04, 0);
  camera.updateMatrixWorld();
  const local = camera.clone();
  const source = {
    world: new T.Matrix4().makeRotationY(0.13).setPosition(0.102, 0, 0.005),
    template: { size: kit.size },
    clearance: { lift: 0.082, forward: 0.235 },
  };
  for (let i = 0; i <= 100; i++) {
    const progress = i / 100,
      matrix = placement(source, progress);
    const pos = new T.Vector3().setFromMatrixPosition(matrix);
    if (pos.z + 0.093 >= 0.129) assert.ok(pos.y > 0.055);
    if (Math.hypot(pos.x + 0.101, pos.z - 0.004) < 0.186) assert.ok(pos.y > 0.0586);
    if (progress <= 0.326) {
      frameCamera(local, camera, source, progress, portraitView());
      const p = new T.Vector3(-0.022, 0.041, 0.034);
      const ref = p.clone().applyMatrix4(matrix).project(camera);
      assert.ok(p.project(local).distanceTo(ref) < 1e-6);
    }
  }
});

test('a late loader cannot mount its model after exit or interfere with the new selection', async () => {
  const shelf = createSaladShelf(),
    root = new T.Group(),
    world = new T.Scene();
  const pieces = [
    { id: 'a', type: 'rampon', variant: 1 },
    { id: 'b', type: 'bianca', variant: 2 },
  ];
  const stock = stockMeshes(root, pieces, shelf.templates);
  const pose = new T.Matrix4();
  pieces.forEach((p, i) => stock.set(i, pose));
  stock.update(true);
  const source = inspectionSource({ root, stock, templates: shelf.templates, pieces, readPose: () => pose });
  let resolve,
    disposed = 0;
  const pending = new Promise((r) => {
    resolve = r;
  });
  const session = inspectionSession({
    source,
    renderer: { shadowMap: {} },
    world,
    audio: createFoley(),
    redraw: () => {},
    load: async () => ({ prepareStudio: async () => pending }),
  });
  assert.equal(session.choose('a'), true);
  assert.equal(session.choose('b'), false);
  await Promise.resolve();
  const first = session.active;
  session.command('exit');
  assert.equal(session.active, null);
  session.choose('b');
  resolve({ dispose: () => disposed++ });
  await first.preparation;
  assert.equal(disposed, 1);
  assert.equal(source.held, 'b');
  session.dispose();
  assert.equal(source.held, undefined);
  shelf.dispose();
});

test('sound cues are finite and crossed once even at irregular frame intervals', () => {
  for (const reverse of [false, true]) {
    const cues = clips(reverse);
    assert.equal(cues.filter((c) => c.kind === 'pet').length, 1);
    for (const { time, pcm } of cues) {
      if (reverse) assert.ok(pcm.length / 48000 < time / 1.22);
      assert.ok(pcm.every((n) => Number.isFinite(n) && Math.abs(n) < 1));
      assert.ok(pcm.some((n) => Math.abs(n) > 0.009));
    }
    let from = reverse ? 4.12 : 0;
    const seen = [];
    for (let i = 0; i < 120; i++) {
      const to = from + (reverse ? -1 : 1) * (0.014 + 0.045 * (i % 3));
      seen.push(...crossed(cues, from, to));
      from = to;
    }
    assert.deepEqual(seen, cues);
  }
});

test('the rear bowl clears a second bowl in a narrow display before crossing the rail', () => {
  const sizes = kit.size,
    radius = sizes.diameter / 2;
  const source = {
    world: new T.Matrix4().makeRotationY(0.068).setPosition(-0.051, 0, -0.088),
    template: { size: sizes },
    clearance: { lift: 0.0786, forward: 0.4105 },
  };
  let neighbour = 0,
    glass = 0;
  for (let i = 0; i <= 600; i++) {
    const pos = new T.Vector3().setFromMatrixPosition(placement(source, i / 600));
    if (Math.hypot(pos.x - 0.051, pos.z - 0.088) < 2 * radius) {
      neighbour++;
      assert.ok(pos.y >= sizes.height + 0.0199);
    }
    if (Math.abs(pos.z - 0.217) < radius + 0.0016) {
      glass++;
      assert.ok(pos.y > 0.055625);
    }
  }
  assert.ok(glass > 30 && neighbour > 30);
});

test('a rear view keeps the departing cap away from the lens and a paused orbit cannot move it', () => {
  for (const type of ['rampon', 'bianca']) {
    const root = new T.Group(),
      pack = vessel(kit.create(dressings[type]), root);
    const { seek } = unpacking({ pack, materials: { cover: {} } });
    const yaw = type === 'rampon' ? Math.PI * 0.75 : -Math.PI * 0.75;
    const view = { yaw, elevation: 0.776 },
      side = { yaw: 0, elevation: 0.38 };
    const eye = new T.Vector3().setFromSphericalCoords(0.186 * 2.34, Math.PI / 2 - view.elevation, yaw);
    eye.y += 0.0586 * 0.563;
    seek(2.52, view);
    const strip = pack.strip.position.clone();
    seek(2.52, side);
    assert.ok(strip.equals(pack.strip.position));
    for (let i = 0; i <= 60; i++) {
      const t = times.lift + ((times.clear - times.lift) * i) / 60;
      seek(t, view);
      const p = pack.lid.position.clone();
      assert.ok(p.distanceTo(eye) > 0.31);
      seek(t, side);
      assert.ok(p.equals(pack.lid.position));
    }
    assert.equal(pack.lid.visible, false);
    seek(0, view);
    assert.equal(pack.lid.visible, true);
    assert.ok(pack.lid.position.length() < 1e-7);
    root.traverse((m) => {
      if (m.isMesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
    });
  }
});
