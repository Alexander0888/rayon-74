import * as THREE from 'three';
import { plane, printFace, tau } from '../../model.js';
import { shape } from '../champignons/surface.js';
import { slip } from './print.js';

const { sin, cos, PI } = Math;
const horizontal = [-PI / 2, 0, 0];
const width = .218, depth = .214, height = .045;
const kraft = 0xbf8856;

// The scalloped edge, puffed top, scored diamonds and egg wash are
// visible through the die-cut window, including when viewed edge-on.
const pastry = shape('Galette des Rois', (add, far) => {
  const sides = far ? 32 : 128;
  const rim = (a) => .098 + .00143 * cos(38 * a) + .0009 * cos(13 * a + .5);
  add(null, sides, far ? 4 : 14, (u, v) => {
    const a = tau * u;
    const flute = sin(v * 39 + .55 * cos(8 * a));
    const r = rim(a) - .003 + .003 * sin(v * PI) + .00068 * flute;
    return [sin(a) * r, .003 + .026 * v, cos(a) * r, 2 * Math.abs(.5 - u), v, .65 + .15 * flute];
  }, false, true);
  add(null, sides, far ? 10 : 54, (u, v) => {
    const a = tau * u;
    const r = (1 - v) * (rim(a) - .003 + .00068 * sin(39 + .55 * cos(8 * a)));
    const x = sin(a) * r, z = cos(a) * r;
    const line = (x, z) => Math.abs(cos(109 * x + 48 * z + 156 * z * z)) ** 33;
    const score = Math.max(line(x, z), line(-z, x));
    const glaze = .54 * sin(x * 198 + sin(z * 195)) + .32 * cos(z * 327 + 83 * x) + .14 * sin(x * 583);
    const rise = Math.min(1, v * 8) * (.0041 + .0037 * sin(v * PI / 2) - .00228 * score + .001 * glaze);
    return [x, .029 + rise, z, .5 + x * 4.8, .5 + z * 4.8, (.94 - .38 * score + .19 * glaze) * (.57 + .54 * Math.min(1, 7 * v))];
  }, false, true);
});

function paperCrown() {
  const outline = new THREE.Shape();
  outline.moveTo(-.114, -.022);
  outline.lineTo(.114, -.022);
  outline.lineTo(.114, .016);
  for (let i = 0; i < 7; i++) {
    const x = .096 - i * .032;
    const tip = .018 + (3 - Math.abs(i - 3)) * .004;
    outline.lineTo(x + .015, -.003);
    outline.quadraticCurveTo(x + .013, -.006, x + .01, -.002);
    outline.lineTo(x + .0014, tip - .003);
    outline.absarc(x, tip, .0038, -PI / 3, PI * 4 / 3, false);
    outline.lineTo(x - .012, -.002);
  }
  outline.lineTo(-.114, .014);
  outline.closePath();
  const mesh = new THREE.ExtrudeGeometry(outline, { depth: .00045, bevelEnabled: false, curveSegments: 4 });
  mesh.name = 'Couronne dorée';
  return mesh;
}
const crown = paperCrown();

function galette(p, m, idx, crowned) {
  p.box(m.kraft, [0, .0015, 0], [width, .003, depth], undefined, 0xc69669);
  p.box(m.kraft, [0, .0031, 0], [width - .006, .0002, depth - .006], undefined, 0xfff7de);
  for (const side of [-1, 1]) {
    p.box(m.kraft, [side * (width / 2 - .0013), .023, 0], [.0026, .04, depth], undefined, kraft);
    p.box(m.kraft, [side * (width / 2 - .01), .044, 0], [.02, .002, depth], undefined, 0xc99665);
    p.box(m.kraft, [0, .0439, side * (depth / 2 - .0045)], [width - .04, .002, .009], undefined, 0xc99665);
    p.box(m.kraft, [0, .017, side * (depth / 2 - .0014)], [width - .005, .028, .0028], undefined, 0xb88452);
    for (const end of [-1, 1]) {
      p.box(m.kraft, [end * .084, .037, side * (depth / 2 - .0014)], [.045, .012, .0028], undefined, kraft);
    }
  }
  p.put(pastry, m.crust, [0, .00025, 0], undefined, [0, idx * .392, 0], idx % 2 ? 0xffeec3 : 0xf9dfb7);
  if (crowned) p.put(crown, m.foil, [0, .039, 0], undefined, [-PI / 2, -.737, 0, 'YXZ']);
  p.put(plane, m.lid, [0, .0428, 0], [width - .034, depth - .01, 1], horizontal);
  const band = p.child([-.075, .04514, -.069], [0, .759, 0]);
  slip(band, m, 6, [0, 0, 0], .066, .014, horizontal);
  slip(band, m, 7, [0, .00016, 0], .027, .027, horizontal);
  const x = crowned ? -.009 : .049;
  slip(p, m, 5, [x, .0217, printFace(depth)], .054, .039);
  if (!crowned) slip(p, m, 5, [x, .04512, .087], .054, .039, horizontal);
}

export function galettes(deck, m) {
  let id = 0;
  function stack(n, x, y, z, angle, hasCrown) {
    for (let j = 0; j < n; j++) {
      const p = deck.part('galette-' + ++id).child(
        [x + .004 * sin(id * 7), y + j * .04545, z + .003 * cos(id * 4)], [0, angle + .028 * sin(id), 0]);
      galette(p, m, id, hasCrown && j === n - 1);
    }
  }
  // Four boxes in each open crate, two above the tall one, then two
  // pairs at the front and on the stepped shelf in front of the bottles.
  stack(4, -.049, .42, -.241, .012, false);
  stack(2, -.058, .706, -.237, .042, true);
  stack(4, -.079, .014, .035, -.018, false);
  stack(2, -.085, .014, .264, -.054, true);
  stack(1, -.08, .258, .021, .038, false);
  stack(1, -.073, .258, .259, -.033, true);
}
