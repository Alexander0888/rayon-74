import { PlaneGeometry } from 'three';
import { cylinder, plane, randomSource } from '../../../model.js';
import { forward, hoop } from './tools.js';

// Coordinates are measured from the centre of each sheet. Positive relief
// is towards the reader. The loose lower corners curl away from the panel.
export function relief(u, v, bend = 1) {
  const loose = (1 - v) ** 2;
  const corner = loose * (0.34 * u ** 5 + 0.65 * (1 - u) ** 6);
  return (
    bend *
    (0.00022 * Math.sin(13 * u + 4 * v) * Math.sin(3.14 * v) +
      0.00048 * loose +
      0.0028 * corner +
      0.00032 * (2 * u - 1) ** 4 +
      0.00012 * Math.sin(11 * v + 4 * u))
  );
}

function stockPaper(m, id, pixels, lines, print) {
  const sheet = m.make(
    id,
    pixels,
    lines,
    (c, w, h) => {
      const paper = c.createLinearGradient(0, 0, w, h);
      paper.addColorStop(0, '#f2f1ef');
      paper.addColorStop(0.5, '#fffefa');
      paper.addColorStop(1, '#eeedea');
      c.fillStyle = paper;
      c.fillRect(0, 0, w, h);
      c.save();
      print(c, w, h);
      c.restore();
      const grain = randomSource(63);
      for (let i = 0; i < w * h * 0.004; i++) {
        c.fillStyle = grain() > 0.5 ? 'rgba(72,62,59,.034)' : 'rgba(254,250,248,.045)';
        c.fillRect(grain() * w, grain() * h, 1, 1.4);
      }
    },
    { emissiveIntensity: 0, roughness: 0.92 },
  );
  // Diffuse paper must remain legible under the row of bright counter
  // lights. No second screen sprite, cloned sheet or DOM overlay.
  sheet.customProgramCacheKey = () => 'atelier-papier';
  sheet.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 n=normal*mat3(viewMatrix);
      float sheen=.928+.09*n.y+.025*n.x;
      outgoingLight=diffuseColor.rgb*sheen+.034*min(outgoingLight,1.12*diffuseColor.rgb);
      #include <opaque_fragment>
    `,
    );
  };
  return sheet;
}

export function paperKit(m) {
  const mask = m.make(
    'ombre-feuille',
    256,
    256,
    (c, w, h) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = 'rgba(24,20,21,.065)';
        c.fillRect(i, i, w - 2 * i, h - 2 * i);
      }
    },
    { transparent: true, depthWrite: false, emissiveIntensity: 0 },
  );
  const worn = m.make(
    'aimant-use',
    192,
    192,
    (c, w, h) => {
      const rand = randomSource(721);
      c.fillStyle = '#514e4c';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1450; i++) {
        c.fillStyle = i % 2 ? 'rgba(216,204,171,.26)' : 'rgba(25,21,20,.21)';
        c.fillRect(rand() * w, rand() * h, 0.8 + rand() * 3, 0.7 + rand() * 2);
      }
      for (let i = 0; i < 21; i++) {
        c.strokeStyle = 'rgba(202,192,172,.49)';
        c.beginPath();
        c.moveTo(20 + rand() * 80, rand() * h);
        c.lineTo(88 + rand() * 102, rand() * h);
        c.stroke();
      }
    },
    { roughness: 0.52, emissiveIntensity: 0.15 },
  );

  function paper(
    wall,
    { id, x, y, z, w, h, angle = 0, bend = 1, pixels = 896, lines = Math.round((pixels * h) / w), print },
  ) {
    const sheet = wall.part('emporter-feuille-' + id).child([x, y, z], [0, 0, angle]);
    const geo = new PlaneGeometry(w, h, 26, 20);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) position.setZ(i, relief(uv.getX(i), uv.getY(i), bend));
    geo.computeVertexNormals();
    geo.userData.sheet = { id, w, h, bend };
    const mat = stockPaper(m, 'papier-' + id, pixels, lines, print);
    sheet.put(geo, mat, [0, 0, 0]);
    const shadow = sheet.part('emporter-ombre-' + id);
    shadow.put(plane, mask, [0.0019, -0.0026, -0.00059], [w + 0.006, h + 0.006, 1]);
    return sheet;
  }
  function magnet(sheet, x, y, kind = 'dark', r = 0.0145) {
    const pad = sheet.part('emporter-aimant-' + kind).child([x, y, 0.0011]);
    pad.put(plane, m.shade, [0.002, -0.004, -0.00025], [r * 3, r * 3, 1]);
    pad.put(cylinder, m.etched, [0, 0, 0.0009], [r - 0.0005, 0.002, r - 0.0005], forward);
    pad.put(
      cylinder,
      kind === 'worn' ? worn : m.polymer,
      [0, 0, 0.00334],
      [r, 0.0046, r],
      forward,
      kind === 'red' ? 0xc82638 : kind === 'dark' ? 0x34343a : 0xffffff,
    );
    pad.put(
      hoop,
      kind === 'red' ? m.polymer : m.etched,
      [0, 0, 0.0053],
      [r * 0.99, r * 0.99, r * 1.3],
      undefined,
      kind === 'red' ? 0xd92836 : 0xffffff,
    );
  }
  return { paper, magnet };
}
