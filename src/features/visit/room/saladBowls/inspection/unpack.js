import { MathUtils, Vector3 } from 'three';
import { peelRibbon } from './band.js';
import { releaseLid } from './lid.js';

const { smoothstep: s, clamp } = MathUtils;
export const times = Object.freeze({
  paperEnd: 2.24,
  skirt: 2.28,
  click: 2.493,
  lift: 2.904,
  clear: 3.916,
  still: 4.12,
  end: 5.0,
});

// Same absolute trajectory in either direction. The velocity changes at
// the rim, foot and embossing; the paper's arc length never changes.
export function unravel(time) {
  const f = clamp(time / times.paperEnd, 0, 1);
  const peel = f - Math.sin(f * Math.PI * 2) * 0.049;
  return {
    peel,
    depart: s(time, times.paperEnd, 2.81),
    wave: clamp((time - times.skirt) / (times.lift - times.skirt), 0, 1),
    drift: clamp((time - times.lift) / (times.clear - times.lift), 0, 1),
    closeup: s(time, 3.49, times.still),
  };
}

export function unpacking(detail) {
  const paper = peelRibbon(detail.pack),
    cover = releaseLid(detail.pack);
  let previous,
    last,
    heading = 0;
  const exit = new Vector3();
  const eye = new Vector3();
  // Hold each free trajectory in bowl space once it starts. A pause
  // and a subsequent orbit must never drag an airborne prop with them.
  function seek(time, { yaw = 0, elevation = 0.885 } = {}) {
    const next = unravel(time);
    if (time !== previous) {
      if (!last || last.drift === 0 || last.drift === 1) heading = yaw;
      if (!last || last.depart === 0 || last.depart === 1) {
        eye.setFromSphericalCoords(1, Math.PI / 2 - elevation, yaw);
        // Continue outwards on the same side of the label. Resolve the
        // final travel across the frame even for a very wide viewport.
        exit
          .set(detail.pack.sign * 0.462, 0, -0.18)
          .projectOnPlane(eye)
          .normalize();
      }
      paper.pose(next.peel, next.depart, exit);
      cover.pose(next.wave, next.drift, heading);
      last = next;
      detail.materials.cover.value = 1 - s(time, times.skirt, 3.27);
      previous = time;
    }
    return next;
  }
  seek(0);
  return { paper, cover, seek };
}
