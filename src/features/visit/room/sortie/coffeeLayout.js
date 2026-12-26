import { worldOffset } from '../../floorGeometry.js';
import { nearbyPose } from '../../sceneCopies.js';

// Both generations use December revision 1. Check the actual saved positions
// against the loaded room rather than translating every machine in a file.
export function restoreCoffeeLayout(layout, editor, floorCrates) {
  const machine = editor.entries.get('nespresso');
  if (!machine) return layout;
  const copies = Object.keys(layout.copies).filter(id =>
    layout.copies[id] === machine.id && Object.hasOwn(layout.fixtures, id));
  if (!copies.length && !Object.hasOwn(layout.fixtures, machine.id)) return layout;

  const ids = new Set([machine.id, ...copies]);
  const occupied = editor.footprints(undefined, true).filter(box => !ids.has(box.id)).concat(floorCrates);
  const fits = pose => editor.fitsAmong(machine, pose, occupied);
  const reserve = pose => occupied.push({ ...pose, w: machine.w, d: machine.d });
  const changes = {};

  // The cookware shelf now covers the old anchor. A wide rotation may need
  // another 10 cm towards the aisle even at the new anchor.
  let main = editor.location(machine.id);
  if (!fits(main)) {
    const { initial } = machine;
    const anchor = { ...initial, yaw: main.yaw };
    const nearShelf = Math.hypot(main.x - initial.x, main.z - initial.z) < machine.w;
    const candidates = nearShelf ? [anchor, { ...anchor, x: anchor.x - .10 }] : [];
    main = candidates.find(fits) ?? nearbyPose(main, machine, fits);
    if (!main) return null;
    changes[machine.id] = main;
  }
  reserve(main);

  // Reserve the surviving copies first. Prefer the sides of the machine
  // so a relocated copy does not hide the screen or capsule close-ups.
  const displaced = [];
  for (const id of copies) {
    const pose = editor.location(id);
    if (fits(pose)) reserve(pose);
    else displaced.push(id);
  }
  for (const id of displaced) {
    const saved = editor.location(id);
    const sides = [-1, 1].map(sign => ({
      ...worldOffset(main, sign * (machine.w + .055), 0), yaw: saved.yaw,
    }));
    const free = sides.find(fits) ?? nearbyPose(saved, machine, fits);
    if (!free) return null;
    reserve(free);
    changes[id] = free;
  }
  return Object.keys(changes).length ? { ...layout, fixtures: { ...layout.fixtures, ...changes } } : layout;
}
