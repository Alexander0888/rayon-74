import * as THREE from 'three';

const { clamp, damp } = THREE.MathUtils;
const field = 'input, select, textarea, [contenteditable]';

export function inspectionControls(canvas, angle, { signal, ready, close, redraw, motion }) {
  const pointers = new Map();
  const euler = new THREE.Euler(...angle);
  const orientation = new THREE.Quaternion().setFromEuler(euler);
  const home = orientation.clone();
  let zoom = 1, goal = 1, vx = 0, vy = 0, resetting = false;

  function rotate(dx, dy) {
    resetting = false;
    euler.y += dx;
    euler.x = clamp(euler.x + dy, -Math.PI / 2, Math.PI / 2);
    orientation.setFromEuler(euler);
  }
  function magnify(factor) {
    if (!ready()) return;
    goal = clamp(goal * factor, .62, 1.46);
    redraw();
  }
  function pinch() {
    const [a, b] = pointers.values();
    return Math.max(5, Math.hypot(a.x - b.x, a.y - b.y));
  }
  function down(event) {
    if (!ready() || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp });
    vx = vy = 0;
  }
  function move(event) {
    const prev = pointers.get(event.pointerId);
    if (!prev || !ready()) return;
    const { clientX: x, clientY: y, timeStamp: time } = event;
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
    if (event.type !== 'pointerup' || event.timeStamp - p.time > 72) vx = vy = 0;
    redraw();
  }
  function cancel() {
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    vx = vy = 0;
  }
  function wheel(event) {
    event.preventDefault();
    const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
    magnify(Math.exp(-dy * (event.ctrlKey ? .011 : .00165)));
  }
  function key(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !ready() || event.target.closest?.(field)) return;
    if (event.target !== canvas && !event.target.closest?.('.focus-tools')) return;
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
    resetting = !immediate && !motion.matches;
    if (!resetting) {
      euler.set(...angle);
      orientation.copy(home);
      zoom = 1;
    }
    goal = 1;
    redraw();
  }
  function update(dt) {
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
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, up, { signal });
  canvas.addEventListener('wheel', wheel, { signal, passive: false });
  document.addEventListener('keydown', key, { signal, capture: true });
  window.addEventListener('blur', cancel, { signal });
  signal.addEventListener('abort', cancel, { once: true });
  return { update, orientation, get zoom() { return zoom; }, magnify, reset, cancel };
}
