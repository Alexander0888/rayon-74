import { openChristmasViewer } from '../christmas/viewer.js';
import { defaultDecemberLayout } from '../layoutStorage.js';
import { createFlight } from './flight.js';
import { createGpuTimer } from './probes.js';
import { deviceInfo, displayInfo, graphicSettings, runIdentity } from './device.js';
import { createRecorder, median } from './metrics.js';
import { duration, stageAt, phaseAt } from './route.js';

const lost = 'Le contexte graphique a été perdu. Relancez le test.';
const hidden = 'La page a été masquée. Gardez le test au premier plan.';
const changed = 'La taille de l’image a changé. Relancez le test dans le format souhaité.';

function nextFrame(signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const id = requestAnimationFrame(t => {
      signal.removeEventListener('abort', stop);
      resolve(t);
    });
    function stop() {
      cancelAnimationFrame(id);
      reject(signal.reason);
    }
    signal.addEventListener('abort', stop, { once: true });
  });
}

async function stableSize(canvas, signal) {
  let w = 0, h = 0, stable = 0;
  for (let i = 0; i < 150; i++) {
    await nextFrame(signal);
    if (w > 0 && h > 0 && w === canvas.clientWidth && h === canvas.clientHeight) {
      if (++stable === 5) return [w, h];
    } else stable = 0;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
  }
  throw new Error(changed);
}

function installGuards(canvas, controller) {
  const { signal } = controller;
  const fail = message => controller.abort(new Error(message));
  const visibility = () => { if (document.hidden) fail(hidden); };
  document.addEventListener('visibilitychange', visibility, { signal });
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); fail(lost); }, { signal });
  visibility();
  return fail;
}

function measure({ flight, renderer, signal, context, onProgress, check }) {
  const recorder = createRecorder();
  const timer = createGpuTimer(renderer.getContext());
  let start, nextUpdate = 0, current, frame;
  return new Promise((resolve, reject) => {
    const stop = () => {
      cancelAnimationFrame(frame);
      reject(signal.reason);
    };
    signal.addEventListener('abort', stop, { once: true });
    function tick() {
      try {
        check();
        const now = performance.now();
        start ??= now;
        const t = (now - start) / 1000;
        timer?.poll();
        if (t >= duration) {
          resolve(recorder.finish(t, context));
          return;
        }
        const sample = recorder.frame(t);
        if (recorder.count % 10 === 0) timer?.begin(sample);
        const before = performance.now();
        try { flight.draw(t, sample); }
        finally { timer?.end(); }
        sample.cpu = performance.now() - before;
        const stage = stageAt(t);
        const part = phaseAt(stage, t);
        if (t >= nextUpdate || current !== (part ?? stage)) {
          current = part ?? stage;
          onProgress({ t, stage, part, fps: recorder.liveFps });
          nextUpdate = t + .25;
        }
        frame = requestAnimationFrame(tick);
      } catch (error) { reject(error); }
    }
    frame = requestAnimationFrame(tick);
  }).finally(() => timer?.dispose());
}

// Local camera review reuses the same render path, but never opens a
// recorder, starts GPU queries or calls any report storage code.
function review({ flight, signal, onProgress, check, controls }) {
  return new Promise((resolve, reject) => {
    let frame, t = 0, previous, seek, playing = true, nextUpdate = 0;
    signal.addEventListener('abort', () => {
      cancelAnimationFrame(frame);
      reject(signal.reason);
    }, { once: true });
    function request() {
      if (!frame && !signal.aborted) frame = requestAnimationFrame(tick);
    }
    function tick(time) {
      frame = null;
      try {
        check();
        const jump = seek != null;
        if (jump) { t = seek; seek = null; }
        else if (playing && previous != null) t = Math.min(duration, t + (time - previous) / 1000);
        previous = time;
        const pose = Math.min(t, duration - .001);
        const { detail } = jump ? flight.preview(pose) : flight.draw(pose);
        if (t === duration) playing = false;
        if (jump || !playing || t >= nextUpdate) {
          const stage = stageAt(t);
          onProgress({ t, stage, part: phaseAt(stage, t), playing, detail });
          nextUpdate = t + .1;
        }
        if (playing) request();
      } catch (error) { reject(error); }
    }
    controls.current = {
      toggle() {
        playing = !playing;
        if (playing && t === duration) seek = 0;
        previous = null;
        nextUpdate = 0;
        request();
      },
      seek(value) {
        seek = Math.max(0, Math.min(duration, value));
        previous = null;
        request();
      },
    };
    request();
  });
}

export async function runBenchmark({ canvas, borrowed, controller, name, started, onPrepare, onProgress, controls }) {
  const { signal } = controller;
  const fail = installGuards(canvas, controller);
  let flight;
  try {
    signal.throwIfAborted();
    onPrepare(.06, 'Chargement du rayon');
    const surface = borrowed ?? await openChristmasViewer(canvas, {
      signal, december: true, showDepartment: true, benchmarkOnly: true, initialLayout: defaultDecemberLayout(),
    });
    signal.throwIfAborted();
    surface.prepare?.();
    const { renderer } = surface;
    const [w,h] = await stableSize(canvas, signal);
    renderer.setSize(w,h,false);
    const gl = renderer.getContext();
    const full = document.fullscreenElement, orientation = screen.orientation?.angle;
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
    if (!width || !height) throw new Error(lost);
    function check() {
      signal.throwIfAborted();
      if (gl.isContextLost()) throw new Error(lost);
      if (canvas.clientWidth !== w || canvas.clientHeight !== h ||
          gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height ||
          screen.orientation?.angle !== orientation || document.fullscreenElement !== full) throw new Error(changed);
    }
    const preventResize = () => {
      try { check(); } catch (error) { fail(error.message); }
    };
    document.addEventListener('fullscreenchange', preventResize, { signal });
    window.addEventListener('resize', preventResize, { signal });
    window.addEventListener('orientationchange', () => fail(changed), { signal });
    const device = controls ? null : await deviceInfo(renderer);
    check();
    flight = createFlight(surface);
    const set = flight.warmup;
    // Unmeasured camera review may begin right away. Scored runs always
    // warm up the same materials, effect programs and framebuffer passes.
    if (!controls) {
      for (const [i,t] of set.entries()) {
        check();
        const s = stageAt(t);
        onPrepare(.16 + .74 * i / set.length, 'Préparation · ' + s.label);
        await nextFrame(signal);
        flight.draw(t);
      }
    }
    flight.prime();
    if (controls) return await review({ flight, signal, controls, onProgress, check });
    onPrepare(.94, 'Étalonnage de l’affichage');
    const deltas = [];
    let last;
    for (let i = 0; i < 22; i++) {
      const now = await nextFrame(signal);
      if (i > 3 && now > last) deltas.push(now - last);
      last = now;
    }
    const ms = median(deltas.sort((a,b) => a-b));
    const context = {
      ...runIdentity(name), device, graphics: graphicSettings(renderer),
      display: displayInfo(surface, ms ? 1000 / ms : null),
      preparationMs: Math.round(performance.now() - started),
    };
    check();
    return await measure({ flight, signal, context, renderer, onProgress, check });
  } finally {
    flight?.dispose();
    if (controls) controls.current = null;
    if (!signal.aborted) controller.abort();
  }
}
