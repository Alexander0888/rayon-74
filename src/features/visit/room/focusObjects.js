import { departmentVisit } from '../../../content/fr.js';
import { positions } from './verger/layout.js';
import { createGoldenGalaxy } from './verger/galaxy/index.js';

// Bind once to the original object, before editable copies are added.
// A moved stand or crate keeps the same reference and its actual matrix.
export function decemberFocusObjects(root) {
  const golden = positions.find(({ type }) => type === 'goldenLocal');
  const source = golden && root.getObjectByName(golden.productId);
  const trigger = source?.children.find((mesh) => mesh.geometry?.name === 'Prix • ' + golden.type);
  if (!trigger) return [];
  return [{
    id: golden.productId, source, trigger, label: departmentVisit.pearTypes[golden.type],
    kind: 'pear-crate', angle: [.59, .89, 0], createAction: createGoldenGalaxy,
  }];
}
