import { plane, randomSource } from '../../../model.js';
import { line } from './tools.js';
import { page, drawRoster } from './planning.js';
import { rosters } from './shifts.js';
import {
  calendar,
  cleaning,
  decoration,
  directory,
  guide,
  leave,
  memo,
  sharedJobs,
  shortList,
  slip,
  staff,
} from './forms.js';

function taped(wall, m, id, x, y, price) {
  const sheet = m.paper.paper(wall, {
    id,
    x,
    y,
    z: 0.0014,
    w: 0.074,
    h: 0.18,
    angle: price ? -0.025 : 0.018,
    bend: 0.52,
    pixels: 318,
    lines: 780,
    print: (c, w, h) => slip(c, w, h, price),
  });
  const tape = m.make(
    'adhesif',
    288,
    72,
    (c, w, h) => {
      c.fillStyle = 'rgba(246,240,222,.18)';
      c.fillRect(0, 0, w, h);
      const rand = randomSource(552);
      for (let i = 0; i < 66; i++) {
        c.fillStyle = 'rgba(240,240,237,.21)';
        c.fillRect(w * rand(), h * rand(), rand() * 31 + 3, 1);
      }
      c.fillStyle = 'rgba(239,238,234,.67)';
      c.fillRect(1, 1, w - 2, 1.5);
    },
    { transparent: true, depthWrite: false, roughness: 0.23 },
  );
  for (const s of [-1, 1])
    sheet.part('emporter-ruban').put(plane, tape, [0, s * 0.086, 0.0017], [0.105, 0.021, 1], [0, 0, 0.041 * s]);
}

function requests(wall, m, x) {
  const { paper, magnet } = m.paper;
  paper(wall, {
    id: 'calendrier',
    x: x + 0.006,
    y: 1.374,
    z: 0.0012,
    w: 0.174,
    h: 0.15,
    angle: -0.57,
    pixels: 808,
    lines: 698,
    print: calendar,
  });
  const sheet = paper(wall, {
    id: 'conges',
    x,
    y: 1.274,
    z: 0.0055,
    w: 0.194,
    h: 0.263,
    bend: 0.79,
    angle: 0.018,
    pixels: 888,
    lines: 1216,
    print: leave,
  });
  const sleeve = sheet.part('emporter-pochette');
  sleeve.put(plane, m.pane, [-0.005, 0, 0.003], [0.216, 0.271, 1]);
  for (const s of [-1, 1]) {
    sleeve.box(m.pane, [-0.004, s * 0.134, 0.002], [0.213, 0.002, 0.002]);
    sleeve.box(m.pane, [s * 0.107 - 0.005, 0, 0.002], [0.002, 0.27, 0.002]);
  }
  sleeve.box(m.pane, [-0.105, 0, 0.002], [0.012, 0.263, 0.002]);
  for (let j = -5; j <= 5; j++) sleeve.put(plane, m.etched, [-0.105, j * 0.023, 0.0032], [0.005, 0.004, 1]);
  magnet(sheet, 0.022, 0.118, 'red', 0.0105);
}

function lowerSheets(wall, m, depth) {
  const { paper, magnet } = m.paper;
  const list = paper(wall, {
    id: 'suivi',
    x: 1.929 - depth,
    y: 1.066,
    z: 0.0013,
    angle: -0.018,
    w: 0.112,
    h: 0.27,
    pixels: 456,
    lines: 1168,
    print: shortList,
  });
  magnet(list, 0.04, 0.122, 'dark', 0.008);
  const sheet = paper(wall, {
    id: 'releve',
    x: 2.097 - depth,
    y: 1.061,
    z: 0.0048,
    angle: -0.073,
    w: 0.19,
    h: 0.265,
    pixels: 840,
    lines: 1184,
    print: memo,
  });
  magnet(sheet, 0.008, 0.102, 'worn', 0.011);
  const clip = sheet.part('emporter-trombone').child([0.132, 0, 0]);
  line(
    clip,
    m.trim,
    0.0009,
    [
      [-0.074, 0.133, 0.001],
      [-0.074, 0.102, 0.001],
      [-0.063, 0.102, 0.001],
      [-0.063, 0.136, 0.001],
      [-0.078, 0.136, 0.001],
      [-0.078, 0.097, 0.0015],
      [-0.061, 0.097, 0.0015],
      [-0.061, 0.126, 0.0015],
    ],
    38,
  );
}

export function planningBoard(model, m, spec) {
  const { w, d, height, depth } = spec;
  const steel = m.kitchen;
  const face = -d / 2 + 0.007;
  model.box(steel.polished, [0, (height - 0.064) / 2, face - 0.0035], [w, height - 0.064, 0.007], undefined, 0x858c96);
  model.box(m.wood, [0, height - 0.032, 0], [w, 0.064, d]);
  const wall = model.child([0, 0, face]);
  const { paper, magnet } = steel.paper;
  // The left print is installed last and laps the margin of the right
  // print by a few millimetres. Both cameras point at these same meshes.
  for (const s of [...rosters].reverse()) {
    const sheet = paper(wall, { ...page, ...s, x: s.d - depth, print: (c) => drawRoster(c, s) });
    magnet(sheet, ...s.magnet, s.id === 'takeout' ? 'worn' : 'dark');
  }
  lowerSheets(wall, steel, depth);
  requests(wall, steel, 1.565 - depth);
  taped(wall, steel, 'note-decoupe', 1.269 - depth, 1.364, false);
}

export function benchNotices(wall, m, u) {
  const { paper, magnet } = m.paper;
  const rear = paper(wall, {
    id: 'nettoyage',
    x: u - 3.926,
    y: 1.379,
    z: 0.0014,
    w: 0.213,
    h: 0.298,
    pixels: 814,
    lines: 1140,
    angle: 0.011,
    print: cleaning,
  });
  magnet(rear, 0.067, 0.123, 'red', 0.012);
  const list = paper(wall, {
    id: 'equipe',
    x: u - 3.89,
    y: 1.32,
    z: 0.0068,
    w: 0.278,
    h: 0.18,
    pixels: 924,
    lines: 604,
    angle: 0.126,
    bend: 1.25,
    print: staff,
  });
  list.part('emporter-attache').put(plane, m.pane, [-0.096, 0.087, 0.0007], [0.047, 0.013, 1], [0, 0, -0.099]);
  paper(wall, {
    id: 'fond-repertoire',
    x: u - 3.653,
    y: 1.374,
    z: 0.0015,
    w: 0.179,
    h: 0.289,
    angle: -0.025,
    pixels: 730,
    lines: 1166,
    print: decoration,
  });
  const guideSheet = paper(wall, {
    id: 'repertoire',
    x: u - 3.653,
    y: 1.38,
    z: 0.0049,
    w: 0.145,
    h: 0.249,
    pixels: 641,
    lines: 1106,
    angle: -0.021,
    print: directory,
  });
  magnet(guideSheet, 0.013, 0.049, 'dark', 0.008);
  const jobs = paper(wall, {
    id: 'taches',
    x: u - 3.46,
    y: 1.38,
    z: 0.0027,
    w: 0.205,
    h: 0.289,
    pixels: 896,
    lines: 1266,
    angle: -0.016,
    print: sharedJobs,
  });
  magnet(jobs, 0.01, 0.112, 'red', 0.0117);
  taped(wall, m, 'note-balance', u - 2.263, 1.386, true);
  const notice = paper(wall, {
    id: 'decoupe',
    x: u - 0.744,
    y: 1.369,
    z: 0.0018,
    w: 0.164,
    h: 0.231,
    pixels: 800,
    lines: 1129,
    print: guide,
  });
  magnet(notice, 0.017, 0.098, 'red', 0.012);
}

export function washNotice(wall, m) {
  const sheet = m.paper.paper(wall, {
    id: 'rappel-plonge',
    x: -0.333,
    y: 1.503,
    z: 0.0022,
    w: 0.156,
    h: 0.22,
    pixels: 800,
    lines: 1129,
    angle: 0.016,
    print: (c, w, h) => guide(c, w, h, true),
  });
  for (const side of [-1, 1])
    sheet
      .part('emporter-fixation')
      .put(plane, m.pane, [0.063 * side, 0.102, 0.0008], [0.031, 0.008, 1], [0, 0, 0.2 * side]);
}
