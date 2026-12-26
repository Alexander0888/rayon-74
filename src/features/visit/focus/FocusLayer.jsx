import { lazy, Suspense, useState } from 'react';
import { Box, Maximize, Minimize, Minus, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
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
  if (!state) return null;

  return <>
    <div className="focus-tools" role="group" aria-label={copy.inspect(state.label)}>
      <div className="focus-heading">
        <div className="focus-name"><Box size={21} strokeWidth={1.6} aria-hidden="true" />{state.label}</div>
        <div className="focus-actions">
          {TuningPanel && <Action icon={SlidersHorizontal} label="Réglages de l’effet"
            aria-expanded={tuning} onClick={() => setTuning(!tuning)} />}
          <Action icon={fullscreen ? Minimize : Maximize} label={fullscreen ? christmas.exitFullscreen : christmas.fullscreen}
            onClick={toggleFullscreen} />
          <Action className="focus-close" icon={X} label={copy.close} onClick={focus.close} aria-keyshortcuts="Escape" />
        </div>
      </div>
      <div className="focus-zoom">
        <Action icon={Minus} label={copy.zoomOut} onClick={() => focus.magnify(1 / 1.15)} />
        <Action icon={RotateCcw} label={copy.reset} onClick={focus.resetView} />
        <Action icon={Plus} label={copy.zoomIn} onClick={() => focus.magnify(1.15)} />
      </div>
      <div className="focus-hint">
        <span className="noel-desktop-help">{copy.mouse}</span><span className="noel-touch-help">{copy.touch}</span>
      </div>
    </div>
    {TuningPanel && tuning && <Suspense fallback={null}>
      <TuningPanel state={state} focus={focus} />
    </Suspense>}
  </>;
}
