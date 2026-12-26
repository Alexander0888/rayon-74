// Two short, non-looping filtered-noise envelopes. Allocate audio only
// from a user activation and never put resuming the device on the render path.
export function createGalaxySound() {
  let context;
  const voices = new Set();
  function stop() {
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
    const buffer = context.createBuffer(1, Math.ceil(duration * context.sampleRate), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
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
    dispose() {
      stop();
      context?.close().catch(() => {});
      context = null;
    },
  };
}
