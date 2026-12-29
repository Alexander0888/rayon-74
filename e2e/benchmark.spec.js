import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { stages } from '../src/features/visit/benchmark/route.js';

const screenshotDir = process.env.RAYON_BENCHMARK_QA;
const start = async (page, path = '/#/visit/performance') => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  await page.goto(path);
  await expect(page.getByRole('button', { name: 'Lancer le test' })).toBeVisible();
  const full = page.getByRole('checkbox', { name: 'Plein écran' });
  if (await full.count()) await full.uncheck();
  return errors;
};

test('complete, unmodified 177-second pass and one local result', async ({page}, info) => {
  test.skip(process.env.RAYON_REALTIME !== '1');
  test.setTimeout(300_000);
  const file = info.project.name === 'desktop' && process.env.RAYON_REALTIME_FILE;
  const errors = await start(page,file ? new URL('file://'+file).href : undefined);
  const posted = [];
  page.on('request', r => { if (r.method() === 'POST') posted.push(r.url()); });
  await page.getByRole('button',{name:'Lancer le test'}).click();
  const end = page.getByRole('heading',{name:'Résultats'});
  const failure = page.getByRole('alert');
  await expect(end.or(failure)).toBeVisible({timeout:265_000});
  if (await failure.count()) throw new Error(await failure.innerText());
  await expect(page.getByText(/Enregistré sur cet appareil/)).toBeVisible();
  const rows = await page.evaluate(() => new Promise((resolve,reject) => {
    const request = indexedDB.open('rayon74.visit.benchmarks');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const data = request.result.transaction('reports').objectStore('reports').getAll();
      data.onsuccess = () => { resolve(data.result);request.result.close(); };
    };
  }));
  expect(rows).toHaveLength(1);
  const {report} = rows[0];
  expect(report.stages.map(s=>s.id)).toEqual(stages.map(s=>s.id));
  expect(report.summary.hall.frames+report.summary.effect.frames).toBe(report.summary.normal.frames);
  expect(report.summary.normal.elapsed + report.summary.stress.elapsed).toBeGreaterThanOrEqual(176999);
  const byId = Object.fromEntries(report.stages.map(s => [s.id,s]));
  expect(byId.oranges.lod.levels.map(l=>l.id)).toContain('near');
  expect(byId.carrots.lod.levels.map(l=>l.id)).toContain('near');
  expect(byId.onions.lod.levels.map(l=>l.id)).toContain('near');
  expect(byId.apples.lod.levels).toHaveLength(3);
  expect(byId.planet.parts.every(p=>p.metrics.frames>0)).toBeTruthy();
  expect(byId.stress.calls.median).toBeGreaterThan(byId.stress.mainCalls.median);
  expect(posted).toEqual([]);
  expect(errors).toEqual([]);
  if (screenshotDir) {
    const prefix = info.project.name === 'phone' ? 'phone-' : process.env.RAYON_RETINA ? 'retina-' : '';
    await writeFile(join(screenshotDir, prefix+'report.json'), JSON.stringify(report));
    await page.screenshot({path:join(screenshotDir,prefix+'complete.png'), fullPage:true, scale:'css'});
  }
  await page.getByRole('button',{name:'Historique'}).click();
  await expect(page.locator('.bm-record')).toHaveCount(1);
  await page.getByRole('button',{name:'Détails',exact:true}).click();
  await expect(page.locator('.bm-stage')).toHaveCount(26);
});

test('camera review can visit all stages, pause, scrub and return without scoring', async ({page}, info) => {
  test.setTimeout(200_000);
  const errors = await start(page);
  if (screenshotDir) await page.screenshot({ path: join(screenshotDir, info.project.name + '-start.png') });
  await page.getByRole('button', {name:'Aperçu du parcours'}).click();
  await page.getByRole('button', {name:'Pause'}).click({timeout:60_000});
  await expect(page.getByRole('button',{name:'Lecture'})).toBeVisible();
  const seek = page.getByRole('slider', {name:'Position de la caméra'});
  const screenshots = [];
  for (const stage of stages) {
    const middle = stage.closeUpCheck ? (stage.closeUpCheck.from + stage.closeUpCheck.to) / 2 : (stage.start+stage.end) / 2;
    const points = stage.id === 'planet' ? [137,146,153,161,165] :
      stage.id === 'cart-mechanism' ? [96,101,106,114] : stage.id === 'galaxy' ? [131,134] : [middle];
    for (const t of points) {
      const target = Math.round(t*10)/10;
      await seek.fill(String(target));
      await expect(page.locator('.bm-running')).toHaveAttribute('data-stage',stage.id, {timeout:10_000});
      await expect(seek).toHaveValue(String(target));
      if (screenshotDir) {
        const path=join(screenshotDir, info.project.name+'-'+String(target).padStart(5,'0')+'-'+stage.id+'.jpg');
        await page.screenshot({ path, quality:84 });
        screenshots.push([target,stage.id,path]);
      }
    }
  }
  if (screenshotDir) await writeFile(join(screenshotDir,info.project.name+'-shots.json'),JSON.stringify(screenshots));
  await page.getByRole('button', {name:'Arrêter'}).click();
  await expect(page.getByRole('button',{name:'Lancer le test'})).toBeVisible();
  await page.getByRole('button',{name:'Historique'}).click();
  await expect(page.locator('.bm-overview')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('offline file and an extended, offline camera contact sheet', async ({page}, info) => {
  const file=process.env.RAYON_OFFLINE_PREVIEW;
  test.skip(!file);
  test.setTimeout(240_000);
  const requests=[];
  page.on('request',r=>{ if (/^https?:/.test(r.url())) requests.push(r.url()); });
  const errors=await start(page, new URL('file://' + file).href);
  await page.getByRole('button',{name:'Aperçu du parcours'}).click();
  await page.getByRole('button',{name:'Pause'}).click({timeout:60_000});
  const slider=page.getByRole('slider',{name:'Position de la caméra'});
  await expect(page.getByRole('button',{name:'Lecture'})).toBeVisible();
  const samples=[];
  const times=process.env.RAYON_DETAILED_SHOTS ? stages.flatMap(s=>s.kind==='hall'?Array.from({length:s.end-s.start},(_,i)=>s.start+i):[]) : [0,5,19,20,21,21.5,22,23,45,46,47,47.5,48,66,95,106,125,134,153,171,175];
  for(const t of times){
    await slider.fill(String(t));
    const stage=stages.find(s=>t>=s.start&&t<s.end);
    await expect(page.locator('.bm-running')).toHaveAttribute('data-stage',stage.id);
    await expect(slider).toHaveValue(String(t));
    await expect(page.locator('.bm-transport span')).toContainText(Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+' /');
    if(screenshotDir){
      const path=join(screenshotDir,'offline-'+t+'-'+stage.id+'.jpg');
      await page.screenshot({path,quality:80});
      samples.push([t,stage.id,path]);
    }
  }
  if(screenshotDir) await writeFile(join(screenshotDir,'offline-shots.json'),JSON.stringify(samples));
  expect(errors).toEqual([]);
  expect(requests).toEqual([]);
});

test('test button survives a collapsed meter and gives the original tour back', async ({page},info) => {
  test.setTimeout(140_000);
  const key='rayon74.visit-layout.december-2026';
  const layout = { format:'rayon74-december-2026-layout',version:1,sceneRevision:1,christmas:[],
    fixtures:{'berry-basket':{x:7.63,z:11.31,yaw:.12}},crates:{},copies:{} };
  await page.addInitScript(({key,layout})=>localStorage.setItem(key,JSON.stringify(layout)),{key,layout});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/#/visit/decembre?vue=navelFeuilles');
  const trigger=page.getByRole('button',{name:'Test 3D',exact:true});
  await expect(trigger).toBeVisible({timeout:65_000});
  const stats=page.getByRole('button',{name:'Statistiques de performance'});
  await expect(stats).toHaveAttribute('aria-expanded', info.project.use.hasTouch ? 'false' : 'true');
  if (info.project.use.hasTouch) {
    await expect(trigger).toHaveText('');
    expect(await trigger.locator('svg').boundingBox()).toMatchObject({width:18,height:18});
  }
  if (info.project.use.hasTouch) await stats.click();
  await expect(page.locator('.visit-performance dl')).toBeVisible();
  await stats.click();
  await expect(page.locator('.visit-performance dl')).toBeHidden();
  const current=page.getByRole('combobox',{name:'Se placer dans le rayon'});
  const layoutValue = () => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  await expect(current).toHaveValue('navelFeuilles');
  if(screenshotDir)await page.screenshot({path:join(screenshotDir,info.project.name+'-tour.png')});
  await trigger.click();
  const full=page.getByRole('checkbox',{name:'Plein écran'});
  if(await full.count()) await full.uncheck();
  await page.getByRole('button',{name:'Aperçu du parcours'}).click();
  await page.getByRole('button',{name:'Pause'}).click({timeout:40_000});
  await page.getByRole('slider',{name:'Position de la caméra'}).fill('135');
  await expect(page.locator('.bm-running')).toHaveAttribute('data-stage','planet');
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('.visit-performance')).toBeHidden();
  await expect(page.locator('.room-views')).toBeHidden();
  if(screenshotDir)await page.screenshot({path:join(screenshotDir,info.project.name+'-borrowed.png')});
  expect(await layoutValue()).toEqual(layout);
  if (info.project.use.hasTouch) await page.keyboard.press('Escape');
  else await page.getByRole('button',{name:'Arrêter'}).click();
  await page.getByRole('button',{name:'Retour à la visite'}).click();
  await expect(trigger).toBeVisible();
  if (info.project.use.hasTouch) await expect(page.locator('.noel-page')).toHaveAttribute('data-fullscreen','viewport');
  await expect(current).toHaveValue('navelFeuilles');
  await expect(page.locator('.visit-performance dl')).toBeHidden();
  expect(await layoutValue()).toEqual(layout);
  await current.selectOption('exotiques');
  await expect(current).toHaveValue('exotiques');
  await trigger.click();
  await page.getByRole('button',{name:'Lancer le test'}).click();
  await expect(page.locator('.bm-running').or(page.getByRole('alert'))).toBeVisible({timeout:45_000});
  await expect(page.locator('.bm-running')).toBeVisible();
  const size = page.viewportSize();
  await page.setViewportSize({width:size.width - 30,height:size.height - 24});
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button',{name:'Historique'}).click();
  await expect(page.getByText('Aucun test terminé')).toBeVisible();
  expect(errors).toEqual([]);
});

test('private history opens, labels, compares, and deletes only a selected result', async ({page},info) => {
  const {createRecorder} = await import('../src/features/visit/benchmark/metrics.js');
  const fixture = (name, rate) => {
    const recorder = createRecorder();
    for (let i=0;i<177*rate;i++) Object.assign(recorder.frame(i/rate),{calls:10,triangles:200,cpu:1});
    return recorder.finish(177,{id:crypto.randomUUID(),deviceName:name,createdAt:new Date().toISOString(),
      device:{os:'Test OS',browser:'Test'},display:{width:800,height:600,cssWidth:800,cssHeight:600,density:1},
      build:{revision:'fixture',source:'development',mode:'production',builtAt:new Date().toISOString()},
      graphics:{antialias:true},preparationMs:200});
  };
  const reports=[fixture('Appareil A',30),fixture('Appareil B',60)];
  const errors=await start(page);
  page.on('console',m=>{if (m.type()==='error') console.error(m.text().slice(0,450))});
  await page.evaluate(reports=>new Promise((resolve,reject)=>{
    const open=indexedDB.open('rayon74.visit.benchmarks',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('reports',{keyPath:'id'});
    open.onsuccess=()=>{
      const tx=open.result.transaction('reports','readwrite');
      for (const report of reports)tx.objectStore('reports').add({id:report.id,report,savedAt:new Date().toISOString(),alias:'',pinned:false});
      tx.oncomplete=()=>{open.result.close();resolve()};
      tx.onabort=()=>reject(tx.error);
    };
  }),reports);
  await page.getByRole('button',{name:'Historique'}).click();
  const rows=page.locator('.bm-record');
  await expect(rows).toHaveCount(2);
  const first=rows.filter({hasText:'Appareil A'}),second=rows.filter({hasText:'Appareil B'});
  await first.getByRole('button',{name:'Détails'}).click();
  await expect(page.locator('.bm-stage')).toHaveCount(26);
  await page.locator('.bm-stage').nth(14).locator('summary').click();
  await expect(page.locator('.bm-stage').nth(14)).toContainText('Gros plan');
  await page.getByRole('button',{name:'Historique'}).click();
  await first.locator('summary').click();
  await first.getByRole('textbox').fill('Portable');
  await first.getByRole('button',{name:'Enregistrer le libellé'}).click();
  await expect(first.locator('h3')).toHaveText('Portable');
  await first.getByRole('button',{name:'Épingler',exact:true}).click();
  await expect(first.getByRole('button',{name:'Désépingler'})).toBeVisible();
  await first.getByRole('button',{name:'Avant'}).click();
  await second.getByRole('button',{name:'Après'}).click();
  await page.getByRole('button',{name:'Comparer',exact:true}).click();
  await expect(page.locator('.bm-compare-head')).toContainText('+100,0 %');
  await page.getByRole('button',{name:'Inverser'}).click();
  await expect(page.locator('.bm-compare-head')).toContainText('-50,0 %');
  await expect(page.locator('.bm-compare-details')).toHaveCount(26);
  await page.getByRole('button',{name:'Historique'}).click();
  await first.locator('summary').click();
  await first.getByRole('button',{name:'Supprimer',exact:true}).click();
  await first.getByRole('button',{name:'Confirmer',exact:true}).click();
  await expect(rows).toHaveCount(1);
  await expect(second).toBeVisible();
  expect(errors).toEqual([]);
});

test('review can hide its HUD, inspect near detail and stop without saving', async ({page},info) => {
  const errors = await start(page);
  await page.getByRole('button',{name:'Protection des données'}).click();
  await expect(page.getByRole('dialog')).toContainText('24 mois');
  await page.getByRole('dialog').getByRole('button',{name:'Fermer'}).last().click();
  await page.getByRole('button',{name:'Aperçu du parcours'}).click();
  await page.getByRole('button',{name:'Pause'}).click({timeout:60_000});
  await page.getByRole('combobox',{name:'Étape du parcours'}).selectOption({label:'1:03 · Oranges'});
  await expect(page.locator('.bm-phase')).toContainText('Détail réduit');
  await page.getByRole('button',{name:'Aller au gros plan'}).click();
  await expect(page.locator('.bm-phase')).toContainText('Détail élevé');
  await page.keyboard.press('h');
  await expect(page.getByRole('button',{name:'Afficher les commandes'})).toBeVisible();
  await page.getByRole('button',{name:'Afficher les commandes'}).click();
  await page.getByRole('slider',{name:'Position de la caméra'}).fill('21');
  await expect(page.locator('.bm-running')).toHaveAttribute('data-stage','onions');
  await expect(page.locator('.bm-phase')).toContainText('Détail élevé');
  if(screenshotDir)await page.screenshot({path:join(screenshotDir,info.project.name+'-garlic.jpg')});
  await page.getByRole('slider',{name:'Position de la caméra'}).fill('47.3');
  await expect(page.locator('.bm-running')).toHaveAttribute('data-stage','olives');
  if(screenshotDir)await page.screenshot({path:join(screenshotDir,info.project.name+'-olives.jpg')});
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'Lancer le test'})).toBeVisible();
  await page.getByRole('button',{name:'Historique'}).click();
  await expect(page.getByText('Aucun test terminé')).toBeVisible();
  expect(errors).toEqual([]);
});

test('fullscreen, cancel during load, retry, visibility interruption and privacy', async ({page},info) => {
  const errors = await start(page);
  const full=page.getByRole('checkbox',{name:'Plein écran'});
  const name=page.getByRole('textbox',{name:/Nom de l’appareil/});
  await name.fill('Mon appareil');
  await page.getByRole('checkbox',{name:/Mémoriser/}).check();
  if (await full.count()) await full.check();
  const launch=page.getByRole('button',{name:'Lancer le test'});
  await launch.click();
  await page.getByRole('button',{name:'Annuler',exact:true}).click();
  await expect(launch).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue('Mon appareil');
  await page.getByRole('checkbox',{name:/Mémoriser/}).uncheck();
  await page.reload();
  await expect(name).toHaveValue('');
  await launch.click();
  await expect(page.locator('.bm-running').or(page.getByRole('alert'))).toBeVisible({timeout:65_000});
  await expect(page.locator('.bm-running')).toBeVisible();
  if(info.project.name==='desktop')expect(await page.evaluate(()=>!!document.fullscreenElement)).toBeTruthy();
  if(screenshotDir)await page.screenshot({path:join(screenshotDir,info.project.name+'-live.png'),scale:'css'});
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('alert')).toContainText('masquée');
  await page.getByRole('button',{name:'Historique'}).click();
  await expect(page.getByText('Aucun test terminé')).toBeVisible();
  expect(errors).toEqual([]);
});
