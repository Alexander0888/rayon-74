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
  const body = band(2.4), air = band(.86), edge = band(1.15), shore = band(24);
  source.buffer = noise(context, 2.37, 2);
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
      const approach = swell(1.8, 1.12) * Math.min(1, t * 3);
      const dive = swell(3.8, 1.12), valley = swell(6.13, 1.62);
      const left = swell(5.65, .35), right = swell(6.98, .43);
      const water = swell(9.5, 1.32), climb = swell(12.52, 1.19);
      const leaf = swell(13.37, .47);
      const speed = dive + .84 * valley + .85 * climb;
      const flutter = .68 + .18 * Math.sin(47 * t) + .14 * Math.sin(75 * t);
      body(96 + 62 * approach + 27 * speed, .76 * approach + .34 * speed + .11 * water);
      air(290 + 520 * speed, .17 * speed + .058 * water, .32 * (right - left));
      edge(1350 + 520 * (left + right) + 2400 * leaf * flutter,
        .13 * (left + right) + .11 * leaf * flutter, .82 * (right - left) + (13.37 - t) * leaf);
      shore(350 + 34 * water, .54 * water, -.54 * water);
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
