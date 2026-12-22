import { Model, cylinder, lathe, plane } from '../model.js';
import { quarter, room } from './plan.js';

const wine = lathe([[0, 0], [0.037, 0], [0.038, 0.204], [0.035, 0.226], [0.015, 0.244],
  [0.013, 0.319], [0, 0.319]], 12);

export function bottles(model, m, count, y, z) {
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5 - count / 2) * 0.092;
    model.put(wine, m.pack, [x, y, z], undefined, undefined, i % 3 ? 0x242621 : 0x373322);
    model.put(cylinder, m.cream, [x, y + 0.12, z], [0.039, 0.084, 0.039]);
    model.put(cylinder, m.pack, [x, y + 0.309, z], [0.014, 0.041, 0.014], undefined, i % 2 ? 0xb39a67 : 0x782b28);
  }
}

function wrapping(m) {
  return m.print(768, 256, (ctx, w, h) => {
    ctx.fillStyle = '#16362d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbecbf';
    for (let y = 12; y < h; y += 34) for (let x = 16; x < w; x += 47) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#9c0d1d';
    ctx.fillRect(w * 0.438, 0, 83, h);
    ctx.fillRect(0, h * 0.36, w, 74);
    ctx.translate(w * 0.5, h * 0.5);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(77, 115); ctx.lineTo(137, 74); ctx.closePath();
      ctx.fillStyle = '#780b19'; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 2); ctx.bezierCurveTo(71, -132, 228, -78, 154, 12);
      ctx.quadraticCurveTo(132, 73, 0, 2);
      ctx.fillStyle = '#cd142e'; ctx.fill();
      ctx.beginPath();
      ctx.ellipse(107, 13, 53, 19, -0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#610817'; ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#df1730';
    ctx.fillRect(-36, -41, 72, 82);
  });
}

const caseWidth = 1.24;

function freezer(m, ribbon) {
  const root = new Model();
  const unit = root.child([0, 0, 0], undefined, [caseWidth / 1.48, 1, 1]);
  unit.box(m.frame, [0, 0.059, 0], [1.396, 0.118, 1.377]);
  unit.box(m.dark, [0, 0.339, 0], [1.47, 0.495, 1.415]);
  unit.box(m.steel, [0, 0.581, 0], [1.48, 0.045, 1.43]);
  for (const s of [-1, 1]) {
    unit.put(plane, ribbon, [0, 0.325, s * 0.71], [1.452, 0.457, 1], [0, s < 0 ? Math.PI : 0, 0]);
    unit.put(plane, ribbon, [s * 0.736, 0.325, 0], [1.401, 0.457, 1], [0, s * quarter, 0]);
    unit.box(m.glass, [s * 0.73, 0.794, 0], [0.014, 0.399, 1.414]);
    unit.box(m.glass, [0, 0.794, s * 0.697], [1.45, 0.399, 0.013]);
    unit.box(m.frame, [s * 0.73, 0.989, 0], [0.019, 0.04, 1.42]);
    unit.box(m.frame, [0, 0.989, s * 0.69], [1.46, 0.04, 0.032]);
    unit.box(m.led, [0, 0.969, s * 0.662], [1.405, 0.007, 0.014]);
    unit.box(m.glass, [0, 0.976, s * 0.34], [1.45, 0.013, 0.675]);
    for (const t of [-1, 1]) unit.box(m.frame, [t * 0.72, 0.793, s * 0.693], [0.022, 0.404, 0.023]);
  }
  unit.box(m.frame, [0, 0.987, 0], [1.45, 0.034, 0.038]);
  // Only the packing volumes are known from the two overview photographs.
  for (const x of [-0.495, -0.165, 0.165, 0.495]) for (let i = -2; i <= 2; i++) {
    unit.box(m.pack, [x, 0.674, i * 0.251], [0.307, 0.139, 0.228], undefined, 0x282521);
    unit.box(m.plain, [x, 0.75, i * 0.251], [0.274, 0.009, 0.196], undefined, i % 2 ? 0xaa9362 : 0xdbba7e);
    unit.box(m.cream, [x, 0.761, i * 0.251], [0.055, 0.01, 0.215]);
  }
  return root;
}

export function seasonalStand(m, place, overhead) {
  const { christmasX: x, christmasZ: z } = room;
  const ribbon = wrapping(m);
  // The case next to the barrel stands about two thirds of a tile forward.
  for (const [id, offset, inset] of [['left', 1.48, 0.38], ['right-a', -2.018, 0.38], ['right-b', -3.296, 0]]) {
    place('noel-case-' + id, freezer(m, ribbon), { x: x - inset, z: z + offset, yaw: quarter },
      caseWidth, 1.43, 1.02, { type: 'noel-case' });
  }
  const packages = new Model();
  packages.box(m.frame, [0, 0.044, 0], [0.637, 0.088, 1.134]);
  for (const x of [-0.151, 0, 0.151]) for (const z of [-0.389, -0.19, 0.009, 0.207, 0.407]) {
    const height = Math.round(2.5 - z * 3);
    for (let row = 0; row < height; row++) {
      packages.box(m.cream, [x, 0.211 + row * 0.249, z], [0.143, 0.247, 0.195]);
      packages.box(m.brass, [x + 0.032, 0.211 + row * 0.249, z], [0.008, 0.25, 0.198]);
    }
  }
  place('noel-gifts', packages, { x: x + 0.139, z: z - 1.006, yaw: quarter }, 0.647, 1.15, 1.17);
  const barrel = new Model();
  barrel.put(cylinder, m.oak, [0, 0.397, 0], [0.349, 0.794, 0.349]);
  for (const y of [0.099, 0.652, 0.752]) barrel.put(cylinder, m.iron, [0, y, 0], [0.353, 0.042, 0.353]);
  for (const row of [-0.17, -0.056, 0.06, 0.173]) bottles(barrel, m, 5, 0.8, row);
  for (const [x, z, count] of [[-0.22, 0.41, 2], [0.074, 0.458, 3], [0.329, 0.294, 2]]) {
    for (let j = 0; j < count; j++) {
      const pack = barrel.child([x, 0.135 + j * 0.267, z], [0, x - 0.065 * j, 0]);
      pack.box(m.pack, [0, 0, 0], [0.213, 0.265, 0.154], undefined, j % 2 ? 0x474a34 : 0x262a23);
      pack.box(m.brass, [0, 0.022, 0.078], [0.117, 0.018, 0.002]);
    }
  }
  place('noel-barrel', barrel, { x: x + 0.304, z: z - 4.39, yaw: quarter }, 0.93, 1.09, 1.131);
  const wineShelf = new Model();
  for (const x of [-0.342, 0.342]) for (const z of [-0.19, 0.19]) {
    wineShelf.box(m.frame, [x, 0.684, z], [0.026, 1.37, 0.026]);
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.136 + i * 0.37;
    wineShelf.box(m.frame, [0, y, 0], [0.714, 0.036, 0.424]);
    for (const dz of [-0.084, 0.054]) bottles(wineShelf, m, 7, y + 0.017, dz);
  }
  place('noel-wine', wineShelf, { x: x - 0.54, z: z - 4.326, yaw: quarter },
    0.732, 0.456, 1.601, { type: 'wine-shelf' });
  const signs = new Model();
  for (const [offset, color, lines] of [[-1.44, 0x17503d, ['LE NOËL', 'GRANDS', 'ENFANTS']], [-2.219, 0xac291e, ['LE CADEAU', 'PARFAIT']]]) {
    const medallion = signs.child([x + 0.76, 2.452, z + offset], [0, quarter, 0]);
    medallion.rod(m.steel, [0, 0.32, 0], [0, room.ceiling - 2.452, 0], 0.0035);
    medallion.put(cylinder, m.plain, [0, 0, 0], [0.36, 0.019, 0.36], [quarter, 0, 0], color);
    lines.forEach((text, i) => m.letters(medallion, text, [0, (lines.length - 1) * 0.054 - i * 0.108, 0.011], text.length * 0.052, 0.154, 'white'));
  }
  overhead.add(signs.finish('Décor de Noël', false));
}
