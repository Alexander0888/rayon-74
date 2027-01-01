import { ExtrudeGeometry, Path, Shape, Vector2 } from 'three';
import { ball, cylinder, lathe, plane, tau } from '../../../model.js';
import { bevel, flat, hoop, line, shadow, soft } from './tools.js';

// The crescent feed and circular tube are hollow all the way to the
// cutter plate. Both are built in the inclined motor's coordinate frame.
function opening(r, inside = false) {
  const profile = inside ? new Path() : new Shape();
  const pts = Array.from({ length: 44 }, (_, i) => {
    const a = (i * tau) / 44;
    return new Vector2(0.92 * r * Math.cos(a) - 0.031 * Math.pow(Math.sin(a), 2), 1.49 * r * Math.sin(a));
  });
  profile.setFromPoints(pts);
  profile.closePath();
  return profile;
}

function feeders(head, m) {
  const side = head.part('emporter-goulotte-large').child([-0.053, 0.018, 0]);
  const shell = opening(0.062);
  shell.holes.push(opening(0.056, true));
  side.put(new ExtrudeGeometry(shell, { depth: 0.116, bevelEnabled: false }), m.inox, [0, 0, 0], undefined, flat);
  side.put(
    new ExtrudeGeometry(opening(0.059), { depth: 0.005, bevelEnabled: false }),
    m.etched,
    [0, 0, 0],
    undefined,
    flat,
  );
  for (let i = -2; i <= 2; i++) {
    for (let j = -1; j <= 1; j++)
      side.put(cylinder, m.dark, [j * 0.019 - 0.01, 0.006, i * 0.027], [0.004, 0.002, 0.004]);
  }
  const round = head.part('emporter-goulotte-ronde').child([0.071, 0.018, 0.004]);
  round.put(
    lathe(
      [
        [0.034, 0],
        [0.059, 0],
        [0.059, 0.123],
        [0.063, 0.127],
        [0.063, 0.131],
        [0.059, 0.135],
        [0.034, 0.135],
        [0.033, 0.132],
        [0.033, 0.015],
        [0.034, 0],
      ],
      36,
    ),
    m.trim,
    [0, 0, 0],
  );
  round.put(cylinder, m.dark, [0, 0.008, 0], [0.034, 0.012, 0.034]);
  round.put(hoop, m.polymer, [0, 0.134, 0], [0.052, 0.052, 0.052], flat, 0x479189);
  const hinge = head.part('emporter-levier-coupe');
  for (const z of [-0.071, 0.016, 0.072]) {
    hinge.put(bevel, m.inox, [-0.134, 0.011, z], [0.059, 0.036, 0.036]);
    hinge.rod(m.polished, [-0.151, 0.026, z - 0.018], [-0.151, 0.026, z + 0.018], 0.015);
  }
  hinge.rod(m.etched, [-0.151, 0.026, -0.107], [-0.151, 0.026, 0.102], 0.007);
  hinge.rod(m.trim, [-0.153, 0.024, 0], [-0.153, 0.164, 0], 0.011);
  hinge.put(ball, m.polished, [-0.153, 0.166, 0], [0.021, 0.021, 0.021]);
  const plunger = hinge.child([-0.153, 0.148, 0], [0, -1.144, 0.42]);
  plunger.rod(m.trim, [0, 0, 0], [0.094, 0, -0.016], 0.01);
  plunger.put(
    new ExtrudeGeometry(opening(0.052), { depth: 0.012, bevelEnabled: false }),
    m.etched,
    [0.097, -0.007, 0],
    undefined,
    flat,
  );
  plunger.put(cylinder, m.dark, [0.097, 0.019, 0], [0.021, 0.033, 0.021]);
  plunger.put(cylinder, m.polymer, [0.097, 0.041, 0], [0.026, 0.012, 0.026], undefined, 0xd33630);
}

export function cutter(root, m) {
  const foot = root.part('emporter-base-coupe');
  shadow(foot, m, 0, 0, 0, 0.373, 0.421);
  for (const x of [-0.122, 0.122])
    for (const z of [-0.17, 0.131]) {
      foot.put(cylinder, m.dark, [x, 0.008, z], [0.024, 0.016, 0.024]);
    }
  foot.put(soft, m.inox, [0, 0.039, -0.019], [0.338, 0.046, 0.398]);
  foot.put(soft, m.trim, [0, 0.067, -0.069], [0.312, 0.069, 0.281]);
  const badge = m.make('coupe', 448, 144, (c, w, h) => {
    c.fillStyle = '#6eaca8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#16508a';
    c.font = 'bold 64px Arial';
    c.fillText('BRUNNER', 56, 95);
    c.fillStyle = '#bc3823';
    c.font = 'italic 25px Arial';
    c.fillText('anliker', 63, 35);
  });
  foot.put(plane, badge, [0, 0.0626, 0.139], [0.142, 0.044, 1], flat);
  const drum = root.part('emporter-moteur-coupe').child([0, 0.102, -0.118], [0.669, 0, 0]);
  drum.put(cylinder, m.polished, [0, 0.024, 0], [0.141, 0.082, 0.141]);
  drum.put(cylinder, m.trim, [0, 0.146, 0], [0.131, 0.203, 0.131], undefined, 0x238871);
  drum.put(cylinder, m.inox, [0, 0.254, 0], [0.14, 0.036, 0.14]);
  drum.put(cylinder, m.etched, [0, 0.274, 0], [0.143, 0.008, 0.143]);
  const head = drum.child([0, 0.279, 0]);
  head.put(cylinder, m.inox, [0, 0.009, 0], [0.143, 0.018, 0.143]);
  feeders(head, m);
  const exit = head.part('emporter-sortie-coupe');
  exit.put(bevel, m.inox, [0, 0.007, 0.151], [0.18, 0.016, 0.126]);
  exit.put(bevel, m.etched, [0, -0.034, 0.164], [0.179, 0.011, 0.114]);
  for (const s of [-1, 1]) exit.box(m.trim, [s * 0.087, -0.015, 0.16], [0.008, 0.042, 0.117]);
  exit.box(m.dark, [0, -0.014, 0.145], [0.169, 0.033, 0.005]);
  exit.put(bevel, m.inox, [0.142, 0.006, 0.028], [0.045, 0.034, 0.076]);
  exit.box(m.dark, [0.151, 0.009, 0.04], [0.029, 0.031, 0.036]);
  line(
    root,
    m.dark,
    0.005,
    [
      [-0.087, 0.047, -0.181],
      [-0.118, 0.028, -0.237],
      [-0.144, 0.013, -0.241],
      [-0.186, 0.011, -0.135],
      [-0.175, 0.013, -0.042],
      [-0.216, 0.013, -0.039],
      [-0.223, 0.028, -0.164],
      [-0.226, 0.042, -0.202],
    ],
    42,
  );
}
