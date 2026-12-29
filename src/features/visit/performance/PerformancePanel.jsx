import { useImperativeHandle, useState } from 'react';
import { ChevronUp, Gauge, Plus } from 'lucide-react';
import { createFrameMeter } from './frameMeter.js';
import './performance.css';

const storageKey = 'rayon74.visit-performance.collapsed';
const count = new Intl.NumberFormat('fr-FR');

function initiallyExpanded(defaultExpanded) {
  try {
    const collapsed = localStorage.getItem(storageKey);
    return collapsed === null ? defaultExpanded : collapsed !== '1';
  } catch {
    return defaultExpanded;
  }
}

function formatFps(frameTime) {
  if (!frameTime) return '—';
  const fps = 1000 / frameTime;
  if (fps < 0.1) return '<0.1';
  return fps.toFixed(fps < 10 ? 1 : 0);
}

export function PerformancePanel({ ref, ready, defaultExpanded = true, inspecting = false, onTest, compact = false }) {
  const [inTour, setExpanded] = useState(() => initiallyExpanded(defaultExpanded));
  const [inFocus, setInFocus] = useState(false);
  const expanded = inspecting ? inFocus : inTour;
  const [{ frameTime, recentFrameTime, sessionFrameTime, calls, triangles }, setSample] = useState({});
  useImperativeHandle(ref, () => createFrameMeter(setSample), []);

  function toggle() {
    if (inspecting) return setInFocus(!inFocus);
    setExpanded(!expanded);
    try {
      localStorage.setItem(storageKey, expanded ? '1' : '0');
    } catch {
      // Keep the in-memory preference when browser storage is blocked.
    }
  }

  if (!ready) return null;
  const Icon = expanded ? ChevronUp : Plus;
  return (
    <div className="visit-performance">
      {expanded && (
        <dl>
          <div><dt>FPS</dt><dd>{formatFps(frameTime)}</dd></div>
          <div className="fps-average">
            <dt aria-label="FPS moyens sur les 15 dernières secondes">15 s</dt>
            <dd>{formatFps(recentFrameTime)}</dd>
          </div>
          <div className="fps-average">
            <dt aria-label="FPS moyens de la session">Session</dt>
            <dd>{formatFps(sessionFrameTime)}</dd>
          </div>
          <div><dt>Frame time</dt><dd>{frameTime ? frameTime.toFixed(1) + ' ms' : '—'}</dd></div>
          <div><dt>Draw calls</dt><dd>{calls == null ? '—' : count.format(calls)}</dd></div>
          <div><dt>Triangles</dt><dd>{triangles == null ? '—' : count.format(triangles)}</dd></div>
        </dl>
      )}
      <button type="button" aria-label="Statistiques de performance" aria-expanded={expanded} onClick={toggle}>
        <Icon size={12} aria-hidden="true" />
      </button>
      {onTest && !inspecting && (
        <button type="button" className="visit-test-trigger" onClick={onTest} title="Test de performance 3D" aria-label="Test 3D">
          <Gauge size={compact ? 12 : 14} aria-hidden="true" />{!compact && 'Test 3D'}
        </button>
      )}
    </div>
  );
}
