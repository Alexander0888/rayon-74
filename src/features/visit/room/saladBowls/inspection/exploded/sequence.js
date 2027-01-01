import { MathUtils } from 'three';
import { mixView, magnify, rotateView, clampPan } from '../view.js';
import { times } from '../unpack.js';
import { clean } from './camera.js';

export const liftSeconds = 4.21;
export const gatherSeconds = 4.03;
export const stops = [0, 0.145, 0.302, 0.466, 0.637, 0.765, 0.893, 1];
const { min, max } = Math;
const { smootherstep: e } = MathUtils;
const copy = (v) => ({ ...v });

// This time line belongs to one opened package. It never advances the
// peel itself, and never schedules a timeout or a render loop.
export function ingredientSequence(driver, prefs, audio) {
  const state = driver.state;
  let auto = false,
    delay = 0,
    returnTo = null;
  state.keepOpen = !!prefs.manual || state.reduced;
  state.flight = null;
  function opening() {
    state.keepOpen = !!prefs.manual || state.reduced;
    auto = !state.keepOpen;
    delay = 0;
  }
  function hold() {
    state.keepOpen = true;
    auto = false;
  }
  function lift() {
    if (state.phase !== 'open' || state.flight) return;
    hold();
    audio.arm();
    state.paused = false;
    state.flight = {
      phase: 'lifting',
      progress: 0,
      clock: 0,
      wind: 0,
      age: 0,
      view: clean(),
      focus: null,
      names: prefs.names,
      step: 0,
      reset: null,
    };
    if (state.reduced) next();
  }
  function suspend() {
    const a = state.flight;
    if (!a || state.reduced || returnTo === 'exit') return;
    state.paused = !state.paused;
    audio.stop();
    if (a.focus) a.focus.stopped = state.paused;
  }
  function labels() {
    if (!state.flight || state.flight.phase !== 'airborne' || state.flight.focus) return;
    prefs.names = state.flight.age < 0.74 ? true : !prefs.names;
    state.flight.names = prefs.names;
    state.flight.age = 2;
  }
  function finish() {
    state.flight = null;
    state.paused = false;
    hold();
    const result = returnTo;
    returnTo = null;
    if (result === 'exit') driver.exit();
    if (result === 'close') driver.action();
  }
  function next() {
    const a = state.flight;
    if (!a || !state.reduced || a.focus) return;
    if (a.phase === 'lifting') a.step++;
    else if (a.phase === 'gathering') a.step--;
    else return;
    a.progress = stops[a.step];
    if (a.progress === 1) {
      a.phase = 'airborne';
      a.age = 2;
    }
    if (!a.progress) finish();
  }
  function select(target) {
    const a = state.flight;
    if (!a || a.phase !== 'airborne' || a.focus || returnTo) return;
    a.reset = null;
    a.focus = {
      ...target,
      view: clean(),
      time: state.reduced ? 1 : 0,
      mode: state.reduced ? 'near' : 'enter',
      previousPaused: state.paused,
      previousNames: a.names,
      stopped: false,
    };
  }
  function leave() {
    const a = state.flight,
      f = a?.focus;
    if (!f) return;
    f.stopped = false;
    a.reset = null;
    if (f.time <= 0 || state.reduced) return clearFocus(a);
    f.mode = 'leave';
  }
  function gather(after = 'open') {
    const a = state.flight;
    if (!a || returnTo === 'exit') return;
    audio.stop();
    if (a.focus) {
      returnTo = after;
      a.focus.stopped = false;
      if (state.reduced || a.focus.time <= 0) {
        const purpose = returnTo;
        returnTo = null;
        a.focus = null;
        gather(purpose);
      } else a.focus.mode = 'leave';
      return;
    }
    if (a.phase === 'gathering') {
      if (after !== 'open') returnTo = after;
      if (state.reduced) {
        if (after === 'exit') finish();
        else next();
      } else state.paused = false;
      return;
    }
    returnTo = after;
    a.phase = 'gathering';
    a.reset = null;
    a.returnView = copy(a.view);
    a.from = a.progress;
    a.windStart = a.wind;
    state.paused = false;
    if (state.reduced) {
      if (after === 'exit') finish();
      else next();
    } else if (a.progress <= 0) finish();
  }
  function clearFocus(a) {
    const f = a.focus;
    a.focus = null;
    state.paused = f.previousPaused;
    a.names = f.previousNames;
    if (returnTo) {
      const after = returnTo;
      returnTo = null;
      gather(after);
    }
  }
  function tick(dt, justOpened, resetting) {
    if (state.phase !== 'open') return;
    const a = state.flight;
    if (!a) {
      if (auto && !resetting && !state.paused && !state.reduced) {
        // The last .88 s of unpacking already hold the open bowl.
        if (!justOpened) delay += dt;
        if (delay >= 0.21) lift();
      }
      return;
    }
    if (state.reduced) return;
    const f = a.focus;
    if (a.reset) {
      const r = a.reset;
      r.t += dt;
      const w = e(r.t, 0, 0.46);
      (f || a).view = mixView(r.from, clean(), w);
      if (w >= 1) a.reset = null;
    }
    if (f && !f.stopped && f.mode !== 'near') {
      if (f.mode === 'enter') {
        f.time = min(1, f.time + dt / 0.986);
        if (f.time === 1) f.mode = 'near';
      } else {
        f.time = max(0, f.time - dt / (returnTo ? 0.556 : 0.825));
        if (f.time === 0) clearFocus(a);
      }
    }
    if (state.paused || state.flight !== a) return;
    const before = a.progress,
      quiet = returnTo === 'exit';
    if (a.phase === 'lifting') {
      a.progress = min(1, a.progress + dt / liftSeconds);
      if (a.progress === 1) {
        a.phase = 'airborne';
        a.age = 0;
      }
      a.wind = 1;
    } else if (a.phase === 'airborne') {
      a.age += dt;
      a.clock += dt;
    } else {
      const rapid = returnTo === 'exit';
      a.progress = max(0, a.progress - dt / (rapid ? 1.34 : gatherSeconds));
      const delta = a.from - a.progress;
      a.wind = a.windStart * (1 - e(delta, 0, 0.129));
      const w = e(delta, 0, min(0.42, a.from));
      a.view = mixView(a.returnView, clean(), w);
      if (!a.progress) finish();
    }
    if (a.progress !== before && !quiet) audio.flight?.(before, a.progress);
  }
  function gesture(mode, dx, dy, factor, cx, cy, aspect) {
    const a = state.flight;
    if (!a || returnTo === 'exit') return;
    const v = (a.focus || a).view;
    a.reset = null;
    if (mode === 'turn') rotateView(v, dx, dy);
    else {
      magnify(v, factor, cx, cy);
      v.x += dx;
      v.y += dy;
      clampPan(v, aspect);
    }
    if (a.phase === 'gathering') {
      a.from = a.progress;
      a.returnView = copy(v);
      a.windStart = a.wind;
    }
  }
  function recenter() {
    const a = state.flight;
    if (!a || returnTo === 'exit') return;
    if (state.reduced) (a.focus || a).view = clean();
    else a.reset = { from: copy((a.focus || a).view), t: 0 };
    if (a.phase === 'gathering') {
      a.returnView = clean();
      a.from = a.progress;
    }
  }
  function moving() {
    const a = state.flight;
    if (state.reduced) return false;
    if (!a) return auto && state.phase === 'open' && !state.paused;
    return !state.paused || !!a.reset || !!(a.focus && !a.focus.stopped && a.focus.mode !== 'near');
  }
  return {
    opening,
    hold,
    lift,
    gather,
    next,
    tick,
    suspend,
    select,
    leave,
    labels,
    gesture,
    recenter,
    moving,
    get returning() {
      return returnTo === 'exit';
    },
    get inHold() {
      return state.phase === 'open' || (state.phase === 'opening' && state.time >= times.still);
    },
  };
}
