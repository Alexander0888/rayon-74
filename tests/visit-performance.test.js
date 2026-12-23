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
    { frameTime: null, calls: 7, triangles: 900 },
    { frameTime: 20, calls: 33, triangles: 3500 },
  ]);
  tick(20);
  meter.record(render, true);
  assert.deepEqual(samples.at(-1), { frameTime: 20, calls: 57, triangles: 5900 });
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
  assert.deepEqual(samples.at(-1), { frameTime: null, calls: 12, triangles: 900 });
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
