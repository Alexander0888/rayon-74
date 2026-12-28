import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChartNoAxesColumn, Check, Pin, Trash2 } from 'lucide-react';
import { editRecord, localHistory, publicNumber, readHistory } from './history.js';
import { dateText, deviceName, n, size, source } from './reportFormat.js';
import { ResultView } from './Results.jsx';
import Compare from './Compare.jsx';

function Record({ row, update, selections, choose, view }) {
  const { id, report, alias, pinned } = row;
  const [name, setName] = useState(alias);
  const [confirm,setConfirm] = useState(false);
  const [saving,setSaving] = useState(false);
  async function apply(change) {
    setSaving(true);
    try { await update(id,change); }
    finally { setSaving(false); }
  }
  const number = publicNumber(id);
  return <article className="bm-record">
    <div className="bm-record-info">
      <h3>{alias || deviceName(report)}</h3>
      <p>{dateText(row.savedAt)} · {source(report)} · {number}</p>
      <p>{alias && deviceName(report)+' · '}{size(report)} px · {report.device.browser} · v{report.route} · {report.build.revision}</p>
    </div>
    <strong className="bm-record-fps">{n(report.summary.hall.fps)} <small>FPS</small></strong>
    <div className="bm-actions">
      {['Avant','Après'].map((label,group)=><button key={label} type="button" aria-pressed={selections[group].includes(id)}
        className="bm-secondary" disabled={!selections[group].includes(id)&&selections[group].length>=3}
        onClick={()=>choose(id,group)}>{label}</button>)}
      <button className="bm-secondary" type="button" onClick={()=>view(report)}>Détails<ArrowRight size={14}/></button>
    </div>
    <details className="bm-record-options"><summary>{pinned && 'Épinglé · '}Libellé et options</summary>
      <div className="bm-actions">
        <form onSubmit={e=>{e.preventDefault();void apply({alias:name.trim()});}}>
          <input aria-label={'Libellé privé '+number} placeholder="Libellé privé" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/>
          <button className="bm-icon" type="submit" aria-label="Enregistrer le libellé" disabled={saving||alias===name.trim()}><Check size={18}/></button>
        </form>
        <button className="bm-inline" type="button" disabled={saving} onClick={()=>apply({pinned:!pinned})}>
          <Pin size={14}/>{pinned?'Désépingler':'Épingler'}</button>
        {confirm ? <>
          <span>Supprimer ce test définitivement ?</span>
          <button className="bm-inline" type="button" onClick={()=>setConfirm(false)}>Annuler</button>
          <button className="bm-inline" type="button" disabled={saving} onClick={()=>apply({remove:true})}>Confirmer</button>
        </> : <button className="bm-inline" type="button" onClick={()=>setConfirm(true)}><Trash2 size={14}/>Supprimer</button>}
      </div>
    </details>
  </article>;
}

function Options({ value, values, set, label }) {
  return <select value={value} aria-label={label} onChange={event=>set(event.target.value)}>
    <option value="">{label}</option>
    {[...new Set(values)].map(v=><option key={v}>{v}</option>)}
  </select>;
}

export default function HistoryView() {
  const [rows,setRows] = useState(null);
  const [detail,setDetail] = useState(null), [compare,setCompare]=useState(false);
  const [selections,setSelections]=useState([[],[]]);
  const [error,setError] = useState('');
  const [search,setSearch] = useState(''), [date,setDate] = useState('');
  const [environment,setEnvironment] = useState(''), [version,setVersion] = useState('');
  const [device,setDevice] = useState(''), [resolution,setResolution] = useState('');
  const [limit,setLimit] = useState(15);
  useEffect(()=>{
    let live = true;
    readHistory().then(result=>{if(live)setRows(result);}).catch(()=>{
      if(live)setError('Historique indisponible dans ce navigateur.');
    });
    return ()=>{live=false;};
  },[]);
  useEffect(() => {
    document.querySelector('.bm-screen')?.scrollTo(0,0);
  }, [detail, compare]);

  async function update(id,change) {
    setError('');
    try {
      await editRecord(id,change);
      setRows(current => change.remove ? current.filter(r=>r.id!==id) : current.map(r=>r.id===id?{...r,...change}:r));
      if (change.remove) setSelections(groups=>groups.map(g=>g.filter(k=>k!==id)));
    } catch { setError('Modification impossible. Vérifiez votre accès.'); }
  }
  function choose(id,group) {
    setSelections(groups => groups.map((g,i) => i===group && !g.includes(id) ? [...g,id] : g.filter(k=>k!==id)));
  }
  const groups = selections.map(list=>list.map(id=>rows?.find(r=>r.id===id)?.report).filter(Boolean));
  const ready = groups.every(g=>g.length);
  if (detail || compare && ready) return <div className="bm-library">
    <button className="bm-back" onClick={()=>{setDetail(null);setCompare(false);}}><ArrowLeft size={15}/>Historique</button>
    {detail ? <ResultView report={detail}/> : <Compare first={groups[0]} second={groups[1]}/>}
  </div>;
  const versionName = ({report:r}) => 'v'+r.route+' · '+r.build.revision;
  const deviceLabel = row => row.alias || deviceName(row.report);
  const normal = s=>s.toLowerCase().replace(/[\s-]/g,'');
  const filtered = rows?.filter(row=>{
    const r=row.report;
    return (!environment || source(r)===environment) && (!version || versionName(row)===version) &&
      (!resolution || size(r)===resolution) && (!device || deviceLabel(row)===device) &&
      (!date || new Date(row.savedAt).toLocaleDateString('sv-SE')===date) &&
      (!search || normal([publicNumber(row.id),row.alias,deviceName(r),r.device.browser,r.device.os,r.device.gpu,r.build.revision].join(' ')).includes(normal(search)));
  }).sort((a,b)=>Number(b.pinned)-Number(a.pinned));
  return <section className="bm-library">
    <div className="bm-between bm-wrap"><h1>Historique</h1>
      <small>{localHistory ? 'Sur ce navigateur' : 'Accès privé'} · 24 mois</small></div>
    {error && <p role="alert" className="bm-alert">{error}</p>}
    {!rows && !error && <p role="status">Chargement…</p>}
    {rows?.length===0 && <div className="bm-card bm-empty"><ChartNoAxesColumn size={30}/><h2>Aucun test terminé</h2>
      <p>Le premier résultat apparaîtra ici après le parcours complet.</p></div>}
    {rows?.length>0 && <>
      <div className="bm-filters">
        <input type="search" placeholder="N°, nom, système ou GPU" aria-label="Rechercher un test"
          value={search} onChange={e=>setSearch(e.target.value)}/>
        <input type="date" aria-label="Date du test" value={date} onChange={e=>setDate(e.target.value)}/>
        <Options value={device} set={setDevice} values={rows.map(deviceLabel)} label="Tous les appareils" />
        <Options value={version} set={setVersion} values={rows.map(versionName)} label="Toutes les versions"/>
        <Options value={resolution} set={setResolution} values={rows.map(r=>size(r.report))} label="Toutes les résolutions"/>
        <Options value={environment} set={setEnvironment} values={rows.map(r=>source(r.report))} label="Tous les environnements"/>
      </div>
      <div className="bm-card bm-selection">
        <div><h3>Comparer des essais</h3><p>Choisissez un à trois tests par groupe. Plusieurs essais donnent une médiane.</p>
          {groups.map((g,i)=>g.length>0 && <p key={i}>{i?'Après':'Avant'} · {g.map(r=>publicNumber(r.id)).join(', ')}</p>)}
        </div>
        <div className="bm-actions">
          {selections.some(g=>g.length>0) && <button className="bm-inline" onClick={()=>setSelections([[],[]])}>Réinitialiser</button>}
          <button className="bm-primary" disabled={!ready} onClick={()=>setCompare(true)}>Comparer</button>
        </div>
      </div>
      <div className="bm-card">
        <h2>{filtered.length} résultat{filtered.length!==1?'s':''}</h2>
        {filtered.slice(0,limit).map(row=><Record key={row.id} row={row} update={update}
          selections={selections} choose={choose} view={setDetail}/>)}
        {limit<filtered.length && <button type="button" className="bm-inline" onClick={()=>setLimit(limit+15)}>Afficher plus</button>}
      </div>
    </>}
  </section>;
}
