import { Vector3, Raycaster, MathUtils } from 'three';
import { shortest } from '../view.js';
import { field, useLens, logLerp, fitOrbit } from './camera.js';
const { min, max } = Math;
const { lerp, smootherstep: e, clamp } = MathUtils;

// Raycast the same hierarchy as the draw. A closer occluder wins even
// when it is the rim or a fold that cannot issue a selection itself.
export function foodRay(detail, camera) {
  const owner = new WeakMap();
  for (const part of detail.food.records.values()) part.mesh.traverse((node) => owner.set(node, part));
  const ray = new Raycaster(),
    hits = [];
  let last;
  function cast(ndc) {
    hits.length = 0;
    last = null;
    ray.setFromCamera(ndc, camera);
    ray.intersectObject(detail.model, true, hits);
    for (const hit of hits) {
      let node = hit.object;
      while (node && node.visible) node = node.parent;
      if (node) continue;
      let p = owner.get(hit.object);
      if (!p) return;
      if (p.item.kind === 'fold') p = detail.food.groups.greens.parts.find((a) => a.item.kind !== 'fold');
      last = { key: p.key, point: p.mesh.worldToLocal(hit.point.clone()) };
      return p.key;
    }
  }
  return {
    cast,
    get last() {
      return last;
    },
  };
}

function featured(data, family) {
  const list = data.ingredients[family];
  if (!list) return;
  const first = list.find((p) => p.featured);
  if (first) return first;
  switch (family) {
    case 'cherry':
      return list[list.length === 6 ? 2 : 3];
    case 'egg':
      return list[0];
    case 'walnut':
      return list[0];
    case 'mozzarella':
      return list[4];
    case 'lardon':
      return list.filter((p) => p.wet.length).sort((a, b) => b.size.length() - a.size.length())[0] || list[0];
    case 'greens': {
      const candidates = list.filter((p) => (data.type === 'rampon' ? p.wet.length : p.kind === 'radicchio'));
      const score = (p) => p.goal.z - 0.32 * Math.abs(p.goal.x);
      return (candidates.length ? candidates : list.slice(0, 24)).sort((a, b) => score(b) - score(a))[0];
    }
  }
}
export function chooseGroup(motion, choice, byName, hit) {
  if (!motion) return;
  const { data } = motion;
  const p = byName ? featured(data, choice) : data.byKey.get(choice);
  if (!p || p.fold) return;
  let anchor = p.local.clone();
  if (!byName && hit?.key === p.key) anchor.lerp(hit.point, p.family === 'greens' ? 0.72 : 0.29);
  if (byName && p.wet.length) anchor.lerp(p.wet[0].mesh.position, p.family === 'greens' ? 0.55 : 0.38);
  return { key: p.key, family: p.family, byName, local: anchor };
}

const cp = new Vector3(),
  average = new Vector3();
export function frameFlight(camera, source, motion, from, air) {
  const main = fitOrbit(field(source, motion, air.progress, from), motion.layout, air.view, air.progress),
    f = air.focus;
  if (!f) return { distance: useLens(camera, main, air.view), isolation: 0, zoom: air.view.zoom };
  const { data } = motion;
  const item = data.byKey.get(f.key);
  cp.copy(f.local).applyMatrix4(item.mesh.matrixWorld);
  average.set(0, 0, 0);
  let n = 0;
  for (const p of data.ingredients[f.family]) {
    if (p.fold || p.lower) continue;
    average.add(new Vector3().copy(p.local).applyMatrix4(p.mesh.matrixWorld));
    n++;
  }
  average.multiplyScalar(1 / n);
  const sceneTurn = main.yaw + air.view.yaw;
  const sceneTilt = clamp(main.pitch + air.view.elevation, -1.569, 1.569);
  const angle = { walnut: -0.153, cherry: 0.079, greens: -0.053, mozzarella: 0.155, egg: -0.106, lardon: -0.052 }[
    f.family
  ];
  const yaw = f.byName ? data.angle + angle : sceneTurn;
  const tilt = f.byName ? motion.layout.pitch + (f.family === 'greens' ? 0.13 : 0.095) : sceneTilt;
  const hero = f.byName
    ? { egg: 0.4, walnut: 0.934, cherry: 0.863, greens: 1, lardon: 0.962, mozzarella: 0.906 }[f.family]
    : 0.96;
  const short = f.byName
    ? { walnut: 74, egg: 127, cherry: 76, greens: data.type === 'rampon' ? 94 : 85, lardon: 51, mozzarella: 68 }[
        f.family
      ]
    : clamp(item.r * item.enlarge * 2.49, 54, f.family === 'greens' ? 139 : 159);
  const h = (short * 0.001) / min(1, camera.aspect);
  const extent = f.family === 'greens' ? 0.585 : 0.392;
  const u = e(f.time, 0, 1);
  const dest = average.lerp(cp, hero);
  const lens = {
    yaw: sceneTurn + u * shortest(sceneTurn, yaw),
    pitch: lerp(sceneTilt, tilt, u),
    distance: logLerp(main.distance, extent, u),
    height: logLerp(main.height / air.view.zoom, h, u),
    offsetX: (air.view.x + main.offsetX * air.view.zoom) * (1 - u),
    offsetY: (air.view.y + main.offsetY * air.view.zoom) * (1 - u),
    pivot: main.pivot.lerp(dest, u),
  };
  const input = {
    ...f.view,
    yaw: f.view.yaw * u,
    elevation: f.view.elevation * u,
    zoom: Math.pow(f.view.zoom, u),
    x: f.view.x * u,
    y: f.view.y * u,
  };
  const distance = useLens(camera, lens, input);
  const depth = -cp.applyMatrix4(camera.matrixWorldInverse).z;
  return {
    distance,
    focusDepth: lerp(distance, depth, u),
    isolation: e(f.time, 0, 0.699),
    zoom: lerp(air.view.zoom, 4.3, u) * input.zoom,
  };
}

// Only the selected group remains in the sharp pass. The ordinary pass
// fades beneath it during travel. The same meshes and camera feed both.
export function isolate(detail, family) {
  const objects = [detail.pack.body];
  for (const [name, g] of Object.entries(detail.food.groups)) if (name !== family) objects.push(g.node);
  const vis = objects.map((o) => o.visible);
  for (const o of objects) o.visible = false;
  return () => objects.forEach((o, i) => (o.visible = vis[i]));
}
