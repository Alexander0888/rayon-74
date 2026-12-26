function noise(context, seconds, channels) {
  const buffer = context.createBuffer(channels, Math.ceil(seconds * context.sampleRate), context.sampleRate);
  for (let channel = 0; channel < channels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

// One stereo noise field. Slowly moving resonances supply both the rumble
// and the distant, hollow sound by the water, without a pitched oscillator.
function wind(context) {
  const source = context.createBufferSource(), bus = context.createGain();
  function band(q) {
    const filter = context.createBiquadFilter(), gain = context.createGain(), pan = context.createStereoPanner();
    filter.type = 'bandpass';
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(pan).connect(bus);
    return (hz, level, side = 0) => {
      const now = context.currentTime;
      filter.frequency.setTargetAtTime(hz, now, .035);
      gain.gain.setTargetAtTime(level, now, .024);
      pan.pan.setTargetAtTime(side, now, .036);
    };
  }
  const body = band(2.4), air = band(.86), edge = band(1.15), shore = band(21), low = band(3.4);
  source.buffer = noise(context, 5.73, 2);
  source.loop = true;
  bus.connect(context.destination);
  source.onended = () => {
    source.disconnect();
    bus.disconnect();
  };
  source.start();
  return {
    // The same clock as the camera. A slow frame, mute or pause cannot
    // let a future gust get ahead of the corresponding bend in the path.
    sample(t) {
      const swell = (peak, width) => Math.exp(-(((t - peak) / width) ** 2));
      const approach = swell(3.84, 2.15) * Math.min(1, t * 1.3);
      const entry = swell(6.75, 1.87), skim = swell(11.41, 3.95);
      const left = swell(11.87, .77), right = swell(13.7, .86);
      const water = swell(17.81, 2.27), climb = swell(22.91, 2.47);
      const turn = swell(24.91, 1.16), leaf = swell(26.75, .77);
      const depart = swell(32.02, .73);
      const speed = entry + .71 * skim + .82 * climb + .42 * turn;
      const drift = .88 + .063 * Math.sin(6.7 * t) + .055 * Math.cos(4.11 * t);
      const flutter = .63 + .15 * Math.sin(47 * t) + .14 * Math.sin(75 * t) + .08 * Math.sin(28 * t);
      // Quiet at the limb: the wind dies away under the leaf. A smaller,
      // falling rush follows only when the viewer leaves the atmosphere.
      low(57 + 22 * entry - 13 * depart, .91 * approach + .43 * turn + .34 * depart);
      body(93 + 57 * approach + 27 * speed, .59 * approach + .34 * speed + .11 * water + .4 * depart);
      air(230 + 586 * speed * drift, (.175 * speed + .051 * water + .071 * depart) * drift,
        .29 * (right - left) - .36 * turn);
      edge(1310 + 394 * (left + right) + 2550 * leaf * flutter,
        .115 * (left + right) + .133 * leaf * flutter + .083 * turn,
        .73 * (right - left) + (26.75 - t) * leaf - .42 * turn);
      shore(330 + 81 * water + 27 * Math.sin(.94 * t), .49 * water, -.51 * water);
    },
    stop() {
      const now = context.currentTime;
      bus.gain.setTargetAtTime(0, now, .003);
      source.stop(now + .024);
    },
  };
}

// Allocate audio only from a user activation and never await the device
// on the render path. The same context serves launch, flight and landing.
export function createGalaxySound() {
  let context, current, unavailable = false;
  const voices = new Set();
  function stop() {
    current?.stop();
    current = null;
    for (const source of voices) source.stop();
    voices.clear();
  }
  function enable() {
    try {
      context ??= new AudioContext();
      if (context.state !== 'running') context.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
  function play(landing) {
    if (!context || context.state !== 'running') return;
    stop();
    const duration = landing ? .285 : .624;
    const buffer = noise(context, duration, 1);
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    const t = context.currentTime;
    source.buffer = buffer;
    filter.type = landing ? 'lowpass' : 'bandpass';
    filter.Q.value = landing ? .43 : .71;
    filter.frequency.setValueAtTime(landing ? 630 : 310, t);
    filter.frequency.exponentialRampToValueAtTime(landing ? 250 : 1970, t + (landing ? .04 : .105));
    filter.frequency.exponentialRampToValueAtTime(landing ? 92 : 430, t + duration);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(landing ? .25 : .14, t + (landing ? .009 : .084));
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
  }
  return {
    enable, stop, play,
    flight(seconds) {
      if (unavailable || context?.state !== 'running') return;
      try {
        current ??= wind(context);
        current.sample(seconds);
      } catch {
        // An incomplete Web Audio implementation must not interrupt the view.
        unavailable = true;
        stop();
      }
    },
    dispose() {
      stop();
      context?.close().catch(() => {});
      context = null;
    },
  };
}
