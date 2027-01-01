import { ball, cylinder, plane } from '../../../model.js';
import { bevel, caster, disc, fasteners, frame, handle, line, soft } from './tools.js';
import { rotors, spindle } from './spits.js';

function panel(part, m) {
  const plate = m.make(
    'master',
    384,
    2048,
    (c, w, h) => {
      c.fillStyle = '#242124';
      c.fillRect(0, 0, w, h);
      c.textAlign = 'center';
      c.fillStyle = '#e4e3df';
      c.font = 'bold 65px Arial';
      c.fillText('CB', 192, 105);
      c.fillRect(95, 124, 194, 4);
      c.fillStyle = '#d14934';
      c.fillRect(198, 133, 91, 7);
      c.save();
      c.translate(192, 311);
      c.scale(1.27, 1.27);
      c.lineCap = c.lineJoin = 'round';
      c.lineWidth = 7;
      c.strokeStyle = '#f36721';
      c.beginPath();
      c.moveTo(-39, 43);
      c.bezierCurveTo(-46, 15, -101, -15, -56, -44);
      c.bezierCurveTo(-33, -61, -17, -42, -10, -42);
      c.bezierCurveTo(26, -68, 52, -46, 64, -41);
      c.lineTo(69, -22);
      c.lineTo(80, -13);
      c.quadraticCurveTo(93, 40, 58, 43);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(-57, -42);
      c.lineTo(-84, -70);
      c.stroke();
      c.fillStyle = c.strokeStyle;
      for (const [x, y] of [
        [-88, -65],
        [-79, -75],
      ]) {
        c.beginPath();
        c.arc(x, y, 8, 0, 6.3);
        c.fill();
      }
      c.strokeStyle = '#ffcc34';
      c.lineWidth = 5;
      for (const x of [-21, 0, 21]) {
        c.beginPath();
        c.moveTo(x, -65);
        c.bezierCurveTo(x - 3, -77, x + 16, -73, x, -92);
        c.stroke();
      }
      c.restore();
      c.font = '300 97px "Helvetica Neue",Arial';
      c.fillStyle = '#f3f2e9';
      c.fillText('chicken', 192, 477, 345);
      c.fillText('master', 192, 563, 345);
      c.fillStyle = '#d7532c';
      c.fillRect(42, 609, 300, 4);
      c.fillStyle = '#e0ddd8';
      c.font = '34px Arial';
      for (const [x, y, t] of [
        [108, 1313, '☼'],
        [269, 1313, '⟷'],
        [108, 1496, 'marche'],
        [269, 1496, '0 / 1'],
      ])
        c.fillText(t, x, y);
      c.font = 'bold 32px Arial';
      c.fillText('ARRÊT', 192, 1718);
    },
    { emissiveIntensity: 0.12 },
  );
  part.put(bevel, m.dark, [0, 1.395, 0.286], [0.158, 0.841, 0.025]);
  part.put(plane, plate, [0, 1.39, 0.301], [0.151, 0.804, 1]);
  const screen = m.make(
    'minuterie',
    256,
    382,
    (c, w, h) => {
      c.fillStyle = '#12181c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b8c1bc';
      c.textAlign = 'center';
      c.font = '23px Arial';
      c.fillText('RÔTISSERIE', 128, 60);
      c.fillStyle = '#f7b562';
      c.font = 'bold 54px monospace';
      c.fillText('184°', 128, 152);
      c.font = '45px monospace';
      c.fillStyle = '#e5e9d5';
      c.fillText('00:32', 128, 249);
      c.fillStyle = '#8ac994';
      c.fillRect(32, 294, 128, 6);
      c.fillStyle = '#455253';
      c.fillRect(160, 294, 62, 6);
    },
    { emissiveIntensity: 0.57 },
  );
  part.put(soft, m.enamel, [0, 1.422, 0.306], [0.132, 0.243, 0.02]);
  part.put(plane, screen, [0, 1.423, 0.3162], [0.101, 0.163, 1]);
  for (const [x, y, color] of [
    [-0.033, 1.244, 0xf1eee6],
    [0.033, 1.244, 0x207cce],
    [-0.033, 1.17, 0x28b549],
    [0.033, 1.17, 0x29282a],
  ]) {
    disc(part, m.polished, x, y, 0.303, 0.021, 0.008);
    disc(part, m.dark, x, y, 0.31, 0.018, 0.01);
    disc(part, m.polymer, x, y, 0.316, 0.014, 0.009, color);
  }
  part.put(bevel, m.polymer, [0.033, 1.17, 0.324], [0.01, 0.037, 0.009], [0, 0, 0.69], 0xd14034);
  const mushroom = part.part('emporter-arret-gril');
  disc(mushroom, m.polymer, 0, 1.069, 0.305, 0.043, 0.012, 0xf5c51b);
  disc(mushroom, m.polymer, 0, 1.069, 0.325, 0.019, 0.037, 0xd61729);
  disc(mushroom, m.polymer, 0, 1.069, 0.345, 0.031, 0.021, 0xf02b31);
  mushroom.put(ball, m.polymer, [0, 1.069, 0.355], [0.031, 0.031, 0.006], undefined, 0xe61d23);
  disc(part, m.trim, 0, 0.89, 0.303, 0.033, 0.005);
  disc(part, m.polymer, 0, 0.89, 0.307, 0.03, 0.003, 0x217bb5);
  for (const i of [-1, 1]) part.box(m.cream, [i * 0.009, 0.89, 0.31], [0.015, 0.021, 0.002], [0, 0, i * 0.13]);
}

function gloves(model, m) {
  for (const [z, angle] of [
    [0.018, 0.055],
    [0.17, -0.038],
  ]) {
    const hook = model.part('emporter-crochet');
    hook.rod(m.trim, [-0.5, 1.787, z], [-0.565, 1.787, z], 0.005);
    hook.rod(m.trim, [-0.565, 1.787, z], [-0.565, 1.808, z], 0.005);
    const glove = model.part('emporter-manique').child([-0.559, 1.789, z], [angle, 0, 0.042]);
    line(
      glove,
      m.dark,
      0.004,
      [
        [0, -0.07, -0.026],
        [0, 0.002, 0],
        [0, -0.07, 0.026],
      ],
      14,
    );
    glove.put(soft, m.dark, [0, -0.117, 0], [0.032, 0.135, 0.099]);
    glove.put(soft, m.polymer, [0, -0.254, 0], [0.035, 0.186, 0.094], undefined, 0xe86c13);
    glove.put(ball, m.polymer, [0, -0.333, 0], [0.017, 0.052, 0.046], undefined, 0xd65313);
    glove.put(ball, m.polymer, [-0.009, -0.235, 0.044], [0.019, 0.064, 0.024], [0.29, 0, 0], 0xe15912);
    for (let i = -3; i <= 3; i++)
      glove.box(m.polymer, [-0.017, -0.263, 0.012 * i], [0.002, 0.122, 0.002], undefined, 0xc84f12);
  }
}

function cupboard(model, m) {
  const base = model.part('emporter-pied-gril');
  for (const s of [-1, 1]) for (const t of [-1, 1]) caster(base, m, s * 0.434, t * 0.274, 0.04, 0.18 * s, 0x963722);
  base.box(m.etched, [0, 0.45, -0.052], [0.976, 0.7, 0.653]);
  base.box(m.inox, [0, 0.11, -0.037], [0.992, 0.02, 0.693]);
  base.box(m.dark, [0, 0.451, 0.282], [0.803, 0.685, 0.02]);
  for (const side of [-1, 1]) {
    const door = model.part('emporter-porte-basse');
    door.put(bevel, m.inox, [side * 0.444, 0.456, 0.283], [0.101, 0.697, 0.048]);
    door.put(bevel, m.inox, [side * 0.198, 0.456, 0.307], [0.381, 0.687, 0.035]);
    door.box(m.polished, [side * 0.013, 0.453, 0.347], [0.011, 0.674, 0.056]);
    for (const y of [0.169, 0.739]) {
      door.put(soft, m.dark, [side * 0.391, y, 0.328], [0.043, 0.061, 0.015]);
      door.put(cylinder, m.dark, [side * 0.391, y, 0.338], [0.008, 0.048, 0.008]);
    }
  }
  base.box(m.inox, [0, 0.823, -0.031], [1.007, 0.046, 0.714]);
  base.rod(m.trim, [-0.487, 0.136, 0.263], [-0.487, 0.719, 0.263], 0.011);
  base.rod(m.dark, [-0.487, 0.524, 0.263], [-0.487, 0.724, 0.263], 0.017);
}

export function rotisserie(model, m, { w, d, height: h }) {
  cupboard(model, m);
  const { x, y } = spindle;
  const wall = model.part('emporter-chambre');
  wall.box(m.etched, [0, 1.37, -d / 2 + 0.023], [w - 0.004, 1.048, 0.046]);
  wall.box(m.hearth, [x, y, -0.343], [0.791, 0.75, 0.009]);
  wall.box(m.inox, [-0.486, 1.373, -0.031], [0.038, 1.067, 0.634]);
  wall.box(m.inox, [0.415, 1.373, -0.042], [0.18, 1.067, 0.612]);
  for (const s of [-1, 1]) {
    wall.box(m.hearth, [x + s * 0.392, y, -0.04], [0.005, 0.765, 0.622]);
    wall.box(m.hearth, [x, y + s * 0.307, -0.304], [0.782, 0.122, 0.117], [s * 0.74, 0, 0]);
  }
  wall.box(m.hearth, [x, 1.023, -0.023], [0.79, 0.02, 0.632]);
  for (const s of [-1, 1]) {
    wall.box(m.trim, [x + s * 0.369, 1.037, -0.017], [0.009, 0.011, 0.588]);
    wall.box(m.trim, [x, 1.037, -0.017 + s * 0.292], [0.742, 0.011, 0.009]);
  }
  wall.put(plane, m.contact, [x, 1.034, -0.039], [0.772, 0.579, 1], [-Math.PI / 2, 0, 0]);
  wall.box(m.inox, [x, 0.926, -0.032], [0.855, 0.174, 0.699]);
  wall.put(bevel, m.inox, [x, 0.908, 0.333], [0.836, 0.139, 0.047]);
  wall.put(bevel, m.polished, [x, 0.991, 0.336], [0.848, 0.025, 0.081]);
  wall.box(m.etched, [0.416, 0.907, 0.275], [0.176, 0.176, 0.05]);
  wall.box(m.hearth, [x, 1.774, -0.035], [0.796, 0.019, 0.632]);
  wall.box(m.inox, [0, 1.837, -0.035], [w, 0.119, 0.683]);
  wall.put(bevel, m.trim, [0, h - 0.012, -0.034], [w, 0.024, 0.689]);
  for (const s of [-1, 1]) {
    const lamp = wall.part('emporter-lumiere-gril');
    lamp.rod(m.hearth, [x - 0.38, 1.747, s * 0.204 - 0.028], [x + 0.38, 1.747, s * 0.204 - 0.028], 0.018);
    lamp.rod(m.amber, [x - 0.369, 1.734, s * 0.204 - 0.028], [x + 0.369, 1.734, s * 0.204 - 0.028], 0.012);
  }
  rotors(model, m);
  const door = model.part('emporter-vitre-gril');
  frame(door, m.dark, x, y, 0.278, 0.851, 0.822, 0.052, 0.022);
  frame(door, m.trim, x, y, 0.304, 0.853, 0.84, 0.036, 0.035);
  frame(door, m.enamel, x, y, 0.299, 0.791, 0.78, 0.019, 0.009);
  door.put(plane, m.pane, [x, y, 0.303], [0.772, 0.757, 1]);
  for (const i of [-1, 1]) {
    const cy = y + i * 0.294;
    door.put(cylinder, m.polished, [-0.489, cy, 0.306], [0.014, 0.082, 0.015]);
    fasteners(door, m, -0.477, cy, 0.324, 0.018, 0.049);
  }
  handle(door, m, 0.324, 1.345, 0.305, 0.241);
  panel(model.part('emporter-panneau-gril').child([0.419, 0, 0]), m);
  gloves(model, m);
}
