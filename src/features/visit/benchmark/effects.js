import { createFocusMode } from '../focus/focusMode.js';
import { specialId, specialIndex } from '../room/verger/galaxy/orbits.js';
import { createPlanet } from '../room/verger/planet/index.js';
import { stageById, placeCamera } from './route.js';

const cart = stageById['cart-mechanism'];
const { galaxy, planet } = stageById;
const landing = stageById['golden-return'];
const wheel = 'wheel/front-left';
const playback = { createPlanet };

// Each command has a precise time on the same clock as the travelling camera.
// Advance to the boundary before issuing it, even when a slow device dropped
// the frame at that exact instant. Never clamp or carry over the user's input.
const cartCues = [
  [cart.phases[1].start, 'inspect', focus => focus.launch(wheel)],
  [cart.phases[2].start, 'open', focus => focus.gather()],
  [cart.phases[3].start - .125, 'gather'], // seat the last screws
  [cart.phases[3].start + .02, 'inspect', focus => focus.close()],
];
const goldenCues = [
  [galaxy.phases[1].start, 'inspect', focus => focus.launch(specialIndex)],
  [planet.start, 'orbit', focus => focus.launch(specialId)],
  [landing.start, 'orbit', focus => focus.gather()],
  [landing.phases[1].start, 'inspect', focus => focus.close()],
];

export function createEffects({ scene, renderer, department, camera, canvas }) {
  const objects = department.focusObjects;
  const fruit = objects.find(target => target.id === 'blush-16');
  const carriage = objects.find(target => target.source.name === 'charrette')?.forWheel(wheel);
  if (!fruit || !carriage) throw new Error('Objets du parcours introuvables.');
  let focus, cues, next, previous, stop;
  const noop = () => {};

  function start(mechanical) {
    previous = mechanical ? cart.start : galaxy.start;
    cues = mechanical ? cartCues : goldenCues;
    next = 0;
    stop = mechanical ? cart.end : landing.end;
    placeCamera(camera, previous);
    department.prepareView(camera, scene.fog);
    focus = createFocusMode({
      objects, renderer, world: scene, camera, canvas, playback,
      canOpen: () => true, blocked: () => false, onChange: noop, redraw: noop,
    });
    focus.resize(canvas.clientWidth, canvas.clientHeight);
    focus.open(mechanical ? carriage : fruit);
  }

  function step(time, boundary = false) {
    // Tiny tolerance for exact sums of independent floating-point deltas.
    if (focus.active) focus.advance(Math.max(0, time - previous) + (boundary ? 1e-8 : 0));
    previous = time;
  }

  function draw(t, stage) {
    if (!focus) start(stage.id === cart.id);
    if (t < previous || t >= stop) throw new Error('Chronologie interrompue.');
    while (next < cues.length && cues[next][0] <= t) {
      const [time, expected, command] = cues[next++];
      step(time, true);
      if (focus.readPhase() !== expected) throw new Error('Étape incomplète · ' + stage.label);
      command?.(focus);
      // Render time zero of the new action before advancing its own clock.
      if (time === planet.start) step(time);
    }
    step(t);
    if (stage.id === planet.id && focus.readPhase() !== 'planet') throw new Error('Vol Golden interrompu.');
    return focus.active;
  }

  function dispose() {
    focus?.dispose();
    focus = null;
  }

  function finish() {
    if (!focus) return;
    if (next < cues.length) throw new Error('Animation incomplète.');
    step(stop);
    if (focus.active) throw new Error('Retour dans le rayon incomplet.');
    dispose();
  }
  return { draw, finish, dispose };
}
