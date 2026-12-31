import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { createSaladShelf } from '../src/features/visit/room/saladBowls/shelf.js';
import { createDetailedSalad } from '../src/features/visit/room/saladBowls/inspection/index.js';
import { direction, frames } from '../src/features/visit/room/saladBowls/inspection/director.js';
import {
  ingredientSequence,
  stops,
  liftSeconds,
  gatherSeconds,
} from '../src/features/visit/room/saladBowls/inspection/exploded/sequence.js';
import { createMotion } from '../src/features/visit/room/saladBowls/inspection/exploded/motion.js';
import { namesFor } from '../src/features/visit/room/saladBowls/inspection/exploded/inventory.js';
import { lensGuide } from '../src/features/visit/room/saladBowls/inspection/exploded/camera.js';
import { airborneSurfaces } from '../src/features/visit/room/saladBowls/inspection/exploded/skin.js';
import { chooseGroup, frameFlight } from '../src/features/visit/room/saladBowls/inspection/exploded/focus.js';
import { crossed, sampleRate } from '../src/features/visit/room/saladBowls/inspection/sound.js';
import { airClips } from '../src/features/visit/room/saladBowls/inspection/exploded/air.js';

function open({ manual = false, reduced = false } = {}) {
  const d = direction(reduced),
    prefs = { names: true, manual },
    events = [];
  const audio = {
    stop() {},
    arm() {},
    flight(a, b) {
      events.push([a, b]);
    },
  };
  const q = ingredientSequence(d, prefs, audio);
  d.prepared();
  d.tick(3);
  const tick = (t) => {
    const before = d.state.phase;
    d.tick(t);
    q.tick(t, before === 'opening' && d.state.phase === 'open', false);
  };
  q.opening();
  d.action();
  if (reduced) for (let i = 2; i < frames.length; i++) d.action();
  else tick(5);
  assert.equal(d.state.phase, 'open');
  return { d, s: d.state, q, tick, events, prefs };
}

test('the final unpacking hold counts towards automatic takeoff; manual inspection cancels this opening only', () => {
  const { q, s, tick, d } = open();
  tick(0.17);
  assert.equal(s.flight, null);
  tick(0.05);
  assert.equal(s.flight.phase, 'lifting');
  tick(liftSeconds);
  assert.equal(s.flight.phase, 'airborne');
  assert.equal(s.time, 5);
  q.gather();
  tick(gatherSeconds);
  assert.equal(s.flight, null);
  tick(1000);
  assert.equal(s.phase, 'open');
  assert.ok(!q.moving());
  d.action();
  tick(4);
  assert.equal(s.phase, 'closed');
  q.opening();
  d.action();
  tick(4.4);
  assert.ok(q.inHold);
  q.hold();
  tick(0.6);
  tick(40);
  assert.equal(s.flight, null);
  q.lift();
  tick(0.75);
  assert.ok(s.flight.progress > 0);
});

test('pause, macro, gesture and return preserve the selected overview, label choice and flight clock', () => {
  const { q, s, tick, prefs } = open({ manual: true });
  tick(40);
  assert.equal(s.flight, null);
  q.lift();
  tick(0.83);
  q.suspend();
  const t = s.flight.progress;
  tick(999);
  assert.equal(s.flight.progress, t);
  assert.equal(q.moving(), false);
  q.gesture('turn', 0.5, 0.16, 1, 0, 0, 1.7);
  q.suspend();
  tick(5);
  tick(2.2);
  q.labels();
  assert.equal(prefs.names, false);
  q.gesture('pan', 0.1, -0.1, 2, 0, 0, 1.7);
  q.suspend();
  const original = structuredClone(s.flight);
  q.select({ key: 'abc', family: 'egg' });
  assert.ok(q.moving());
  tick(2);
  assert.equal(s.flight.focus.mode, 'near');
  assert.ok(!q.moving());
  q.gesture('pan', -0.33, 0.27, 3, 0, 0, 1.7);
  q.gesture('turn', -0.66, -0.1, 1, 0, 0, 1.7);
  assert.notDeepEqual(s.flight.focus.view, original.view);
  q.leave();
  tick(1);
  assert.ok(s.paused);
  assert.deepEqual(s.flight, original);
  q.recenter();
  tick(0.48);
  assert.ok(!q.moving());
  assert.equal(s.flight.view.zoom, 1);
});

test('an interruption starts from the current progress; closing never runs ahead of the food', () => {
  for (const at of [0.001, 0.574, 1.4, 2.76, 4.4]) {
    const { s, q, tick } = open();
    tick(0.27);
    tick(at);
    const progress = s.flight.progress;
    q.gather();
    assert.equal(s.flight.progress, progress);
    tick(0.0001);
    assert.ok(s.flight.progress < progress);
    assert.equal(s.time, 5);
    tick(6);
    assert.equal(s.phase, 'open');
    assert.equal(s.flight, null);
  }
  const { s, q, tick } = open();
  tick(0.25);
  tick(6);
  q.select({ key: 'abc', family: 'cherry' });
  tick(0.37);
  q.suspend();
  q.gather('exit');
  tick(0.1);
  assert.equal(s.time, 5);
  assert.equal(s.flight.phase, 'airborne');
  tick(0.26);
  assert.equal(s.flight.phase, 'gathering');
  tick(1.5);
  assert.equal(s.flight, null);
  assert.equal(s.phase, 'returning');
  tick(3);
  assert.equal(s.phase, 'done');
});

test('reduced motion uses manual stills and never depends on a running clock', () => {
  const { q, s, tick, events } = open({ reduced: true });
  tick(90);
  assert.equal(s.flight, null);
  q.lift();
  for (const stop of stops.slice(1)) {
    tick(10);
    assert.equal(s.flight.progress, stop);
    assert.ok(!q.moving());
    if (stop < 1) q.next();
  }
  q.select({ key: 'abc', family: 'walnut' });
  assert.equal(s.flight.focus.mode, 'near');
  assert.equal(s.flight.clock, 0);
  q.leave();
  q.gather();
  for (const stop of stops.slice(0, -1).reverse()) {
    assert.equal(s.flight?.progress ?? 0, stop);
    if (stop) q.next();
  }
  assert.ok(!s.flight && s.phase === 'open');
  assert.equal(events.length, 0);
});

test('air, rustle and landing packets cross once, stay quiet and stop at the end of the flight', () => {
  for (const reverse of [false, true]) {
    const list = airClips(sampleRate, reverse);
    const triggered = [];
    for (let i = 0; i < 71; i++) {
      const t = (k) => (reverse ? 1 - k / 71 : k / 71);
      triggered.push(...crossed(list, t(i), t(i + 1)));
    }
    assert.deepEqual(triggered, list);
    for (const c of list) {
      assert.ok(c.pcm.every(Number.isFinite));
      const peak = c.pcm.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
      assert.ok(peak > 0.001 && peak < 0.16);
      assert.ok(
        (reverse ? 1 - c.time : c.time) + c.pcm.length / sampleRate / (reverse ? gatherSeconds : liftSeconds) < 1,
      );
    }
  }
});

const kit = createSaladShelf();
test.after(() => kit.dispose());
for (const type of ['rampon', 'bianca'])
  for (let variant = 0; variant < 3; variant++)
    for (const quality of [true, false]) {
      test(
        type +
          ' ' +
          variant +
          ' ' +
          (quality ? 'full' : 'compact') +
          ' · body clearance, attached droplets, focus and exact assembly',
        async () => {
          const piece = { id: 'flight-' + type + variant, type, variant };
          const template = kit.templates[type].variant(piece);
          const d = await createDetailedSalad(piece, template, { fresh: true, quality });
          try {
            const shade = airborneSurfaces(d);
            const flight = createMotion(d, quality),
              { data } = flight;
            const family = namesFor(type);
            assert.equal(Object.keys(family).length, 4);
            assert.equal(data.ingredients.egg.length, 2);
            assert.equal(data.leaves.filter((p) => p.lower).length, 76);
            assert.equal(d.food.drops.length, type === 'rampon' ? 9 : 42);
            if (type === 'rampon') {
              assert.equal(data.leaves.filter((p) => p.kind === 'rosette').length, 38);
              assert.equal(data.ingredients.walnut.length, 6);
              assert.equal(data.ingredients.lardon.length, 36);
              assert.equal(d.food.drops.filter((p) => p.oil).length, 2);
              const pair = data.solids.some((p) => p.on.some((b) => p.kind === 'lardon' && b.kind === 'walnut'));
              assert.equal(pair, variant !== 1);
            } else {
              assert.equal(data.ingredients.cherry.length, [7, 6, 7][variant]);
              assert.equal(data.ingredients.mozzarella.length, 9);
            }
            const camera = new PerspectiveCamera(30, quality ? 16 / 9 : 390 / 611, 0.003, 6);
            const view = { zoom: 1.067, yaw: 0, elevation: 1.008, x: 0, y: 0 };
            const target = { template };
            flight.fit(camera.aspect);
            lensGuide(target, flight, view);
            const probe = new Vector3();
            for (let frame = 0; frame <= 42; frame++) {
              const t = frame / 42;
              flight.seek(t);
              for (const p of data.solids) {
                if (t <= 0.37) assert.equal(p.magnification, 1);
                for (const b of p.on) {
                  assert.ok(b.above.includes(p));
                  if (t <= 0.2) assert.ok(p.now.y - p.center.y + 0.00001 >= b.now.y - b.center.y);
                }
                if (t >= 0.38)
                  for (const other of data.solids) {
                    if (other.id >= p.id) break;
                    assert.ok(
                      p.now.distanceTo(other.now) > p.r * p.magnification + other.r * other.magnification,
                      p.key + ' vs ' + other.key,
                    );
                  }
              }
              for (const drop of d.food.drops) {
                const host = d.food.records.get(drop.host).mesh;
                assert.strictEqual(drop.mesh.parent, host);
                host.getVertexPosition(drop.mesh.userData.hostVertex, probe);
                assert.ok(probe.distanceTo(drop.mesh.position) < drop.radius * 0.137);
              }
            }
            assert.equal(d.materials.contact.value, 0);
            assert.ok(data.folds.every((p) => p.host && !p.mesh.visible));
            const saved = data.all.map((p) => p.mesh.matrix.clone());
            for (const name of Object.keys(family)) {
              const targetGroup = chooseGroup(flight, name, true);
              assert.equal(targetGroup.family, name);
              const near = frameFlight(camera, target, flight, view, {
                progress: 1,
                view: { yaw: 0, elevation: 0, x: 0, y: 0, zoom: 1 },
                focus: { ...targetGroup, view: { yaw: 0, elevation: 0, x: 0, y: 0, zoom: 1 }, time: 1 },
              });
              assert.ok(near.focusDepth > 0 && near.isolation === 1);
              assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
            }
            flight.seek(0.615);
            flight.seek(1, 0);
            assert.ok(saved.every((pose, i) => pose.equals(data.all[i].mesh.matrix)));
            const original = data.all.map((p) => [p.key, p.mesh.parent, p.mesh.geometry, p.part.support]);
            for (let j = 0; j < 10; j++) {
              flight.seek(1, j * 0.91);
              flight.seek(0.38);
              flight.reset();
              shade(0);
              assert.equal(d.materials.contact.value, 1);
              for (const [i, p] of data.all.entries()) {
                assert.ok(p.mesh.matrix.equals(p.part.rest));
                assert.equal(p.mesh.matrixAutoUpdate, false);
                assert.equal(p.visible, p.mesh.visible);
                assert.equal(p.key, original[i][0]);
                assert.strictEqual(p.mesh.parent, original[i][1]);
                assert.strictEqual(p.mesh.geometry, original[i][2]);
                assert.equal(p.part.support, original[i][3]);
              }
            }
          } finally {
            d.dispose();
          }
        },
      );
    }
