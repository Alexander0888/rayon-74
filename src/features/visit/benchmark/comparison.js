import { median } from './metrics.js';

export function conditions(a,b) {
  const warnings = [];
  const matchRoute = a.route === b.route && a.measurement === b.measurement;
  if (!matchRoute) warnings.push('Parcours ou méthode de mesure différents');
  if (a.stressRevision !== b.stressRevision) warnings.push('Épreuves de charge différentes');
  if (a.display.width !== b.display.width || a.display.height !== b.display.height ||
      a.display.density !== b.display.density) warnings.push('Résolution ou densité différente');
  if (a.display.fullscreen !== b.display.fullscreen) warnings.push('Mode d’affichage différent');
  if (a.display.cadence && b.display.cadence && Math.abs(a.display.cadence / b.display.cadence - 1) > .08)
    warnings.push('Cadence du navigateur différente');
  if (a.device.browser !== b.device.browser) warnings.push('Navigateur ou version différente');
  if (['os','gpu','type','model'].some(k => a.device[k] !== b.device[k])) warnings.push('Matériel ou système différent');
  if (a.build.mode !== b.build.mode) warnings.push('Compilation de développement et version optimisée');
  const settings = new Set([...Object.keys(a.graphics), ...Object.keys(b.graphics)]);
  for (const k of settings) {
    if (a.graphics[k] !== b.graphics[k]) warnings.push(k + ' · ' + a.graphics[k] + ' → ' + b.graphics[k]);
  }
  return { matchRoute, warnings };
}

export function comparable(a,b,id) {
  const sa = a.stages.find(s => s.id === id);
  const sb = b.stages.find(s => s.id === id);
  return Boolean(sa && sb && sa.revision === sb.revision && sa.kind === sb.kind && a.measurement === b.measurement &&
    (sa.kind !== 'stress' || a.stressRevision === b.stressRevision));
}

export function difference(before, after, smaller = false) {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null;
  const delta = after - before;
  return { delta, percent: 100 * delta / before, better: smaller ? delta < 0 : delta > 0 };
}

export function groupValue(values) {
  const ordered = values.filter(Number.isFinite).sort((a,b) => a-b);
  return { value: median(ordered), min: ordered[0], max: ordered.at(-1) };
}
