import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Box, Maximize, Minimize, Minus, Plus, RotateCcw, SlidersHorizontal, X,
  ArrowLeft, ChevronRight, Orbit, Package, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { christmas, visitFocus as copy } from '../../../content/fr.js';
import './focus.css';

const TuningPanel = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? lazy(() => import('./TuningPanel.jsx')) : null;

function Action({ icon: Icon, label, ...props }) {
  return <button type="button" title={label} aria-label={label} {...props}>
    <Icon size={18} aria-hidden="true" />
  </button>;
}

export function FocusLayer({ focus, state, fullscreen, toggleFullscreen }) {
  const [tuning, setTuning] = useState(false);
  const tools = useRef(null);
  const expanded = Boolean(state?.action && fullscreen);
  useLayoutEffect(() => {
    if (!expanded) return;
    const layer = tools.current;
    const bars = [...layer.querySelectorAll('.focus-heading, .focus-orbit, .focus-zoom')];
    function measure() {
      const bounds = layer.getBoundingClientRect();
      let top = 0, bottom = 0;
      for (const bar of bars) {
        const rect = bar.getBoundingClientRect();
        if (!rect.height) continue;
        if (rect.top < bounds.top + bounds.height * .5) top = Math.max(top, rect.bottom - bounds.top);
        else bottom = Math.max(bottom, bounds.bottom - rect.top);
      }
      focus.reserve(top, bottom);
    }
    const observer = new ResizeObserver(measure);
    for (const element of [layer, ...bars]) observer.observe(element);
    measure();
    return () => { observer.disconnect(); focus.reserve(0, 0); };
  }, [expanded, focus, tuning]);
  if (!state) return null;
  const { action, exiting } = state;
  const planet = action?.planet;

  return <>
    <div className="focus-tools" ref={tools} role="group" aria-label={copy.inspect(state.label)}
      data-galaxy={action?.phase} data-planet={planet}>
      <div className="focus-heading">
        <div className="focus-name">{action
          ? <><Orbit size={21} strokeWidth={1.6} aria-hidden="true" />{copy.galaxy}</>
          : <><Box size={21} strokeWidth={1.6} aria-hidden="true" />{state.label}</>}</div>
        <div className="focus-actions">
          {TuningPanel && <Action icon={SlidersHorizontal} label="Réglages de l’effet"
            aria-expanded={tuning} onClick={() => setTuning(!tuning)} />}
          <Action icon={fullscreen ? Minimize : Maximize} label={fullscreen ? christmas.exitFullscreen : christmas.fullscreen}
            onClick={toggleFullscreen} />
          <Action className="focus-close" icon={X} label={copy.close} onClick={focus.close} aria-keyshortcuts="Escape" />
        </div>
      </div>
      {action && <div role="group" aria-label={planet ? copy.planet : copy.galaxy} className="focus-orbit">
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
        {planet && <Action icon={fullscreen ? Minimize : Maximize} label={fullscreen ? christmas.exitFullscreen : christmas.fullscreen}
          onClick={toggleFullscreen} />}
      </div>}
      <div className="focus-zoom">
        <Action icon={Minus} label={copy.zoomOut} onClick={() => focus.magnify(1 / 1.15)} />
        <Action icon={RotateCcw} label={copy.reset} onClick={focus.resetView} />
        <Action icon={Plus} label={copy.zoomIn} onClick={() => focus.magnify(1.15)} />
      </div>
      {!action && <div className="focus-hint">
        <span className="noel-desktop-help">{copy.mouse}</span><span className="noel-touch-help">{copy.touch}</span>
      </div>}
    </div>
    {TuningPanel && tuning && <Suspense fallback={null}>
      <TuningPanel state={state} focus={focus} />
    </Suspense>}
  </>;
}
