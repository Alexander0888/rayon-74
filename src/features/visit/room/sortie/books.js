import { Model, plane, randomSource } from '../../model.js';
import { boxed } from './materials.js';

const quarter = Math.PI / 2;
const spines = [0x212027, 0xdfe8df, 0x88322e, 0x213042, 0x222932, 0xeddfcd, 0x14202f, 0xc09458];
const editions = [
  [24, 25, 35, 31, 36, 36, 30],
  [24, 25, 30, 31, 32, 33, 34],
  [24, 25, 26, 26, 27, 28, 29],
];

export function entrance(m) {
  const sign = new Model();
  sign.box(m.frame, [-.201, .012, 0], [.163, .024, .241]);
  sign.box(m.frame, [-.205, .431, 0], [.044, .854, .103]);
  sign.box(m.frame, [0, .873, 0], [.478, .059, .103]);
  sign.box(m.frame, [.215, 1.62, 0], [.052, 1.53, .103]);
  const yellow = m.material({ color: 0xffb400, emissive: 0xffb500, emissiveIntensity: .85 });
  sign.box(yellow, [0, .908, 0], [.427, .015, .1]);
  sign.box(yellow, [.182, 1.641, 0], [.015, 1.481, .099]);
  const letters = m.print(768, 256, (ctx) => {
    ctx.font = 'bold 286px Helvetica, sans-serif';
    ctx.fillStyle = '#bbf0ff';
    ctx.scale(742 / ctx.measureText('fnac').width, 1);
    ctx.fillText('fnac', 3, 232);
  }, 1.02);
  for (const s of [-1, 1]) {
    sign.put(plane, letters, [-.004, 1.633, s * .052], [1.386, .465, 1], [0, s < 0 ? Math.PI : 0, quarter]);
  }
  for (let i = 0; i < 4; i++) {
    const pocket = sign.child([-.067, .25 + .159 * i, 0], [-.274, 0, 0]);
    pocket.box(m.glass, [0, 0, .032], [.241, .136, .006]);
    pocket.box(m.tile, [0, 0, 0], [.204, .15, .032]);
    pocket.box(m.charcoal, [0, 0, .017], [.192, .141, .002]);
    for (let j = 0; j < 4; j++) {
      pocket.box(j ? m.tile : yellow, [0, .034 - j * .022, .019], [j ? .131 : .074, j ? .005 : .014, .001]);
    }
  }
  return sign;
}

function parcel(model, m, size) {
  model.box(m.foil, [0, size / 2, 0], [size, size, size], undefined, 0xd9a435);
  for (const axis of [0, quarter]) {
    model.box(m.cream, [0, size / 2, 0], [size * .162, size + .002, size + .003], [0, axis, 0]);
    for (const s of [-1, 1]) {
      model.child([0, size, 0], [0, axis, 0]).box(m.cream, [s * size * .173, .014, 0],
        [size * .388, .009, .026], [0, 0, s * .345]);
    }
  }
}

function facing(model, m, id, x, y, z, w, h, d, tilt = 0) {
  const body = model.child([x, y, z], [tilt, 0, 0]);
  const tint = id === 24 || id === 25 ? 0xf8ebe0 : 0x222532;
  body.box(m.pack, [0, h / 2, 0], [w, h, d], undefined, tint);
  body.box(m.cream, [0, h / 2, 0], [w * .97, h * .998, d * .923]);
  m.decal(body, id, [0, h / 2, d * .5 + .0007], w, h);
}

export function featured(m) {
  const bookcase = new Model();
  bookcase.box(m.tile, [0, .055, 0], [1.817, .11, .565]);
  bookcase.box(m.tile, [0, .751, -.257], [1.821, 1.334, .035]);
  for (const x of [-.909, 0, .909]) {
    bookcase.box(m.tile, [x, .755, -.068], [.022, 1.31, .426]);
    for (let i = 0; i < 19; i++) {
      bookcase.box(m.satin, [x, .257 + i * .061, .147], [.006, .017, .002]);
    }
  }
  for (let row = 0; row < 3; row++) {
    const y = .266 + row * .347;
    // The bottom ledge is recessed behind the two parcels on the plinth.
    const setback = row ? 0 : .13;
    bookcase.box(m.tile, [0, y - .014, -.043 - setback / 2], [1.809, .028, .393 - setback]);
    bookcase.box(m.glass, [0, y + .022, .148 - setback], [1.806, .043, .011]);
    for (let i = 0; i < 7; i++) {
      const w = i < 4 ? .21 : .277;
      const x = i < 4 ? -.792 + i * .222 : .158 + (i - 4) * .297;
      const h = .293 + (i + row) % 3 * .009;
      facing(bookcase, m, editions[row][i], x, y + .004, .076 - setback, w, h, .048, -.153);
    }
  }
  bookcase.box(m.frame, [0, 1.358, .06], [1.807, .092, .071]);
  m.letters(bookcase, 'ACTUALITÉ', [-.449, 1.36, .097], .317, .083, 'white');
  m.letters(bookcase, 'CHOISISSEZ LES YEUX FERMÉS', [.449, 1.36, .097], .739, .065, 'white');
  for (const s of [-1, 1]) parcel(bookcase.child([s * .761, .11, .154]), m, .217);
  return bookcase;
}

export function bookTable(m) {
  const table = new Model(), rand = randomSource(938);
  table.box(m.frame, [0, .467, 0], [2.414, .933, .052]);
  table.box(m.tile, [0, .089, 0], [2.441, .178, .978]);
  for (const x of [-1.222, 0, 1.222]) table.box(m.tile, [x, .499, 0], [.019, .932, .991]);
  for (const s of [-1, 1]) {
    const face = table.child([0, 0, 0], [0, s > 0 ? 0 : Math.PI, 0]);
    for (let tier = 0; tier < 3; tier++) {
      const y = .191 + tier * .356;
      face.box(m.tile, [0, y - .014, .264], [2.441, .028, .471]);
      for (let i = 0; i < 36; i++) {
        const x = (i - 17.5) * .066 + (i < 18 ? -.013 : .013);
        if (tier === 2) {
          if (i % 3) continue;
          const book = 24 + Math.floor(rand() * 13);
          const count = 2 + i % 4;
          for (let n = 0; n < count; n++) {
            const base = y + .031 * n;
            face.box(m.cream, [x + .063, base + .015, .351], [.186, .03, .248]);
            face.box(m.pack, [x + .063, base + .03, .351], [.186, .002, .25], undefined, spines[book % 8]);
          }
          m.decal(face, book, [x + .063, y + .031 * count + .001, .351], .186, .249, [-quarter, 0, 0]);
          facing(face, m, 24 + (book + 3) % 13, x + .063, y + .002, .131, .176, .265, .031, -.09);
        } else {
          const h = .21 + .091 * rand();
          const color = spines[Math.floor(rand() * spines.length)];
          face.box(m.plain, [x, y + h / 2, .333], [.062, h, .268], undefined, color);
          face.box(m.plain, [x, y + h, .333], [.056, .002, .261], undefined, 0xe3d8be);
          for (const v of [.17, .69, .84]) {
            face.box(m.plain, [x, y + v * h, .468], [.041, .006, .001], undefined, 0xd5b57b);
          }
        }
      }
    }
  }
  return table;
}

export function games(m) {
  const rack = new Model();
  for (const x of [-.495, .005, .495]) for (const z of [-.191, .191]) {
    rack.box(m.frame, [x, .9, z], [.02, 1.8, .02]);
  }
  for (let tier = 0; tier < 6; tier++) {
    const y = .105 + tier * .336;
    rack.box(tier === 2 ? m.pack : m.tile, [0, y - .014, 0], [1, .028, .385], undefined, tier === 2 ? 0xb91b26 : 0xffffff);
    if (tier === 5) {
      for (let i = -2; i <= 2; i++) parcel(rack.child([i * .194, y, .003]), m, .186);
    } else {
      for (let i = 0; i < 4; i++) {
        const book = tier < 2 ? 38 : (i + tier) % 3 + 37;
        boxed(rack, m, book, (i - 1.5) * .24, y, .018, .226, .294, .275, tier < 2 ? 0x303037 : 0xeeceb3);
      }
    }
  }
  return rack;
}
