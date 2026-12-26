import assert from 'node:assert/strict';
import test from 'node:test';
import { createGalaxySound } from '../src/features/visit/room/verger/galaxy/sound.js';

// Observe scheduling and node lifetimes without an audio device or a real clock.
function audio(t) {
  const contexts = [], sources = [], levels = [], pans = [];
  const node = () => ({ connect: (next) => next, disconnect() { this.detached = true; } });
  const param = () => ({
    value: 0,
    setTargetAtTime(value) { this.value = value; },
    setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {},
  });
  globalThis.AudioContext = class {
    state = 'running';
    currentTime = 0;
    sampleRate = 8000;
    constructor() { contexts.push(this); }
    createBuffer(channels, length) { return { channels, length, getChannelData: () => new Float32Array(length) }; }
    createBufferSource() {
      const source = { ...node(), start() { sources.push(this); }, stop(at) { this.end = at; } };
      return source;
    }
    createBiquadFilter() { return { ...node(), Q: param(), frequency: param() }; }
    createGain() { const gain = param(); levels.push(gain); return { ...node(), gain }; }
    createStereoPanner() { const pan = param(); pans.push(pan); return { ...node(), pan }; }
    async close() { this.state = 'closed'; }
  };
  t.after(() => { delete globalThis.AudioContext; });
  return { contexts, sources, levels, pans };
}

test('Golden uses a single unlocked context and one flight source, with a short release on pause', (t) => {
  const { contexts, sources } = audio(t);
  const sound = createGalaxySound();
  sound.flight(1);
  assert.equal(contexts.length, 0);
  assert.ok(sound.enable());
  sound.play(false);
  sources[0].onended();
  assert.ok(sound.enable());
  for (let i = 0; i < 360; i++) sound.flight(i / 60);
  assert.equal(sources.length, 2);
  assert.ok(sources[1].loop);
  contexts[0].currentTime = 10;
  sound.stop();
  sound.stop();
  assert.ok(sources[1].end > 10 && sources[1].end < 10.03);
  sources[1].onended();
  assert.ok(sources[1].detached);
  sound.flight(6);
  sound.stop();
  sound.play(true);
  assert.equal(contexts.length, 1);
  assert.deepEqual(sources.map((s) => s.buffer.channels), [1, 2, 2, 1]);
  assert.deepEqual([sources[0].buffer.length, sources[3].buffer.length], [4992, 2280]);
  sound.dispose();
  assert.equal(contexts[0].state, 'closed');
});

test('the two bends pan in opposite directions and the wind falls away at sunrise', (t) => {
  const { levels, pans } = audio(t);
  const sound = createGalaxySound();
  sound.enable();
  sound.flight(11.87);
  const direction = () => pans.reduce((sum, p) => sum + p.value, 0);
  assert.ok(direction() < -.5);
  sound.flight(13.7);
  assert.ok(direction() > .5);
  // Ignore the master bus, which stays open until stop().
  const loudest = () => Math.max(...levels.slice(1).map((g) => g.value));
  sound.flight(17.81);
  assert.ok(direction() < -.4);
  assert.ok(loudest() > .1);
  sound.flight(29.55);
  assert.ok(loudest() < .005);
  sound.flight(32.02);
  assert.ok(loudest() > .25);
  sound.flight(34);
  assert.ok(loudest() < .001);
  sound.dispose();
});

test('missing audio and incomplete stereo support leave the flight clock usable', (t) => {
  const sound = createGalaxySound();
  assert.equal(sound.enable(), false);
  sound.flight(0);
  const { contexts, sources } = audio(t);
  assert.ok(sound.enable());
  contexts[0].createStereoPanner = undefined;
  sound.flight(2);
  sound.flight(3);
  assert.equal(sources.length, 0);
  sound.play(true);
  assert.equal(sources.length, 1);
  sound.dispose();
});
