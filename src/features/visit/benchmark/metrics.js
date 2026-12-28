import { stageAt, stages, duration, phaseAt, routeVersion, routeRevision, stressRevision } from './route.js';

export const formatVersion = 1;
export const noticeVersion = '2026-12-28';
export const round = value => Math.round(value * 1000) / 1000;
export function median(sorted) {
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return round((sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2);
}
const numeric = (a, b) => a - b;
const total = values => values.reduce((a, b) => a + b, 0);
const slowest = frames => frames.reduce((worst, f) => f.ms > worst.ms ? f : worst);

function cost(frames, field) {
  const samples = frames.map(f => f[field]).filter(Number.isFinite).sort(numeric);
  return samples.length ? { median: median(samples), max: round(samples.at(-1)), samples: samples.length } : null;
}

export function summarize(frames, detailed = true) {
  if (!frames.length) return null;
  const samples = frames.map(f => f.ms).sort(numeric);
  const n = frames.length, elapsed = total(samples), peak = slowest(frames);
  const tail = Math.ceil(n * .01);
  const metrics = {
    frames: n, elapsed: round(elapsed), fps: round(1000 * n / elapsed),
    median: median(samples), p95: n < 60 ? null : round(samples[Math.ceil(n * .95) - 1]),
    p99: n < 100 ? null : round(samples[Math.ceil(n * .99) - 1]),
    low: tail < 5 ? null : round(1000 * tail / total(samples.slice(-tail))),
    peak: round(peak.ms), peakAt: round(peak.t),
    over: [1000 / 30, 50, 100].map(bound => samples.filter(x => round(x) > bound).length),
  };
  if (!detailed) return metrics;
  return {
    ...metrics, cpu: cost(frames, 'cpu'), gpu: cost(frames, 'gpu'),
    calls: cost(frames, 'calls'), triangles: cost(frames, 'triangles'),
    mainCalls: cost(frames, 'mainCalls'), mainTriangles: cost(frames, 'mainTriangles'),
  };
}

// Keep maxima, not just averages, in the compressed plot. Percentiles are
// always computed first on the original set of intervals.
function series(frames) {
  const windows = new Map();
  for (const f of frames) {
    const start = Math.floor(f.t * 4) / 4;
    if (!windows.has(start)) windows.set(start, []);
    windows.get(start).push(f);
  }
  return Array.from(windows, ([t, group]) => {
    const peak = slowest(group);
    return [t, median(group.map(f => f.ms).sort(numeric)), round(peak.ms), round(peak.t)];
  });
}

function describeLod(frames, lower = false) {
  const read = f => lower ? f.detail?.lower : f.detail;
  const groups = new Map(), switches = [];
  let previous, min = Infinity, max = -Infinity, distribution;
  for (const f of frames) {
    const d = read(f);
    if (!d) continue;
    if (Number.isFinite(d.distance)) {
      min = Math.min(min, d.distance);
      max = Math.max(max, d.distance);
    }
    if (d.counts) {
      distribution ??= [0, 0, 0];
      d.counts.forEach((n, i) => { distribution[i] += n; });
    }
    if (!groups.has(d.level)) groups.set(d.level, []);
    groups.get(d.level).push(f);
    if (previous && previous !== d.level) {
      const around = frames.filter(other => other.t >= f.t - .25 && other.t <= f.t + .25);
      const peak = slowest(around);
      switches.push({ t: round(f.t), from: previous, to: d.level, peak: round(peak.ms), at: round(peak.t) });
    }
    previous = d.level;
  }
  if (!groups.size) return null;
  return {
    distance: Number.isFinite(min) ? [round(min), round(max)] : null,
    distribution, switches,
    levels: Array.from(groups, ([id, set]) => ({ id, ...summarize(set, false) })),
  };
}

function stageSummary(stage, all) {
  const frames = all.filter(f => f.stage === stage.id);
  if (!frames.length) throw new Error('Passage manquant · ' + stage.label);
  const { id, kind, start, end, label, revision, closeUpCheck, phases } = stage;
  const parts = (phases ?? []).map(phase => ({
    id: phase.id, label: phase.label, start: phase.start,
    metrics: summarize(frames.filter(f => phaseAt(stage, f.t) === phase), false),
  }));
  const close = closeUpCheck && summarize(frames.filter(f => f.t >= closeUpCheck.from && f.t <= closeUpCheck.to), false);
  if (parts.some(part => !part.metrics) || (closeUpCheck && !close)) {
    throw new Error('Passage incomplet · ' + label);
  }
  return {
    id, kind, start, end, label, revision, ...summarize(frames),
    parts, close, lod: describeLod(frames),
    lower: id === 'clementines' ? describeLod(frames, true) : undefined,
  };
}

export function createRecorder() {
  const frames = [];
  let pending = null, from = 0, windowMs = 0;
  // Start time belongs to the rendered pose. When a slow frame crosses a
  // boundary it is charged once to that pose, including the last interval.
  function close(t) {
    if (!pending) return;
    const ms = (t - pending.t) * 1000;
    if (!(ms > 0) || !Number.isFinite(ms)) throw new Error('Horloge du navigateur interrompue.');
    pending.ms = ms;
    frames.push(pending);
    pending = null;
    windowMs += ms;
    while (frames.length - from > 1 && windowMs - frames[from].ms >= 500) {
      windowMs -= frames[from++].ms;
    }
  }
  return {
    frame(t) {
      close(t);
      pending = { t, stage: stageAt(t).id };
      return pending;
    },
    get count() { return frames.length; },
    get liveFps() { return windowMs ? (frames.length - from) * 1000 / windowMs : null; },
    finish(t, context) {
      close(t);
      if (t < duration || frames[0]?.t !== 0) throw new Error('Parcours incomplet.');
      const rows = stages.map(stage => stageSummary(stage, frames));
      const kinds = new Map(stages.map(s => [s.id, s.kind]));
      const group = kind => summarize(frames.filter(f => kind === 'normal' ? kinds.get(f.stage) !== 'stress' : kinds.get(f.stage) === kind));
      const summary = { hall: group('hall'), normal: group('normal'), effect: group('effect'), stress: group('stress') };
      const hz = context.display.cadence;
      return {
        ...context, schema: formatVersion, route: routeVersion, measurement: routeRevision,
        stressRevision, notice: noticeVersion, duration,
        limited: Boolean(hz && summary.hall.fps >= hz * .96),
        summary, stages: rows, series: series(frames),
      };
    },
  };
}
