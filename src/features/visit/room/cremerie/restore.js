import { crateClearance } from '../../carrot/arrangement.js';
import { overlapsFootprint } from '../../floorGeometry.js';
import { nearbyPose } from '../../sceneCopies.js';

// Revision 1 stored both cabinet sizes. Keep the original gap to the front
// when possible, then try small sideways steps before a wider search.
function freePose(saved, advance, spec, fits) {
  const forward = { ...saved, z: saved.z + advance };
  if (fits(forward)) return forward;
  // Exact contact after a rotation can round a fraction inside the glass.
  // Try a sub-micron gap before moving the object along the aisle.
  const clear = { ...forward, z: forward.z + 1e-7 };
  if (fits(clear)) return clear;
  for (let step = 1; step <= 8; step++) {
    for (const sign of [-1, 1]) {
      const side = { ...clear, x: saved.x + sign * step * .05 };
      if (fits(side)) return side;
    }
  }
  return nearbyPose(saved, spec, pose => pose.z >= saved.z && fits(pose));
}

export function restoreDairyLayout(layout, editor, floorCrates) {
  const cabinet = editor.entries.get('cremerie');
  if (!cabinet) return layout;
  const [front] = editor.volumes(cabinet, cabinet.initial);
  const advance = front.z + front.d / 2 - 1; // Previous front edge at z = 1 m.
  const occupied = [], crates = [], displaced = [];
  const touches = box => (box.base ?? 0) < cabinet.height && overlapsFootprint(box, front);

  // Reserve every unaffected position first, including copies and overhangs.
  for (const spec of editor.entries.values()) {
    if (spec.floorCover) continue;
    const boxes = editor.volumes(spec, editor.location(spec.id));
    if (!spec.fixed && Object.hasOwn(layout.fixtures, spec.id) && boxes.some(touches)) {
      displaced.push({ field: 'fixtures', spec });
    } else occupied.push(...boxes);
  }
  for (const box of floorCrates) {
    const saved = layout.crates[box.id];
    if (saved && saved.slot === undefined && touches(box)) displaced.push({ field: 'crates', spec: box });
    else crates.push(box);
  }
  if (!displaced.length) return layout;

  const next = { ...layout };
  for (const { field, spec } of displaced) {
    const saved = layout[field][spec.id];
    const onFloor = field === 'crates';
    const obstacles = occupied.concat(crates);
    const fits = pose => {
      if (!editor.fitsAmong(spec, pose, obstacles)) return false;
      if (!onFloor) return true;
      // Either crate can be the copy checked last when the record is reloaded.
      const box = { ...spec, ...pose };
      const padded = crateClearance(box);
      return !crates.some(other => overlapsFootprint(padded, other) || overlapsFootprint(box, crateClearance(other)));
    };
    const target = freePose(saved, advance, spec, fits);
    if (!target) return null;
    if (next[field] === layout[field]) next[field] = { ...layout[field] };
    next[field][spec.id] = target;
    if (onFloor) crates.push({ ...spec, ...target });
    else occupied.push(...editor.volumes(spec, target));
  }
  return next;
}
