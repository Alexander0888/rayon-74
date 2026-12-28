// Folder 11, 16:02:48. Measurements relative to the existing 1.50 m opening.
// The walkable space behind it is temporary until the survey of folder 13.
export const gate = { height: 2.16, z: -0.115, end: -3.6, liftMs: 2000 };
export const button = { x: 0.099, y: 1.15, z: 0.105 };

export function entranceViews(view, width, face) {
  const middle = -width / 2;
  const approach = { x: 0.364, z: 0.97, yaw: 0.34, pitch: -0.81 };
  // When a display blocks the threshold, start in the aisle instead of the narrow recess.
  const aisle = ['door', 'cremerieReserve'];
  return {
    door: { ...view(middle, 2.42, 1.53, middle, 0, 1.42, 70), frameWidth: 2.16, walkFallback: ['cremerieReserve'] },
    boutonReserve: { ...view(0.305, 0.355, 1.268, button.x, 0.062, button.y, 32),
      frameWidth: 0.202, start: approach, walkFallback: aisle },
    fromDoor: { ...view(-0.766, 0.641, 1.884, -1.27, face + 0.24, 0.889, 74), walkFallback: aisle },
    reserveEtJus: { ...view(-1.26, 1.03, 1.55, 0.36, 0.79, 1.31, 79), frameWidth: 2.06, walkFallback: aisle },
  };
}

// Only a real step into the control from the shop side can start a cycle.
// A placement check (switching cameras, loading a layout) never calls bump.
export function gateMotion(setLift, setPress) {
  let started;
  let open = false;
  return {
    isOpen: () => open,
    park() {
      setPress(0);
      setLift(0);
      return () => setLift(open ? gate.height : 0);
    },
    bump(from, x, z, time) {
      if (started != null || from.z <= 0 || z >= from.z) return;
      if (Math.abs(x - button.x) > 0.17 || z > button.z + 0.135) return;
      started = time;
    },
    update(time) {
      if (started == null || open) return false;
      const elapsed = Math.max(0, time - started);
      const t = Math.min(1, elapsed / gate.liftMs);
      setPress(elapsed < 360 ? Math.sin(Math.PI * elapsed / 360) : 0);
      setLift(gate.height * t * t * (3 - 2 * t));
      open = t === 1;
      return !open;
    },
  };
}
