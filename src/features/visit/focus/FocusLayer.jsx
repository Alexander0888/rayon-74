import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Box, Maximize, Minimize, Minus, Plus, RotateCcw, SlidersHorizontal, X,
  ArrowLeft, ChevronRight, CircleDot, Orbit, Package, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { christmas, visitFocus as copy } from '../../../content/fr.js';
import './focus.css';
import './wheel.css';
import { RimControl } from './RimControl.jsx';

const TuningPanel = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? lazy(() => import('./TuningPanel.jsx')) : null;

function Action({ icon: Icon, label, ...props }) {
  return <button type="button" title={label} aria-label={label} {...props}>
    <Icon size={18} aria-hidden="true" />
  </button>;
}

export function FocusLayer({ focus, state, fullscreen, exitControl, toggleFullscreen }) {
  const [tuning, setTuning] = useState(false);
  const tools = useRef(null);
  const cart = state?.cart;
  const expanded = Boolean((state?.action || state?.macro) && fullscreen);
  useLayoutEffect(() => {
    if (!state?.macro || fullscreen) return;
    // The department header may put the bottom controls below the fold
    // after rotating a phone. Keep the inspection in the normal page.
    const stage = tools.current.closest('.noel-stage');
    const original = window.scrollY;
    let adjusted;
    function fit() {
      if (window.innerHeight > 780 || (window.innerWidth > 1100 && window.innerHeight > 620)) return;
      const rect = stage.getBoundingClientRect();
      if (rect.top >= 0 && rect.bottom <= window.innerHeight) return;
      stage.scrollIntoView({ block:'center', behavior:'instant' });
      adjusted = window.scrollY;
    }
    fit();
    window.addEventListener('resize',fit);
    return () => {
      window.removeEventListener('resize',fit);
      if (adjusted === window.scrollY) window.scrollTo({ top:original, behavior:'instant' });
    };
  }, [state?.macro,fullscreen]);
  useLayoutEffect(() => {
    if (!expanded) return;
    const layer = tools.current;
    const bars = [...layer.querySelectorAll(cart
      ? '.focus-actions, .focus-zoom'
      : '.focus-heading, .focus-orbit, .focus-zoom')];
    function measure() {
      const bounds = layer.getBoundingClientRect();
      const rows = bars.map(bar => bar.getBoundingClientRect());
      if (state?.fruit && bounds.width > bounds.height * 1.62) {
        // Let the controls flank the silhouette on wide screens. On a
        // short phone keep the lower tip clear of the actual zoom bar.
        const [title, play, zoom] = rows;
        const margin = Math.max(play.right - bounds.left, bounds.right - zoom.left);
        const gap = Math.max(0, (bounds.height - (bounds.width - 2 * (margin + 9)) / 1.16) / 2);
        focus.reserve(Math.min(title.bottom - bounds.top, gap), Math.min(bounds.bottom - zoom.top, gap));
        return;
      }
      if (cart) {
        // Only the two right-hand bars have a constant footprint.
        // Allow for the wider playback group on the left from the start.
        // Otherwise the new label/button can move a rim under the finger.
        const [actions, zoom] = rows;
        const edge = bounds.width/2 - bounds.height*.61;
        const clearance = (bounds.right - zoom.left) + zoom.width*.67;
        if (edge >= clearance) {
          // Wide layouts put both groups outside the silhouette. Only
          // the central range may need room on a short landscape screen.
          focus.reserve(0, Math.max(0,zoom.height - bounds.height*.046));
          focus.reserveWheel(0);
        } else {
          // The compact wheel layout moves zoom to the top. Its lower
          // inset still belongs to the original cart, measured from the
          // bottom toolbar's safe area, not from the raised zoom row.
          const low=layer.querySelector('.wheel-actions');
          const raised=low && zoom.top<bounds.top+bounds.height/2;
          const bottom=raised ? bounds.bottom-low.getBoundingClientRect().bottom+zoom.height : bounds.bottom-zoom.top;
          focus.reserve(actions.bottom-bounds.top,bottom);
          focus.reserveWheel(raised ? zoom.bottom-bounds.top : 0);
        }
        return;
      }
      let top = 0, bottom = 0;
      for (const rect of rows) {
        if (!rect.height) continue;
        if (rect.top < bounds.top + bounds.height * .5) top = Math.max(top, rect.bottom - bounds.top);
        else bottom = Math.max(bottom, bounds.bottom - rect.top);
      }
      focus.reserve(top, bottom);
    }
    const observer = new ResizeObserver(measure);
    for (const element of [layer, ...bars]) observer.observe(element);
    measure();
    return () => { observer.disconnect(); focus.reserve(0, 0); focus.reserveWheel(0); };
  }, [expanded, focus, tuning, cart, state?.fruit, Boolean(state?.wheel)]);
  if (!state) return null;
  const { action, exiting, macro, audible, paused, wheel } = state;
  const step = macro ? 1.4 : 1.15;
  const exploded = cart && action;
  const citrus = state.fruit && action;
  const galaxy = !macro && action;
  const planet = galaxy?.planet;

  return <>
    <div className="focus-tools" ref={tools} role="group" aria-label={copy.inspect(state.label)}
      data-peel={citrus?.phase} data-galaxy={galaxy?.phase} data-planet={planet}
      data-cart={cart || undefined} data-fruit={state.fruit || undefined} data-exploded={wheel ? undefined : exploded?.phase}
      data-wheel={wheel?.phase} data-wheel-id={wheel?.id}>
      {state.fruit && !action && <span className="noel-screen-reader">{copy.peelKey}</span>}
      {cart && !wheel && <RimControl focus={focus} active={Boolean(exploded)} held={action?.held} locked={exiting} />}
      {cart && !wheel && <span className="noel-screen-reader">{copy.cartKeys} {state.canInspect && copy.wheelKeys}</span>}
      {state.canInspect && !wheel && <div className="wheel-advice">{copy.wheelHint}</div>}
      <div className="focus-heading">
        <div className="focus-name">{wheel
          ? <>
              <button type="button" className="wheel-back" aria-label={copy.wheelBack} title={copy.wheelBack}
                disabled={wheel.leaving} onClick={()=>focus.wheelAction('back')}>
                <ArrowLeft size={17} aria-hidden="true" /><span>{copy.wheelBack}</span>
              </button>
              {wheel.label}
            </> : galaxy
          ? <><Orbit size={21} strokeWidth={1.6} aria-hidden="true" />{copy.galaxy}</>
          : <><Box size={21} strokeWidth={1.6} aria-hidden="true" />
            {exploded ? <span><span className="cart-prefix">{state.label} · </span>{copy.exploded}</span> : state.label}</>}</div>
        <div className="focus-actions">
          {TuningPanel && !wheel && <Action icon={SlidersHorizontal} label="Réglages de l’effet"
            aria-expanded={tuning} onClick={() => setTuning(!tuning)} />}
          <Action icon={exitControl ? Minimize : Maximize} label={exitControl ? christmas.exitFullscreen : christmas.fullscreen}
            onClick={toggleFullscreen} />
          <Action className="focus-close" icon={X} disabled={wheel?.leaving}
            label={wheel ? copy.wheelClose : copy.close} onClick={focus.close} aria-keyshortcuts="Escape" />
        </div>
      </div>
      {wheel && <WheelActions wheel={wheel} focus={focus} audible={audible} reduced={state.reduced} />}
      {macro && !wheel && <div role="group" aria-label={state.label} className="focus-orbit">
        {exploded && <button type="button" className="focus-gather" disabled={exiting || action.phase === 'gather'}
          onClick={focus.gather}><Package size={16} aria-hidden="true" />{copy.reassemble}</button>}
        {citrus && <button type="button" className="focus-gather" disabled={exiting || action.phase==='gather'}
          onClick={focus.gather}><RotateCcw size={16} aria-hidden="true" />{copy.reconstitute}</button>}
        {citrus && action.still!=null
          ? <Action icon={ChevronRight} label={copy.nextView} onClick={focus.nextView} disabled={exiting} />
          : <Action icon={paused ? Play : Pause}
          disabled={state.phase !== 'inspect' || exiting || action?.held || action?.phase==='loading' || action?.done ||
            (state.reduced && action?.phase !== 'manual')}
          onClick={focus.pause} label={action?.phase === 'manual' ? copy.keepOpening : paused ? copy.resume : copy.pause} />}
        <Action icon={audible ? Volume2 : VolumeX} onClick={focus.toggleSound}
          label={audible ? copy.soundOff : copy.soundOn} aria-pressed={audible} />
      </div>}
      {galaxy && <div role="group" aria-label={planet ? copy.planet : copy.galaxy} className="focus-orbit">
        {planet ? <button type="button" className="focus-gather planet-return" onClick={focus.close}
          title={copy.toGalaxy} aria-label={copy.toGalaxy} aria-keyshortcuts="Escape">
          <ArrowLeft size={17} aria-hidden="true" /><span>{copy.toGalaxy}</span>
        </button> : <button type="button" className="focus-gather" disabled={exiting || action.phase === 'gather'} onClick={focus.gather}>
          <Package size={16} aria-hidden="true" />{copy.gather}
        </button>}
        {action.still != null ? <>
          <button type="button" className="planet-next" onClick={focus.nextView} title={copy.nextView} aria-label={copy.nextView}>
            <span aria-live="polite">{action.still + 1}/{action.count}</span><ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="planet-play" onClick={focus.pause}>
            <Play size={15} aria-hidden="true" />{copy.startFlight}
          </button>
        </> : <Action icon={action.paused ? Play : Pause} disabled={exiting} onClick={focus.pause}
          label={action.paused ? copy.resume : copy.pause} />}
        <Action icon={action.audible ? Volume2 : VolumeX} disabled={exiting} onClick={focus.toggleSound}
          label={action.audible ? copy.soundOff : copy.soundOn} aria-pressed={action.audible} />
        {planet && <Action icon={exitControl ? Minimize : Maximize} label={exitControl ? christmas.exitFullscreen : christmas.fullscreen}
          onClick={toggleFullscreen} />}
      </div>}
      <div className="focus-zoom" inert={Boolean(wheel?.leaving)}>
        <Action icon={Minus} label={copy.zoomOut} onClick={() => focus.magnify(1 / step)} />
        <Action icon={RotateCcw} label={copy.reset} onClick={focus.resetView} />
        <Action icon={Plus} label={copy.zoomIn} onClick={() => focus.magnify(step)} />
      </div>
      {!action && !state.fruit && <div className="focus-hint">
        <span className="noel-desktop-help">{!macro ? copy.mouse : state.usedRimControl ? copy.cartMouse : copy.turnRim}</span>
        <span className="noel-touch-help">{!macro ? copy.touch : state.usedRimControl ? copy.cartTouch : copy.turnRim}</span>
      </div>}
    </div>
    {TuningPanel && !wheel && tuning && <Suspense fallback={null}>
      <TuningPanel state={state} focus={focus} />
    </Suspense>}
  </>;
}

function WheelActions({ wheel, focus, audible, reduced }) {
  const { phase, paused, leaving } = wheel;
  const moving = ['enter', 'unfold', 'fold'].includes(phase);
  const assembled = phase === 'assembled';
  const label = assembled ? copy.wheelOpen : copy.wheelAssemble;
  const Icon = assembled ? CircleDot : Package;
  return <div className="wheel-actions" role="group" aria-label={wheel.label}>
    {!leaving && <>
      {(assembled || phase === 'unfold' || phase === 'open') &&
        <button type="button" className="wheel-command" title={label}
          onClick={() => focus.wheelAction(assembled ? 'repeat' : 'assemble')}>
          <Icon size={16} aria-hidden="true" />{label}
        </button>}
      {moving && !reduced &&
        <Action icon={paused ? Play : Pause} onClick={focus.pause} label={paused ? copy.resume : copy.pause} />}
    </>}
    <Action icon={audible ? Volume2 : VolumeX} onClick={focus.toggleSound}
      label={audible ? copy.soundOff : copy.soundOn} aria-pressed={audible} />
  </div>;
}
