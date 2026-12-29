import { plane, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { printUV } from './print.js';

const { sin, cos } = Math;
const bottle = shape('Prosecco · verre', (add, far) => {
  const profile = [
    [0, .017], [.015, .015], [.031, .003], [.035, 0], [.04, 0], [.044, .005],
    [.045, .012], [.046, .057], [.046, .117], [.045, .135], [.042, .153], [.036, .174],
    [.025, .195], [.019, .213], [.015, .232], [.0142, .256], [.014, .291],
  ];
  add(null, far ? 16 : 56, profile.length - 1, (u, v) => {
    const [r, y] = profile[Math.round(v * (profile.length - 1))];
    return [r * sin(tau * u), y, r * cos(tau * u)];
  }, false, true);
});

const stopper = shape('Prosecco · capsule', (add, far) => {
  const profile = [[.0149, .251], [.0152, .273], [.016, .274], [.0183, .277], [.0183, .282],
    [.0162, .284], [.017, .294], [.016, .305], [.0141, .308], [0, .309]];
  add(null, far ? 14 : 40, profile.length - 1, (u, v) => {
    const [r, y] = profile[Math.round(v * (profile.length - 1))];
    const a = u * tau;
    const fold = v * (.00068 * sin(13 * a + v) + .00056 * sin(22 * a + v * 10));
    return [(r + fold) * sin(a), y, (r + fold) * cos(a)];
  }, false, true);
});

function curved(neck) {
  return shape(neck ? 'Collerette' : 'Ca’ di Rajo', (add, far) => {
    const count = neck ? 2 : 1;
    for (let i = 0; i < count; i++) add(null, far ? 10 : 36, 2, (u, v) => {
      const a = (u - .5) * (neck ? Math.PI : 2.58) + i * Math.PI;
      const r = neck ? .01497 : .04647;
      return [r * sin(a), neck ? .2375 + .014 * v : .018 + .064 * v, r * cos(a), ...printUV(neck ? 1 : 0, u, v)];
    });
  });
}

const collar = curved(true), label = curved(false);
const seal = shape('Losange moulé', (add, far) => {
  add(null, far ? 8 : 28, 4, (u, v) => {
    const a = u * tau, b = v * tau, r = (.014 + .001 * sin(b)) / (Math.abs(sin(a)) + Math.abs(cos(a)));
    const x = r * sin(a), y = r * .738 * cos(a);
    return [x, y, .0434 - .21 * y - 10.5 * x * x + .001 * cos(b)];
  }, true, true);
});

export function bottles(deck, m, x, y, z, upper) {
  // Five bottles on the low crate and four on the central one (18:54:14).
  const rows = upper ? [[-.053, -.059], [.053, -.059], [-.053, .054], [.053, .054]] :
    [[-.109, -.057], [0, -.057], [.109, -.057], [-.053, .057], [.055, .057]];
  const angles = upper ? [-.25, .069, -.152, .214] : [-.81, -.12, .36, -.125, .184];
  rows.forEach(([dx, dz], i) => {
    const p = deck.part('prosecco-' + (upper ? 6 + i : 1 + i)).child([x + dx, y, z + dz], [0, angles[i], 0]);
    p.put(plane, m.shadow, [0, .0007, 0], [.118, .12, 1], [-Math.PI / 2, 0, 0]);
    p.put(bottle, m.glass, [0, 0, 0]);
    p.put(seal, m.glass, [0, .143, 0]);
    p.put(stopper, m.cork, [0, 0, 0]);
    p.put(label, m.ink, [0, 0, 0]);
    p.put(collar, m.ink, [0, 0, 0]);
  });
}
