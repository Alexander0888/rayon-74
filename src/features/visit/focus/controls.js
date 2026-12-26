import * as THREE from 'three';

const { clamp, damp } = THREE.MathUtils;
const field = 'input, select, textarea, [contenteditable]';

export function inspectionControls(canvas, angle, { signal, ready, close, redraw, motion, pick, tap, hover }) {
  const pointers = new Map();
  const euler = new THREE.Euler(...angle);
  const orientation = new THREE.Quaternion().setFromEuler(euler);
  const home = orientation.clone();
  let zoom = 1, goal = 1, vx = 0, vy = 0, resetting = false;
  let candidate = null, alignment = null;

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(2 * (event.clientX - rect.left) / rect.width - 1,
      1 - 2 * (event.clientY - rect.top) / rect.height);
  }

  function align(seconds) {
    cancel();
    if (motion.matches) return reset(true);
    resetting = false;
    alignment = { start: orientation.clone(), zoom, seconds, time: 0 };
    goal = 1;
  }

  function rotate(dx, dy) {
    alignment = null;
    candidate = null;
    resetting = false;
    euler.y += dx;
    euler.x = clamp(euler.x + dy, -Math.PI / 2, Math.PI / 2);
    orientation.setFromEuler(euler);
  }
  function magnify(factor) {
    if (!ready()) return;
    alignment = candidate = null;
    goal = clamp(goal * factor, .62, 1.46);
    redraw();
  }
  function pinch() {
    const [a, b] = pointers.values();
    return Math.max(5, Math.hypot(a.x - b.x, a.y - b.y));
  }
  function down(event) {
    candidate = null;
    if (!ready() || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    for (const prev of pointers.values()) prev.touch = false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp,
      touch: event.pointerType === 'touch' && !pointers.size && event.isPrimary });
    if (pointers.size === 1 && event.isPrimary && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const p = point(event);
      const id = pick?.(p);
      if (id != null) candidate = { id, x: event.clientX, y: event.clientY, time: event.timeStamp };
      if (event.pointerType === 'touch') hover?.(p);
    } else hover?.(null);
    vx = vy = 0;
  }
  function move(event) {
    const prev = pointers.get(event.pointerId);
    if (!pointers.size && !event.buttons && event.pointerType === 'mouse' && ready()) {
      hover?.(point(event));
    }
    if (!prev || !ready()) return;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    if (candidate && Math.hypot(x - candidate.x, y - candidate.y) <= 5) return;
    if (prev.touch && Math.hypot(x - prev.x, y - prev.y) <= 5) return;
    candidate = null;
    hover?.(null);
    const distance = pointers.size === 2 ? pinch() : 0;
    pointers.set(event.pointerId, { x, y, time });
    if (distance) return magnify(pinch() / distance);
    if (pointers.size !== 1) return;
    const k = 4.1 / Math.max(220, Math.min(canvas.clientWidth, canvas.clientHeight));
    const dx = (x - prev.x) * k, dy = (y - prev.y) * k;
    rotate(dx, dy);
    const speed = 1000 / Math.max(12, time - prev.time);
    vx = clamp(dx * speed, -1.45, 1.45);
    vy = clamp(dy * speed, -1.45, 1.45);
    redraw();
  }
  function up(event) {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    pointers.delete(event.pointerId);
    const start = candidate;
    candidate = null;
    if (ready() && start && event.type === 'pointerup' && canvas.hasPointerCapture(event.pointerId) &&
      event.timeStamp - start.time < 480 &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5 &&
      document.elementFromPoint(event.clientX, event.clientY) === canvas && pick?.(point(event), start.id) === start.id) {
      tap(start.id);
    } else if (p.touch && event.type === 'pointerup' && !pointers.size) {
      hover?.(point(event), true);
    } else hover?.(null);
    if (event.type !== 'pointerup' || event.timeStamp - p.time > 72) vx = vy = 0;
    redraw();
  }
  function cancel() {
    candidate = null;
    hover?.(null);
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    vx = vy = 0;
  }
  function anotherPointer(event) {
    // A second finger can land on a toolbar instead of the canvas.
    if (!pointers.size || event.target === canvas) return;
    candidate = null;
    for (const pointer of pointers.values()) pointer.touch = false;
    hover?.(null);
  }
  function wheel(event) {
    event.preventDefault();
    const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
    magnify(Math.exp(-dy * (event.ctrlKey ? .011 : .00165)));
  }
  function key(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !ready() || event.target.closest?.(field)) return;
    // Mobile WebKit may focus <main> when a toolbar button is tapped.
    if (event.target !== canvas && event.target !== canvas.closest('main') && !event.target.closest?.('.focus-tools')) return;
    switch (event.key) {
      case 'ArrowLeft': rotate(-.12, 0); break;
      case 'ArrowRight': rotate(.12, 0); break;
      case 'ArrowUp': rotate(0, -.12); break;
      case 'ArrowDown': rotate(0, .12); break;
      case '+': case '=': magnify(1.12); break;
      case '-': magnify(1 / 1.12); break;
      case '0': reset(); break;
      default: return;
    }
    event.preventDefault();
    redraw();
  }
  function reset(immediate = false) {
    cancel();
    alignment = null;
    resetting = !immediate && !motion.matches;
    if (!resetting) {
      euler.set(...angle);
      orientation.copy(home);
      zoom = 1;
    }
    goal = 1;
    redraw();
  }
  function update(dt, paused) {
    if (alignment) {
      if (paused) return false;
      alignment.time += dt;
      const t = motion.matches ? 1 : THREE.MathUtils.smootherstep(alignment.time, 0, alignment.seconds);
      orientation.slerpQuaternions(alignment.start, home, t);
      zoom = THREE.MathUtils.lerp(alignment.zoom, 1, t);
      if (t === 1) { alignment = null; euler.set(...angle); }
      else euler.setFromQuaternion(orientation);
      return true;
    }
    if (resetting) {
      orientation.slerp(home, 1 - Math.exp(-13 * dt));
      if (motion.matches || orientation.angleTo(home) < .002) {
        orientation.copy(home);
        euler.set(...angle);
        resetting = false;
      } else euler.setFromQuaternion(orientation);
    }
    if (motion.matches) { vx = vy = 0; zoom = goal; }
    if (!pointers.size && (vx || vy)) {
      const drag = Math.exp(-12 * dt);
      rotate(vx * (1 - drag) / 12, vy * (1 - drag) / 12);
      vx *= drag;
      vy *= drag;
      if (Math.abs(vx) + Math.abs(vy) < .01) vx = vy = 0;
    }
    zoom = damp(zoom, goal, 18, dt);
    if (Math.abs(goal - zoom) < .001) zoom = goal;
    return resetting || zoom !== goal || (!pointers.size && Boolean(vx || vy));
  }
  canvas.addEventListener('pointerdown', down, { signal });
  canvas.addEventListener('pointermove', move, { signal });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hover?.(null); }, { signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, up, { signal });
  canvas.addEventListener('wheel', wheel, { signal, passive: false });
  document.addEventListener('pointerdown', anotherPointer, { signal, capture: true });
  document.addEventListener('keydown', key, { signal, capture: true });
  window.addEventListener('blur', cancel, { signal });
  signal.addEventListener('abort', cancel, { once: true });
  return { update, orientation, get zoom() { return zoom; }, magnify, reset, align, cancel };
}
