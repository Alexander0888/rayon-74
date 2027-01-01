import { MathUtils } from 'three';
import { framed, portraitView, mixView } from './view.js';
import { unravel, times } from './unpack.js';

const { min, max } = Math;
const { smootherstep: e } = MathUtils;
export const frames = [0, 0.74, 1.185, 1.53, 1.94, 2.285, 2.51, 2.88, 3.164, times.end];

export function direction(reduced = false) {
  const state = {
    phase: 'taking',
    progress: 0,
    time: 0,
    view: portraitView(),
    paused: false,
    ready: false,
    reduced,
    still: 0,
  };
  let auto,
    entry,
    closeStart,
    rate = 1 / 1.68;
  const idle = () => state.phase === 'closed' || state.phase === 'open';
  const playing = () => state.phase === 'opening' || state.phase === 'closing';
  function prepared(elapsed = 0) {
    if (state.phase !== 'taking') return;
    state.ready = true;
    rate = (1 - state.progress) / max(1.04, 1.752 - elapsed);
    if (state.reduced) {
      state.progress = 1;
      state.phase = 'closed';
    }
  }
  function settle(end) {
    state.phase = end ? 'open' : 'closed';
    state.time = end ? times.end : 0;
    state.still = end ? frames.length - 1 : 0;
    auto = null;
    entry = null;
    state.paused = false;
  }
  function begin(open) {
    state.phase = open ? 'opening' : 'closing';
    state.paused = false;
    const from = { ...state.view };
    const home = portraitView();
    const keep =
      framed(from) ||
      (open === false && from.zoom < 1.18 && from.zoom >= 0.9 && from.elevation > 0.52 && from.elevation < 1.36);
    const aim = keep ? from : { ...home };
    if (!keep && !state.reduced) entry = { from, aim, t: 0 };
    else {
      state.view = aim;
      entry = null;
    }
    if (open)
      auto = {
        from: aim,
        to: { ...aim, zoom: min(aim.zoom * 1.067, 1.119), elevation: min(aim.elevation + 0.123, 1.42) },
      };
    else auto = { from: { ...aim, zoom: 1, elevation: max(0.62, aim.elevation - 0.123) }, to: aim };
    if (state.reduced) step();
  }
  function step() {
    if (!state.reduced || !playing()) return;
    state.still += state.phase === 'opening' ? 1 : -1;
    state.time = frames[state.still];
    if (auto) state.view = mixView(auto.from, auto.to, unravel(state.time).closeup);
    if (state.still === 0 || state.still === frames.length - 1) settle(state.still !== 0);
  }
  function action() {
    if (idle()) begin(state.phase === 'closed');
    else if (state.reduced) step();
  }
  function cancelCamera() {
    auto = null;
    entry = null;
  }
  function pause() {
    if (!playing() || state.reduced) return;
    state.paused = !state.paused;
  }
  function exit() {
    if (state.phase === 'done' || state.phase === 'returning') return;
    cancelCamera();
    state.paused = false;
    closeStart = { view: { ...state.view }, progress: state.progress, time: state.time, elapsed: 0 };
    state.phase = 'returning';
    if (state.reduced || state.progress < 0.001) {
      state.phase = 'done';
      state.progress = state.time = 0;
    }
  }
  function tick(seconds) {
    if (state.paused || state.reduced) return;
    if (state.phase === 'taking') {
      if (state.ready) state.progress = min(1, state.progress + seconds * rate);
      else state.progress = min(0.224, 0.224 - (0.224 - state.progress) * Math.exp(-seconds * 5.92));
      if (state.progress === 1) state.phase = 'closed';
    } else if (state.phase === 'returning') {
      const a = closeStart;
      a.elapsed += seconds;
      const gather = a.time ? Math.max(0.25, 0.72 * Math.min(1, a.time / times.still)) : 0;
      const start = Math.min(times.clear, a.time);
      const fit = a.view.zoom > 1.35 || a.view.elevation < 0.18 ? 0.34 : 0.2;
      const correct = a.progress < 1 ? 0 : fit;
      state.view = mixView(a.view, portraitView(), e(a.elapsed, 0, Math.max(0.01, correct)));
      state.time = start * (1 - e(a.elapsed, correct * 0.58, correct * 0.58 + gather));
      const delay = a.progress === 1 ? Math.max(correct, gather + correct * 0.58) : 0;
      state.progress = a.progress * (1 - e(a.elapsed, delay, delay + max(0.165, 0.94 * a.progress)));
      if (state.progress <= 0) {
        state.phase = 'done';
        state.time = 0;
      }
    } else if (playing()) {
      if (entry) {
        entry.t += seconds;
        state.view = mixView(entry.from, entry.aim, e(entry.t, 0, 0.55));
        if (entry.t >= 0.55) entry = null;
        return;
      }
      if (state.phase === 'opening') state.time = min(times.end, state.time + seconds);
      else state.time = max(0, min(times.still, state.time) - seconds * 1.22);
      if (auto) state.view = mixView(auto.from, auto.to, unravel(state.time).closeup);
      if (state.phase === 'opening' && state.time >= times.end) settle(true);
      else if (state.phase === 'closing' && state.time <= 0) settle(false);
    }
  }
  return {
    state,
    prepared,
    action,
    pause,
    exit,
    tick,
    playing,
    idle,
    cancelCamera,
    get needsFrame() {
      return (
        !state.reduced &&
        !state.paused &&
        ((state.phase === 'taking' && (state.ready || state.progress < 0.224)) ||
          state.phase === 'returning' ||
          playing())
      );
    },
    get canTurn() {
      return idle() || state.paused || (state.reduced && playing());
    },
    get aligning() {
      return !!entry;
    },
  };
}
