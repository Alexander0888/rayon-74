import { Vector2 } from 'three';

// One recognizer for the shelf and the inspector. Capture loss, a second
// pointer on *any* surface and crossing the drag threshold revoke a tap.
export function inspectionGestures(canvas, { session, pick, rotateShelf, panning, signal }) {
  const pointers = new Map();
  let candidate = null;
  const ndc = (x, y) => {
    const b = canvas.getBoundingClientRect();
    return new Vector2((2 * (x - b.left)) / b.width - 1, 1 - (2 * (y - b.top)) / b.height);
  };
  const delta = () => {
    const [a, b] = pointers.values();
    return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, d: Math.max(6, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  function target(p) {
    if (!session.active) return pick(p);
    if (session.tapTarget) return session.tapTarget(p);
    if (session.state.phase === 'closed' && session.active.studio.hit(p)) return session.active.target.id;
  }
  const cancel = () => {
    candidate = null;
    pointers.clear();
  };
  function down(e) {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    const pt = { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', secondary: e.button === 2 };
    const valid = pointers.size === 0 && !pt.secondary && e.isPrimary !== false;
    pointers.set(e.pointerId, pt);
    candidate = valid
      ? { x: pt.x, y: pt.y, id: target(ndc(pt.x, pt.y)), unit: session.active, limit: pt.mouse ? 5 : 10 }
      : null;
    canvas.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p) {
      if (e.pointerType === 'mouse')
        canvas.style.cursor = session.active
          ? session.active.driver.canTurn
            ? panning()
              ? 'move'
              : 'grab'
            : 'default'
          : pick(ndc(e.clientX, e.clientY))
            ? 'pointer'
            : 'grab';
      return;
    }
    if (pointers.size === 2) {
      const prev = delta();
      p.x = e.clientX;
      p.y = e.clientY;
      const curr = delta(),
        centre = ndc(prev.x, prev.y);
      if (session.active)
        session.gesture(
          'pan',
          (2 * (curr.x - prev.x)) / canvas.clientWidth,
          (-2 * (curr.y - prev.y)) / canvas.clientHeight,
          curr.d / prev.d,
          centre.x,
          centre.y,
        );
      return;
    }
    if (pointers.size > 2) return;
    if (candidate && Math.hypot(e.clientX - candidate.x, e.clientY - candidate.y) <= candidate.limit) return;
    candidate = null;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    const speed = 4 / Math.min(canvas.clientWidth, canvas.clientHeight);
    if (!session.active) rotateShelf(-dx * speed, dy * speed);
    else if (p.secondary || panning() || e.shiftKey)
      session.gesture('pan', (2 * dx) / canvas.clientWidth, (-2 * dy) / canvas.clientHeight);
    else session.gesture('turn', dx * speed, dy * speed);
  }
  function up(e) {
    if (!pointers.has(e.pointerId)) return;
    const tap = candidate;
    pointers.delete(e.pointerId);
    candidate = null;
    if (
      !tap?.id ||
      tap.unit !== session.active ||
      e.type !== 'pointerup' ||
      !canvas.hasPointerCapture(e.pointerId) ||
      Math.hypot(tap.x - e.clientX, tap.y - e.clientY) > tap.limit
    )
      return;
    if (tap.id !== target(ndc(e.clientX, e.clientY))) return;
    if (tap.unit) session.command(session.tapTarget ? 'tap' : 'action', tap.id);
    else session.choose(tap.id);
  }
  function wheel(e) {
    if (!session.active) return;
    e.preventDefault();
    candidate = null;
    const pt = ndc(e.clientX, e.clientY);
    const factor = Math.exp(-Math.max(-0.346, Math.min(0.346, e.deltaY * (e.deltaMode === 1 ? 0.072 : 0.0026))));
    session.gesture('pan', 0, 0, factor, pt.x, pt.y);
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (pointers.size && !pointers.has(e.pointerId)) candidate = null;
    },
    { capture: true, signal },
  );
  for (const [event, handler] of Object.entries({
    pointerdown: down,
    pointermove: move,
    pointerup: up,
    lostpointercapture: up,
    pointercancel: up,
    contextmenu: (e) => e.preventDefault(),
  }))
    canvas.addEventListener(event, handler, { signal });
  canvas.addEventListener('wheel', wheel, { signal, passive: false });
  window.addEventListener('blur', cancel, { signal });
  document.addEventListener('visibilitychange', cancel, { signal });
  return { cancel };
}
