import * as THREE from 'three';
import { Model, cylinder, lathe, plane, randomSource, tau, tubes } from '../../model.js';
import { worldOffset } from '../../floorGeometry.js';
import { boxed } from './materials.js';

const quarter = Math.PI / 2;
const bottle = lathe([[0, 0], [.038, 0], [.041, .008], [.041, .186], [.039, .211], [.031, .232],
  [.019, .244], [.014, .26], [.013, .309], [.016, .312], [.016, .318], [0, .318]], 14);
const flute = lathe([[0, 0], [.034, 0], [.033, .003], [.005, .005], [.003, .093], [.028, .112],
  [.036, .146], [.031, .193], [.03, .194], [.035, .146], [.027, .114], [0, .099]], 14);
const hoop = new THREE.TorusGeometry(1, .021, 5, 28);
const wrap = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);

function bottleAt(model, m, x, y, z, wine = false, white = false) {
  const neck = wine ? 0x8f1b22 : 0xd3a04e;
  const body = white ? 0xfff8f5 : wine ? 0x251b20 : 0x243819;
  model.put(bottle, m.foil, [x, y, z], undefined, undefined, body);
  model.put(wrap, m.cream, [x, y + .106, z], [.042, wine ? .124 : .092, .042]);
  for (let j = 0; j < 3; j++) {
    model.put(wrap, m.foil, [x, y + .093 + j * .011, z], [.0423, .0024, .0423],
      undefined, 0xa48952);
  }
  model.put(cylinder, m.foil, [x, y + .292, z], [.017, .067, .017], undefined, neck);
  model.put(cylinder, m.foil, [x, y + .314, z], [.0187, .012, .0187], undefined, neck);
  if (!wine) {
    model.put(newCollar, m.foil, [x, y + .249, z], undefined, undefined, neck);
    model.put(wrap, m.pack, [x, y + .24, z], [.027, .012, .027], undefined, 0x8b1621);
  }
}
const newCollar = new THREE.CylinderGeometry(.017, .03, .026, 12);

const barrelForm = lathe([[0, 0], [.273, 0], [.282, .034], [.32, .204], [.334, .402],
  [.319, .607], [.281, .795], [.261, .795], [.259, .762], [0, .762]], 36);
function barrel(m) {
  const cask = new Model();
  cask.put(barrelForm, m.oak, [0, 0, 0], undefined, undefined, 0xdcba90);
  for (const [y, lower, upper, height] of [[.073, .289, .302, .054], [.225, .324, .327, .042],
    [.577, .327, .324, .042], [.734, .305, .293, .057]]) {
    const band = new THREE.CylinderGeometry(upper, lower, height, 36, 1, true);
    cask.put(band, m.satin, [0, y, 0]);
    for (const s of [-1, 1]) {
      const r = s === 1 ? upper : lower;
      cask.put(hoop, m.steel, [0, y + s * height / 2, 0], [r, r, r], [quarter, 0, 0]);
    }
  }
  for (let i = 0; i < 28; i++) {
    const stave = cask.child([0, 0, 0], [0, i * tau / 28, 0]);
    const path = [[.003, .275], [.202, .321], [.402, .335], [.61, .32], [.794, .282]];
    for (let n = 1; n < path.length; n++) {
      const [y, z] = path[n], [py, pz] = path[n - 1];
      stave.box(m.wood, [0, (y + py) / 2, (z + pz) / 2], [.0027, Math.hypot(y - py, z - pz), .002],
        [Math.atan2(z - pz, y - py), 0, 0], 0x66451e);
    }
  }
  for (const [r, n] of [[0, 1], [.099, 6], [.198, 13]]) {
    for (let i = 0; i < n; i++) bottleAt(cask, m, r * Math.cos(i * tau / n), .762, r * Math.sin(i * tau / n), true);
  }
  return cask;
}

function gift(unit, m, w, h, d, color, sash) {
  unit.box(m.pack, [0, h / 2, 0], [w, h, d], undefined, color);
  unit.box(m.pack, [0, h - .026, 0], [w + .006, .052, d + .006], undefined, color);
  unit.box(m.foil, [0, h / 2, 0], [w * .168, h + .004, d + .009], undefined, sash);
  unit.box(m.foil, [0, h / 2, 0], [w + .009, h + .003, d * .17], undefined, sash);
  for (const s of [-1, 1]) {
    unit.put(hoop, m.foil, [s * .055, h + .024, 0], [.055, .016, .52],
      [0, 0, s * .311], sash);
    unit.box(m.foil, [s * .036, h + .005, .059], [.032, .003, .133], [0, s * .56, 0], sash);
  }
}

function plinth(m) {
  const stand = new Model();
  const wrap = m.print(384, 280, (ctx, w, h) => {
    ctx.fillStyle = '#17634e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 25; i++) for (let j = 0; j < 19; j++) {
      ctx.fillStyle = (i + j) % 3 === 0 ? '#da2233' : '#d6e7d8';
      ctx.beginPath(); ctx.arc(8 + i * 16, j * 16 + 7, 3.4, 0, tau); ctx.fill();
    }
  });
  for (const [s, w, h, z] of [[-1, .615, .776, .163], [1, .615, .466, .163]]) {
    const box = stand.child([s * .327, 0, z]);
    box.box(m.pack, [0, h / 2, 0], [w, h, .642], undefined, s < 0 ? 0x23654b : 0x166344);
    box.box(m.tile, [0, h - .003, 0], [w + .031, .018, .688]);
    if (s < 0) {
      for (const a of [0, -quarter]) {
        const side = box.child([0, 0, 0], [0, a, 0]);
        m.decal(side, 63, [0, .414, a ? w / 2 + .001 : .322], .551, .415);
      }
      for (const j of [-1, 1]) {
        const red = box.child([-.162, h + .006, j * .147]);
        gift(red, m, .237, .221, .227, 0xa51923, 0x40212b);
        boxed(box, m, 58, .029, h + .006, j * .152, .108, .377, .171, 0xe38a44);
      }
    } else {
      box.put(plane, wrap, [0, h / 2, .322], [w, h, 1]);
      box.box(m.pack, [0, h / 2, .324], [w, .059, .002], undefined, 0xbd1c2e);
      box.box(m.pack, [0, h / 2, .325], [.073, h, .002], undefined, 0xc51930);
      for (const t of [-1, 1]) box.put(hoop, m.foil, [t * .072, h / 2 + .05, .339],
        [.081, .029, .87], [0, 0, t * .487], 0xce2141);
      boxed(box, m, 56, -.219, h + .006, -.013, .121, .359, .125, 0xf0e7d4);
    }
    for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) {
      bottleAt(box, m, s < 0 ? .144 + k * .099 : -.065 + k * .15, h + .006, .192 - j * .183, false, s > 0 && !!k);
    }
  }
  const tray = stand.child([0, 1.024, -.37]);
  for (const x of [-.477, .477]) for (const z of [-.175, .175]) tray.box(m.frame, [x, -.526, z], [.018, .996, .018]);
  tray.box(m.tile, [0, -.014, 0], [1.106, .028, .409]);
  for (const x of [-.235, .235]) {
    tray.put(cylinder, m.foil, [x, .009, .045], [.123, .018, .123], undefined, 0xc89a3d);
    tray.box(m.pack, [x, .025, .045], [.154, .014, .142], [0, .374, 0], 0xae1732);
    for (let j = 0; j < 2; j++) tray.put(flute, m.glass, [x + .097 * j, 0, -.135]);
  }
  bottleAt(tray, m, -.414, 0, -.079);
  bottleAt(tray, m, .426, 0, -.079);
  return stand;
}

function frame(model, m, w, d, height) {
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - .016);
    const leg = height - .018;
    for (const z of [-d / 2 + .016, d / 2 - .016]) model.box(m.frame, [x, leg / 2, z], [.017, leg, .017]);
    model.box(m.frame, [x, .009, 0], [.017, .018, d]);
  }
  model.box(m.tile, [0, height - .009, 0], [w, .018, d]);
}

function bottlesAndHampers(m, count) {
  const unit = new Model();
  for (let i = 0; i < count; i++) {
    const bay = unit.child([(i + .5 - count / 2) * .718, 0, 0]);
    frame(bay, m, .715, .428, 1.969);
    for (let j = 0; j < 5; j++) {
      const y = .093 + j * .371;
      bay.box(m.tile, [0, y - .009, 0], [.711, .018, .423]);
      if (!i && j % 2 === 0) {
        for (let k = 0; k < 5; k++) {
          const x = (k - 2) * .127;
          if (k < 2) bottleAt(bay, m, x, y, .048);
          else boxed(bay, m, j === 2 ? 56 : 59, x, y, .047, .114, .337, .149, 0xf4e2c2);
        }
      } else {
        for (const s of [-1, 1]) boxed(bay, m, [61, 60, 62, 59, 60][j], s * .16, y, .012, .301, .286, .328,
          [0xc29153, 0xe9ba83, 0x253443, 0xe2d9c7, 0xc6a36a][j]);
      }
    }
  }
  return unit;
}

function packages(m) {
  const rear = new Model();
  for (const side of [-1, 1]) {
    const main = rear.child([1.255 * side, 0, -.123]);
    frame(main, m, 1.251, .461, .846);
    const lower = main.child([.134 * side, 0, .389]);
    frame(lower, m, .859, .303, .454);
    if (side < 0) {
      for (let i = 0; i < 3; i++) {
        const g = main.child([.402 * (i - 1), .846, 0]);
        gift(g, m, .352, .206, .241, 0x22c4b7, 0xc6a761);
        g.box(m.pack, [0, .238, -.154], [.352, .424, .021], [-.15, 0, 0], 0x19b7ab);
      }
      gift(lower.child([0, .454, 0]), m, .475, .145, .241, 0x34d2c7, 0xb99236);
    } else {
      boxed(main, m, 61, -.338, .846, 0, .424, .287, .315, 0xb88761);
      boxed(main, m, 62, .247, .846, -.136, .519, .454, .132, 0x21234b);
      for (const x of [.105, .424]) {
        main.put(cylinder, m.pack, [x, .986, .093], [.14, .192, .14], [quarter, 0, 0], 0x503527);
        main.put(hoop, m.foil, [x, .986, .19], [.118, .118, .118], undefined, 0xe0b05a);
      }
      gift(lower.child([0, .454, 0]), m, .549, .178, .242, 0x181b25, 0xdac687);
    }
  }
  const center = rear.child([0, 0, -.119]);
  frame(center, m, 1.173, .446, 1.991);
  for (let j = 0; j < 5; j++) {
    const y = .082 + .382 * j;
    center.box(m.tile, [0, y - .009, 0], [1.183, .018, .445]);
    boxed(center, m, j % 2 ? 62 : 60, .228, y, .014, .345, .324, .338, j % 2 ? 0x21324a : 0xe9b988);
    for (let i = 0; i < 3; i++) {
      const x = -.454 + i * .159;
      if (j % 2) bottleAt(center, m, x, y, .073);
      else boxed(center, m, j ? 59 : 56, x, y, .009, .125, .348, .183, 0xefe3d0);
    }
  }
  return rear;
}

function decorations(m, overhead, pose, h) {
  const top = new Model(), rand = randomSource(4671);
  const wires = [];
  const unit = top.child([pose.x, h, pose.z], [0, pose.yaw, 0]);
  const led = new THREE.IcosahedronGeometry(.008, 0);
  for (let i = 0; i < 31; i++) {
    const x = (rand() - .5) * 1.37, z = rand() * .916 - .5;
    const path = [[x, 0, z]];
    const n = Math.floor(6 + 13 * rand());
    for (let k = 1; k < n; k++) {
      const point = [x + Math.sin(k * .7 + i) * .032, -k * .056, z + .032 * Math.cos(k * .451)];
      path.push(point);
      if (k % 2) unit.put(led, m.light, point);
    }
    wires.push(path);
  }
  unit.put(tubes(wires, .0015, 3), m.brass, [0, 0, 0]);
  for (const [x, y, tint] of [[-.291, -.739, 0xe4451f], [.322, -.589, 0x136449]]) {
    unit.rod(m.steel, [x, 0, 0], [x, y, 0], .003);
    const disk = unit.child([x, y, 0], [0, x * .75, 0]);
    disk.put(cylinder, m.pack, [0, 0, 0], [.29, .018, .29], [quarter, 0, 0], tint);
    if (x < 0) {
      m.letters(disk, 'LE CADEAU', [0, .051, .011], .418, .118, 'white');
      m.letters(disk, 'PARFAIT', [0, -.047, .011], .331, .118, 'white');
    } else {
      m.letters(disk, 'LE NOËL DES', [0, .047, .011], .395, .103, 'white');
      m.letters(disk, 'GRANDS ENFANTS', [0, -.041, .011], .502, .101, 'white');
    }
  }
  overhead.add(top.finish('Guirlandes de la boutique', false));
}

export function giftCorner(m, place, overhead, room) {
  const { rear, island, back, barrel: barrelPose } = room.exit;
  const h = room.ceiling;
  const wall = (id, pose, w, d) => {
    const panel = new Model();
    panel.box(m.charcoal, [0, h / 2, -.005], [w, h, d - .01]);
    panel.box(m.wood, [0, .065, d / 2 - .006], [w - .002, .13, .012]);
    for (let i = 1; i < w; i++) panel.box(m.frame, [i - w / 2, h / 2, d / 2 - .01], [.009, h, .004]);
    place('sortie-' + id, panel, pose, w, d, h, { fixed: true });
  };
  const a = room.turn + 6.086, b = rear.x - 1.48;
  wall('mur', { x: (a + b) / 2, z: back }, b - a, .105);
  wall('retour', { x: a + 2.032, z: back + .753, yaw: -quarter }, 1.343, .138);
  wall('fond', rear, 4.055, .105);
  // A dark return strip closes the mitre between the two square-ended panels.
  const trim = new Model();
  trim.box(m.frame, [0, h / 2, 0], [.104, h, .034]);
  place('sortie-joint', trim, { x: b + .033, z: back - .071 }, .106, .035, h, { fixed: true });
  const shop = { ...worldOffset(rear, 0, .497), yaw: rear.yaw };
  place('sortie-boutique', packages(m), shop, 3.81, .855, 1.991, { fixed: true });
  place('sortie-champagne', bottlesAndHampers(m, 2), { x: a + 2.934, z: back + .281 },
    1.456, .436, 1.969, { fixed: true });
  place('sortie-cadeaux', plinth(m), island, 1.32, 1.172, 1.351);
  place('sortie-tonneau', barrel(m), barrelPose, .702, .702, 1.093, { radius: .351 });
  decorations(m, overhead, island, h);
}
