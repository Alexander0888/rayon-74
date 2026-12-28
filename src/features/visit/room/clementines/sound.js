import { randomSource } from '../../model.js';

// Loose fibres sliding over one another. Each short slip has its own
// attack, band of noise and decay. No periodic source or sustained bed.
export function rustle(rate, landing) {
  const random = randomSource(landing ? 74102 : 692218);
  const sound = new Float32Array(Math.ceil(rate * (landing ? .169 : .362)));
  for (let i = 0; i < (landing ? 6 : 23); i++) {
    const start = Math.floor((.005 + random() ** 1.4 * (landing ? .085 : .235)) * rate);
    const count = Math.min(sound.length - start, Math.floor(rate * (.014 + .097 * random())));
    const energy = (landing ? .009 : .013) * (.21 + random() ** 2);
    const speed = 1 - Math.exp(-(9800 + 21600 * random()) / rate);
    let high = 0, low = 0;
    for (let j = 0; j < count; j++) {
      high += speed * (2 * random() - 1 - high);
      low += (speed * .32) * (high - low);
      const envelope = Math.sin(Math.PI * (j / count) ** .67);
      sound[start + j] += energy * (high - low) * envelope * envelope;
    }
  }
  if (landing) {
    // Two soft contacts with the fruit underneath, felt more than heard.
    for (const [delay, level] of [[.018, .036], [.056, .013]]) {
      const offset = Math.round(delay * rate);
      let low = 0;
      for (let i = offset; i < sound.length; i++) {
        const t = (i - offset) / rate;
        low += (1780 / rate) * (2 * random() - 1 - low);
        sound[i] += level * Math.min(1, t * 290) * Math.exp(-t * 73) *
          (Math.sin(t * (1230 - 2800 * t)) + low * 3);
      }
    }
  }
  return sound;
}

// Two tiny PCM buffers. Starting a real-time AudioContext for the first
// time can block the pointer event for the entire leaf response. Keep a
// single media element unlocked by the tap and let the browser decode it.
export function contactClip(landing) {
  const rate = 44100;
  return wav(rustle(rate, landing),rate);
}

export function wav(samples,rate) {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  function tag(offset, value) {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  }
  tag(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, bytes.byteLength - 44, true);
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + 2 * i, Math.round(samples[i] * 32767), true);
  return bytes;
}

export function leafSound(enabled) {
  let player, releaseTimer;
  const clips = new Map();
  function stop() { player?.pause(); }
  function prepare(landing) {
    if (!enabled || document.hidden || typeof Audio === 'undefined') return;
    if (!player) {
      player = new Audio();
      player.preload = 'auto';
      player.onended = () => prepare(true);
    }
    if (!clips.has(landing)) {
      const audio = new Blob([contactClip(landing)], { type: 'audio/wav' });
      clips.set(landing, URL.createObjectURL(audio));
    }
    if (player.src !== clips.get(landing)) player.src = clips.get(landing);
    return player;
  }
  function play(landing = false) {
    prepare(landing)?.play().catch(() => { /* The inspection can continue silently. */ });
  }
  // Keep the element unlocked by the original user gesture on iOS.
  // The peel owns the element only while its own blob is selected.
  function attach(bytes) {
    const id = Symbol('clementine');
    const url = URL.createObjectURL(new Blob([bytes], { type:'audio/wav' }));
    clips.set(id,url);
    let requested=false;
    function silence() {
      requested=false;
      if (player?.src===url) stop();
    }
    return {
      stop:silence,
      sync(t) {
        if (!enabled || document.hidden) return;
        if (requested && player?.src===url) {
          if (player.readyState>=2 && Math.abs(player.currentTime-t)>.122) player.currentTime=t;
          return;
        }
        if (!prepare(id)) return;
        requested=true;
        player.currentTime=t;
        player.play().catch(()=>{});
      },
      dispose() {
        silence();
        if (clips.delete(id)) URL.revokeObjectURL(url);
      },
    };
  }
  function release() {
    clearTimeout(releaseTimer);
    if (player) {
      player.onended = player.onerror = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      player = null;
    }
    for (const url of clips.values()) URL.revokeObjectURL(url);
    clips.clear();
  }
  return {
    get audible() { return enabled; },
    toggle() { enabled = !enabled; if (enabled) prepare(true); else stop(); },
    play, stop, attach,
    dispose(leavingPage = false) {
      if (leavingPage || !player || player.paused || player.ended || player.src !== clips.get(true)) {
        return release();
      }
      // Some outputs, especially WebKit, buffer the last part of the
      // contact past the final visual frame. No extra render is needed.
      player.onended = player.onerror = release;
      releaseTimer = setTimeout(release, 850);
    },
  };
}
