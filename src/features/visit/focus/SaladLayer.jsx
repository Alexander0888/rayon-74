import { useLayoutEffect, useRef } from 'react';
import { ArrowLeft, Box, Check, ChevronRight, Crosshair, FoldVertical, Maximize, Minimize,
  Minus, Move, PackageOpen, Pause, Play, Plus, Tags, UnfoldVertical, Volume2, VolumeX } from 'lucide-react';
import { christmas, saladInspection as text } from '../../../content/fr.js';
import { namesFor } from '../room/saladBowls/inspection/exploded/inventory.js';
import { callouts } from './saladCallouts.js';
import './salad.css';

function Button({ name, icon: Icon, children, ...props }) {
  return <button type="button" aria-label={name} title={name} {...props}>
    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />{children}
  </button>;
}

// Project real ingredient silhouettes into the portion of the canvas between
// the two bars. Freeze labels while hovering, dock them during manual orbit.
function useFrame(panel, controls) {
  useLayoutEffect(() => {
    const root = panel.current, { canvas } = controls;
    const header = root.querySelector('.dish-heading'), footer = root.querySelector('.dish-controls');
    const labels = root.querySelector('.dish-labels'), progress = root.querySelector('.dish-progress');
    let previous, projection;
    function measure() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.height || !rect.width) return;
      const top = Math.max(0, header.getBoundingClientRect().bottom-rect.top);
      const bottom = Math.max(0, rect.bottom-footer.getBoundingClientRect().top);
      projection = { top, height:rect.height };
      controls.space(top/rect.height,bottom/rect.height);
      previous = null;
    }
    const observer = new ResizeObserver(measure);
    for (const node of [canvas,header,footer]) observer.observe(node);
    measure();
    function update(studio, flight, fraction) {
      progress.style.transform = 'scaleX('+fraction+')';
      const show = flight?.phase === 'airborne' && !flight.focus && flight.names && flight.age >= .74;
      if (!projection || !show) {
        labels.hidden = true;
        delete root.dataset.dock;
        previous = null;
        return;
      }
      const w = canvas.clientWidth, h = canvas.clientHeight * (1-controls.margin);
      const v = flight.view;
      const dock = w<1010 || h<472 || v.zoom>1.035 || v.zoom<.968 ||
        Math.abs(v.yaw)>.105 || Math.abs(v.elevation)>.082;
      if (previous === dock) return;
      previous = dock;
      labels.hidden = false;
      delete root.dataset.dock;
      const buttons = [...labels.querySelectorAll('button')];
      const dims = Object.fromEntries(buttons.map(b=>[b.dataset.group,b.getBoundingClientRect()]));
      const coords = !dock && callouts(studio,w,h,dims,projection);
      if (!coords) { root.dataset.dock = 'true'; return; }
      for (const button of buttons) {
        const key = button.dataset.group, point = coords[key];
        button.style.left = point.x+'px';
        button.style.top = point.y+'px';
        const line = labels.querySelector('[data-line="'+key+'"]');
        line.querySelector('path').setAttribute('d','M'+point.from.join(' ')+'L'+point.to.join(' '));
        const dot = line.querySelector('circle');
        dot.setAttribute('cx',point.to[0]);
        dot.setAttribute('cy',point.to[1]);
      }
    }
    const detach = controls.attach(update);
    return () => { observer.disconnect(); detach(); };
  }, [controls,panel]);
}

export function SaladLayer({ controls, state:s, exitControl, toggleFullscreen }) {
  const panel = useRef(null);
  useFrame(panel,controls);
  const { command } = controls, groups = Object.entries(namesFor(s.type));
  const touch = matchMedia('(pointer:coarse)').matches;
  const wait = s.phase === 'taking' || s.phase === 'returning';
  const open = s.phase === 'open', closed = s.phase === 'closed';
  const stable = s.flight === 'airborne';
  const moving = s.flight ? !stable : !open && !closed && !wait;
  const next = s.flight || moving
    ? s.reduced ? text.next : s.paused ? text.play : text.pause
    : closed ? text.open : text.close;
  const action = s.flight || moving ? s.reduced ? ChevronRight : s.paused ? Play : Pause : closed ? PackageOpen : Box;
  const hint = s.title || (s.returning ? text.returning : stable ? text.airborne(touch) :
    s.flight ? text[s.flight] : closed ? text.closed(touch) :
    open || s.paused ? text.turn(touch) : s.phase==='opening' && s.keep ? text.keeping : text[s.phase]);

  return <div ref={panel} className="dish-panel" data-dish={s.type} data-phase={s.flight || s.phase}
    data-group-focus={s.group} role="group" aria-label={s.label}>
    <div className="dish-heading">
      <Button name={text.back} icon={ArrowLeft} className="dish-back" disabled={s.returning}
        onClick={()=>command('exit')}><span>{text.back}</span></Button>
      <div className="dish-title">{s.label}<small>{s.type==='rampon'?'110 g':'250 g'}</small></div>
      <div className="dish-row">
        {stable && !s.group && <Button name={s.names?text.hide:text.show} icon={Tags}
          aria-pressed={s.names} onClick={()=>command('names')}><span>{s.names?text.hide:text.show}</span></Button>}
        <Button name={s.audible?text.soundOff:text.soundOn} icon={s.audible?Volume2:VolumeX}
          onClick={()=>command('sound')} />
        <Button name={exitControl?christmas.exitFullscreen:christmas.fullscreen} icon={exitControl?Minimize:Maximize}
          onClick={toggleFullscreen} />
      </div>
    </div>
    <div className="dish-labels" hidden>
      <svg aria-hidden="true">{groups.map(([key])=><g key={key} data-line={key}><path/><circle r="2.35"/></g>)}</svg>
      {groups.map(([key,name])=><button type="button" key={key} data-group={key}
        onClick={()=>command('select',key)}>{name}</button>)}
    </div>
    <div className="dish-controls">
      <div className="dish-progress" hidden={!moving}/>
      <div className="dish-row dish-lens">
        <Button name={text.zoomOut} icon={Minus} disabled={!s.turning||s.min} onClick={()=>command('zoom',1/1.4)}/>
        <output>{String(s.zoom).replace('.',',')}×</output>
        <Button name={text.zoomIn} icon={Plus} disabled={!s.turning||s.max} onClick={()=>command('zoom',1.4)}/>
        <Button name={text.pan} icon={Move} disabled={!s.turning||!s.movable} aria-pressed={s.panning}
          onClick={()=>command('pan')}/>
        <Button name={text.reset} icon={Crosshair} disabled={!s.turning} onClick={()=>command('reset')}><span>{text.reset}</span></Button>
      </div>
      <div className="dish-hint" role="status">{hint}</div>
      <div className="dish-row dish-actions">
        {s.group && <Button icon={ArrowLeft} name={text.overview} onClick={()=>command('overview')}>{text.overview}</Button>}
        {s.phase==='opening' && !s.keep && !s.reduced &&
          <Button icon={Check} name={text.hold} onClick={()=>command('hold')}>{text.hold}</Button>}
        {!wait && !(stable && s.reduced) &&
          <Button icon={action} name={next} disabled={s.returning} className={closed?'dish-primary':''}
            onClick={()=>command('next')}>{next}</Button>}
        {open && !s.flight && <Button icon={UnfoldVertical} name={text.rise} disabled={s.resetting}
          className="dish-primary" onClick={()=>command('rise')}>{text.rise}</Button>}
        {s.flight && s.flight!=='gathering' && <Button icon={FoldVertical} name={text.gather} disabled={s.returning}
          className="dish-primary" onClick={()=>command('assemble')}>{text.gather}</Button>}
      </div>
    </div>
  </div>;
}
