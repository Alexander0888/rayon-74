import { ExtrudeGeometry, Shape } from 'three';
import { Model, cylinder, lathe, tau, tubes } from '../../../model.js';
import { bevel, flat, hoop, line } from './tools.js';

function gauze(m) {
  return m.make(
    'tamis',
    1024,
    384,
    (ctx, w, h) => {
      ctx.fillStyle = '#443930';
      ctx.fillRect(0, 0, w, h);
      for (let i = -h; i < w + h; i += 6) {
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + s * h, h);
          ctx.lineWidth = 2;
          ctx.strokeStyle = s === 1 ? '#a9a090' : '#807969';
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(i + 1.5, 0);
          ctx.lineTo(i + 1.5 + s * h, h);
          ctx.lineWidth = 0.84;
          ctx.strokeStyle = '#cfbfac';
          ctx.stroke();
        }
      }
      const light = ctx.createLinearGradient(0, 0, w, 0);
      for (const x of [0, 0.25, 0.5, 0.75, 1])
        light.addColorStop(x, x === 0.25 || x === 0.75 ? 'rgba(239,216,156,.17)' : 'rgba(31,24,17,.56)');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, w, h);
    },
    { roughness: 0.57, metalness: 0.38, emissiveIntensity: 0.12 },
  );
}

function intakes(root, m, { bottom, filterCenters, filterDepth, filterDrop }) {
  const mesh = gauze(m);
  for (const u of filterCenters) {
    const filter = root.part('emporter-filtre').child([u, bottom, -filterDepth]);
    const span = filterDrop - 0.072,
      mid = -0.047 - span / 2;
    filter.put(cylinder, mesh, [0, mid, 0], [0.099, span, 0.099]);
    const cage = filter.part('emporter-bague-filtre');
    for (let i = 0; i < 4; i++) {
      const rail = cage.child([0, mid, 0], [0, (i * tau) / 4 + 0.1, 0]);
      rail.box(m.trim, [0, 0, 0.099], [0.007, span, 0.005]);
    }
    for (const [y, r, h] of [
      [-0.039, 0.126, 0.012],
      [-0.052, 0.109, 0.017],
      [-filterDrop + 0.024, 0.108, 0.033],
    ]) {
      cage.put(cylinder, m.polished, [0, y, 0], [r, h, r]);
      cage.put(hoop, m.trim, [0, y - h * 0.434, 0], [r, r, r], flat);
    }
    cage.put(cylinder, m.etched, [0, -filterDrop + 0.008, 0], [0.099, 0.01, 0.099]);
    cage.put(cylinder, m.trim, [0, -filterDrop + 0.002, 0], [0.017, 0.004, 0.017]);
  }
}

// Spare tools are also attached to the overhead group. The collision solver
// uses the same meshes as the rendered supports and exhausts.
function spareRack(root, m, grill) {
  // The wire supports sit behind the flue. They rest on the top cover
  // rather than touching the hot door or borrowing a counter tray.
  const rack = root.part('emporter-support-broches').child([grill.u - 0.05, grill.height, -grill.depth - 0.221]);
  rack.put(bevel, m.trim, [0, 0.004, 0], [0.515, 0.008, 0.183]);
  const wire = [];
  for (let i = -3; i <= 3; i++) {
    const x = 0.068 * i,
      h = i % 2 ? 0.131 : 0.158;
    wire.push([
      [x, 0.008, -0.072],
      [x, h, -0.061],
      [x, h, 0.054],
      [x, 0.008, 0.066],
    ]);
  }
  for (const z of [-0.072, 0.066])
    wire.push([
      [-0.222, 0.01, z],
      [0.222, 0.01, z],
    ]);
  rack.put(tubes(wire, 0.003, 6), m.polished, [0, 0, 0]);
  rack.rod(m.polished, [-0.24, 0.179, 0.017], [-0.034, 0.179, 0.017], 0.021);
  for (const x of [-0.235, -0.04])
    rack.put(bevel, m.trim, [x, 0.179, 0.017], [0.019, 0.042, 0.046], [0.33, 0.16, -0.04]);
}

export function canopy(m, { origin, hood, units }, ceiling) {
  const root = new Model().part('emporter-hotte');
  const { u0, u1, front, rear, bottom, top } = hood;
  const width = u1 - u0,
    depth = rear - front,
    h = top - bottom,
    half = width / 2;
  const center = (u1 + u0) / 2;
  const body = root.child([center, bottom, -(front + rear) / 2]);
  const shape = new Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, h - 0.106);
  shape.bezierCurveTo(half * 0.53, h + 0.035, -half * 0.53, h + 0.035, -half, h - 0.106);
  shape.closePath();
  const cover = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  body.put(cover, m.inox, [0, 0, -depth / 2]);
  body.box(m.inox, [0, -0.016, 0], [width - 0.054, 0.032, depth - 0.054]);
  for (const s of [-1, 1]) {
    const edge = s * (depth / 2 - 0.015);
    body.put(bevel, m.trim, [0, -0.012, edge], [width, 0.029, 0.03]);
    body.put(bevel, m.trim, [s * (half - 0.012), -0.013, 0], [0.024, 0.027, depth]);
    body.box(m.etched, [s * half, 0.25, 0], [0.002, 0.013, depth - 0.002]);
    const arc = shape
      .getPoints(24)
      .slice(2, -1)
      .map((p) => [p.x, p.y - 0.007, edge + s * 0.0085]);
    line(body, m.trim, 0.006, arc);
    body.box(m.polished, [0, 0.059, edge + s * 0.015], [width - 0.002, 0.009, 0.002]);
    for (const end of [-1, 1]) {
      const x = center + s * (half - 0.117),
        z = -(front + rear) / 2 + end * (depth / 2 - 0.073);
      root.rod(m.trim, [x, top - 0.093, z], [x, ceiling, z], 0.005);
      root.put(cylinder, m.etched, [x, top - 0.049, z], [0.012, 0.049, 0.012]);
    }
    const lamp = body.part('emporter-spot-hotte').child([s * 0.554, -0.037, depth / 2 - 0.23]);
    lamp.put(cylinder, m.polished, [0, 0, 0], [0.086, 0.016, 0.086]);
    lamp.put(cylinder, m.etched, [0, -0.01, 0], [0.076, 0.006, 0.076]);
    lamp.put(cylinder, m.led, [0, -0.014, 0], [0.062, 0.004, 0.062]);
    lamp.put(hoop, m.trim, [0, -0.014, 0], [0.065, 0.065, 0.065], flat);
  }
  intakes(root, m, hood);
  const ducts = root.part('emporter-conduits');
  for (const u of hood.risers) {
    const z = -hood.riserDepth;
    ducts.rod(m.dark, [u, top - 0.035, z], [u, ceiling, z], 0.168);
    ducts.put(cylinder, m.etched, [u, top + 0.007, z], [0.18, 0.075, 0.18]);
    const seams = [];
    for (let h = top + 0.077; h < ceiling - 0.01; h += 0.051) {
      seams.push(
        Array.from({ length: 29 }, (_, i) => [
          u + Math.sin((tau * i) / 28) * 0.168,
          h,
          z + Math.cos((tau * i) / 28) * 0.168,
        ]),
      );
    }
    if (seams.length) ducts.put(tubes(seams, 0.004, 4), m.dark, [0, 0, 0]);
  }
  const grill = units.find((s) => s.id === 'emporter-rotissoire');
  spareRack(root, m, grill);
  const pipe = root.part('emporter-conduit-rotissoire').child([grill.u - 0.052, grill.height, -grill.depth]);
  pipe.put(
    lathe(
      [
        [0.095, 0],
        [0.095, 0.026],
        [0.104, 0.033],
        [0.104, 0.044],
        [0.091, 0.05],
        [0.058, 0.115],
        [0.059, 0.126],
        [0.056, 0.128],
      ],
      32,
    ),
    m.trim,
    [0, 0, 0],
  );
  const length = ceiling - grill.height;
  pipe.rod(m.inox, [0, 0.115, 0], [0, length, 0], 0.056);
  const spiral = Array.from({ length: 191 }, (_, i) => {
    const y = 0.123 + (i * (length - 0.126)) / 190;
    return [0.056 * Math.sin((tau * y) / 0.205), y, 0.056 * Math.cos((tau * y) / 0.205)];
  });
  line(pipe, m.etched, 0.002, spiral, 0, 5);
  const node = root.finish('emporter-hotte', false);
  node.position.set(origin.x, 0, origin.z);
  node.rotation.y = origin.yaw;
  return node;
}
