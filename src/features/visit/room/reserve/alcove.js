import { Model, cylinder } from '../../model.js';

// The last two views of folder 11 show the recess between the dark wall
// and the juice display. Leave the refrigerated case at its existing anchor.
export function juiceRecess(place, m, pivot, top, steel) {
  const cabinet = new Model();
  const depth = 0.86, width = 0.35;
  const x = pivot + 0.86, z = 0.577;
  cabinet.box(steel, [0, 1.103, 0], [width, 1.98, depth]);
  for (const dx of [-0.12, 0.12]) for (const dz of [-0.36, 0.36]) {
    cabinet.put(cylinder, m.frame, [dx, 0.012, dz], [0.034, 0.024, 0.034]);
    cabinet.put(cylinder, m.steel, [dx, 0.068, dz], [0.023, 0.09, 0.023]);
  }
  cabinet.box(m.frame, [0, 1.103, 0.431], [width - 0.004, 1.976, 0.006]);
  cabinet.box(steel, [0, 1.1, 0.449], [width - 0.012, 1.94, 0.03]);
  cabinet.box(m.satin, [-0.14, 1.18, 0.478], [0.025, 0.52, 0.03]);
  cabinet.box(m.frame, [0, 1.988, 0.467], [0.14, 0.053, 0.009]);

  const niche = cabinet.child([-x, 0, -z]);
  const center = pivot + 0.655;
  niche.box(m.tile, [center, top / 2, 0.01], [0.85, top, 0.02]);
  niche.box(m.satin, [center, 0.038, 0.025], [0.85, 0.076, 0.011]);
  for (let i = 0; i < 8; i++) {
    niche.box(m.satin, [center, 1.98 + i * 0.054, 0.021], [0.84, 0.0025, 0.002]);
  }
  const rack = niche.child([pivot + 0.46, 0, 0.02]);
  rack.box(m.plain, [0, 1.51, 0.008], [0.38, 0.041, 0.016], undefined, 0xbf2025);
  for (const dx of [-0.096, 0.079]) {
    rack.box(m.plain, [dx, 1.51, 0.03], [0.055, 0.073, 0.038], undefined, 0xe02223);
    rack.put(cylinder, m.satin, [dx, 0.951, 0.048], [0.012, 1.386, 0.012]);
    rack.put(cylinder, m.frame, [dx, 1.622, 0.048], [0.013, 0.054, 0.013]);
  }
  rack.box(m.plain, [-0.096, 0.24, 0.051], [0.29, 0.05, 0.043], undefined, 0xbf1c21);
  rack.box(m.plain, [-0.096, 0.189, 0.051], [0.282, 0.054, 0.038], undefined, 0xf44c3c);
  rack.box(m.frame, [0.079, 0.249, 0.048], [0.055, 0.032, 0.034]);
  const lamp = niche.child([center, 2.304, 0.02]);
  lamp.box(m.satin, [0, 0, 0.043], [0.47, 0.248, 0.086]);
  lamp.box(m.cyan, [0, 0, 0.088], [0.45, 0.204, 0.007]);
  for (let j = -5; j <= 5; j++) lamp.box(m.steel, [0, j * 0.018, 0.096], [0.458, 0.006, 0.01]);
  place('juice-wall', cabinet, { x, z }, width, 0.986, 2.093, { fixed: true,
    overhangs: [{ x: center - x, z: 0.06 - z, w: 0.85, d: 0.12, height: top }] });
}
