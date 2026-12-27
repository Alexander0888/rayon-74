import { atlasUV, Model, plane, rounded } from '../model.js';
import { randomFrom, surface } from '../christmas/geometry.js';
import { fillBunchCarrotCrate } from './bunch.js';
import { columns, crateSize, crateTypes } from './layout.js';
import { fillLooseCarrots, looseCarrotAssets } from './looseCarrots.js';

const { width: w, depth: d, height: h } = crateSize;
// Keep the existing signs in place independently of how the crate is filled.
const shelfLabelSeeds = {
  loose: 4158491049, bunch: 1281500697, bag: 3008356690, organic: 2996292259, beans: 426669402,
};

export function crateShell(model, { plastic, lip, base, bottom = base }) {
  model.box(bottom, [0, 0.019, 0], [w - 0.033, 0.015, d - 0.037]);
  const rimWidth = 0.014;
  for (const side of [-1, 1]) {
    const x = side * (w - rimWidth) / 2;
    const z = side * (d - rimWidth) / 2;
    model.box(plastic, [x, 0.048, 0], [0.010, 0.052, d - 0.026]);
    model.box(plastic, [0, 0.048, z], [w - 0.033, 0.052, 0.012]);
    model.box(lip, [x, h - 0.007, 0], [rimWidth, 0.014, d]);
    model.box(lip, [0, h - 0.007, z], [w - 0.020, 0.014, rimWidth]);

    // Handle openings sit between the top rail and the lower reinforcing web.
    for (const end of [-1, 1]) {
      model.box(plastic, [x, 0.0935, end * 0.182], [0.010, 0.042, 0.212]);
      model.box(plastic, [end * 0.136, 0.094, z], [0.090, 0.043, 0.010]);
      model.put(rounded, lip, [x, h / 2, end * (d / 2 - 0.016)], [0.018, h, 0.032]);
      model.box(base, [end * 0.124, 0.007, z - side * 0.010], [0.091, 0.014, 0.029]);
      for (const offset of [0.095, 0.150, 0.209, 0.251]) {
        model.box(base, [x + side * 0.005, 0.064, end * offset], [0.009, 0.083, 0.005],
          [end * 0.34, 0, 0]);
      }
      for (const offset of [0.091, 0.125, 0.156]) {
        model.box(base, [end * offset, 0.064, z + side * 0.004], [0.006, 0.084, 0.010],
          [0, 0, end * 0.35]);
      }
    }
    model.box(lip, [x + side * 0.002, 0.037, 0], [0.011, 0.009, d - 0.023]);
    model.box(lip, [0, 0.037, z + side * 0.002], [w - 0.026, 0.009, 0.011]);
  }
}

export function crateMaterials(m) {
  return {
    plastic: m.material({ color: 0x292924, roughness: 0.61, bumpMap: m.textures.paper, bumpScale: 0.00038 }),
    lip: m.paint(0x222420, 0.42),
    base: m.paint(0x30312c, 0.64),
  };
}

function packageTop(isBag) {
  return surface(12, 12, (u, v) => {
    const x = 2 * u - 1, z = 1 - 2 * v;
    const corner = 1 - 0.071 * Math.pow(Math.abs(x * z), 4);
    const puff = Math.pow(Math.max(0, 1 - Math.abs(x) ** 6), 0.63) *
      Math.pow(Math.max(0, 1 - Math.abs(z) ** 6), 0.63);
    const wrinkles = Math.sin(u * 38 + v * 9.5) * Math.sin(v * 25 + u * 8) * 0.045;
    return [x * corner / 2, (isBag ? 0.21 : 0.59) + puff * ((isBag ? 0.79 : 0.31) + wrinkles), z * corner / 2];
  });
}

function packages(model, assets, type, random) {
  const isBag = type === 'bag' || type === 'organic';
  const mixed = type === 'mixed';
  const columns = mixed ? 3 : 2;
  const rows = type === 'beans' ? 2 : 3;
  const width = (w - 0.046) / columns;
  const depth = (d - (isBag ? 0.019 : 0.050)) / rows;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5 - columns / 2) * width;
      const z = (row + 0.5 - rows / 2) * depth;
      const yaw = (random() - 0.5) * (isBag ? 0.23 : 0.080) + (isBag && (column + row) % 3 === 0 ? Math.PI : 0);
      const high = (isBag ? 0.076 : 0.050) * (0.87 + random() * 0.24);
      const packet = model.child([x, 0.037 + (isBag ? random() * 0.022 : 0), z], [(random() - 0.5) * 0.07, yaw, 0]);
      if (isBag) {
        packet.put(rounded, assets.packageSide[type], [0, high * 0.28, 0], [width * 0.92, high * 0.54, depth * 1.02]);
      } else {
        packet.put(rounded, assets.pulp, [0, high * 0.3, 0], [width * 0.95, high * 0.62, depth * 0.96]);
      }
      packet.put(isBag ? assets.bagTop : assets.trayTop, assets.print[type], [0, 0, 0],
        [width * (isBag ? 1.01 : 0.982), high, depth * (isBag ? 1.07 : 0.986)]);
    }
  }
}

function shelfLabel(model, assets, index, random, { clipped, packed }) {
  const z = -d / 2 + 0.023;
  const x = (random() - 0.5) * 0.065;
  if (clipped) model.box(assets.lip, [x, h+.002, -.278], [.033, .009, .027]);
  // Extend the top of the post into the tilted frame without lowering its foot into the bags.
  const postHeight = packed ? 0.064 : 0.050;
  model.box(assets.plastic, [x, h - 0.014 + postHeight / 2, z], [0.021, postHeight, 0.012]);
  const tag = model.child([x, 0.188, z + 0.006], [-0.20, (random() - 0.5) * 0.15, (random() - 0.5) * 0.19]);
  tag.put(rounded, assets.lip, [0, 0, 0], [0.134, 0.093, 0.005]);
  tag.put(atlasUV(plane.clone(), index, columns, 1, 0.021, 0.026), assets.label, [0, 0, 0.003],
    [0.128, 0.087, 1]);
}

export function makeCrateModels(m, textures, full = false, primeurs, packs) {
  const loose = !primeurs?.loose && looseCarrotAssets(m, textures);
  const assets = {
    ...crateMaterials(m),
    bagTop: packageTop(true),
    trayTop: packageTop(false),
    pulp: m.paint(0x9c835f, 0.96),
    packageSide: { bag: m.paint(0x60552e, 0.57), organic: m.paint(0xc38b64, 0.47) },
    print: Object.fromEntries(['bag', 'organic', 'mixed', 'beans'].map((type) => [type, m.material({
      map: textures[type], color: 0xe6ddce, roughness: 0.49, clearcoat: 0.38, clearcoatRoughness: 0.34,
    }, true)])),
    label: m.material({ map: textures['shelf-labels'], roughness: 0.77 }),
  };

  return crateTypes.map((type, index) => {
    const random = randomFrom(28329 + index * 753);
    const model = new Model();
    const fill = primeurs?.[type];
    const pack = packs?.[type];
    crateShell(model, fill ? { ...assets, bottom: primeurs.bottom } : assets);
    if (fill) fill(model, random);
    else if (type === 'loose') fillLooseCarrots(model, loose, random);
    else if (type === 'bunch') fillBunchCarrotCrate(model, m, textures['bunch-carrot-skin'], random, full);
    else if (pack) pack(model, index);
    else packages(model, assets, type, random);
    if (index < columns) {
      const seed = shelfLabelSeeds[type];
      shelfLabel(model, assets, index, seed === undefined ? random : randomFrom(seed), {
        clipped: Boolean(fill || pack), packed: Boolean(pack),
      });
    }
    if (fill) return primeurs.finish(model, type);
    return pack ? packs.finish(model, type) : model.finish(type);
  });
}
