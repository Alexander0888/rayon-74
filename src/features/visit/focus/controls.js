import * as THREE from 'three';

const { clamp, damp } = THREE.MathUtils;
const field = 'input, select, textarea, [contenteditable]';

// For Rx(pitch) Ry(yaw), the first row keeps the azimuth even when
// looking straight down the vertical axis. The eye alone cannot.
export function turntableAngles({ x,y,z,w }) {
  const pitch = Math.atan2(2*(w*x+y*z),1-2*(x*x+z*z));
  const yaw = Math.atan2(2*(w*y+x*z),1-2*(y*y+z*z));
  return [clamp(pitch,-Math.PI/2,Math.PI/2),yaw];
}

export function inspectionControls(canvas, angle, { signal, ready, close, redraw, motion, pick, tap, hover, shortcut, rim, maxZoom = 1.46, active = () => true, turntable = false, interruptShot, frameCentre, orbitRoll }) {
  const pointers = new Map();
  const macro = maxZoom > 2;
  const pan = new THREE.Vector2(), goalPan = new THREE.Vector2();
  const euler = new THREE.Euler(...angle);
  const orientation = new THREE.Quaternion().setFromEuler(euler);
  const home = orientation.clone();
  let zoom = 1, goal = 1, vx = 0, vy = 0, resetting = false;
  let candidate = null, alignment = null, revision = 0, dial = null;

  function releaseDial() {
    if (!dial) return;
    const active = dial.mode === 'turn';
    dial = null;
    if (active) rim.end();
    rim.unfreeze();
  }
  function halt() {
    goal = zoom;
    goalPan.copy(pan);
    vx = vy = 0;
  }
  function takeControl() {
    // Unlike beginShot(), this must not cancel the captured pointer.
    revision++;
    alignment = candidate = null;
    resetting = false;
    halt();
  }
  function feedDial(event) {
    const current = dial;
    const pending = current.mode === 'pending';
    const mode = current.move(current.plane.pixel(point(event)));
    if (mode === 'orbit') {
      releaseDial();
      return false;
    }
    if (mode === 'turn') {
      if (pending) rim.begin(current,event.timeStamp);
      rim.seek(current.gap,event.timeStamp);
    }
    return true;
  }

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

  function precision() {
    return macro ? Math.max(1, zoom ** .88) : 1;
  }

  function rotate(dx, dy) {
    revision++;
    alignment = null;
    candidate = null;
    resetting = false;
    const roll = orbitRoll?.();
    if (roll!=null) {
      // During a rolled portrait, a drag still follows screen axes.
      const c = Math.cos(roll), s = Math.sin(roll);
      const axis = new THREE.Vector3(dy*c + dx*s,dx*c - dy*s,0);
      const arc = axis.length();
      orientation.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.normalize(),arc)).normalize();
      recoverAngles();
      return;
    }
    euler.y += dx;
    euler.x = clamp(euler.x + dy, -Math.PI / 2, Math.PI / 2);
    orientation.setFromEuler(euler);
  }
  // Keep the detail under the cursor or the pinch midpoint stationary.
  // Offsets are in normalized screen space, independent of device DPR.
  function translate(dx, dy) {
    if (!macro || goal <= 1) return;
    revision++;
    goalPan.x += 2 * dx / canvas.clientWidth;
    goalPan.y -= 2 * dy / canvas.clientHeight;
    goalPan.clampScalar(1 - goal, goal - 1);
    redraw();
  }
  function magnify(factor, centre) {
    if (!ready()) return;
    if (dial) cancel();
    revision++;
    alignment = candidate = null;
    const next = clamp(goal * factor, .62, maxZoom);
    if (macro) {
      const ratio = next / goal;
      goalPan.multiplyScalar(ratio);
      if (centre) goalPan.addScaledVector(frameCentre ? centre.sub(frameCentre()) : centre, 1 - ratio);
      if (next <= 1) goalPan.set(0, 0);
      else goalPan.clampScalar(1 - next, next - 1);
    }
    goal = next;
    redraw();
  }
  // A macro rim inspection may follow the wheel as its axle comes out.
  // Set both offsets so releasing the pointer cannot reintroduce drift.
  function follow(offset) {
    pan.copy(offset);
    goalPan.copy(offset);
  }
  function pinch() {
    const [a, b] = pointers.values();
    return Math.max(5, Math.hypot(a.x - b.x, a.y - b.y));
  }
  function down(event) {
    candidate = null;
    const panning = macro && (event.button === 2 || event.shiftKey);
    if (!ready() || (event.button !== 0 && !panning)) return;
    if (interruptShot && !pointers.size) takeControl();
    if (pointers.size) releaseDial();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    for (const prev of pointers.values()) prev.touch = false;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, time: event.timeStamp,
      panning, touch: event.pointerType === 'touch' && !pointers.size && event.isPrimary });
    if (pointers.size === 1 && event.isPrimary && !panning && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const p = point(event);
      const id = pick?.(p, { pointerType: event.pointerType });
      if (id?.plane && rim) {
        dial = id;
        rim.freeze();
      } else if (id != null) candidate = { id, x: event.clientX, y: event.clientY, time: event.timeStamp };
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
    if (dial) {
      if (feedDial(event)) {
        if (dial.mode === 'turn') pointers.set(event.pointerId,{ x,y,time });
        return;
      }
      prev.touch = false;
    }
    if (candidate && Math.hypot(x - candidate.x, y - candidate.y) <= 5) return;
    if (prev.touch && Math.hypot(x - prev.x, y - prev.y) <= 5) return;
    candidate = null;
    hover?.(null);
    const distance = pointers.size === 2 ? pinch() : 0;
    pointers.set(event.pointerId, { x, y, time, panning: prev.panning });
    if (distance) {
      const [a, b] = pointers.values();
      const ox = frameCentre ? x - prev.x : 0, oy = frameCentre ? y - prev.y : 0;
      magnify(pinch() / distance, point({ clientX: (a.x+b.x-ox)/2, clientY: (a.y+b.y-oy)/2 }));
      return translate((x - prev.x)/2, (y - prev.y)/2);
    }
    if (prev.panning) return translate(x - prev.x, y - prev.y);
    if (pointers.size !== 1) return;
    const k = 4.1 / Math.max(220, Math.min(canvas.clientWidth, canvas.clientHeight)) / precision();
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
    if (dial) {
      if (event.type === 'pointerup' && dial.mode==='turn') feedDial(event);
      pointers.delete(event.pointerId);
      releaseDial();
      vx = vy = 0;
      return;
    }
    pointers.delete(event.pointerId);
    const start = candidate;
    candidate = null;
    if (ready() && start && event.type === 'pointerup' && canvas.hasPointerCapture(event.pointerId) &&
      event.timeStamp - start.time < 480 &&
      Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 5 &&
      document.elementFromPoint(event.clientX, event.clientY) === canvas &&
      pick?.(point(event), { pointerType: event.pointerType, pressed: start.id }) === start.id) {
      tap(start.id);
    } else if (p.touch && event.type === 'pointerup' && !pointers.size) {
      hover?.(point(event), true);
    } else hover?.(null);
    if (event.type !== 'pointerup' || event.timeStamp - p.time > 72) vx = vy = 0;
    redraw();
  }
  function cancel() {
    releaseDial();
    candidate = null;
    hover?.(null);
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    vx = vy = 0;
  }
  function anotherPointer(event) {
    // A second finger can land on a toolbar instead of the canvas.
    if (!pointers.size || event.target === canvas) return;
    if (dial) { cancel(); return; }
    candidate = null;
    for (const pointer of pointers.values()) pointer.touch = false;
    hover?.(null);
  }
  function wheel(event) {
    if (!active()) return;
    event.preventDefault();
    const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
    magnify(Math.exp(-dy * (event.ctrlKey ? .011 : macro ? .00245 : .00165)), point(event));
  }
  function key(event) {
    if (!active()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close();
      return;
    }
    if (!ready() || event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.(field)) {
      return;
    }
    // Mobile WebKit may focus <main> when a toolbar button is tapped.
    if (event.target !== canvas && event.target !== canvas.closest('main') && !event.target.closest?.('.focus-tools')) return;
    if (dial) {
      if (event.key === '0') reset();
      return;
    }
    if (shortcut && !pointers.size && event.target === canvas &&
      (event.key === 'Enter' || event.key === ' ' || /^[1-4]$/.test(event.key))) {
      event.preventDefault();
      if (!event.repeat) shortcut(event.key);
      return;
    }
    const step = .12 / precision();
    switch (event.key) {
      case 'ArrowLeft': rotate(-step, 0); break;
      case 'ArrowRight': rotate(step, 0); break;
      case 'ArrowUp': rotate(0, -step); break;
      case 'ArrowDown': rotate(0, step); break;
      case '+': case '=': magnify(macro ? 1.35 : 1.12); break;
      case '-': magnify(1 / (macro ? 1.35 : 1.12)); break;
      case '0': reset(); break;
      default: return;
    }
    event.preventDefault();
    redraw();
  }
  function setHome(next) {
    angle = next;
    home.setFromEuler(new THREE.Euler(...next));
  }
  function recoverAngles() {
    if (!turntable) return euler.setFromQuaternion(orientation);
    // Preserve the azimuth even when viewing the wheel from behind.
    euler.set(...turntableAngles(orientation),0);
  }
  function reset(immediate = false) {
    revision++;
    cancel();
    alignment = null;
    goalPan.set(0, 0);
    resetting = !immediate && !motion.matches;
    if (resetting && macro && zoom > 1.25) {
      alignment = { start: orientation.clone(), zoom, pan: pan.clone(), time: 0, seconds: .68 };
      resetting = false;
    } else if (!resetting) {
      euler.set(...angle);
      orientation.copy(home);
      zoom = 1;
      pan.set(0, 0);
    }
    goal = 1;
    redraw();
  }
  function update(dt, paused, holdInertia = false) {
    if (alignment) {
      if (paused) return false;
      alignment.time += dt;
      const t = motion.matches ? 1 : THREE.MathUtils.smootherstep(alignment.time, 0, alignment.seconds);
      if (alignment.pan) {
        const focus = THREE.MathUtils.smootherstep(t, 0, .89);
        zoom = alignment.zoom ** (1 - focus);
        pan.copy(alignment.pan).multiplyScalar((zoom - 1) / (alignment.zoom - 1));
        orientation.slerpQuaternions(alignment.start, home, THREE.MathUtils.smoothstep(t, .32, 1));
      } else {
        orientation.slerpQuaternions(alignment.start, home, t);
        zoom = THREE.MathUtils.lerp(alignment.zoom, 1, t);
      }
      if (t === 1) { alignment = null; euler.set(...angle); }
      else recoverAngles();
      return true;
    }
    if (resetting) {
      orientation.slerp(home, 1 - Math.exp(-13 * dt));
      if (motion.matches || orientation.angleTo(home) < .002) {
        orientation.copy(home);
        euler.set(...angle);
        resetting = false;
      } else recoverAngles();
    }
    if (motion.matches || holdInertia) { vx = vy = 0; zoom = goal; }
    if (!pointers.size && (vx || vy)) {
      const drag = Math.exp(-12 * dt);
      rotate(vx * (1 - drag) / 12, vy * (1 - drag) / 12);
      vx *= drag;
      vy *= drag;
      if (Math.abs(vx) + Math.abs(vy) < .01) vx = vy = 0;
    }
    zoom = damp(zoom, goal, 18, dt);
    if (Math.abs(goal - zoom) < .001) zoom = goal;
    if (macro) {
      pan.lerp(goalPan, motion.matches || holdInertia ? 1 : 1 - Math.exp(-18 * dt));
      if (pan.distanceToSquared(goalPan) < 1e-8) pan.copy(goalPan);
    }
    return !pan.equals(goalPan) || resetting || zoom !== goal || (!pointers.size && Boolean(vx || vy));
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
  // A scripted shot writes the same variables as the pointer. The first
  // manual change invalidates its ticket; there is no competing camera.
  function beginShot() {
    cancel();
    alignment = null;
    resetting = false;
    goal = zoom;
    goalPan.copy(pan);
    return { revision, start:orientation.clone(), zoom, pan:pan.clone() };
  }
  function compose(shot, q, scale, offset) {
    if (revision !== shot.revision) return false;
    if (!orientation.equals(q)) {
      orientation.copy(q);
      recoverAngles();
    }
    goal = zoom = scale;
    goalPan.copy(offset);
    pan.copy(offset);
    return true;
  }
  return { update, orientation, pan, follow, takeControl, halt, setHome, get busy() { return pointers.size>0; }, beginShot, compose, get revision() { return revision; }, get zoom() { return zoom; }, magnify, reset, align, cancel };
}
