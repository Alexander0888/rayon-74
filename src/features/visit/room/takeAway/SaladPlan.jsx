import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Layers, Plus, Redo2, Undo2, X } from 'lucide-react';
import { christmas, saladName, saladPlanText as text } from '../../../../content/fr.js';
import './saladPlan.css';

const shelfViews = [
  ['saladesEmporter', 'rayonSalades', 'duoSalades', 'rampon', 'laBianca',
    'bordSalades', 'etiquetteSalades', 'plongeeSalades', 'avocatsSalades', 'terreSalades',
    'vegetarienneSalades', 'fermiereSalades', 'saucesSalades'],
  ['pileRampon', 'petitsPotsSalades', 'tabouleSalades', 'grecqueSalades', 'fantaisieSalades'],
  ['derriereBarquettes', 'carottesSalades', 'lentillesSalades', 'lamellesSalades', 'couvertsSalades'],
  ['hautSalades', 'bolFruitSalades', 'bolCarottesSalades', 'bolTomatesSalades', 'rouleauxSalades'],
];

export function nearSalads(spot, selection) {
  return shelfViews.some(group => group.includes(spot)) || selection?.kind === 'takeaway-salad';
}

function shortName({ type, variant }) {
  const name = text.short[type];
  return type === 'square' ? name[variant] : type === 'maison' ? name + ' ' + (variant+1) : name;
}

function firstShelf(spot) {
  return Math.max(0, shelfViews.findIndex(group => group.includes(spot)));
}

// A single plan serves as a second way to point at the same 3D stock.
// The shelf tabs keep the selection, even if it is on another shelf.
export function SaladPlan({ viewer, selection, spot, history, initiallyStacking, onClose }) {
  const dialog = useRef(null), scroller = useRef(null), gesture = useRef(null);
  const data = viewer.saladPlan();
  const chosen = selection?.kind === 'takeaway-salad' ? selection : null;
  const [tier, setTier] = useState(() => data.tier ?? firstShelf(spot));
  const [stack, setStack] = useState(initiallyStacking);
  const [message, setMessage] = useState('');
  const shelf = data.levels[tier];
  const active = chosen?.packageId;
  const stacking = chosen?.stackable && stack;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    scroller.current.scrollTop = scroller.current.scrollHeight;
    const target = scroller.current.querySelector('[aria-current=true]') ??
      scroller.current.querySelector('[data-target]:not([data-item])') ??
      scroller.current.querySelector('[data-target]');
    target?.scrollIntoView({ block:'nearest', inline:'nearest' });
  }, [tier]);

  // A swap replaces the focused cell. Retain keyboard navigation inside
  // the modal after the DOM move, including Ctrl/Cmd+Z and Escape.
  useLayoutEffect(() => {
    const node = dialog.current;
    if (node.open && !node.contains(document.activeElement)) {
      const next = node.querySelector('[aria-current=true]') ?? node.querySelector('[data-tier][aria-pressed=true]');
      next?.focus({ preventScroll:true });
    }
  });

  function choose(id) {
    viewer.selectSalad(id);
    setStack(false);
    setMessage('');
  }
  function drop(button, id = active) {
    if (!button || !id) return;
    const { slot, item } = button.dataset;
    if (item === id) return;
    const success = viewer.placeSalad(id, slot, item, !!stacking);
    setMessage(!success ? text.blocked : stacking ? text.stacked : item ? text.swapped : text.done);
    if (success) setStack(false);
  }
  function click(event) {
    if (gesture.current?.dragging && event.detail) return;
    const button = event.currentTarget, { item } = button.dataset;
    if (active === item) choose(null);
    else if (!active && item) choose(item);
    else if (active) drop(button);
  }
  function start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.target.closest('[data-slot]');
    gesture.current = null;
    if (!button?.dataset.item) return;
    gesture.current = { id:button.dataset.item, x:event.clientX, y:event.clientY, pointer:event.pointerId };
  }
  function drag(event) {
    const g = gesture.current;
    if (g?.pointer !== event.pointerId) return;
    if (!g.dragging && Math.hypot(event.clientX-g.x,event.clientY-g.y) < 7) return;
    if (!g.dragging) {
      dialog.current.setPointerCapture(g.pointer);
      if (active !== g.id) choose(g.id);
    }
    g.dragging = true;
    const node = document.elementFromPoint(event.clientX,event.clientY);
    const tab = node?.closest('[data-tier]');
    if (tab) setTier(Number(tab.dataset.tier));
    g.hover?.removeAttribute('data-hover');
    g.hover = node?.closest('[data-slot]');
    g.hover?.setAttribute('data-hover','');
  }
  function end(event) {
    const g = gesture.current;
    if (g?.pointer !== event.pointerId) return;
    g.hover?.removeAttribute('data-hover');
    if (g.dragging && event.type === 'pointerup') {
      drop(document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-slot]'), g.id);
    }
    g.pointer = null;
  }
  function step(key) {
    viewer[key]();
    setStack(false);
    setMessage(text[key]);
  }
  function shortcut(event) {
    if (!event.ctrlKey && !event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    const action = event.shiftKey || key === 'y' ? 'redo' : 'undo';
    if (history[action]) step(action);
  }
  function itemButton(cell, item, layer) {
    const id = item?.id, current = !!id && active === id;
    const enabled = !active ? !!id : current || (stacking ? item?.stack : item ? item.swap : cell.free);
    const name = item ? saladName(item) : text.free;
    const label = name + ' · ' + text.coordinates(cell.column,cell.row+1,item && layer+1);
    return (
      <button key={id ?? 'free'} type="button" aria-label={label} title={label}
        aria-current={current || undefined} aria-disabled={!enabled || undefined}
        data-slot={cell.slot} data-item={id} data-type={item?.type} data-target={active && !current && enabled || undefined}
        onClick={click}>
        {current && <Check size={14} aria-hidden="true" />}
        {item ? <span>{shortName(item)}</span> : enabled ? <><Plus size={15} aria-hidden="true" />{text.free}</> : text.empty}
      </button>
    );
  }

  return (
    <dialog ref={dialog} className="salad-plan" aria-labelledby="salad-plan-title" onKeyDown={shortcut}
      onCancel={event => { event.preventDefault(); onClose(); }} onPointerDown={start} onPointerMove={drag}
      onPointerUp={end} onPointerCancel={end}>
      <div className="salad-head">
        <h2 id="salad-plan-title">{text.title}</h2>
        <button type="button" title={christmas.undo} aria-label={christmas.undo} disabled={!history.undo}
          onClick={() => step('undo')}><Undo2 size={18} /></button>
        <button type="button" title={christmas.redo} aria-label={christmas.redo} disabled={!history.redo}
          onClick={() => step('redo')}><Redo2 size={18} /></button>
        <button type="button" title={text.close} aria-label={text.close} onClick={onClose} autoFocus><X size={21} /></button>
      </div>
      <div className="salad-levels">
        {text.levels.map((name,i) => (
          <button key={name} type="button" aria-label={text.shelf(i+1)} aria-pressed={tier===i}
            data-tier={i} onClick={() => { setTier(i); setMessage(''); }}>{name}</button>
        ))}
      </div>
      <div className="salad-tools">
        {chosen && <>
          <button type="button" className="salad-chosen" title={text.clear} aria-label={text.clear} onClick={() => choose(null)}>
            {saladName(chosen)} <X size={15} />
          </button>
          {chosen.stackable && <>
            <button type="button" aria-pressed={!stacking} onClick={() => { setStack(false); setMessage(''); }}>
              <ArrowLeftRight size={16} />{text.move}
            </button>
            <button type="button" aria-pressed={!!stacking} onClick={() => { setStack(true); setMessage(''); }}>
              <Layers size={16} />{text.stack}
            </button>
          </>}
        </>}
        <div role="status" data-error={message === text.blocked || undefined}>
          {message || (!chosen ? text.pick : stacking ? text.onTop : text.place)}
        </div>
      </div>
      <div className="salad-legend"><span>{text.rear}</span><span>{text.ratio(shelf.rows.large,shelf.rows.small)}</span></div>
      <div className="salad-scroll" ref={scroller}>
        <div className="salad-surface" style={{ minWidth:shelf.width*.65, height:shelf.depth*.74 }}>
          {shelf.cells.map(cell => (
            <div key={cell.slot} className="salad-cell" style={{ left:100*cell.left/shelf.width+'%',
              width:100*cell.width/shelf.width+'%', bottom:100*cell.row*cell.pitch/shelf.depth+'%',
              height:100*cell.pitch/shelf.depth+'%' }}>
              {cell.items.length ? cell.items.map((item,i) => itemButton(cell,item,i)) : itemButton(cell)}
            </div>
          ))}
        </div>
      </div>
      <div className="salad-legend"><span>{text.front}</span><span>{text.limit(shelf.maxLarge)}</span></div>
    </dialog>
  );
}
