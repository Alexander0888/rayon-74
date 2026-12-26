import * as THREE from 'three';
import { departmentVisit } from '../../../content/fr.js';
import { positions } from './verger/layout.js';

// Bind once to the original object, before editable copies are added.
// A moved stand or crate keeps the same reference and its actual matrix.
export function decemberFocusObjects(root) {
  const golden = positions.find(({ type }) => type === 'goldenLocal');
  const source = golden && root.getObjectByName(golden.productId);
  if (!source) return [];
  return [{
    id: golden.productId, source, label: departmentVisit.pearTypes[golden.type],
    kind: 'pear-crate', anchor: new THREE.Vector3(-.066, .176, .016),
    angle: [.59, .89, 0], range: 4.25, radius: .47,
  }];
}
