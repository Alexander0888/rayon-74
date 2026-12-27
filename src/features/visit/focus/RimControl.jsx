import { useLayoutEffect, useRef } from 'react';
import { visitFocus as copy } from '../../../content/fr.js';
import { scalePointer } from './rimScale.js';
import './rim.css';

const divisions = Array.from({ length: 8 }, (_, i) => i);
const label = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const detail = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -1, PageUp: 1 };

function drawScale(svg, dial, canvas) {
  const { plane, angleAt } = dial;
  const { width, height, major } = plane;
  const rect = canvas.getBoundingClientRect(), layer = svg.parentElement.getBoundingClientRect();
  svg.style.left = rect.left - layer.left + 'px';
  svg.style.top = rect.top - layer.top + 'px';
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);

  // Keep the tick clear of the finger and, in macro mode, the rubber.
  // When the pickup is next to the viewport edge, use the inner arc.
  const offset = Math.max((dial.touch ? 25 : 15) / major, .064 + 6 / major);
  let spacing = Math.min(.44, offset);
  const first = plane.project(dial.angle, plane.radius * (1 + spacing));
  if (first.x < 8 || first.x > width - 8 || first.y < 8 || first.y > height - 8) spacing *= -1;
  const at = (g, dr = 0) => plane.project(angleAt(g), plane.radius * (1 + spacing + dr / major));
  const path = svg.querySelector('.rim-path'), point = svg.querySelector('g');
  const xy = v => v.x.toFixed(2) + ' ' + v.y.toFixed(2);
  const resolution = 16;
  const samples = Array.from({ length: 7 * resolution + 1 }, (_, i) => at(i / resolution));
  const curve = samples.map((p, i) => (i ? 'L' : 'M') + xy(p)).join(' ');
  svg.querySelector('.rim-base').setAttribute('d', curve);
  path.setAttribute('d', curve);
  svg.querySelector('.rim-divisions').setAttribute('d', divisions.map(i => {
    const n = i === 0 || i === 7 ? 5.5 : 3.4;
    return 'M' + xy(at(i,-n)) + 'L' + xy(at(i,n));
  }).join(' '));

  // Equal angles have unequal lengths in screen space.
  const distances = [0];
  for (let i = 1; i < samples.length; i++) {
    distances.push(distances[i-1] + samples[i].distanceTo(samples[i-1]));
  }
  return gap => {
    point.setAttribute('transform', 'translate(' + xy(at(gap)) + ')');
    const u = gap * resolution;
    const i = Math.min(distances.length - 2, Math.floor(u));
    const run = distances[i] + (distances[i+1] - distances[i]) * (u - i);
    path.style.strokeDashoffset = String(7 * (1 - run / distances.at(-1)));
  };
}

// The focus renderer publishes one position per rendered frame. Changing
// the handle does not re-render the React tree or run a second animation.
export function RimControl({ focus, active, held, locked }) {
  const arc = useRef(null), range = useRef(null), reading = useRef(null);
  const pointer = useRef(null), position = useRef(0);
  useLayoutEffect(() => {
    let previous, marker, displayed;
    return focus.subscribeDial((gap, dial, canvas) => {
      if (previous !== dial) {
        previous = dial;
        arc.current.classList.toggle('is-gripped', Boolean(dial));
        marker = dial ? drawScale(arc.current, dial, canvas) : null;
      }
      marker?.(gap);
      position.current = gap;
      const el = range.current;
      if (!el || displayed === gap) return;
      displayed = gap;
      const value = label.format(gap);
      if (el.valueAsNumber !== gap) el.value = String(gap);
      el.setAttribute('aria-valuetext', copy.gapValue(value));
      el.parentElement.style.setProperty('--position', gap / 7 * 100 + '%');
      reading.current.textContent = value;
    });
  }, [focus, active]);

  useLayoutEffect(() => {
    if (!held) {
      const id = pointer.current?.id;
      if (id != null && range.current?.hasPointerCapture(id)) range.current.releasePointerCapture(id);
      pointer.current = null;
      reading.current?.parentElement.removeAttribute('data-fine');
      return;
    }
    function interrupt(e) {
      if (pointer.current && pointer.current.id !== e.pointerId) focus.endScale();
    }
    document.addEventListener('pointerdown', interrupt, true);
    return () => document.removeEventListener('pointerdown', interrupt, true);
  }, [held, focus]);

  function start(e) {
    e.preventDefault();
    if (e.button !== 0 || !e.isPrimary || locked || !focus.startScale()) return;
    const el = e.currentTarget;
    pointer.current = scalePointer(e, el.parentElement.getBoundingClientRect(), position.current);
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    move(e);
  }
  function move(e) {
    const p = pointer.current;
    if (p?.id !== e.pointerId) return;
    const gap = p.move(e.clientX, e.clientY);
    const bar = reading.current.parentElement;
    if (p.fine) bar.dataset.fine = copy.trimValue(detail.format(gap));
    else bar.removeAttribute('data-fine');
    focus.seek(gap, e.timeStamp);
  }
  function end(e) {
    const p = pointer.current;
    if (!p || (e.pointerId != null && e.pointerId !== p.id)) return;
    if (e.type === 'pointerup') move(e);
    pointer.current = null;
    focus.endScale();
  }
  function input(e) {
    if (pointer.current) {
      // Touch can move the native thumb to the contact point even when
      // the grip offset keeps the mechanism still. Keep both in sync.
      e.currentTarget.value = String(position.current);
      return;
    }
    // Also accept changes made directly by assistive technology.
    if (!focus.startScale()) return;
    focus.seek(e.currentTarget.valueAsNumber, e.timeStamp);
    focus.endScale();
  }
  function key(e) {
    if (e.key === '0') {
      e.preventDefault();
      focus.resetView();
      return;
    }
    const delta = steps[e.key];
    if (!delta && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    if (locked || !focus.startScale()) return;
    const page = e.key === 'PageUp' || e.key === 'PageDown';
    const step = page ? (e.shiftKey ? .001 : .05) : (e.shiftKey ? .05 : 1);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? 7 : position.current + delta * step;
    position.current = Math.min(7, Math.max(0, next));
    focus.seek(position.current, e.timeStamp);
    focus.endScale();
  }
  return <>
    <svg ref={arc} className="rim-arc" aria-hidden="true">
      <path className="rim-base" />
      <path className="rim-path" pathLength="7" />
      <path className="rim-divisions" />
      <g><circle r="5.6"/><circle r="2.3"/></g>
    </svg>
    {active && <div className="rim-control">
      <div className="rim-track">
        {divisions.map(i => <i aria-hidden="true" key={i} style={{ left: i / 7 * 100 + '%' }} />)}
        <input type="range" ref={range} min="0" max="7" step="any" defaultValue={position.current}
          aria-label={copy.travel} aria-description={copy.travelHelp} disabled={locked} title={copy.travelHelp}
          onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onBlur={end} onInput={input} onKeyDown={key} />
      </div>
      <span aria-hidden="true" ref={reading}>0,00</span>
    </div>}
  </>;
}
