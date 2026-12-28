import { Vector3 } from 'three';

const controls = {
  'four-m': 'Salades et sauces',
  salads: 'salad-oakleaf', carrots: 'carrot-bag-b', onions: 'bulbes-ailSec-5:2:2',
  roots: 'choux-choi-4:2:1', vegetables: 'courgettePack-soleil:1:2', tomatoes: 'camone-soleil:9:3',
  squash: 'pumpkin-baskets', mushrooms: 'mushroom-mix',
  lemons: 'limeFilet-agrumes:2:9', oranges: 'navelFeuilles-agrumes:2:3',
  clementines: 'calabria-clementines:2:2', berries: 'baies-duoGrapes-2:5',
  tropical: 'tropical-premium-3:2:1', 'cart-aisle': 'Fruits de la charrette',
  pears: 'abate-22', apples: 'blush-16',
};

function level(index, count) {
  return index === 0 ? 'near' : index === count - 1 ? 'far' : 'middle';
}

// Track chosen detail, including hysteresis, instead of guessing it from
// distance. A grocery stand can submit several different batches in one shot.
export function watchDetail(scene, camera) {
  const controlsByStage = new Map(), unhook = [];
  const batches = { olives: [], herbs: [] };
  let previousStage, tracked = [];
  const drawn = new Set();
  for (const [id, name] of Object.entries(controls)) {
    // The carrot display shares mesh names between the front and back rows.
    const node = id === 'carrots'
      ? scene.getObjectByName('Carottes')?.children.find(c => c.userData.hudTargets?.some(target => target.id === name))
      : scene.getObjectByName(name);
    const lod = node?.isLOD ? node : node?.getObjectByProperty('isLOD', true);
    if (lod) controlsByStage.set(id, lod);
  }
  const lower = scene.getObjectByName('peanutGold-clementines:3:2')?.getObjectByProperty('isLOD', true);
  // Three updates LOD objects before frustum culling. Count an observation
  // only if the main camera actually submitted geometry from that subject.
  function track(lod) {
    lod?.traverse(mesh => {
      if (!mesh.isMesh) return;
      const old = mesh.onAfterRender;
      mesh.onAfterRender = function (renderer, scene, view, geometry, material, group) {
        old.call(this, renderer, scene, view, geometry, material, group);
        if (view === camera) drawn.add(lod);
      };
      tracked.push(() => { mesh.onAfterRender = old; });
    });
  }
  for (const [id, root] of [['olives','olive-pack'], ['herbs','herb-bunch']]) {
    scene.getObjectByName(root)?.traverse(mesh => {
      const offsets = mesh.geometry?.userData.detailOffsets;
      if (!offsets) return;
      const old = mesh.onAfterRender;
      mesh.onAfterRender = function (...args) {
        old.apply(this, args);
        if (args[2] === camera) {
          const index = offsets.indexOf(mesh.geometry.drawRange.start);
          if (index >= 0) batches[id].push(index);
        }
      };
      unhook.push(() => { mesh.onAfterRender = old; });
    });
  }
  const point = new Vector3();
  function read(lod) {
    if (!lod || !drawn.has(lod)) return null;
    point.setFromMatrixPosition(lod.matrixWorld);
    return { level: level(lod.getCurrentLevel(), lod.levels.length), distance: camera.position.distanceTo(point) };
  }
  return {
    reset(id) {
      if (previousStage !== id) {
        tracked.forEach(restore => restore());
        tracked = [];
        track(controlsByStage.get(id));
        if (id === 'clementines') track(lower);
        previousStage = id;
      }
      drawn.clear();
      batches.olives.length = batches.herbs.length = 0;
    },
    sample(id) {
      if (batches[id]) {
        const indices = batches[id];
        if (!indices.length) return null;
        const counts = [0,0,0];
        for (const i of indices) counts[i]++;
        // Report the finest batch actually drawn, plus the whole distribution.
        return { level: level(counts.findIndex(n => n > 0), 3), counts };
      }
      const main = read(controlsByStage.get(id));
      if (id === 'clementines' && main && lower) main.lower = read(lower);
      return main;
    },
    dispose() {
      tracked.forEach(restore => restore());
      unhook.forEach(restore => restore());
    },
  };
}

// Only poll completed, valid asynchronous queries. No gl.finish(), readPixels
// or synchronous GPU waits in the measured path. Unsupported timers stay null.
export function createGpuTimer(gl) {
  let ext;
  try { ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
  catch { return null; }
  if (!ext) return null;
  const queue = [];
  let current, disabled = false;
  function clear() {
    for (const { query } of queue) gl.deleteQuery(query);
    queue.length = 0;
  }
  return {
    poll() {
      if (disabled || !queue.length) return;
      const { query, sample } = queue[0];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { clear(); return; }
      const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      if (Number.isFinite(ms) && ms > 0) sample.gpu = ms;
      queue.shift();
      gl.deleteQuery(query);
    },
    begin(sample) {
      if (disabled || queue.length >= 5) return;
      const query = gl.createQuery();
      if (!query) { disabled = true; return; }
      gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
      current = { query, sample };
    },
    end() {
      if (!current) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      queue.push(current);
      current = null;
    },
    dispose() {
      if (current) this.end();
      clear();
    },
  };
}
