import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { ArrowDown, ArrowUp, Eye, Footprints, Grid2X2, Move, Orbit, X } from 'lucide-react';
import { mobileVisit as copy, visit } from '../../../content/fr.js';
import { bindTouchControls } from './input.js';
import { defaults, saveSettings, sliders } from './settings.js';
import './touch.css';

function Drone({ size }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="5" cy="5" r="3.6" /><circle cx="19" cy="5" r="3.6" />
    <circle cx="5" cy="19" r="3.6" /><circle cx="19" cy="19" r="3.6" />
    <path d="M5 5l14 14M5 19L19 5" /><circle cx="12" cy="12" r="2.8" fill="currentColor" />
  </svg>;
}

export const touchViews = [
  ['walk', Footprints, visit.walk],
  ['fly', Drone, copy.fly],
  ['free', Orbit, visit.overview],
  ['top', Grid2X2, visit.top],
];

function Joystick({ axis, icon: Icon }) {
  return (
    <div className="touch-stick" data-stick={axis} role="group" aria-label={copy[axis]}>
      <div className="touch-ring">
        <div className="touch-knob"><Icon aria-hidden="true" strokeWidth={1.9} /></div>
      </div>
    </div>
  );
}

function LiftButton({ axis, icon: Icon, controls }) {
  const keyboard = useRef(false);
  function key(e, pressed) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) {
      keyboard.current = pressed;
      controls.input(axis, pressed);
    }
  }
  return (
    <button type="button" data-lift={axis} aria-label={copy[axis]} title={copy[axis]}
      onKeyDown={e => key(e, true)} onKeyUp={e => key(e, false)}
      onBlur={() => {
        if (keyboard.current) controls.input(axis, false, 0, true);
        keyboard.current = false;
      }}>
      <Icon size={23} aria-hidden="true" strokeWidth={2.3} />
    </button>
  );
}

export function Joysticks({ viewer, canvas, mode, settings, onJoystickGesture }) {
  const root = useRef(null);
  const gesture = useEffectEvent(onJoystickGesture);
  useLayoutEffect(() => bindTouchControls(root.current, canvas, viewer, gesture), [viewer, canvas, mode]);
  useLayoutEffect(() => viewer.mobile.settings(settings), [viewer, settings]);
  return (
    <div className="touch-controls" ref={root} role="group" aria-label={visit.walkControls}
      style={{ '--stick-size': settings.size, '--stick-opacity': settings.opacity, '--stick-inset': settings.inset + 'px' }}>
      <Joystick axis="move" icon={Move} />
      <Joystick axis="look" icon={Eye} />
      {mode === 'fly' && <div className="touch-lift">
        <LiftButton axis="up" icon={ArrowUp} controls={viewer.mobile} />
        <LiftButton axis="down" icon={ArrowDown} controls={viewer.mobile} />
      </div>}
    </div>
  );
}

function label(id, value) {
  if (id === 'inset') return value ? (value > 0 ? '+' : '') + value + ' px' : copy.auto;
  return Math.round(value * 100) + ' %';
}

export function TouchSettings({ value, setValue, close }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  function update(next) {
    setValue(next ?? defaults());
    saveSettings(next);
  }
  return (
    <dialog ref={dialog} aria-labelledby="touch-settings-title" className="touch-settings"
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === dialog.current) close(); }}>
      <div>
        <header>
          <h2 id="touch-settings-title">{copy.settings}</h2>
          <button type="button" onClick={close} aria-label={copy.close}><X size={20} /></button>
        </header>
        {Object.entries(sliders).map(([id, [min, max, step]]) => (
          <label key={id}>
            <span>{copy[id]}</span>
            <strong>{label(id, value[id])}</strong>
            <input type="range" min={min} max={max} step={step} value={value[id]}
              style={{ '--filled': 100 * (value[id] - min) / (max - min) + '%' }}
              aria-label={copy[id]} aria-valuetext={label(id, value[id])}
              onChange={e => update({ ...value, [id]: e.target.valueAsNumber })} />
          </label>
        ))}
        <button className="touch-reset" type="button" onClick={() => update(null)}>{copy.reset}</button>
      </div>
    </dialog>
  );
}
