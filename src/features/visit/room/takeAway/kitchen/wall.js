import { bevel, line } from './tools.js';
import { guide } from './forms.js';
import { cylinder, lathe, plane, randomSource } from '../../../model.js';

export function tileWall(part, m, spec, plan) {
  const { w, d, height: h, u } = spec;
  const kick = 0.06,
    nx = Math.round(w / 0.1),
    ny = 8;
  const dx = w / nx,
    dy = (h - kick) / ny;
  part.box(m.etched, [0, h / 2, -0.008], [w, h, d - 0.016]);
  part.box(m.inox, [0, kick / 2, d / 2 - 0.008], [w, kick, 0.016]);
  const ceramic = m.make(
    'faience',
    128,
    384,
    (c, W, H) => {
      const l = c.createLinearGradient(0, 0, W, 0);
      l.addColorStop(0, '#bbb7b1');
      l.addColorStop(0.021, '#dfdeda');
      l.addColorStop(0.048, '#d4d4d3');
      l.addColorStop(0.947, '#d6d4d2');
      l.addColorStop(0.989, '#ccc8c7');
      l.addColorStop(1, '#b0aeab');
      c.fillStyle = l;
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(94,88,75,.19)';
      c.fillRect(0, 0, W, 2);
      c.fillStyle = 'rgba(255,255,255,.34)';
      c.fillRect(0, H - 3, W, 2);
    },
    { roughness: 0.23, metalness: 0.06, emissiveIntensity: 0.12 },
  );
  const rand = randomSource(173);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const tint = [0xfdfbf9, 0xfaf9f7, 0xfdfdfb, 0xffffff][Math.floor(rand() * 4)];
      part.box(
        ceramic,
        [(i + 0.5) * dx - w / 2, kick + (j + 0.5) * dy, d / 2 - 0.008],
        [dx - 0.0014, dy - 0.0015, 0.016],
        undefined,
        tint,
      );
    }
  function pipe(id, offset, bottom, r) {
    const fixture = plan.units.find((part) => part.id === 'emporter-' + id);
    const x = fixture.u - u + offset,
      z = d / 2 + r + 0.003;
    const supply = part.part('emporter-arrivee-' + id);
    supply.rod(m.trim, [x, bottom, z], [x, h, z], r);
    for (const y of [bottom + 0.032, h - 0.056])
      supply.put(cylinder, m.etched, [x, y, z], [r + 0.003, 0.018, r + 0.003]);
  }
  pipe('plonge', 0.201, 1.809, 0.012);
  pipe('plancha', -0.011, 1.118, 0.009);
  pipe('presse-agrumes', 0.211, 1.827, 0.012);
  // A ladle and a solid turner hang above the plug at the entrance.
  const press = plan.units.find((s) => s.id === 'emporter-plancha');
  const rail = part.part('emporter-suspension').child([press.u - u - 0.13, 1.836, d / 2]);
  rail.rod(m.trim, [-0.216, 0, 0.036], [0.228, 0, 0.036], 0.007);
  for (const s of [-1, 1]) {
    rail.rod(m.trim, [s * 0.202, 0, 0], [s * 0.202, 0, 0.036], 0.009);
    const tool = rail.child([s * 0.059, 0, 0.027], [0, 0, s * 0.079]);
    line(
      tool,
      m.polished,
      0.004,
      [
        [0, -0.045, 0.01],
        [0, 0.005, -0.001],
        [0, 0.01, 0.014],
        [0, -0.007, 0.028],
      ],
      16,
    );
    tool.rod(m.etched, [0, -0.038, 0.01], [0, -0.336, 0.054], 0.008);
    tool.rod(m.dark, [0, -0.039, 0.01], [0, -0.209, 0.036], 0.01);
    if (s > 0) {
      tool.put(
        lathe(
          [
            [0, 0],
            [0.032, 0.006],
            [0.045, 0.024],
            [0.05, 0.041],
            [0.047, 0.042],
            [0.04, 0.024],
            [0.031, 0.01],
            [0, 0.004],
          ],
          24,
        ),
        m.trim,
        [0, -0.349, 0.037],
        [1, 1, 1],
        [1.03, 0, 0],
      );
    } else {
      tool.put(bevel, m.inox, [0, -0.376, 0.076], [0.078, 0.116, 0.007], [-0.424, 0.132, 0]);
    }
  }
  const note = m.paper.paper(part.child([0, 0, d / 2]), {
    id: 'rappel-contact',
    x: press.u - u - 0.464,
    y: 1.376,
    z: 0.002,
    w: 0.152,
    h: 0.212,
    angle: -0.016,
    pixels: 800,
    lines: 1129,
    print: (c, w, h) => guide(c, w, h, 'contact'),
  });
  for (const s of [-1, 1])
    note.part('emporter-fixation').put(plane, m.pane, [s * 0.058, 0.091, 0.001], [0.037, 0.01, 1], [0, 0, s * 0.18]);
  const wash = plan.units.find((s) => s.id === 'emporter-plonge');
  // Soft contact on the tiles, cast slightly to the right by each dispenser.
  for (const [x, y, w, h] of [
    [0.099, 1.397, 0.26, 0.419],
    [0.438, 1.426, 0.354, 0.504],
    [-0.476, 1.128, 0.274, 0.273],
  ]) {
    part.put(plane, m.shade, [wash.u - u + x, y, d / 2 + 0.001], [w, h, 1]);
  }
}
