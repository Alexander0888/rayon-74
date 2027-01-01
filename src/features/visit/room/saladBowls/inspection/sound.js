import { airClips } from './exploded/air.js';
import { randomSource } from '../../../model.js';
import { times } from './unpack.js';

export const sampleRate = 48000;
const { sin, exp, PI, ceil, round } = Math;

// Short, non-periodic friction packets. Larger slips excite a paper cone
// for a few milliseconds. There is no loop or sustained ambience.
let envelopes;
function paper(seed, length, volume, reverse) {
  envelopes ??= Float32Array.from({ length: 4097 }, (_, i) => sin(PI * (i / 4096) ** 0.58));
  const rand = randomSource(seed),
    a = new Float32Array(ceil(sampleRate * length));
  for (let j = 0; j < 46; j++) {
    const start = Math.floor(rand() * 0.84 * a.length);
    const count = Math.min(a.length - start, ceil((0.003 + 0.065 * rand() ** 2) * sampleRate));
    const gain = (reverse ? 0.52 : 1) * volume * (0.014 + 0.088 * rand() ** 3);
    let high = 0,
      low = 0;
    const h = 0.071 + rand() ** 1.4 * 0.43;
    for (let i = 0; i < count; i++) {
      const u = i / count;
      high += h * (rand() * 2 - 1 - high);
      low += (high - low) * (0.023 + h * 0.16);
      const slope = envelopes[round(u * 4096)] * (0.65 + 0.52 * sin((4.4 * (start + i)) / a.length) ** 2);
      a[start + i] += gain * (high - low) * slope * slope;
    }
  }
  return a;
}

function plastic(reverse) {
  const rand = randomSource(reverse ? 84271 : 21107);
  const a = new Float32Array(ceil(sampleRate * 0.253));
  for (const [onset, amp] of [
    [0, 0.221],
    [0.008, 0.112],
    [0.027, 0.063],
    [0.046, 0.04],
    [0.091, 0.012],
  ]) {
    let haze = 0,
      bass = 0;
    const begin = round(onset * sampleRate);
    for (let j = begin; j < a.length; j++) {
      const t = (j - begin) / sampleRate;
      const bend = (reverse ? 1.09 : 1) * (1 - 0.13 * (1 - exp(-t * 31)));
      haze += 0.46 * (2 * rand() - 1 - haze);
      bass += 0.039 * (haze - bass);
      const snap = (haze - bass) * exp(-t * 225) * 2.09;
      const plastic =
        (0.34 * sin(t * bend * 7043) + 0.22 * sin(t * bend * 12387) + 0.18 * sin(t * bend * 19532)) * exp(-t * 221);
      const vibration = (0.113 * sin(t * 1438 * bend) + 0.094 * sin(t * 2194 * bend) + bass * 1.8) * exp(-t * 52);
      a[j] += amp * Math.min(1, t * 8700) * (snap + plastic + vibration) * Math.min(1, (a.length - j) / 155);
    }
  }
  return a;
}

export function clips(reverse = false) {
  const events = [
    [0.064, 0.367, 0.47],
    [0.307, 0.43, 0.63],
    [0.659, 0.451, 0.81],
    [0.926, 0.354, 0.46],
    [1.177, 0.26, 0.91],
    [1.35, 0.342, 0.79],
    [1.632, 0.285, 0.45],
    [1.826, 0.382, 0.75],
    [2.117, 0.258, 0.45],
  ].map(([time, length, gain], i) => ({
    time: reverse ? 0.337 + 0.86 * time : time,
    kind: 'paper',
    pcm: paper(1018 + i * 231 + (reverse ? 924 : 0), reverse ? 0.77 * length : length, gain, reverse),
  }));
  events.push({ time: reverse ? 2.37 : times.click, kind: 'pet', pcm: plastic(reverse) });
  return reverse ? events.reverse() : events;
}

// Trigger on an actual crossing, rather than starting a timer at pointerup.
// A resumed or muted interval cannot replay old transients.
export function crossed(cues, from, to) {
  return cues.filter((c) => (to > from ? from < c.time && c.time <= to : from > c.time && c.time >= to));
}

export function createFoley({ record } = {}) {
  let context,
    master,
    armed = false,
    enabled = true;
  const active = new Set(),
    buffers = new Map();
  let forward, backward;
  const bank = (reverse) => (reverse ? (backward ??= clips(true)) : (forward ??= clips()));
  function stop() {
    for (const node of active) {
      node.onended = null;
      node.stop();
      node.disconnect();
    }
    active.clear();
  }
  function arm() {
    if (!enabled || !globalThis.AudioContext) return;
    try {
      if (!context) {
        context = new AudioContext({ latencyHint: 'interactive', sampleRate });
        master = context.createGain();
        master.connect(context.destination);
      }
      if (context.state !== 'running') void context.resume().catch(() => {});
      armed = true;
    } catch {
      armed = false;
    }
  }
  let ascent, descent;
  function flight(from, to) {
    if (from === to || !enabled) return;
    const cues = to < from ? (descent ??= airClips(sampleRate, true)) : (ascent ??= airClips(sampleRate));
    sync(from, to, cues);
  }
  function sync(from, to, cues) {
    if (!enabled || from === to || globalThis.document?.hidden) return;
    for (const cue of crossed(cues ?? bank(from > to), from, to)) {
      record?.(cue);
      if (!armed || context?.state !== 'running') continue;
      if (!buffers.has(cue)) {
        const buffer = context.createBuffer(1, cue.pcm.length, sampleRate);
        buffer.copyToChannel(cue.pcm, 0);
        buffers.set(cue, buffer);
      }
      const node = context.createBufferSource();
      node.buffer = buffers.get(cue);
      node.connect(master);
      active.add(node);
      node.onended = () => {
        node.disconnect();
        active.delete(node);
      };
      node.start();
    }
  }
  return {
    arm,
    sync,
    flight,
    stop,
    prime() {
      bank(true);
      bank(false);
    },
    get enabled() {
      return enabled;
    },
    get output() {
      return master;
    },
    get active() {
      return active.size;
    },
    toggle() {
      enabled = !enabled;
      if (enabled) arm();
      else stop();
      return enabled;
    },
    dispose() {
      stop();
      buffers.clear();
      master?.disconnect();
      void context?.close().catch(() => {});
      armed = false;
    },
  };
}
