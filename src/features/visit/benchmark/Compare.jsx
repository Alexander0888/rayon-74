import { useState } from 'react';
import { ArrowLeftRight, CircleAlert } from 'lucide-react';
import { comparable, conditions, difference, groupValue } from './comparison.js';
import { n, deviceName, size } from './reportFormat.js';
import { publicNumber } from './history.js';
import Timeline from './Timeline.jsx';

function Diff({ first, second, smaller = false }) {
  const a = groupValue(first), b = groupValue(second);
  const diff = difference(a.value, b.value, smaller);
  const overlap = first.length > 1 && second.length > 1 && a.min <= b.max && b.min <= a.max;
  const neutral = !diff || overlap || Math.abs(diff.delta) < .05;
  const sign = diff?.delta > 0 ? '+' : '';
  return <>
    <span>{n(a.value)}{first.length>1 && <small>{n(a.min)}–{n(a.max)}</small>}</span>
    <span>{n(b.value)}{second.length>1 && <small>{n(b.min)}–{n(b.max)}</small>}</span>
    <strong className={neutral ? '' : diff.better ? 'bm-faster' : 'bm-slower'}>
      {diff ? sign+n(diff.delta) : '—'}
      {diff && <small>{sign}{n(diff.percent)} %</small>}
      {overlap && <small>Plages communes</small>}
    </strong>
  </>;
}

function Row({ label, sets, read, smaller, head = false, disabled = false }) {
  const [first, second] = sets.map(set => set.map(read));
  return <div className={'bm-compare-grid'+(head?' bm-compare-head':'')}>
    <span>{label}</span>
    {disabled ? <small className="bm-incompatible">Conditions de parcours différentes</small> :
      <Diff first={first} second={second} smaller={smaller}/>}
  </div>;
}

function Target({ set, label }) {
  return <div className="bm-card bm-target">
    <h3>{label}</h3>
    {set.map(r=><div key={r.id}>
      <strong>{deviceName(r)}</strong> · {size(r)} px
      <small>{publicNumber(r.id)} · {r.build.revision} · v{r.route} · {r.device.browser}</small>
    </div>)}
  </div>;
}

export default function Compare({ first, second }) {
  const [swap,setSwap] = useState(false);
  const sets = swap ? [second,first] : [first,second];
  const [base,next] = sets.map(group=>group[0]);
  const reports = sets.flat();
  const comparisons = reports.map(r=>conditions(base,r));
  const warnings = [...new Set(comparisons.flatMap(c => c.warnings))];
  const compatible = comparisons.every(c=>c.matchRoute);
  const multiple = reports.length>2;
  const common = base.stages.map(stage=>stage.id);
  for (const report of reports) {
    for (const s of report.stages) if (!common.includes(s.id)) common.push(s.id);
  }
  const headers = <div className="bm-compare-grid bm-labels"><span>Mesure</span><span>Avant</span><span>Après</span><span>Écart</span></div>;
  const group = (id,label,metric='fps')=><Row label={label} sets={sets} read={r=>r.summary[id][metric]} smaller={metric!=='fps'}
    head={id==='hall'&&metric==='fps'} disabled={!compatible || (id==='stress'&&reports.some(r=>r.stressRevision!==base.stressRevision))}/>;
  return <section className="bm-result">
    <div className="bm-between bm-wrap"><h1>Comparaison</h1>
      <button type="button" className="bm-secondary" onClick={()=>setSwap(!swap)}><ArrowLeftRight size={16}/>Inverser</button>
    </div>
    <div className="bm-targets"><Target set={sets[0]} label="Avant" /><Target set={sets[1]} label="Après"/></div>
    {!!warnings.length && <div className="bm-alert"><CircleAlert size={18}/><div>
      <strong>Les conditions ont changé</strong><p>{warnings.join(' · ')}</p>
      <p>Les écarts dépendent aussi de ces différences.</p></div></div>}
    {reports.some(r=>r.limited) && <p className="bm-muted">Limite d’affichage possible. Vérifiez les temps GPU et le test de charge, même si les FPS sont identiques.</p>}
    <div className="bm-card">
      <h2>Vue d’ensemble</h2>
      {multiple && <p className="bm-muted">Médianes des essais avec minimum et maximum. Quand les plages se recoupent, l’écart est à confirmer.</p>}
      {headers}
      {group('hall','Rayon · FPS')}{group('normal','Parcours complet · FPS')}
      {group('effect','Effets · FPS')}{group('stress','Charge · cycles/s')}
      {group('hall','Rayon · P95 en ms','p95')}{group('hall','Rayon · 1 % low','low')}
      <Row sets={sets} label="Rayon · GPU en ms" read={r=>r.summary.hall.gpu?.median} smaller disabled={!compatible}/>
    </div>
    {!multiple && compatible && <Timeline key={base.id} report={base} other={next}/>}
    <div className="bm-card">
      <h2>Passages et effets</h2>
      <p className="bm-muted">Fréquence en FPS, charge en cycles par seconde. Une valeur positive indique une fréquence plus élevée. Pour les temps en ms, une valeur plus faible est préférable.</p>
      {headers}
      {common.map(id=>{
        const rows = reports.map(r=>r.stages.find(s=>s.id===id));
        const stage = rows.find(Boolean);
        const match = reports.every(r=>comparable(base,r,id));
        const rowFor = r=>r.stages.find(s=>s.id===id);
        if (!match) return <div className="bm-compare-grid" key={id}><span>{stage.label}</span>
          <small className="bm-incompatible">Étape ajoutée ou modifiée</small></div>;
        return <details key={id} className="bm-compare-details">
          <summary><Row label={stage.label} sets={sets} read={r=>rowFor(r).fps} /></summary>
          {stage.parts.map(phase=><Row sets={sets} key={phase.id} label={phase.label}
            read={r=>rowFor(r).parts.find(p=>p.id===phase.id)?.metrics?.fps}/>)}
          {stage.close && <Row sets={sets} label="Gros plan · FPS" read={r=>rowFor(r).close?.fps}/>}
          <Row label="P95 · ms" sets={sets} read={r=>rowFor(r).p95} smaller/>
          <Row label="Pic · ms" sets={sets} read={r=>rowFor(r).peak} smaller/>
          <Row label="GPU · ms" sets={sets} read={r=>rowFor(r).gpu?.median} smaller/>
          <Row label="Appels de rendu" sets={sets} read={r=>rowFor(r).calls?.median} smaller/>
          <Row label="Triangles" sets={sets} read={r=>rowFor(r).triangles?.median} smaller/>
        </details>;
      })}
    </div>
  </section>;
}
