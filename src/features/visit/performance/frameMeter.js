const refreshMs = 500;
// Orbit and drag events request individual frames, even during a continuous gesture.
const inputGapMs = 200;

export function createFrameMeter(publish) {
  let previous = null, nextPending = false, timer = null;
  let elapsed = 0, intervals = 0, publishedAt = -Infinity;
  let calls, triangles;

  function update(now) {
    const frameTime = intervals ? elapsed / intervals : null;
    publish({ frameTime, calls, triangles });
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
    if (calls !== undefined) update(performance.now());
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

  function record(render, pending) {
    const now = performance.now();
    if (previous === null) {
      elapsed = intervals = 0;
    } else if (now > previous) {
      elapsed += now - previous;
      intervals++;
    }
    previous = now;
    nextPending = pending;
    calls = render.calls;
    triangles = render.triangles;
    if (now - publishedAt >= refreshMs) update(now);
    // Only an on-demand frame can be the last one. No polling while idle.
    if (!pending && timer === null) timer = setTimeout(checkIdle, refreshMs);
  }

  return { requested, record, pause, dispose: reset };
}
