import { Raycaster, Vector3 } from 'three';
import { visibleObstruction } from './targets.js';
import { inspectionSession } from '../room/saladBowls/inspection/session.js';
import { inspectionGestures } from '../room/saladBowls/inspection/gestures.js';
import { createFoley } from '../room/saladBowls/inspection/sound.js';
import { times } from '../room/saladBowls/inspection/unpack.js';
import { namesFor } from '../room/saladBowls/inspection/exploded/inventory.js';
import { fridgeSource, shelfIndex } from '../room/takeAway/saladInspection.js';
import { saladInspection as text } from '../../../content/fr.js';

// Keep the existing tour as the sole owner of the renderer, RAF and controls.
// A shelf hit is a permanent string, not the current instance number.
export function withSaladInspection(ordinary, {
  editor, renderer, world, camera, canvas, canOpen, onChange, redraw, onError, touch,
}) {
  const preferences = { names: true, manual: false };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = createFoley();
  const lifetime = new AbortController();
  const inset = { top: 0, bottom: 0 };
  let unit, last, paint, panning = false, lastUpdate;
  const stage = canvas.parentElement;

  function pick(ray) {
    if (!editor.display.root.visible) return;
    const hit = editor.pick(ray);
    if (!hit || hit.distance < camera.near || hit.distance > camera.far) return;
    const id = hit.item.packageId;
    if (shelfIndex(editor,id) < 0) return;
    // editor.pick has already resolved the nearest package and the solid
    // cabinet proxy. Check the rest of the store, excluding that stock.
    if (!visibleObstruction(world,editor.display.root,ray,hit.distance,camera)) return id;
  }

  function shortcuts(index) {
    const caster = new Raycaster(), screen = new Vector3(), candidates = [];
    const { display } = editor;
    camera.updateMatrixWorld();
    display.root.updateWorldMatrix(true,false);
    for (const [i,p] of display.pieces.entries()) {
      if (shelfIndex(editor,p.id) < 0) continue;
      screen.set(0,.051,0).applyMatrix4(display.readPose(i)).applyMatrix4(display.root.matrixWorld).project(camera);
      if (Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) >= 1) continue;
      candidates.push({id:p.id, x:screen.x, y:screen.y, z:screen.z});
    }
    // The closest pair with visible lids, ordered left to right.
    const pair = [];
    for (const point of candidates.sort((a,b)=>a.z-b.z)) {
      caster.setFromCamera(point,camera);
      if (pick(caster.ray) === point.id) pair.push(point);
      if (pair.length === 2) break;
    }
    return pair.sort((a,b)=>a.x-b.x)[index]?.id;
  }

  function leave(dispose = false) {
    if (!unit) return;
    const { events, session, cursor, previousFocus } = unit;
    unit = last = lastUpdate = null;
    panning = false;
    paint = null;
    events.abort();
    session.dispose();
    canvas.style.cursor = cursor;
    inset.top = inset.bottom = 0;
    if (!dispose) {
      onChange(null);
      (previousFocus?.isConnected && previousFocus !== document.body ? previousFocus : canvas).focus({preventScroll:true});
      redraw();
    }
  }

  function update(state, target) {
    if (!state) return leave();
    const { phase, paused, flight: air, reduced } = state;
    const focus = air?.focus;
    const zoom = (focus || air || state).view.zoom;
    if (zoom < 1.04) panning = false;
    const turning = unit.session.active.driver.canTurn || unit.session.active.flight.inHold;
    const vm = {
      salad: true, phase, label: text[target.type], type: target.type, id: target.id,
      reduced, paused, panning, turning, audible: audio.enabled, keep: state.keepOpen,
      resetting: !!unit.session.active.reset, returning: phase === 'returning' || unit.session.active.flight.returning,
      zoom: Math.round(zoom*10)/10, max: zoom >= 11.999, min: zoom <= .761, movable: zoom >= 1.04,
      flight: air?.phase, names: !!air?.names && air.age >= .74,
      group: focus?.family, title: focus && namesFor(target.type)[focus.family],
    };
    if (!lastUpdate || Object.keys(vm).some(k=>vm[k]!==lastUpdate[k])) {
      lastUpdate = vm;
      onChange(vm);
    }
  }

  function command(key, value) {
    if (!unit) return;
    const { session } = unit, { state, active } = session;
    if (key === 'next') key = state.flight ? (state.reduced ? 'step' : 'pause') :
      active.driver.playing() && !state.reduced ? 'pause' : 'action';
    if (key === 'pan' || key === 'sound') {
      if (key === 'sound') audio.toggle();
      else panning = !panning;
      return update(state, active.target);
    }
    if (key === 'zoom') return session.gesture('pan',0,0,value);
    if (!['names','pause','step'].includes(key)) panning = false;
    session.command(key,value);
  }

  function open(id) {
    if (!canOpen() || ordinary.active || unit || shelfIndex(editor,id)<0) return;
    const source = fridgeSource(editor,camera,canvas);
    const events = new AbortController();
    // No sound during pickup. Defer waking the audio device until the
    // first paint; Ouvrir retries in a user gesture on mobile browsers.
    let warm = 2;
    const effects = Object.create(audio);
    effects.arm = () => {
      if (session.active || audio.output) audio.arm();
    };
    const session = inspectionSession({
      source, renderer, world, shelfCamera: camera, redraw, audio:effects, notify: update,
      reduced: reduced.matches, quality: !touch || innerWidth*innerHeight >= 1300000,
      fresh: true, ingredients: preferences, inset,
      onError: () => onError(text.unavailable),
    });
    unit = { events, session, warmAudio() {
      if (--warm === 0 && audio.enabled && !audio.output && navigator.userActivation?.isActive) audio.arm();
    }, cursor:canvas.style.cursor, previousFocus:document.activeElement };
    camera.updateMatrixWorld();
    if (!session.choose(id)) return leave();
    canvas.focus({preventScroll:true});
    unit.gestures = inspectionGestures(canvas, {
      session: {
        get active(){ return session.active; },
        get state(){ return session.state; },
        tapTarget: session.tapTarget, command,
        gesture(mode,dx,dy,factor,x,y) {
          const ratio = 1-inset.top-inset.bottom;
          session.gesture(mode,dx,mode==='pan'?dy/ratio:dy,factor,x,
            y === undefined ? 0 : (y+inset.top-inset.bottom)/ratio);
        },
      },
      panning: () => panning, signal: events.signal,
    });
    document.addEventListener('visibilitychange',()=>{
      last = null;
      session.visibility(document.hidden);
    },{signal:events.signal});
  }

  function keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.target.closest?.('dialog, input, textarea, select, [contenteditable]')) return;
    const key = e.key.toLowerCase();
    if (!unit) {
      if (ordinary.active || !canOpen() || e.repeat || !['1','2'].includes(key) ||
          (e.target !== canvas && e.target !== document.body)) return;
      const id = shortcuts(+key-1);
      if (id) { e.preventDefault(); open(id); }
      return;
    }
    if (key === 'escape' && (document.fullscreenElement || canvas.closest('[data-fullscreen]'))) return;
    if (e.target.closest?.('button') && (key==='enter'||key===' ')) return;
    const {session} = unit;
    const commands = {
      escape:session.state.flight?.focus?'overview':'exit', ' ':'next', enter:'next',
      home:'reset', n:'names', g:'hold', i:'rise', r:'assemble', v:'overview',
    };
    const arrows = {arrowleft:[.18,0],arrowright:[-.18,0],arrowup:[0,.17],arrowdown:[0,-.17]};
    if (e.repeat && ['enter',' ','escape','n','r','i'].includes(key)) return;
    if (Object.hasOwn(commands,key)) command(commands[key]);
    else if (Object.hasOwn(arrows,key)) session.gesture('turn',...arrows[key]);
    else if (['+','=','-'].includes(key)) command('zoom',key==='-'?.74:1.35);
    else if (/^[1-4]$/.test(key) && session.state.flight)
      command('select',Object.keys(namesFor(session.active.target.type))[+key-1]);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  document.addEventListener('keydown',keydown,{capture:true,signal:lifetime.signal});

  function draw(time) {
    if (!unit) return ordinary.draw(time);
    if (document.hidden) return false;
    const { session } = unit;
    const dt = last == null ? 0 : Math.max(0,Math.min(.064,(time-last)/1000));
    const auto = renderer.info.autoReset;
    renderer.info.autoReset = false;
    renderer.info.reset();
    try {
      session.draw(dt);
      unit?.warmAudio();
      if (!unit) return false;
      const {state} = session;
      paint?.(session.active.studio,state.flight,state.flight?.progress ?? Math.min(1,state.time/times.still));
      last = session.moving ? time : null;
      return session.moving;
    } catch (error) {
      leave();
      onError(text.unavailable);
      console.error(error);
      return false;
    } finally {
      renderer.info.autoReset = auto;
    }
  }

  return {
    ...ordinary, draw,
    get active(){ return !!unit || ordinary.active; },
    pick(ray,pointer) {
      if (!canOpen() || unit || ordinary.active) return;
      return pick(ray) ?? ordinary.pick(ray,pointer);
    },
    open(target) {
      if (typeof target === 'string') open(target);
      else if (!unit) ordinary.open(target);
    },
    resize(w,h) {
      ordinary.resize(w,h);
      if (unit) {
        unit.gestures?.cancel();
        editor.display.prepareView(camera,canvas.height,unit.session.active.target.index);
        unit.session.resize();
      }
    },
    salad: {
      command, canvas, stage,
      get margin(){ return inset.top + inset.bottom; },
      get session(){ return unit?.session; },
      attach(next) { paint = next; redraw(); return ()=>{ if (paint===next) paint=null; }; },
      space(top,bottom) {
        inset.top=top;inset.bottom=bottom;
        redraw();
      },
    },
    releaseSalad: () => leave(),
    dispose() { lifetime.abort(); leave(true); audio.dispose(); ordinary.dispose(); },
  };
}
