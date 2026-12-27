import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, Pause, Play, RotateCcw, StepBack } from 'lucide-react';
import './tuning.css';

const percent = (value) => Math.round(value * 100) + ' %';
const number = (value) => String(Math.round(value * 100) / 100).replace('.', ',');
const sliders = [
  ['desaturation', 'Désaturation', 0, 1, .01, percent],
  ['darkness', 'Assombrissement', 0, .85, .01, percent],
  ['blur', 'Flou', 0, 7, .1, (n) => number(n) + ' px'],
  ['duration', 'Transition', .4, 4, .1, (n) => number(n) + ' s'],
  ['lighting', 'Éclairage', 0, 2, .05, percent],
  ['amplitude', 'Amplitude', 0, .04, .001, (n) => number(n * 100) + ' cm'],
  ['frequency', 'Fréquence', .1, .8, .01, (n) => number(n) + ' Hz'],
  ['size', 'Taille', .4, .88, .01, percent],
];
const degrees = n => number(n) + '°';
const fruitSliders = [
  ...sliders.filter(([key]) => !['amplitude', 'frequency'].includes(key)),
  ['azimuth', 'Direction de la lumière', -150, 150, 1, degrees],
  ['elevation', 'Hauteur de la lumière', -25, 88, 1, degrees],
  ['softness', 'Douceur de la lumière', .2, 2, .01, percent],
  ['relief', 'Relief de la peau', 0, 2, .05, percent],
  ['transmission', 'Translucidité des feuilles', 0, 2, .05, percent],
];

export default function TuningPanel({ state, focus }) {
  const panel = useRef(null);
  const [copied, setCopied] = useState(null);
  const { settings, paused, reduced } = state;
  const json = JSON.stringify(settings, null, 2);

  useLayoutEffect(() => {
    const el = panel.current;
    const stage = el.parentElement;
    const startY = window.scrollY;
    if (getComputedStyle(el).getPropertyValue('--dock').trim() === 'below') {
      stage.scrollIntoView({ block: 'nearest' });
    }
    const shownY = window.scrollY;
    const observer = new ResizeObserver(() => {
      const dock = getComputedStyle(el).getPropertyValue('--dock').trim();
      focus.setInset({
        left: dock === 'left' ? el.offsetWidth + 24 : 0,
        bottom: dock === 'bottom' ? el.offsetHeight + 24 : 0,
      });
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (startY !== shownY && window.scrollY === shownY) window.scrollTo(0, startY);
      focus.setInset({ left: 0, bottom: 0 });
    };
  }, [focus]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      setCopied(json);
    } catch {
      setCopied(false);
    }
  }

  return <aside className="focus-tuner" ref={panel} aria-label="Réglages de l’effet">
    <div className="focus-sliders">
      {(state.fruit ? fruitSliders : sliders).map(([key, label, min, max, step, format]) => (
        <label key={key}>
          <span>{label}</span><output>{format(settings[key])}</output>
          <input type="range" aria-label={label} min={min} max={max} step={step}
            value={settings[key]} aria-valuetext={format(settings[key])}
            onChange={(e) => focus.tune({ [key]: e.target.valueAsNumber })} />
        </label>
      ))}
    </div>
    <div className="focus-presets">
      <button type="button" onClick={focus.replay} disabled={state.fruit && state.phase === 'closing'}>
        <StepBack size={14} />Rejouer
      </button>
      <button type="button" disabled={reduced} onClick={focus.pause}>
        {paused ? <Play size={14} /> : <Pause size={14} />}{paused ? 'Reprendre' : 'Pause'}
      </button>
      <button type="button" onClick={focus.reset}><RotateCcw size={14} />Réinitialiser</button>
      <button type="button" onClick={copy}>{copied === json ? <><Check size={14} />Copié</> : <><Copy size={14} />Copier JSON</>}</button>
    </div>
    {reduced && <p>Animations réduites selon les préférences du système.</p>}
    {copied === false && <textarea readOnly aria-label="Copie manuelle du JSON" value={json} onFocus={(e) => e.target.select()} />}
  </aside>;
}
