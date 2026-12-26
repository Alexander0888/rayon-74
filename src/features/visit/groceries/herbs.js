import * as THREE from 'three';
import { Model, randomSource, tau } from '../model.js';
import { cupDepth, foliage, makeFoliage } from './herbFoliage.js';
import { cellophane, herbSleeve } from './herbSleeve.js';

export const herbSizes = Object.fromEntries(Object.entries(foliage).map(([type, spec]) =>
  [type, { width: .14, depth: .14, height: spec.height, bottom: -cupDepth }]));

export function makeHerbTemplates(m, atlas, pieces) {
  const leaf = m.material({
    map: atlas, vertexColors: true, side: THREE.DoubleSide, alphaTest: .31,
    bumpMap: atlas, bumpScale: .49, roughness: .58, envMapIntensity: .48,
  });
  const film = cellophane(m);
  const sleeves = [0, 1.76, 4.1].map(herbSleeve);
  const kinds = new Set(pieces.map(({ type }) => type));
  return Object.fromEntries([...kinds].map((type) => {
    const spec = foliage[type];
    const branches = makeFoliage(spec, 4691 + (spec.tile ?? 16) * 247);
    // Variations follow the original product through swaps, undo and export.
    function variant({ slot }) {
      const random = randomSource(842 + (slot + 1) * 18733);
      const model = new Model();
      const height = .935 + .065 * random();
      const width = height * (.973 + .035 * random());
      const wrap = (.935 + (spec.height - .118) * 1.65) * (.945 + .051 * random());
      model.put(branches, leaf, [0, cupDepth * (height - 1), 0], [width, height, width], [0, random() * tau, 0]);
      model.put(sleeves[slot % sleeves.length], film, [0, -.09, 0], [1, wrap, 1], [0, random() * tau, 0]);
      return model;
    }
    return [type, { variant }];
  }));
}
