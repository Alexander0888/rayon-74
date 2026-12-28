import { useId, useRef, useState, useEffect } from 'react';
import { clockText } from './route.js';

const precision = value => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
const stageFor = (report,time) => report.stages.find(s => s.start <= time && s.end > time) ?? report.stages.at(-1);

function closest(series, time) {
  let i = 0, end = series.length - 1;
  while (i < end) {
    const m = (i+end+1) >> 1;
    if (series[m][0] <= time) i = m;
    else end = m - 1;
  }
  return series[i];
}

export default function Timeline({ report, other }) {
  const id = useId();
  const box = useRef(null);
  const [width, setWidth] = useState(700);
  const [pos,setPos] = useState(report.summary.normal.peakAt);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(180, Math.floor(entry.contentRect.width))));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const reports = other ? [report,other] : [report];
  const height = 195, left = 32, right = 14, bottom = 153;
  const scale = (width - left - right) / report.duration;
  const x = t => left + t * scale;
  const peak = Math.max(...reports.map(r => Math.max(...r.series.map(s=>s[2]))));
  const ticks = [0, 16.7, 33.3, 50, 100, 250,500,1000,2000,5000,10000];
  const top = Math.max(50, peak);
  const y = v => bottom - 131 * Math.log1p(v / 20) / Math.log1p(top / 20);
  const a = closest(report.series,pos), b = other && closest(other.series,pos);
  const switches = report.stages.flatMap(s => s.lod?.switches ?? []);
  const labels = [];
  for (const tick of ticks) {
    if (tick < top && (!labels.length || y(labels.at(-1)) - y(tick) > 15)) labels.push(tick);
  }
  if (y(labels.at(-1))-y(top)>15) labels.push(Math.ceil(top));
  function path(r,column) {
    return r.series.map((s,i)=>(i?'L':'M')+x(s[column===2?3:0]).toFixed(1)+' '+y(s[column]).toFixed(1)).join(' ');
  }
  function select(e) {
    const relative = e.clientX-box.current.getBoundingClientRect().left;
    setPos(Math.min(report.duration, Math.max(0,(relative-left)/scale)));
  }
  return <section className="bm-card bm-timeline">
    <div className="bm-between">
      <h2>Temps par image <small>ms</small></h2>
      <button className="bm-inline" onClick={()=>setPos(report.summary.normal.peakAt)}>Pic du parcours</button>
    </div>
    <div className="bm-chart-key">
      <span>{other?'Avant · pic':'Pic'}</span><span>{other?'Après · pic':'Médiane'}</span>
      {!other && <span>Changement de détail</span>}<span>Effets</span>
    </div>
    <div ref={box} className="bm-plot">
      <svg width="100%" height={height} viewBox={'0 0 '+width+' '+height} aria-label="Temps par image du parcours" role="img"
        onPointerDown={select} onPointerMove={e=>{ if (e.pointerType==='mouse' || e.buttons) select(e); }}>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#308761" stopOpacity=".2" /><stop offset="100%" stopColor="#308761" stopOpacity=".025"/>
          </linearGradient>
        </defs>
        {report.stages.map(s=><rect key={s.id} x={x(s.start)} y={16} width={(s.end-s.start)*scale} height={bottom-16}
          fill={s.kind==='stress'?'#ffe2d8':s.kind==='effect'?'#faf2dc':'#f9fbf7'}/>)}
        {labels.map(tick=><g key={tick}>
          <line x1={left} x2={width-right} y1={y(tick)} y2={y(tick)} stroke="#cbd5cb" strokeDasharray="3 3" />
          <text x={left-5} y={y(tick)+4} textAnchor="end">{precision(tick)}</text>
        </g>)}
        {[0,30,60,90,120,150,report.duration].filter((_,i)=>width>460 || i%2===0).map(t=>
          <text key={t} x={x(t)} y={181} textAnchor={t===report.duration?'end':'middle'}>{clockText(t)}</text>)}
        {!other && <path d={path(report,2)+' L'+x(report.duration)+' '+bottom+' L'+left+' '+bottom+' Z'} fill={'url(#'+id+')'}/>}
        <path d={path(report,2)} fill="none" stroke="#20684b" strokeWidth="1.5" strokeLinejoin="round"/>
        <path d={path(other??report,other?2:1)} fill="none" stroke="#496ed6" strokeWidth="1.4" strokeLinejoin="round"/>
        {!other && switches.map((s,i)=><path key={i} d={'M'+x(s.t)+' 154l-3.5 6h7Z'} fill="#af5f28" />)}
        <line x1={x(pos)} y1="12" x2={x(pos)} y2={bottom} stroke="#233930" strokeDasharray="3 2" />
        <circle cx={x(pos)} cy={y(a[2])} r="4" fill="#20684b" stroke="white" />
        {b && <circle cx={x(pos)} cy={y(b[2])} r="4" fill="#496ed6" stroke="white"/>}
      </svg>
      <input aria-label="Explorer les temps par image" type="range" min={0} max={report.duration} step=".25" value={pos}
        onInput={e=>setPos(e.currentTarget.valueAsNumber)} />
    </div>
    <div className="bm-caption">
      <strong>{clockText(a[3])},{String(Math.floor(a[3]*100)%100).padStart(2,'0')} · {stageFor(report,a[3]).label}</strong>
      <span>{other?'Avant':'Pic'} {precision(a[2])} ms · {other?'Après':'Médiane'} {precision(b ? b[2] : a[1])} ms</span>
    </div>
    <p className="bm-muted">Fenêtres de 250 ms · Échelle logarithmique. Le dernier segment mesure quatre vues par cycle.</p>
  </section>;
}
