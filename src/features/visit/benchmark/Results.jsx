import { useState } from 'react';
import { Play, ChevronDown } from 'lucide-react';
import { localHistory, offline, publicNumber } from './history.js';
import { clockText } from './route.js';
import Timeline from './Timeline.jsx';
import { dateText, deviceName, n, size, source } from './reportFormat.js';
import './results.css';

const nameAt = (report,t) => report.stages.find(s => s.start <= t && t < s.end)?.label ?? report.stages.at(-1).label;
const levels = { near:'Proche', middle:'Intermédiaire', far:'Éloigné' };
const stamp = t => clockText(t) + ',' + String(Math.floor(t * 100) % 100).padStart(2,'0');

function Overview({ report }) {
  const { summary: {hall,normal,effect,stress}, display } = report;
  const slowest = report.stages.filter(s => s.kind === 'hall' && s.id !== 'overview')
    .reduce((a,b) => a.fps < b.fps ? a : b);
  return <div className="bm-overview">
    <div className="bm-lead"><span>FPS dans le rayon</span>
      <strong>{n(hall.fps)} <small>FPS</small></strong>
      <span>P95 · {n(hall.p95)} ms</span>
      {report.limited && <small>Limite d’affichage possible · ≈ {n(display.cadence,0)} Hz</small>}
    </div>
    <div className="bm-others">
      <span>Parcours complet<b>{n(normal.fps)} FPS</b></span>
      <span>Effets<b>{n(effect.fps)} FPS</b></span>
      <span>Test de charge<b>{n(stress.fps)} cycles/s</b></span>
    </div>
    <div className="bm-slowest">
      <span>Zone la moins fluide<b>{slowest.label} · {n(slowest.fps)} FPS</b></span>
      <span>Image la plus longue<b>{nameAt(report,normal.peakAt)} · {n(normal.peak)} ms à {stamp(normal.peakAt)}</b></span>
    </div>
  </div>;
}

function Metrics({ row, unit = 'FPS' }) {
  const entries = [
    ['Images',n(row.frames,0)],['Durée',n(row.elapsed/1000,2)+' s'],
    ['Fréquence',n(row.fps)+' '+unit], ['Image médiane',n(row.median,2)+' ms'],
    ['P95',row.p95==null?'—':n(row.p95,2)+' ms'],['P99',row.p99==null?'—':n(row.p99,2)+' ms'],
    ['1 % low',row.low==null?'—':n(row.low)+' '+unit],
    ['Image la plus longue',n(row.peak)+' ms · '+stamp(row.peakAt)],
    ['Plus de 33,3 / 50 / 100 ms',row.over.map(v=>n(v,0)).join(' / ')],
    ['Calcul et envoi CPU',n(row.cpu?.median,2)+' ms'],
    ['Temps GPU',row.gpu ? n(row.gpu.median,2)+' ms · '+n(row.gpu.samples,0)+' mesures' : 'Indisponible'],
    ['Appels de rendu¹',n(row.calls?.median,0)+' / '+n(row.calls?.max,0)],
    ['Triangles¹',n(row.triangles?.median,0)+' / '+n(row.triangles?.max,0)],
  ];
  if (row.mainCalls) entries.push(['Vue principale¹ · appels',n(row.mainCalls.median,0)+' / '+n(row.mainCalls.max,0)],
    ['Vue principale¹ · triangles',n(row.mainTriangles.median,0)+' / '+n(row.mainTriangles.max,0)]);
  return <>
    <dl className="bm-metrics">{entries.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <p className="bm-muted">¹ Médiane / maximum. {row.frames < 60 && 'Échantillon réduit. '}
      Les estimations sur trop peu d’images sont masquées.</p>
  </>;
}

function DetailChanges({ lod, lower }) {
  if (!lod) return null;
  return <div className="bm-lod">
    <h3>{lower?'Rangée du bas':'Niveau de détail'} {lod.distance && <small>· de {n(lod.distance[0],2)} à {n(lod.distance[1],2)} m</small>}</h3>
    <div className="bm-lod-grid">{lod.levels.map(l => <div key={l.id}>
      <span>{levels[l.id]}</span><strong>{n(l.fps)} FPS</strong>
      <small>{n(l.elapsed/1000,2)} s · {l.frames} images</small>
    </div>)}</div>
    {lod.distribution && <p className="bm-muted">Détail maximal par image. Lots proches, intermédiaires et éloignés rendus · {lod.distribution.map(x=>n(x,0)).join(' / ')}.</p>}
    {lod.switches.map((s,i) => <p key={i} className="bm-switch">
      <span>{stamp(s.t)} · {levels[s.from]} → {levels[s.to]}</span>
      <b>Pic ± 0,25 s · {n(s.peak)} ms à {stamp(s.at)}</b>
    </p>)}
  </div>;
}

function StageDetails({ row }) {
  const extra = [...row.parts];
  if (row.close) extra.push({id:'near-pass',label:'Gros plan',metrics:row.close});
  return <div className="bm-breakdown">
    {!!extra.length && <div className="bm-phases">{extra.map(({id,label,metrics}) => <div key={id}>
      <span>{label}</span><b>{metrics ? n(metrics.fps)+' FPS' : '—'}</b>
      {metrics && <small>{n(metrics.elapsed/1000,2)} s · Pic {n(metrics.peak)} ms</small>}
    </div>)}</div>}
    <DetailChanges lod={row.lod} /><DetailChanges lod={row.lower} lower />
    <Metrics row={row} unit={row.kind==='stress'?'cycles/s':'FPS'}/>
  </div>;
}

function Stages({report}) {
  const [group,setGroup] = useState('all');
  const [slow,setSlow] = useState(false);
  const rows = report.stages.filter(s => group==='all' || s.kind===group);
  if (slow) rows.sort((a,b) => (a.kind==='stress')-(b.kind==='stress') || a.fps-b.fps);
  return <section className="bm-card">
    <div className="bm-between bm-wrap"><h2>Par étape</h2>
      <div className="bm-actions">
        <select aria-label="Filtrer les étapes" value={group} onChange={e=>setGroup(e.target.value)}>
          <option value="all">Tout le parcours</option><option value="hall">Rayon</option>
          <option value="effect">Effets</option><option value="stress">Charge</option>
        </select>
        <label className="bm-check"><input type="checkbox" checked={slow} onChange={e=>setSlow(e.target.checked)}/>Les plus lentes d’abord</label>
      </div>
    </div>
    <p className="bm-muted">Les mesures concernent la scène visible pendant chaque passage. Ouvrez une ligne pour examiner ses détails.</p>
    <div className="bm-columns bm-labels"><span>Début</span><span>Passage</span><span>FPS</span><span>P95 · ms</span><span>Pic · ms</span></div>
    {rows.map(row=><details key={row.id} className="bm-stage">
      <summary className="bm-columns"><small>{clockText(row.start)}</small>
        <span><i className={'bm-'+row.kind}/>{row.label}</span>
        <strong>{n(row.fps)}{row.kind==='stress'&&<small> cycles/s</small>}</strong>
        <span>{n(row.p95)}</span><span>{n(row.peak)}</span><ChevronDown size={15}/></summary>
      <StageDetails row={row}/>
    </details>)}
  </section>;
}

function Technical({ report }) {
  const { device, display, graphics, build } = report;
  const facts = [
    ['Appareil', [device.type,device.os,device.model].filter(Boolean).join(' · ')],
    ['Navigateur',device.browser],['Processeur graphique',device.gpu],
    ['Image rendue',size(report)+' px · ×'+n(display.density,2)],
    ['Zone de visite',display.cssWidth+' × '+display.cssHeight+' CSS px'],
    ['Affichage',(display.fullscreen?'Plein écran':'Fenêtre')+' · '+display.orientation],
    ['Cadence observée',display.cadence ? n(display.cadence)+' Hz' : null],
    ['Anticrénelage',graphics.antialias?'Activé · '+graphics.samples+' échantillons':'Désactivé'],
    ['Ombres', graphics.shadows?'Activées · type '+graphics.shadowType:'Désactivées'],
    ['Rendu des couleurs','Mode '+graphics.toneMapping+' · exposition '+n(graphics.exposure,2)],
    ['Préparation hors mesure',n(report.preparationMs/1000,2)+' s'],
    ['Parcours','v'+report.route+' · Mesure v'+report.measurement+' · Charge v'+report.stressRevision],
    ['Version',source(report)+' · '+build.revision+' · '+(build.mode==='dev'?'Vite':'optimisée')],
    ['Compilation',dateText(build.builtAt)],['Date du test',dateText(report.createdAt)],
  ];
  return <details className="bm-card bm-tech">
    <summary>Détails techniques <ChevronDown size={18}/></summary>
    <dl className="bm-metrics">{facts.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'Indisponible'}</dd></div>)}</dl>
  </details>;
}

export function ResultView({report,delivery,retry,start,onExit,onPrivacy}) {
  return <article className="bm-result">
    <div className="bm-eyebrow">Rayon 74 · Test n° {publicNumber(report.id)}</div>
    <h1>Résultats</h1>
    <p className="bm-muted">{deviceName(report)} · {report.device.browser || 'Navigateur'} · {size(report)} px · {source(report)}</p>
    <Overview report={report} />
    {delivery === 'failed' && <p role="alert" className="bm-alert">Enregistrement impossible. <button className="bm-inline" onClick={retry}>{offline ? 'Réessayer' : 'Réessayer l’envoi'}</button></p>}
    {delivery === 'pending' && <p role="status">Enregistrement…</p>}
    {delivery === 'done' && <p className="bm-muted">{localHistory ? 'Enregistré sur cet appareil.' : offline ? 'Résultat de cette session.' : 'Résultat transmis.'}</p>}
    {start && <div className="bm-actions">
      <button type="button" className="bm-primary" onClick={start}><Play size={15} /> Relancer le test</button>
      <button className="bm-secondary" type="button" onClick={onExit}>Retour à la visite</button>
    </div>}
    <Timeline report={report}/>
    <div className="bm-card bm-group-metrics">
      <h2>Fluidité</h2>
      <p className="bm-muted">P95 indique le temps maximal de 95 % des images. Plus ce temps est court, plus la visite est fluide.
        Le test de charge est exclu des moyennes du parcours.</p>
      {[['hall','Rayon'],['normal','Parcours complet'],['effect','Effets'],['stress','Charge · quatre vues']].map(([id,label])=>
        <details key={id} className="bm-tech"><summary>{label}<ChevronDown size={17}/></summary>
          <Metrics row={report.summary[id]} unit={id==='stress'?'cycles/s':'FPS'}/></details>)}
    </div>
    <Stages report={report}/>
    <Technical report={report}/>
    {onPrivacy && <div><button type="button" className="bm-inline" onClick={onPrivacy}>Protection des données</button></div>}
  </article>;
}
