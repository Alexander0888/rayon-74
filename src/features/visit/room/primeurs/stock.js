import { crateSize } from '../../carrot/layout.js';
import { fillMiniCucumberCrate } from '../../salads/miniCucumbers.js';
import { finishDisplay } from '../champignons/surface.js';
import { bunchCrate } from './bunches.js';
import { radishCrate } from './radishes.js';
import { lettuceCrate } from './lettuce.js';
import { roundCrate } from './round.js';
import { romaineCrate } from './romaine.js';
import { sleeveMaterial, trioCrate } from './trio.js';
import { ramponCrate, miniLettuceCrate } from './packs.js';
import { cucumberCrate } from './cucumbers.js';
import { onionCrate } from './onions.js';
import { looseCrate } from './carrots.js';
import { reducePatches } from './mesh.js';
import { produceMaterials } from './materials.js';

export function primeurStock(stock, textures) {
  const m = produceMaterials(stock, textures);
  const cucumbers = (type) => (model, random, assets) => cucumberCrate(model, stock, random, type, assets);
  return {
    // Both racks use the same shell. Its ribs extend 2.5 mm at each
    // side and 2 mm at each end, beyond the tilted cards and clips.
    rackOptions: {
      floorDimensions: { width: crateSize.width + 0.005, depth: crateSize.depth + 0.004 },
      pickSurfaces: true,
    },
    bottom: stock.paint(0x11130f, 0.943),
    bunch: (model, random) => bunchCrate(model, m, random),
    radish: (model, random, assets) => radishCrate(model, m, random, assets),
    butter: (model, random) => lettuceCrate(model, m, 'butter', random),
    batavia: (model, random) => lettuceCrate(model, m, 'batavia', random),
    oakleaf: (model, random) => lettuceCrate(model, m, 'oakleaf', random),
    iceberg: (model, random) => roundCrate(model, m, random, false, stock),
    radicchio: (model, random) => roundCrate(model, m, random, true, stock),
    romaine: (model, random) => romaineCrate(model, m, random),
    trio: (model, random) => {
      m.sleeve ??= sleeveMaterial(stock);
      trioCrate(model, m, random);
    },
    lamb: (model, random) => ramponCrate(model, stock, random),
    'little-gem': (model, random) => miniLettuceCrate(model, stock, random),
    'mini-cucumber': (model, random) =>
      fillMiniCucumberCrate(model, stock, random, { lengthwise: true, reduce: reducePatches }),
    'bio-cucumber': cucumbers('bio-cucumber'),
    'swiss-cucumber': cucumbers('swiss-cucumber'),
    cucumber: cucumbers('cucumber'),
    'spring-onion': (model, random) => onionCrate(model, m, random),
    loose: (model, random) => looseCrate(model, m, random),
    finish: (model, name) => finishDisplay(model, name, m, true, { distance: 1.58 }),
  };
}
