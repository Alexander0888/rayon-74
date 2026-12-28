const refreshMs = 500;
const windowMs = 15_000;
// Orbit and drag events request individual frames, even during a continuous gesture.
const inputGapMs = 200;

export function createFrameMeter(publish) {
  let previous = null, nextPending = false, timer = null;
  let elapsed = 0, intervals = 0, publishedAt = -Infinity;
  let sessionElapsed = 0, sessionIntervals = 0;
  let recent = [];
  let calls, triangles;

  function update(now) {
    const frameTime = intervals ? elapsed / intervals : null;
    // Count completed intervals in the last 15 seconds, excluding idle gaps.
    recent = recent.filter(({ end }) => end > now - windowMs);
    const recentFrameTime = recent.length
      ? recent.reduce((sum, frame) => sum + frame.duration, 0) / recent.length : null;
    const sessionFrameTime = sessionIntervals ? sessionElapsed / sessionIntervals : null;
    publish({ frameTime, recentFrameTime, sessionFrameTime, calls, triangles });
    publishedAt = now;
    elapsed = intervals = 0;
  }

  function reset() {
    clearTimeout(timer);
    timer = previous = null;
    nextPending = false;
    elapsed = intervals = 0;
    publishedAt = -Infinity;
  }

  function pause() {
    reset();
    if (calls === undefined) return;
    const now = performance.now();
    update(now);
    // While stationary, wake only as samples expire. Never request a scene draw.
    if (recent.length) {
      const delay = recent[0].end + windowMs - now;
      timer = setTimeout(pause, Math.max(refreshMs, Math.ceil(delay)));
    }
  }

  function dispose() {
    reset();
    recent = [];
    sessionElapsed = sessionIntervals = 0;
    calls = triangles = undefined;
  }

  function checkIdle() {
    timer = null;
    if (nextPending) return;
    const remaining = inputGapMs - (performance.now() - previous);
    if (remaining > 0) timer = setTimeout(checkIdle, remaining);
    else pause();
  }

  function requested() {
    // Check the gap before waiting for the browser or a slow render. A frame
    // already queued by the viewer is continuous, however long it takes.
    if (!nextPending && previous !== null && performance.now() - previous > inputGapMs) {
      previous = null;
    }
    nextPending = true;
  }

  function record(render, pending, timing = true) {
    const now = performance.now();
    if (!timing || previous === null) {
      clearTimeout(timer);
      timer = null;
      elapsed = intervals = 0;
    } else if (now > previous) {
      const duration = now - previous;
      elapsed += duration;
      intervals++;
      sessionElapsed += duration;
      sessionIntervals++;
      recent.push({ end: now, duration });
    }
    previous = timing ? now : null;
    nextPending = pending;
    calls = render.calls;
    triangles = render.triangles;
    if (!timing || now - publishedAt >= refreshMs) update(now);
    // Only an on-demand frame can be the last one. No polling while idle.
    if (timing && !pending && timer === null) timer = setTimeout(checkIdle, refreshMs);
  }

  return { requested, record, pause, dispose };
}
