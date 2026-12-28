import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameMeter } from '../src/features/visit/performance/frameMeter.js';

function setup(t) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
  t.mock.method(performance, 'now', () => Date.now());
  const samples = [];
  const meter = createFrameMeter((sample) => samples.push(sample));
  const render = { calls: 7, triangles: 900 };
  const tick = (ms) => t.mock.timers.tick(ms);
  return { meter, render, tick, samples };
}

test('loading and initial resizes report geometry without seeding the visit averages', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true, false);
  tick(950);
  render.calls = 11;
  meter.record(render, false, false);
  assert.deepEqual(samples.at(-1), {
    frameTime: null, recentFrameTime: null, sessionFrameTime: null, calls: 11, triangles: 900,
  });
  tick(100);
  meter.requested();
  meter.record(render, true);
  tick(20);
  meter.record(render, false);
  tick(500);
  assert.equal(samples.at(-1).recentFrameTime, 20);
  assert.equal(samples.at(-1).sessionFrameTime, 20);
});

test('the meter averages completed frame intervals and samples the latest Three.js counters', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true);
  for (let i = 1; i <= 50; i++) {
    tick(i % 2 ? 15 : 25);
    render.calls++;
    render.triangles += 100;
    meter.record(render, true);
  }
  assert.deepEqual(samples, [
    { frameTime: null, recentFrameTime: null, sessionFrameTime: null, calls: 7, triangles: 900 },
    { frameTime: 20, recentFrameTime: 20, sessionFrameTime: 20, calls: 33, triangles: 3500 },
  ]);
  tick(20);
  meter.record(render, true);
  assert.deepEqual(samples.at(-1), { frameTime: 20, recentFrameTime: 20, sessionFrameTime: 20, calls: 57, triangles: 5900 });
});

test('idle stops updates, retains the final geometry and excludes the pause on resume', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true);
  tick(500);
  meter.record(render, true);
  tick(20);
  render.calls = 12;
  meter.record(render, false);
  tick(500);
  assert.deepEqual(samples.at(-1), { frameTime: null, recentFrameTime: 260, sessionFrameTime: 260, calls: 12, triangles: 900 });
  const idleCount = samples.length;
  tick(10000);
  assert.equal(samples.length, idleCount);
  meter.requested();
  tick(20);
  meter.record(render, true);
  assert.equal(samples.at(-1).frameTime, null);
  for (let i = 0; i < 25; i++) {
    tick(20);
    meter.record(render, true);
  }
  assert.equal(samples.at(-1).frameTime, 20);
  assert.equal(samples.at(-1).sessionFrameTime, (520 + 500) / 27);
  assert.equal(samples.at(-1).recentFrameTime, (520 + 500) / 27);
});

test('individual orbit requests form a burst, excluding input gaps but keeping slow draws', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, false);
  tick(300);
  meter.requested();
  tick(20);
  meter.record(render, false);
  for (let i = 0; i < 10; i++) {
    tick(10);
    meter.requested();
    tick(10);
    meter.record(render, false);
  }
  assert.equal(samples.at(-1).frameTime, 20);
  meter.requested();
  tick(1200);
  meter.record(render, false);
  assert.equal(samples.at(-1).frameTime, (20 + 1200) / 2);
  assert.equal(samples.at(-1).sessionFrameTime, (10 * 20 + 1200) / 11);
  assert.equal(samples.at(-1).recentFrameTime, (10 * 20 + 1200) / 11);
});

test('the 15-second window slides while the session counts all frames per elapsed second', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true);
  function draw(frames, ms) {
    for (let i = 0; i < frames; i++) {
      tick(ms);
      meter.record(render, true);
    }
  }
  draw(500, 20); // 10 seconds at 50 FPS
  draw(200, 50); // 10 seconds at 20 FPS
  assert.equal(samples.at(-1).frameTime, 50);
  assert.equal(samples.at(-1).recentFrameTime, 15000 / 450);
  assert.equal(samples.at(-1).sessionFrameTime, 20000 / 700);
  draw(100, 50);
  assert.equal(samples.at(-1).recentFrameTime, 50);
  assert.equal(samples.at(-1).sessionFrameTime, 25000 / 800);
});

test('short bursts count before the first refresh, expire while idle and reset on a new visit', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true);
  tick(25);
  meter.record(render, false);
  tick(500);
  assert.equal(samples.at(-1).recentFrameTime, 25);
  tick(14500);
  assert.equal(samples.at(-1).recentFrameTime, null);
  assert.equal(samples.at(-1).sessionFrameTime, 25);
  meter.requested();
  meter.record(render, true);
  tick(75);
  meter.record(render, true);
  meter.pause();
  assert.equal(samples.at(-1).recentFrameTime, 75);
  assert.equal(samples.at(-1).sessionFrameTime, 50);
  meter.dispose();
  meter.record(render, true);
  assert.equal(samples.at(-1).recentFrameTime, null);
  assert.equal(samples.at(-1).sessionFrameTime, null);
  const count = samples.length;
  tick(16000);
  assert.equal(samples.length, count);
});

test('hiding resets an outstanding frame and disposal cancels the idle timeout', (t) => {
  const { meter, render, tick, samples } = setup(t);
  meter.record(render, true);
  tick(50);
  meter.pause();
  tick(8000);
  meter.record(render, false);
  assert.equal(samples.at(-1).frameTime, null);
  const count = samples.length;
  meter.dispose();
  tick(5000);
  assert.equal(samples.length, count);
});
