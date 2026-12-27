import { MathUtils } from 'three';
import { gapAtStroke, spokeAngle } from './score.js';

// The axial slide still belongs to the score. Only the rotary degree
// of freedom can change hands. No extra matrix is applied to the batch.
export function wheelDrive() {
  const driven = new Map();
  let handle = null;

  function engage(id, sign, stroke, tracks) {
    if (handle?.id === id && handle.sign === sign) return;
    const gap = gapAtStroke(stroke);
    // Keep every other wheel at its visible angle on handoff. Its
    // previous angular offset returns smoothly with the assembly.
    disengage(stroke,tracks);
    const track = tracks.get(id);
    const current = track.angle ?? 0;
    const phase = current*sign/spokeAngle;
    // Always choose the nearest equivalent spoke, including a pickup
    // in the first few milliseconds of free spin after lift-off.
    const home = Math.round(phase-gap);
    const index = current - sign*(gap+home)*spokeAngle;
    const span = Math.min(1.5,gap);
    // At a very short takeover a full ease can make the hub oscillate.
    // Bound its peak slope (15/8) by mixing in a linear take-up.
    const loss = -sign*index/spokeAngle;
    const blend = loss > 0 ? MathUtils.clamp((span/loss-1)*8/7,0,1) : 1;
    handle = {
      id, sign, gap, current,
      // Fourteen interchangeable spokes. A wheel picked up part way
      // through a different drive may be out of phase at the lock.
      index, span, blend,
    };
    driven.delete(id);
  }

  function disengage(stroke,tracks) {
    if (!handle) return;
    const track = tracks.get(handle.id);
    driven.set(handle.id, {
      gap: gapAtStroke(stroke),
      offset: (track.angle ?? 0) - (track.natural ?? 0),
    });
    handle = null;
  }

  function resolve(track, natural, stroke) {
    track.natural = natural;
    const gap = gapAtStroke(stroke);
    if (handle?.id === track.id) {
      const hand = handle.sign*(gap-handle.gap)*spokeAngle;
      // The last fraction of a return takes up any pre-existing phase
      // mismatch. A stroke begun at rest is exactly one-to-one throughout.
      const x = handle.span ? Math.min(1,gap/handle.span) : 1;
      const lock = 1-MathUtils.lerp(x,MathUtils.smootherstep(x,0,1),handle.blend);
      track.angle = handle.current + hand - handle.index*lock;
    } else {
      const tail = driven.get(track.id);
      track.angle = natural + (tail?.gap ? tail.offset*MathUtils.smootherstep(gap,0,tail.gap) : 0);
    }
    return track.angle;
  }
  return {
    engage, disengage, resolve,
    drives: id => id===handle?.id || driven.has(id),
    clear() { driven.clear(); handle = null; },
  };
}
