import { ExtrudeGeometry, Shape } from 'three';
import { cylinder, plane, randomSource } from '../../../model.js';
import { bevel, disc, fasteners, flat, forward, hoop, soft } from './tools.js';

export function wasteBin(root, m, { w, d }) {
  const bin = root.part('emporter-corps-bac');
  const skin = m.make(
    'bac',
    512,
    768,
    (ctx, W, H) => {
      const rand = randomSource(74);
      ctx.fillStyle = '#383941';
      ctx.fillRect(0, 0, W, H);
      for (let j = 0; j < 1300; j++) {
        ctx.fillStyle = rand() > 0.25 ? 'rgba(189,192,203,.17)' : 'rgba(45,47,57,.32)';
        ctx.fillRect(rand() * W, rand() * H, 0.4 + rand() * 1.2, 0.5 + rand() * 5);
      }
      for (let i = 0; i < 38; i++) {
        const x = rand() * W,
          y = rand() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rand() * 48, y + rand() * 3);
        ctx.lineWidth = 0.83;
        ctx.strokeStyle = 'rgba(209,205,191,.10)';
        ctx.stroke();
      }
    },
    { roughness: 0.74, emissiveIntensity: 0.17 },
  );
  const g = bevel.clone(),
    p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const t = 0.5 + p.getY(j);
    p.setXYZ(j, p.getX(j) * (0.347 + t * 0.161) + 0.021 * (1 - t), p.getY(j) * 0.86, p.getZ(j) * (0.319 + t * 0.078));
  }
  g.computeVertexNormals();
  bin.put(g, skin, [0, 0.43, 0]);
  bin.put(bevel, skin, [0, 0.843, 0], [w - 0.024, 0.057, d - 0.019]);
  bin.put(bevel, skin, [0, 0.882, 0], [w, 0.046, d]);
  bin.put(bevel, m.dark, [0, 0.908, 0], [w - 0.029, 0.014, d - 0.023]);
  const flap = root.part('emporter-volet-bac');
  flap.put(bevel, skin, [0, 0.926, 0.006], [w - 0.059, 0.028, d - 0.059]);
  flap.put(bevel, m.dark, [0, 0.942, 0.006], [w - 0.115, 0.021, d - 0.084]);
  flap.put(soft, skin, [0, 0.956, 0.012], [w - 0.161, 0.023, d - 0.131]);
  for (const s of [-1, 1]) {
    flap.put(soft, skin, [s * 0.161, 0.962, 0.012], [0.088, 0.031, d - 0.123]);
    flap.put(cylinder, m.dark, [s * 0.164, 0.958, -0.189], [0.021, 0.128, 0.021], [0, 0, Math.PI / 2]);
    flap.box(m.dark, [s * 0.19, 0.82, 0.188], [0.023, 0.104, 0.045]);
  }
  flap.rod(m.etched, [-0.23, 0.958, -0.189], [0.23, 0.958, -0.189], 0.01);
  const wheels = root.part('emporter-roues-bac');
  wheels.rod(m.trim, [-0.12, 0.088, -0.223], [-0.12, 0.088, 0.223], 0.011);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 - 0.039);
    wheels.put(cylinder, m.dark, [-0.12, 0.088, z], [0.088, 0.053, 0.088], forward);
    wheels.put(cylinder, skin, [-0.12, 0.088, z + s * 0.027], [0.067, 0.008, 0.067], forward);
    wheels.put(hoop, m.dark, [-0.12, 0.088, z + s * 0.032], [0.059, 0.059, 0.059]);
    disc(wheels, m.etched, -0.12, 0.088, z + s * 0.033, 0.013, 0.007);
  }
}

function airGrille(m) {
  return m.make(
    'perforations',
    512,
    720,
    (c, w, h) => {
      c.fillStyle = '#9b9894';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 25; i++)
        for (let j = 0; j < 16; j++) {
          const x = 16 + j * 31 + (i % 2 ? 15 : 0),
            y = 17 + i * 28;
          // The punched triangles alternate along each stamped row.
          for (const side of [-1, 1]) {
            for (const [dy, color] of [
              [2, '#eae7db'],
              [0, '#332e2d'],
            ]) {
              const cx = x + side * 7.75,
                cy = y + dy;
              c.fillStyle = color;
              c.beginPath();
              c.moveTo(cx - 12, cy - side * 10);
              c.lineTo(cx + 12, cy - side * 10);
              c.lineTo(cx, cy + side * 10.5);
              c.closePath();
              c.fill();
            }
          }
        }
    },
    { roughness: 0.59, emissiveIntensity: 0.08 },
  );
}

export function temperature(part, m, x, y, z) {
  const readout = m.make(
    'thermostat',
    192,
    88,
    (c, w, h) => {
      c.fillStyle = '#141718';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#6ee9f3';
      c.font = 'bold 53px monospace';
      c.fillText('3.7', 30, 62);
      c.font = 'bold 28px Arial';
      c.fillText('°C', 136, 46);
      c.fillStyle = '#ecba70';
      c.fillRect(11, 42, 7, 4);
    },
    { emissiveIntensity: 0.69 },
  );
  part.put(soft, m.dark, [x, y, z], [0.12, 0.049, 0.01]);
  part.put(plane, readout, [x, y, z + 0.0051], [0.093, 0.041, 1]);
  disc(part, m.trim, x + 0.113, y, z, 0.014, 0.007);
}

// The cabinet is hollow above the plinth. A solid block in this zone
// would close off the two openings in the worktop and hide their drains.
export function cupboards(part, m, w, d, h, cuts, vents = []) {
  const pitch = d / 2;
  part.box(m.etched, [0, 0.054, 0], [w - 0.05, 0.108, d - 0.114]);
  part.box(m.inox, [0, 0.138, 0], [w - 0.008, 0.062, d - 0.063]);
  part.box(m.etched, [0, (h + 0.084) / 2, -pitch + 0.016], [w - 0.007, h - 0.177, 0.032]);
  part.box(m.dark, [0, (h + 0.057) / 2, pitch - 0.046], [w - 0.002, h - 0.166, 0.016]);
  for (const s of [-1, 1]) part.box(m.inox, [s * (w / 2 - 0.008), 0.485, -0.015], [0.016, h - 0.147, d - 0.03]);
  const grille = airGrille(m);
  for (let i = 1; i < cuts.length; i++) {
    const span = cuts[i] - cuts[i - 1] - 0.007,
      x = (cuts[i] + cuts[i - 1]) / 2;
    const door = part.part('emporter-facade-inox').child([x, 0, pitch - 0.022]);
    if (vents.includes(i - 1)) {
      const vent = door.part('emporter-aeration');
      vent.put(bevel, m.inox, [0, 0.354, 0], [span, 0.499, 0.039]);
      vent.put(bevel, m.inox, [0, 0.737, 0], [span, 0.258, 0.039]);
      vent.put(plane, grille, [0, 0.348, 0.02], [span * 0.671, 0.372, 1]);
      fasteners(vent, m, 0, 0.348, 0.0201, span * 0.79, 0.396);
      temperature(vent, m, -0.031, 0.791, 0.016);
    } else {
      door.put(bevel, m.inox, [0, 0.467, 0], [span, 0.726, 0.04]);
      door.box(m.etched, [0, 0.849, -0.014], [span, 0.035, 0.018]);
      door.put(bevel, m.trim, [0, 0.823, 0.014], [span - 0.003, 0.019, 0.012]);
    }
  }
}

// The raised shelf stops at the two mitres and is physically continuous
// with the splashback. Depth is measured from the actual display rear.
export function upstand(part, m, { u, w, d, depth }, back, prep) {
  const ledge = depth - d / 2 - back;
  const shape = new Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2 - ledge, ledge);
  shape.lineTo(-w / 2 + ledge, ledge);
  shape.closePath();
  const profile = new ExtrudeGeometry(shape, { depth: 0.121, bevelEnabled: false });
  part.put(profile, m.inox, [0, -0.011, -d / 2], undefined, flat);
  for (const station of prep.filter((item) => item.id.startsWith('balance-'))) {
    const x = u - station.u;
    part.put(plane, m.shade, [x, 0.38, back - depth + 0.0088], [0.615, 0.428, 1]);
  }
  part.box(m.trim, [0, 0.104, -d / 2 + 0.001], [w - 0.01, 0.012, 0.004]);
  // The existing shelf liner stays intact on the sales floor.
  part
    .part('emporter-retour-inox')
    .box(m.polished, [-w / 2 + 0.003, 0.271, -d / 2 + 0.69], [0.006, 0.701, 1.38], undefined, 0x737d89);
  const y = 0.409,
    height = 0.522;
  part.box(
    m.polished,
    [0, y - 0.038, back - depth + 0.004],
    [w - 2 * ledge - 0.002, height, 0.008],
    undefined,
    0x8a96a4,
  );
  for (const i of [-1, 1]) {
    part.box(
      m.polished,
      [i * (w / 2 - ledge * 0.5), 0.365, -d / 2 - ledge * 0.5 + 0.003],
      [ledge * Math.SQRT2 - 0.006, 0.505, 0.006],
      [0, (-i * Math.PI) / 4, 0],
      0x8a96a4,
    );
  }
}
