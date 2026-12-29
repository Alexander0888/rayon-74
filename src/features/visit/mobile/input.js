const dragThreshold = 6;
const tapDuration = 480;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function movementStickAt(root, event) {
  const container = root.getBoundingClientRect();
  const split = container.left + container.width / 2;
  if (event.clientX >= split) return null;
  const pad = root.querySelector('[data-stick="move"]');
  const bounds = pad.getBoundingClientRect();
  const radius = bounds.width / 2;
  const x = bounds.x + radius, y = bounds.y + radius;
  const dx = event.clientX - x, dy = event.clientY - y;
  const distance = Math.hypot(dx, dy);
  if (!radius || distance > radius * 1.62) return null;
  const near = distance > radius;
  // Only the visual base is clamped near an edge. The gesture still starts
  // at the point of contact, so the first movement cannot reverse direction.
  const offsetX = clamp(dx, container.left + radius - x, split - radius - x);
  const offsetY = clamp(dy, container.top + radius - y, container.bottom - radius - y);
  return { pad, radius, x, y, near, offsetX, offsetY };
}

function center(pad) {
  pad.removeAttribute('data-active');
  pad.removeAttribute('style');
}

function draw(stick, x, y) {
  const { pad, radius, near, offsetX, offsetY } = stick;
  const length = Math.hypot(x, y);
  const distance = radius * .59 / Math.max(1, length);
  pad.dataset.active = length > .08 ? 'moving' : 'rest';
  if (near) pad.style.setProperty('--origin', 'translate(' + offsetX + 'px,' + offsetY + 'px)');
  pad.style.setProperty('--thumb', 'translate(' + x * distance + 'px,' + y * distance + 'px)');
  pad.style.setProperty('--heading', Math.atan2(y, x) + 'rad');
}

// The stage sees both thumbs before OrbitControls or the old single-gesture
// picking path. A pad has no transparent hit target blocking the goods below.
export function bindTouchControls(root, canvas, viewer, onJoystickGesture) {
  const stage = root.parentElement;
  const controls = viewer.mobile;
  const pointers = new Map();
  let usedStick = false;
  const listeners = new AbortController();
  function listen(node, event, action) {
    node.addEventListener(event, action, { signal: listeners.signal, capture: true });
  }
  function occupied(axis) {
    for (const p of pointers.values()) if (p.axis === axis) return true;
    return false;
  }
  function update(p, e) {
    if (p.stick) {
      const stick = p.stick;
      const x = (e.clientX - (stick.near ? p.startX : stick.x)) / stick.radius;
      const y = (e.clientY - (stick.near ? p.startY : stick.y)) / stick.radius;
      draw(stick, x, y);
      controls.input(p.axis, x, y);
    } else if (p.axis === 'look') {
      controls.swipe(e.clientX - p.x, e.clientY - p.y);
      p.x = e.clientX;
      p.y = e.clientY;
    }
  }
  function own(p, axis, e) {
    if (occupied(axis)) { p.ignore = true; return; }
    p.axis = axis;
    p.target = null;
    if (p.height) {
      p.height.dataset.held = 'true';
      controls.input(axis, true);
    } else update(p, e);
  }
  function down(e) {
    if (!controls.active || e.button !== 0) return;
    const height = e.target.closest('[data-lift]');
    if (e.target !== canvas && !height) return;
    e.preventDefault();
    e.stopPropagation();
    const stick = height ? null : movementStickAt(root, e);
    const p = { element: height ?? canvas, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY,
      time: e.timeStamp, stick, height };
    p.element.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, p);
    if (height) own(p, height.dataset.lift, e);
    else if (stick && !stick.near) own(p, 'move', e);
    else if (pointers.size === 1 && e.isPrimary) p.target = viewer.touchTarget(e);
  }
  function moved(p, e) {
    return Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > dragThreshold;
  }
  function move(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.stopPropagation();
    if (p.ignore || p.height) return;
    if (p.axis) update(p, e);
    else if (moved(p, e)) {
      p.target = null;
      own(p, p.stick ? 'move' : 'look', e);
    }
  }
  function release(p, id) {
    pointers.delete(id);
    if (p.axis && p.stick) center(p.stick.pad);
    if (p.axis && p.height) delete p.height.dataset.held;
    if (p.element.hasPointerCapture(id)) p.element.releasePointerCapture(id);
  }
  function end(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    e.stopPropagation();
    const cancel = e.type !== 'pointerup' || !p.element.hasPointerCapture(e.pointerId);
    release(p, e.pointerId);
    if (p.axis) {
      if (p.stick || p.height) controls.input(p.axis, 0, 0, cancel);
      if (p.stick && !cancel && e.isTrusted) usedStick = true;
    } else if (!cancel && !p.ignore && p.target && !moved(p, e) && e.timeStamp - p.time < tapDuration &&
      p.target === viewer.touchTarget(e)) viewer.activateTarget(p.target);
    // A touch provides user activation at pointerup. Wait for the last
    // thumb so a fullscreen resize doesn't interrupt an ongoing gesture.
    if (!pointers.size && usedStick) {
      usedStick = false;
      if (!cancel && e.isTrusted) onJoystickGesture();
    }
  }
  function reset() {
    usedStick = false;
    pointers.forEach(release);
  }
  listen(document, 'pointerdown', () => {
    for (const p of pointers.values()) p.target = null;
  });
  // These are hold controls. Suppress the browser's long-press gesture on
  // them alone, while pointer capture continues to handle lift and release.
  const lift = root.querySelector('.touch-lift');
  if (lift) {
    const suppress = event => { if (event.cancelable) event.preventDefault(); };
    lift.addEventListener('touchstart', suppress, { signal: listeners.signal, passive: false });
    listen(lift, 'contextmenu', suppress);
    listen(lift, 'dragstart', suppress);
  }
  listen(stage, 'pointerdown', down);
  listen(stage, 'pointermove', move);
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(stage, event, end);
  controls.setReset(reset);
  return () => {
    listeners.abort();
    controls.setReset(null);
    reset();
  };
}
