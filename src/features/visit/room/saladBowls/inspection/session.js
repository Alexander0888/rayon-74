import { ingredientSequence } from './exploded/sequence.js';
import * as T from 'three';
import { releaseBowls } from '../packaging.js';
import { direction } from './director.js';
import { placement, portraitView, clampPan, rotateView, magnify, mixView } from './view.js';

// The shelf owns all B templates and the renderer. This controller only
// owns the temporary copy and one abortable detail request at a time.
export function inspectionSession({
  source,
  renderer,
  world,
  shelfCamera,
  audio,
  redraw,
  notify,
  reduced = false,
  quality = true,
  fresh = false,
  inset,
  ingredients = null,
  load = () => import('./studio.js'),
  onError = console.error,
}) {
  let active = null,
    closing = false,
    hidden = false;
  function changed() {
    notify?.(active?.driver.state ?? null, active?.target);
    redraw();
  }
  function finish() {
    if (!active) return;
    const { loadJob, preview, studio, target } = active;
    active = null;
    loadJob.abort();
    audio.stop();
    releaseBowls(preview);
    studio?.dispose();
    target.restore();
    renderer.shadowMap.needsUpdate = true;
    if (!closing) changed();
  }
  async function prepare(unit) {
    const signal = unit.loadJob.signal;
    let candidate;
    try {
      const api = await load();
      signal.throwIfAborted();
      const preparation = api.prepareStudio({
        target: unit.target,
        signal,
        renderer,
        world,
        quality,
        fresh,
        ingredients,
        shelfCamera,
        preview: unit.preview, inset,
      });
      audio.prime();
      candidate = await preparation;
      signal.throwIfAborted();
      if (active !== unit) return;
      unit.studio = candidate;
      candidate = null;

      unit.driver.prepared((performance.now() - unit.start) / 1000);
      changed();
    } catch (error) {
      if (!signal.aborted) {
        finish();
        onError(error);
      }
    } finally {
      candidate?.dispose();
    }
  }
  function choose(id) {
    if (closing || active) return false;
    const start = performance.now();
    const target = source.take(id);
    if (!target) return false;
    let preview;
    try {
      audio.arm();
      preview = target.template.finish(id, false);
    } catch (error) {
      target.restore();
      onError(error);
      return false;
    }
    preview.matrixAutoUpdate = false;
    preview.matrix.copy(target.world);
    world.add(preview);
    const driver = direction(reduced),
      loadJob = new AbortController();
    const flight = ingredients && fresh ? ingredientSequence(driver, ingredients, audio) : null;
    active = { driver, flight, target, loadJob, preview, studio: null, reset: null, start };
    active.preparation = prepare(active);
    changed();
    return true;
  }
  function command(name, choice) {
    const u = active;
    if (!u) return;
    const { driver: d, flight } = u;
    const state = d.state;
    const flying = state.flight;
    if (flight && flying) {
      if (name === 'exit' || name === 'close' || name === 'assemble') {
        flight.gather(name === 'assemble' ? 'open' : name);
        if (d.state.phase === 'done') return finish();
      } else if (name === 'pause') flight.suspend();
      else if (name === 'reset') flight.recenter();
      else if (name === 'overview') flight.leave();
      else if (name === 'names') flight.labels();
      else if (name === 'select' || name === 'tap') {
        const selected = u.studio.findGroup(choice, name === 'select');
        if (selected) flight.select(selected);
      } else if (name === 'step' || (name === 'action' && state.reduced)) flight.next();
      changed();
      return;
    }
    if (flight && name === 'hold') {
      flight.hold();
      return changed();
    }
    if (flight && (name === 'rise' || (name === 'tap' && state.phase === 'open'))) {
      if (!u.studio || u.reset || state.phase !== 'open') return;
      flight.lift();
      return changed();
    }
    if (name === 'tap' && state.phase === 'closed') name = 'action';
    if (name === 'exit') {
      if (d.state.phase === 'returning') return;
      u.reset = null;
      u.loadJob.abort();
      audio.stop();
      d.exit();
      if (d.state.phase === 'done') return finish();
    } else if (name === 'pause') {
      if (!d.playing()) return;
      audio.stop();
      d.pause();
    } else if (name === 'reset') {
      if (!d.canTurn) return;
      if (flight?.inHold) flight.hold();
      d.cancelCamera();
      if (d.state.reduced) d.state.view = portraitView();
      else u.reset = { start: { ...d.state.view }, time: 0 };
    } else if (name === 'action') {
      if (!d.idle() && !d.state.reduced) return;
      audio.arm();
      audio.stop();
      u.reset = null;
      if (state.phase === 'closed') flight?.opening();
      if (state.phase === 'open') flight?.hold();
      d.action();
    }
    changed();
  }
  const aspect = () => shelfCamera.aspect / (inset ? 1-inset.top-inset.bottom : 1);
  function gesture(mode, dx, dy, factor = 1, cx = 0, cy = 0) {
    if (!active || (!active.driver.canTurn && !active.flight?.inHold)) return;
    if (active.driver.state.flight) {
      active.flight.gesture(mode, dx, dy, factor, cx, cy, aspect());
      return changed();
    }
    if (active.flight?.inHold) active.flight.hold();
    const d = active.driver,
      view = d.state.view;
    d.cancelCamera();
    active.reset = null;
    if (mode === 'turn') rotateView(view, dx, dy);
    else {
      magnify(view, factor, cx, cy);
      view.x += dx;
      view.y += dy;
      clampPan(view, aspect());
    }
    changed();
  }
  function draw(dt) {
    const u = active;
    if (!u) return false;
    const d = u.driver,
      state = d.state;
    const phase = state.phase,
      before = state.time,
      align = d.aligning;
    const wasAirborne = !!state.flight;
    if (!hidden) {
      d.tick(dt);
      u.flight?.tick(dt, state.phase === 'open' && phase !== 'open', !!u.reset);
    }
    if (state.phase === 'done') {
      finish();
      return false;
    }
    if (state.flight || wasAirborne || d.playing() || state.phase !== phase || d.aligning !== align)
      notify?.(state, u.target);
    if (!hidden && d.playing() && !state.reduced && !state.paused) audio.sync(before, state.time);
    if (u.reset && !hidden) {
      u.reset.time += dt;
      const t = T.MathUtils.smootherstep(u.reset.time, 0, 0.37);
      state.view = mixView(u.reset.start, portraitView(), t);
      if (t === 1) u.reset = null;
      notify?.(state, u.target);
    }
    u.preview.matrix.copy(placement(u.target, state.progress));
    u.preview.matrixWorldNeedsUpdate = true;
    if (state.progress <= 0.224 || !u.studio) {
      u.preview.visible = true;
      renderer.render(world, shelfCamera);
    } else {
      u.studio.draw(state, u.preview);
      if (u.flight && state.phase === 'open' && phase === 'opening' && !u.reset && !state.keepOpen && !hidden) {
        u.studio.prepareLift(state.view);
      }
    }
    return true;
  }
  return {
    choose,
    tapTarget(point) {
      if (!active?.studio) return;
      const state = active.driver.state;
      if (state.phase === 'closed') return active.studio.hit(point) ? active.target.id : undefined;
      if (
        !active.flight ||
        state.phase !== 'open' ||
        (state.flight && (state.flight.phase !== 'airborne' || state.flight.focus))
      )
        return;
      return active.studio.pickFood(point);
    },
    command,
    gesture,
    draw,
    get active() {
      return active;
    },
    get state() {
      return active?.driver.state;
    },
    get moving() {
      return !hidden && !!(active?.driver.needsFrame || active?.reset || active?.flight?.moving());
    },
    resize() {
      active?.studio?.resize();
      if (active) clampPan(active.driver.state.view, aspect());
    },
    visibility(off) {
      hidden = off;
      if (off) {
        audio.stop();
        if (active?.flight?.inHold && !active.driver.state.flight) active.flight.hold();
      } else redraw();
    },
    dispose() {
      closing = true;
      finish();
    },
  };
}
