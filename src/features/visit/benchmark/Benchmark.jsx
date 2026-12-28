import { useEffect, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import { ArrowLeft, ChevronsLeft, ChevronsRight, CircleAlert, Eye, EyeOff, Film, Gauge, History, Info, Maximize, Pause, Play, ScanSearch, X } from 'lucide-react';
import { pageTitle } from '../../../content/fr.js';
import { loginEmail } from '../../../services/login.js';
import { canReadHistory, localHistory, offline, ownerClient, publication, rememberedName, rememberName, saveReport } from './history.js';
import { localBuild } from './device.js';
import { clockText, stages, duration } from './route.js';
import { ResultView } from './Results.jsx';
import HistoryView from './HistoryView.jsx';
import './benchmark.css';

const title = 'Test de performance 3D';

function Privacy({ onClose }) {
  const modal = useRef(null);
  useEffect(() => {
    const node = modal.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className="bm-dialog" ref={modal} aria-labelledby="bm-privacy-heading" onCancel={onClose}>
    <div className="bm-between"><h2 id="bm-privacy-heading">Protection des données</h2>
      <button type="button" className="bm-icon" aria-label="Fermer" onClick={onClose}><X size={19} /></button>
    </div>
    <p>Nous mesurons la fluidité de la visite pour repérer les ralentissements et comparer les versions de la scène.</p>
    <h3>Contenu du rapport</h3>
    <p>Le numéro et la date du test, sa durée, les mesures par étape, la version du parcours et les réglages graphiques.
      Le navigateur peut fournir le système, le type ou modèle d’appareil, la carte graphique, le format d’affichage et la résolution de rendu.</p>
    <p>Le nom de l’appareil est facultatif. Évitez les noms de personnes et les numéros de série. Si vous le mémorisez, effacez-le en décochant la case. Il reste sur ce navigateur jusqu’à sa suppression.</p>
    {offline ? <p>{localHistory
      ? 'Cet aperçu enregistre les tests terminés dans ce navigateur uniquement. Les personnes utilisant ce profil peuvent voir son historique. Vous pouvez supprimer un résultat dans l’historique. Les rapports de plus de 24 mois sont retirés à la prochaine consultation ou sauvegarde.'
      : 'Aucun rapport n’est envoyé ni conservé sur le serveur. Le résultat reste visible jusqu’à la fermeture de cette page.'}</p> :
      <>
        <h3>Responsable et destinataires</h3><p>{publication.contact}</p><p>{publication.recipients}</p>
        <p>Seul le compte habilité du responsable peut consulter l’historique et y ajouter un libellé privé.
          Les rapports et ces libellés sont supprimés après 24 mois. Seules des statistiques anonymes peuvent être conservées ensuite.</p>
        <p>Un rapport est transmis automatiquement après un test complet. Aucune tentative interrompue n’est transmise.
          Votre adresse IP ne figure pas dans le rapport. Les hébergeurs peuvent la traiter dans leurs journaux techniques.</p>
        <h3>Vos droits</h3>
        <p>Pour une demande d’accès, de rectification ou de suppression, contactez le responsable ci-dessus en précisant si possible la date et le numéro du test.</p>
      </>}
    <button className="bm-primary" type="button" onClick={onClose}>Fermer</button>
  </dialog>;
}

function LocalLogin({ onLogin }) {
  const [error, setError] = useState(false);
  async function signIn(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const email = loginEmail(form.get('login'));
      const { error } = await ownerClient.auth.signInWithPassword({ email, password: form.get('password') });
      if (error) throw error;
      if (!await canReadHistory()) {
        await ownerClient.auth.signOut({ scope: 'local' });
        throw new Error();
      }
      onLogin();
    } catch { setError(true); }
  }
  return <form className="bm-controls" onSubmit={signIn}>
    <p>Connectez-vous au service des résultats pour enregistrer les tests de développement.</p>
    <label>Identifiant<input name="login" autoComplete="username" required /></label>
    <label>Mot de passe<input type="password" name="password" autoComplete="current-password" required /></label>
    {error && <p role="alert">Accès réservé au propriétaire.</p>}
    <button className="bm-primary">Se connecter</button>
  </form>;
}

function Home({ full, setFull, name, setName, remember, setRemember, start, canRead, onLogin, onPrivacy, error }) {
  const fullAvailable = document.fullscreenEnabled && document.documentElement.requestFullscreen;
  return <div className="bm-start">
    <div className="bm-showcase">
      <div className="bm-photo">
        <div className="bm-photo-caption"><span>Visite virtuelle</span><b>Rayon 74</b></div>
        {localBuild && <button className="bm-preview" type="button" onClick={() => start(true)}>
          <Film size={16} /> Aperçu du parcours
        </button>}
      </div>
      <div className="bm-plan">
        <div className="bm-between"><h2>Le parcours</h2><span>{stages.length} étapes · {clockText(duration)}</span></div>
        <div className="bm-rail" aria-hidden="true">{stages.map(s =>
          <i key={s.id} className={'bm-' + s.kind} style={{ flex: s.end-s.start }} />)}</div>
        <div className="bm-legend"><span>Rayon <b>1:46</b></span><span>Effets <b>1:07</b></span><span>Charge <b>0:04</b></span></div>
      </div>
    </div>
    <div className="bm-intro">
      <div className="bm-eyebrow"><Gauge size={17}/> Performances graphiques</div>
      <h1>Test de performance 3D</h1>
      <p>Mesurez la fluidité de la visite sur cet appareil, des étals de fruits et légumes jusqu’à la planète Golden.</p>
      {error && <p className="bm-alert" role="alert"><CircleAlert size={18} />{error}</p>}
      {ownerClient && !canRead ? <LocalLogin onLogin={onLogin} /> :
        <form className="bm-controls" onSubmit={event => { event.preventDefault(); start(false); }}>
          <label className="bm-field">Nom de l’appareil <span>Facultatif</span>
            <input maxLength="60" type="text" value={name} placeholder="Ex. MacBook Pro 16″" autoComplete="off"
              onChange={e => setName(e.target.value)} />
          </label>
          <label className="bm-check"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
            Mémoriser ce nom sur cet appareil</label>
          {fullAvailable && !document.fullscreenElement && <label className="bm-check">
            <input type="checkbox" checked={full} onChange={e => setFull(e.target.checked)} /> Plein écran <Maximize size={14} />
          </label>}
          <div className="bm-hint"><Info size={16} />
            <p>{localHistory ? 'Les résultats restent dans ce navigateur. Aucun envoi.' :
              offline ? 'Ce test ne transmet aucun résultat.' :
                'À la fin du test, le rapport et les caractéristiques de l’appareil seront transmis à ' + publication.contact +
                ' pour améliorer la visite. Historique privé pendant 24 mois, sans IP dans le rapport.'}
              {' '}<button type="button" className="bm-inline" onClick={onPrivacy}>Protection des données</button></p>
          </div>
          <button className="bm-primary bm-launch"><Play size={17} fill="currentColor"/>Lancer le test</button>
          <small>La caméra se déplace automatiquement. Gardez cet onglet ouvert au premier plan.</small>
        </form>}
    </div>
  </div>;
}

function Running({ sample, controls, stop }) {
  const { t, stage, part, fps, playing, detail } = sample;
  const index = stages.indexOf(stage);
  const [clean,setClean] = useState(false);
  const crop = stage.closeUpCheck;
  useEffect(() => {
    if (!controls) return;
    function key(event) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === 'KeyH') setClean(current => !current);
      if (event.code === 'Space' && !event.target.closest('select, input, button')) {
        event.preventDefault();
        controls.current?.toggle();
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown',key);
  },[controls]);
  if (controls && clean) return <div className="bm-running bm-clean">
    <button type="button" onClick={()=>setClean(false)} className="bm-stop" aria-label="Afficher les commandes" title="Afficher les commandes (H)"><Eye size={18}/></button>
  </div>;
  return <div className="bm-running" data-stage={stage.id}>
    <div className="bm-hud">
      <div className="bm-phase"><span>{controls ? 'Aperçu' : 'Étape'} {index + 1}/{stages.length}</span>
        <strong>{stage.label}</strong>{part && <small>{part.label}</small>}
        {controls && detail && <small>{({near:'Détail élevé',middle:'Détail moyen',far:'Détail réduit'})[detail.level]}
          {detail.distance!=null && ' · '+detail.distance.toFixed(2).replace('.',',')+' m'}</small>}
      </div>
      {controls && <button type="button" className="bm-stop" aria-label="Masquer les commandes" title="Masquer les commandes (H)" onClick={()=>setClean(true)}><EyeOff size={16}/></button>}
      {!controls && <div className="bm-fps"><b>{fps == null ? '—' : fps.toFixed(fps < 10 ? 1 : 0)}</b>
        {stage.kind === 'stress' ? 'cycles/s' : 'FPS'}</div>}
      <button type="button" onClick={stop} className="bm-stop" aria-label="Arrêter"><X size={17}/><span>Arrêter</span></button>
    </div>
    {controls ? <div className="bm-scrub">
      <div className="bm-transport">
        <button type="button" onClick={() => controls.current?.seek(stages[Math.max(0,index-1)].start)}
          disabled={index === 0} aria-label="Étape précédente"><ChevronsLeft size={20} /></button>
        <button type="button" aria-label={playing ? 'Pause' : 'Lecture'} onClick={() => controls.current?.toggle()}>
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
        <button type="button" aria-label="Étape suivante" onClick={() => controls.current?.seek(stages[index+1].start)}
          disabled={index === stages.length-1}><ChevronsRight size={20}/></button>
        <button type="button" aria-label="Aller au gros plan" title="Aller au gros plan" disabled={!crop}
          onClick={()=>controls.current?.seek((crop.from+crop.to)/2)}><ScanSearch size={18}/></button>
        <select value={index} aria-label="Étape du parcours" onChange={e => controls.current?.seek(stages[e.target.value].start)}>
          {stages.map((s,i)=><option value={i} key={s.id}>{clockText(s.start)} · {s.label}</option>)}
        </select>
        <span>{clockText(t)} / {clockText(duration)}</span>
      </div>
      <input type="range" aria-label="Position de la caméra" min="0" max={duration} step=".05" value={t}
        onInput={e => controls.current?.seek(e.currentTarget.valueAsNumber)} />
    </div> : <div className="bm-countdown">
      <span>−{clockText(Math.ceil(duration-t))}</span>
      <div role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.floor(t)}>
        <i style={{ transform: 'scaleX(' + t/duration + ')' }} /></div>
    </div>}
  </div>;
}

export function BenchmarkPage() {
  const navigate = useNavigate(), account = useOutletContext();
  const ref = useRef(null);
  return <main ref={ref} id="main-content" tabIndex={-1}>
    <Benchmark account={account} page={ref} onExit={() => navigate('/visit/decembre')} />
  </main>;
}

export default function Benchmark({ page, borrowed, account, onExit }) {
  const screen = useRef(null), canvas = useRef(null), active = useRef(null), controls = useRef(null);
  const [name, setName] = useState(rememberedName), [remember, setRemember] = useState(Boolean(name));
  const [full, setFull] = useState(true), [error, setError] = useState('');
  const [canRead, setRead] = useState(localHistory);
  const [privacy, setPrivacy] = useState(false), [history, setHistory] = useState(false);
  const [run, setRun] = useState(null), [progress, setProgress] = useState(null);
  const [report, setReport] = useState(null), [delivery, setDelivery] = useState(null);
  const ownsFull = useRef(false);
  function leaveFull() {
    if (ownsFull.current && document.fullscreenElement === page.current) void document.exitFullscreen().catch(() => {});
    ownsFull.current = false;
  }
  useEffect(() => {
    const original = document.title;
    document.title = pageTitle(title);
    screen.current?.focus({ preventScroll: true });
    return () => {
      document.title = original;
      active.current?.abort();
      active.current = null;
    };
  }, []);
  useEffect(() => {
    let live = true;
    setRead(localHistory);
    let subscription;
    if (ownerClient) {
      subscription = ownerClient.auth.onAuthStateChange((_event, session) => {
        if (!live) return;
        if (!session) { setRead(false); setHistory(false); }
        else queueMicrotask(() => {
          canReadHistory().then(allowed => { if (live) setRead(allowed); }).catch(() => setRead(false));
        });
      }).data.subscription;
    } else if (!offline && account?.isMember) {
      canReadHistory().then(allowed => { if (live) setRead(allowed); }).catch(() => {});
    }
    return () => { live = false; subscription?.unsubscribe(); };
  }, [account?.workspaceKey, account?.isMember]);
  function setRetention(value) {
    setRemember(value);
    rememberName(name, value);
  }
  async function send(value) {
    setDelivery('pending');
    try { await saveReport(value); setDelivery('done'); }
    catch { setDelivery('failed'); }
  }
  function stop() {
    active.current?.abort();
    active.current = null;
    setRun(null);
    setProgress(null);
    leaveFull();
  }
  useEffect(() => {
    function escape(e) {
      if (e.key !== 'Escape' || privacy || document.querySelector('dialog[open]')) return;
      if (active.current) { e.preventDefault(); stop(); }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  });
  function start(review) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const started = performance.now();
    const element = page.current;
    let fullscreen;
    if (full && !document.fullscreenElement && document.fullscreenEnabled && element.requestFullscreen) {
      fullscreen = element.requestFullscreen().then(() => {
        ownsFull.current = true;
        if (controller.signal.aborted) leaveFull();
      }).catch(() => {});
    }
    rememberName(name, remember);
    setError(''); setHistory(false); setReport(null); setDelivery(null);
    setProgress({ fraction: .01, message: 'Préparation de la scène' });
    setRun({ controller, review, fullscreen, started, name });
  }
  useEffect(() => {
    if (!run) return;
    const { controller, review, fullscreen, started, name } = run;
    const isLive = () => active.current === controller;
    async function measure() {
      try {
        const [{ runBenchmark }] = await Promise.all([import('./runner.js'), fullscreen]);
        if (!isLive()) return;
        const result = await runBenchmark({
          canvas: borrowed?.canvas ?? canvas.current, borrowed, name, controller, started,
          controls: review ? controls : null,
          onPrepare: (fraction, message) => setProgress({ fraction, message }),
          onProgress: setProgress,
        });
        if (!isLive()) return;
        setReport(result);
        void send(result);
      } catch (failure) {
        if (isLive()) {
          const reason = controller.signal.reason;
          const message = reason && reason.name !== 'AbortError' ? reason.message : failure?.message;
          setError(/WebGL context|WebGLRenderer|shader/i.test(message) ? 'La scène 3D est indisponible dans ce navigateur.' :
            message || 'Le test a été interrompu. Réessayez.');
        }
      } finally {
        if (isLive()) stop();
      }
    }
    void measure();
  }, [run, borrowed]);
  useEffect(() => {
    if (screen.current) screen.current.scrollTop = 0;
  }, [report, history, run]);
  const live = Boolean(run && progress?.stage);
  return <section className="bm-screen" tabIndex={-1} ref={screen} data-live={live} aria-label={title}>
    {!borrowed && run && <canvas ref={canvas} className="bm-canvas" aria-label="Visite automatique du rayon" />}
    {run ? live ? <Running sample={progress} controls={run.review ? controls : null} stop={stop} /> :
      <div className="bm-wait" role="status">
        <Gauge size={36}/><h2>{progress.message}</h2>
        <progress max="1" value={progress.fraction}/><button type="button" className="bm-secondary" onClick={stop}>Annuler</button>
      </div> :
      <div className="bm-shell">
        <header className="bm-header">
          <button className="bm-back" type="button" onClick={history || report ? () => { setReport(null); setHistory(false); } : onExit}>
            <ArrowLeft size={17} />{history || report ? 'Retour au test' : 'Retour à la visite'}</button>
          {canRead && <div className="bm-actions">
            {ownerClient && <button type="button" className="bm-inline" onClick={() => {
              setHistory(false);
              setReport(null);
              void ownerClient.auth.signOut({scope:'local'});
            }}>Se déconnecter</button>}
            {!history && <button type="button" className="bm-secondary" disabled={delivery==='pending'} onClick={() => setHistory(true)}>
              <History size={16}/>Historique</button>}
          </div>}
        </header>
        {history && canRead ? <HistoryView /> : report ?
          <ResultView report={report} delivery={delivery} retry={() => send(report)} start={() => start(false)}
            onExit={onExit} onPrivacy={() => setPrivacy(true)}/> :
          <Home full={full} setFull={setFull} name={name} setName={setName} remember={remember} setRemember={setRetention}
            start={start} canRead={canRead} onLogin={() => setRead(true)} onPrivacy={() => setPrivacy(true)} error={error} />}
      </div>}
    {privacy && <Privacy onClose={() => setPrivacy(false)} />}
  </section>;
}
