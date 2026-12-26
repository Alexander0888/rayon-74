import { Model, cylinder, randomSource } from '../../model.js';
import { entrance, featured, bookTable, games } from './books.js';
import { accessories, cookware, panBay, table } from './cookware.js';
import { parquet } from './parquet.js';

const across = -Math.PI / 2;

// Only the first bays are modelled individually. Fade the silhouettes
// beyond the bookshop, in world space, without changing the market fog.
function distanceMaterial(m, edge) {
  const mat = m.material({ roughness: .78 });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float depthFnac;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      depthFnac = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).x - ${edge.toFixed(3)};
    `);
    shader.fragmentShader = 'varying float depthFnac;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
      #include <fog_fragment>
      float mist = .95*smoothstep(3.98,9.1,depthFnac);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor+vec3(.043,.035,.027), mist);
    `);
  };
  return mat;
}

function background(place, m, { bounds, exit, ceiling }, rig) {
  const { oak, right } = exit;
  const distant = distanceMaterial(m, oak.x);
  const rng = randomSource(472);
  const palette = [0xe2c490, 0x163245, 0x8c283b, 0x442c32, 0xb18b52, 0x535f67, 0xeee0cf];
  function bays(count, tall, books) {
    const store = new Model();
    for (let i = 0; i < count; i++) {
      const unit = store.child([(i + .5 - count / 2) * 1.161, 0, 0]);
      unit.box(distant, [0, tall * .176, -.249], [1.151, tall * .352, .038], undefined, 0x3e3833);
      for (let j = 0; j < tall; j++) {
        const y = .121 + j * .346;
        unit.box(distant, [0, y - .019, .004], [1.159, .038, .534], undefined, 0xe4ded5);
        const n = books ? 19 : 5;
        for (let k = 0; k < n; k++) {
          const w = 1.139 / n, x = (k + .5 - n / 2) * w, h = .185 + rng() * .112;
          unit.box(distant, [x, y + h / 2, .109], [w - .004, h, .299], undefined, palette[Math.floor(rng() * palette.length)]);
          unit.box(distant, [x, y + h * .62, .26], [w * .743, books ? .011 : .054, .004], undefined, 0xeee6d5);
        }
      }
    }
    return store;
  }
  for (const [id, x, z, n, tier, books] of [
    ['fnac-romans', bounds.right - 2.574, right + 1.741, 2, 6, true],
    ['fnac-cuisine', bounds.right - 2.945, oak.z + 2.464, 2, 4, false],
    ['fnac-maison', bounds.right - 2.984, oak.end - 2.195, 3, 5, false],
    ['fnac-rayons', bounds.right - .486, right + 7.425, 12, 6, false],
  ]) {
    place(id, bays(n, tier, books), { x, z, yaw: across }, n * 1.162, .556, tier * .352 + .046, { fixed: true });
  }
  const backdrop = new Model();
  backdrop.box(distant, [0, 1.629, 0], [14.357, 3.258, .053]);
  place('fnac-fond', backdrop, { x: bounds.right - .071, z: right + 7.613, yaw: across },
    14.357, .06, 3.258, { fixed: true });
  for (let i = 0; i < 4; i++) {
    const x = oak.x + .573 + i * 2.183;
    rig.box(m.satin, [x, ceiling - .081, oak.z + 4.655], [.036, .028, 12.64]);
    for (let k = 0; k < 8; k++) {
      const spot = rig.child([x, ceiling - .098, oak.z - .98 + k * 1.61], [.19, rng() * 6.28, 0]);
      spot.put(cylinder, m.tile, [0, -.081, 0], [.051, .162, .051]);
      spot.put(cylinder, m.led, [0, -.163, 0], [.043, .004, .043]);
    }
  }
}

export function retail(m, { corner, place, overhead, room }) {
  const { oak, post, coffee } = room.exit;
  const { x, z, bevel } = oak;
  const rig = new Model();
  parquet(corner, m, room);
  const fixed = (id, model, pose, w, d, h) => place(id, model, pose, w, d, h, { fixed: true });
  fixed('fnac-enseigne', entrance(m), { x: x + .234, z: z + .308, yaw: across }, .568, .254, 2.389);
  fixed('fnac-actualite', featured(m), { x: x + 1.988, z: z - .657, yaw: across }, 1.846, .578, 1.416);
  fixed('fnac-livres', bookTable(m), { x: x + 3.552, z: z - 1.086, yaw: Math.PI }, 2.472, 1.009, 1.232);
  fixed('fnac-jeux', games(m), { x: x + bevel - .319, z: z - bevel + .696, yaw: -3 * Math.PI / 4 },
    1.017, .411, 2.003);
  const dark = new Model();
  dark.put(cylinder, m.charcoal, [0, room.ceiling / 2, 0], [.204, room.ceiling, .204]);
  dark.put(cylinder, m.iron, [0, .062, 0], [.208, .124, .208]);
  place('sortie-colonne', dark, post, .418, .418, room.ceiling, { radius: .209, fixed: true });
  const white = new Model();
  white.put(cylinder, m.tile, [0, room.ceiling / 2, 0], [.189, room.ceiling, .189]);
  white.put(cylinder, m.frame, [0, .039, 0], [.194, .078, .194]);
  place('fnac-colonne', white, { x: x + 2.966, z: z + 2.424 }, .39, .39, room.ceiling, { radius: .195, fixed: true });
  fixed('fnac-couverts', table(m, false), { x: x + .393, z: z + 2.149, yaw: across }, 1.371, .616, 1.196);
  fixed('fnac-accessoires', accessories(m), { x: x + 2.235, z: z + 2.164, yaw: across }, 2.181, .648, 1.331);
  fixed('fnac-ustensiles', cookware(m), { x: x + 3.164, z: coffee.z }, 4.322, 1.151, 2.78);
  fixed('fnac-casseroles', table(m, true), { x: x + .51, z: coffee.z + 2.196, yaw: across }, 1.371, .608, 1.288);
  fixed('fnac-end', panBay(m), { x: x + 2.928, z: coffee.z + 2.235, yaw: across }, 1.432, .806, 1.488);
  const aisle = rig.child([x + 3.35, 2.651, z - .604], [0, across, 0]);
  for (const s of [-1, 1]) aisle.rod(m.iron, [s * .512, .17, 0], [s * .512, room.ceiling - 2.651, 0], .004);
  aisle.box(m.charcoal, [0, 0, 0], [1.482, .356, .069]);
  m.letters(aisle, 'Librairie', [0, 0, .036], .964, .329, 'white');
  background(place, m, room, rig);
  overhead.add(rig.finish('Librairie et spots côté Fnac', false));
}
