import * as THREE from 'three';
import { Model, cylinder, lathe, randomSource } from '../../model.js';
import { boxed } from './materials.js';

const quarter = Math.PI / 2;
const skillet = lathe([[0, 0], [.096, 0], [.106, .004], [.117, .016], [.134, .053], [.131, .055],
  [.127, .051], [.112, .018], [.096, .008], [0, .008]], 20);
const pot = lathe([[0, 0], [.09, 0], [.103, .012], [.104, .111], [.109, .112],
  [.109, .118], [.101, .118], [.099, .016], [.092, .01], [0, .01]], 20);
const handle = new THREE.TorusGeometry(.019, .005, 5, 12);
const bottle = lathe([[0, 0], [.04, 0], [.04, .17], [.036, .18], [.026, .184], [.026, .201], [0, .201]], 10);

function pans(unit, m) {
  unit.rod(m.steel, [-2.1, 2.103, .33], [2.1, 2.103, .33], .012);
  for (const x of [-2.087, 0, 2.087]) unit.box(m.iron, [x, 2.126, .33], [.022, .071, .039]);
  for (let i = 0; i < 14; i++) {
    const x = (i - 6.5) * .297;
    const pan = unit.child([x, 0, 0]);
    const metal = i % 5 < 3 ? m.frame : m.steel;
    pan.put(handle, m.iron, [0, 2.102, .33], undefined, [0, quarter, 0]);
    pan.box(m.iron, [0, 1.957, .33], [.044, .257, .033]);
    pan.box(m.pack, [0, 1.873, .348], [.043, .052, .006], undefined, 0xc11d22);
    pan.put(skillet, metal, [0, 1.719, .309], undefined, [quarter, 0, 0]);
    pan.put(cylinder, m.satin, [0, 1.72, .32], [.083, .003, .083], [quarter, 0, 0]);
    // The distant cylinder closes the opening at the lip (.309 + .055).
    pan.box(m.pack, [0, 1.722, .366], [.063, .238, .004], undefined, i % 3 ? 0x262627 : 0xb11c16);
    pan.box(m.cream, [0, 1.683, .369], [.055, .047, .002]);
    pan.box(m.steel, [0, 1.578, .119], [.017, .041, .206]);
    pan.box(m.iron, [0, 1.478, .215], [.036, .204, .025]);
    pan.put(skillet, metal, [0, 1.274, .187], [.847, .8, .847], [quarter, 0, 0]);
  }
  for (let j = 0; j < 4; j++) {
    const y = .169 + j * .236;
    unit.box(m.tile, [0, y - .014, .289], [4.24, .028, .547]);
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * .347;
      const pan = unit.child([x, y, .323], [0, -.218, 0]);
      const scale = 1.25 - j * .102;
      pan.put(pot, m.steel, [0, 0, 0], [scale, scale, scale]);
      pan.box(m.iron, [.133 * scale, .084 * scale, 0], [.096, .021, .033]);
      pan.box(m.pack, [0, .055, .106 * scale], [.096, .083, .005], undefined, 0xaf1018);
      pan.box(m.cream, [0, .061, .109 * scale], [.071, .019, .002]);
    }
  }
  for (let i = -6; i <= 6; i++) {
    unit.put(pot, m.steel, [i * .32, 2.195, .274], [1.26, 1.53, 1.26]);
  }
}

// Low end bay opposite the Nespresso terminal. The pans hang by the
// eyelets, with the handles clear of the stock on the lower shelf.
export function panBay(m) {
  const rack = new Model();
  rack.box(m.frame, [0, .696, -.371], [1.412, 1.392, .052]);
  for (const x of [-.686, .686]) {
    rack.box(m.frame, [x, .692, .318], [.031, 1.384, .032]);
    rack.box(m.satin, [x, 1.35, .029], [.021, .042, .651]);
  }
  for (const y of [.121, .523, 1.381]) {
    rack.box(m.tile, [0, y - .015, -.014], [1.419, .03, .741]);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .326;
      if (y === .523) {
        rack.put(pot, m.steel, [x, y, .093], [1.306, 1.231, 1.306]);
        rack.box(m.frame, [x + .13, .621, .128], [.049, .031, .04]);
      } else if (y > 1) rack.put(pot, m.frame, [x, y, -.07], [1.243, .862, 1.243]);
      else boxed(rack, m, 41, x, y, .066, .321, .269, .474, 0xd6cfc5);
    }
  }
  rack.rod(m.satin, [-.687, 1.316, .304], [.687, 1.316, .304], .012);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .254;
    rack.put(handle, m.iron, [x, 1.316, .304], undefined, [0, quarter, 0]);
    rack.box(m.iron, [x, 1.158, .304], [.038, .292, .032]);
    rack.box(m.pack, [x, 1.269, .324], [.052, .042, .011], undefined, 0xe72021);
    rack.put(skillet, i % 2 ? m.frame : m.steel, [x, .934, .284], [.824, 1, .824], [quarter, 0, 0]);
    rack.put(cylinder, m.pack, [x, .934, .308], [.065, .002, .065],
      [quarter, 0, 0], i % 2 ? 0x9f1423 : 0x464049);
    rack.box(m.cream, [x, .94, .31], [.082, .018, .002]);
  }
  return rack;
}

export function cookware(m) {
  const unit = new Model();
  unit.box(m.charcoal, [0, 1.39, 0], [4.268, 2.78, .047]);
  unit.box(m.charcoal, [0, .079, 0], [4.238, .151, .978]);
  for (const side of [-1, 1]) {
    const rack = unit.child([0, 0, 0], [0, side > 0 ? 0 : Math.PI, 0]);
    for (const x of [-2.137, -.704, .704, 2.137]) rack.box(m.satin, [x, 1.39, .038], [.035, 2.779, .069]);
    for (const y of [2.171, 2.566]) rack.box(m.tile, [0, y, .285], [4.281, .042, .523]);
    rack.box(m.led, [0, 2.542, .487], [4.258, .012, .018]);
    rack.box(m.charcoal, [0, 2.553, .556], [1.651, .209, .035]);
    m.letters(rack, side > 0 ? 'KUHN RIKON' : 'Ustensiles de pâtisserie', [0, 2.553, .575],
      side > 0 ? .8 : 1.523, .159, 'white');
    if (side > 0) {
      pans(rack, m);
      continue;
    }
    for (let row = 0; row < 6; row++) {
      const y = .169 + row * .341;
      rack.box(m.tile, [0, y - .014, .289], [4.24, .028, .547]);
      for (let i = 0; i < 14; i++) {
        const x = (i - 6.5) * .298;
        if (row === 4 && i > 7) {
          for (let n = -1; n < 2; n++) {
            const u = x + n * .095;
            rack.box(m.satin, [u, y + .294, .221], [.018, .014, .402]);
            rack.box(m.iron, [u, y + .171, .392], [.025, .242, .016]);
            rack.box(m.steel, [u, y + .061, .392], [.074, .078, .015]);
            rack.box(m.cream, [u, y + .261, .408], [.074, .076, .005]);
          }
        } else if (row < 2 && i % 3) {
          for (let n = 0; n < 4; n++) {
            const flat = rack.child([x, y + n * .052, .31]);
            boxed(flat, m, 42, 0, 0, 0, .26, .052, .409, n % 2 ? 0xe72c4a : 0xf1edd9);
          }
        } else if (row === 3 && i % 4 > 1) {
          rack.put(pot, m.steel, [x, y, .292], [1.194, 1.328, 1.194]);
        } else {
          boxed(rack, m, (row + i) % 3 ? 40 : 42, x, y, .353, .274, .281, .347, 0xbe163b);
        }
      }
    }
    for (let i = 0; i < 16; i++) {
      if (i > 10) rack.put(pot, m.cream, [(i - 7.5) * .258, 2.193, .366], [1.13, 1.32, 1.13]);
      else boxed(rack, m, 40, (i - 7.5) * .258, 2.193, .367, .231, .287, .276, 0xd12246);
    }
  }
  return unit;
}

export function accessories(m) {
  const shelf = new Model();
  shelf.box(m.dark, [0, .612, -.306], [2.134, 1.224, .033]);
  for (const x of [-1.074, 0, 1.074]) shelf.box(m.charcoal, [x, .62, .302], [.025, 1.24, .035]);
  for (let level = 0; level < 4; level++) {
    const y = .132 + .326 * level;
    shelf.box(m.tile, [0, y - .014, 0], [2.146, .028, .635]);
    for (let i = -4; i <= 4; i++) {
      const x = .228 * i;
      if (i === 4 || i === -4) {
        for (const j of [-1, 1]) {
          shelf.put(bottle, m.pack, [x + j * .049, y, .169], undefined, undefined,
            [0x9c2036, 0xefc3b5, 0xa3bcdd, 0xf5dbb5][level]);
          shelf.put(cylinder, m.cream, [x + j * .049, y + .201, .169], [.035, .037, .035]);
        }
      } else {
        boxed(shelf, m, [43, 40, 44, 46][level], x, y, .135, .215, level === 3 ? .186 : .237, .255, 0x37557b);
      }
    }
  }
  return shelf;
}

export function table(m, boxedPans) {
  const t = new Model();
  for (const x of [-.62, .62]) for (const z of [-.257, .257]) {
    t.box(m.frame, [x, .412, z], [.023, .824, .023]);
  }
  for (const x of [-.62, .62]) t.box(m.frame, [x, .021, 0], [.022, .026, .516]);
  t.box(m.wood, [0, .842, 0], [1.359, .036, .606]);
  const rand = randomSource(8198);
  for (const x of [-.28, .28]) {
    for (const y of [.0095, .4245]) t.box(m.frame, [x, y, .062], [.55, .019, .47]);
    for (const s of [-1, 1]) t.box(m.frame, [x + s * .265, .217, .062], [.02, .396, .47]);
    t.box(m.iron, [x, .217, -.16], [.51, .396, .023]);
    boxed(t, m, boxedPans ? 41 : 44, x, .019, .149, .395, .227, .314, 0x414854);
  }
  if (boxedPans) {
    for (const i of [-1, 0, 1]) {
      const x = i * .428;
      boxed(t, m, 41, x, .86, 0, .415, .281, .447, 0xe4e2d9);
      t.box(m.satin, [x, 1.147, 0], [.42, .022, .454]);
      t.put(pot, m.steel, [x, 1.158, 0], [1.32, 1, 1.32]);
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      boxed(t, m, i % 2 ? 44 : 45, i * .228, .434, .147, .215, .171, .282, 0xb28b57);
      if (Math.abs(i) === 2) {
        t.put(pot, m.steel, [i * .234, .86, .073], [1.214, 1, 1.214]);
        continue;
      }
      const tray = t.child([i * .214, .86, .086]);
      boxed(tray, m, 45, 0, 0, 0, .208, .106, .32, 0x463569);
      for (let j = 0; j < 8; j++) {
        const stick = tray.child([j % 4 * .048 - .072, .103, j < 4 ? .083 : -.083], [0, 0, (rand() - .5) * .036]);
        stick.box(m.wood, [0, .091, 0], [.013, .194, .016]);
        stick.box(m.pack, [0, .191, 0], [.039, .079, .027], undefined, [0x265a9f, 0x25bbb4, 0xd73558][j % 3]);
        stick.box(m.pack, [0, .125, 0], [.039, .019, .026], undefined, 0xb72539);
      }
    }
  }
  return t;
}
