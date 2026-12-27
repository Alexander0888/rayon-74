import * as THREE from 'three';
import { plateZ, screws, seatZ } from './plateMount.js';
import { wheelId } from '../../cart.js';
import { cartWheelOffsetZ } from '../../surroundingsLayout.js';
import { bowls, boxes, deck, foot } from './layout.js';

export const wheels = [-.498, .498].flatMap(x => [-cartWheelOffsetZ, cartWheelOffsetZ].map(z => ({
  id: wheelId(x, z), x, y: .398, z, axis: [0, 0, 1],
})));

const varieties = {
  pitaya: 'Pitahaya rouge', granadilla: 'Grenadille', rambutan: 'Ramboutan', cherimoya: 'Chérimole',
  kumquat: 'Kumquat', coconut: 'Noix de coco', passion: 'Fruit de la passion', starfruit: 'Carambole',
  salak: 'Salak', hass: 'Avocat Hass', cassava: 'Manioc', xxl: 'Avocat XXL', ginger: 'Gingembre',
  kiwano: 'Kiwano', guava: 'Goyave', formosa: 'Papaye Formosa', yellow: 'Pitahaya jaune',
  mangosteen: 'Mangoustan', papaya: 'Papaye',
};

const names = {
  wheel: 'Roue', rim: 'Jante', spoke: 'Rayon', hub: 'Moyeu', fastener: 'Fixation', axle: 'Essieu',
  spring: 'Ressort à lames', stay: 'Tirant', rail: 'Longeron', cross: 'Traverse', deck: 'Planche',
  shoe: 'Platine', side: 'Ridelle', corner: 'Équerre', plate: 'Plaque gravée', crate: 'Caisse de rehausse',
  bowl: 'Corbeille', price: 'Porte-étiquette', wire: 'Panier en fil', stand: 'Pied',
  edge: 'Produits en bordure', lemongrass: 'Citronnelle', tamarind: 'Tamarin', pack: 'Emballage',
  left: 'gauche', right: 'droite', front: 'avant', rear: 'arrière',
};

function label(id) {
  const [kind, key, part, index, cover] = id.split('/');
  if (kind === 'plate' && key === 'screw') return 'Vis de la plaque · ' + names[part];
  if (kind === 'bowl') {
    const title = cover ? names[cover] : part === 'fruit' ? 'Fruit ou racine ' + (Number(index) + 1) : names[part ?? kind];
    return title + ' · ' + varieties[key];
  }
  if (part === 'shoe') return names.shoe + ' · ' + names[kind] + ' ' + key;
  if (kind === 'edge') return [names[key], names[part] ?? part].filter(Boolean).join(' ');
  const location = key?.split('-').map(word => names[word] ?? word).join(' ');
  return [names[part ?? kind], index, location].filter(Boolean).join(' ');
}

function supports({ x, z, raised, crate }) {
  const r = raised ? .069 : foot;
  // The mangosteen stand bridges the joint. Keep both bearings.
  if (crate) return boxes.flatMap(cx => Math.abs(cx - x) < .344 + r ? ['crate/' + (cx < 0 ? 'left' : 'right')] : []);
  return Array.from({ length: 7 }, (_, i) => i).filter(i => Math.abs(-.45 + .15 * i - z) < .0745 + r)
    .map(i => 'deck/' + (i + 1));
}

// An instance reference is a rendering address, never an identity. Both
// resolutions and the inspection fittings use the same cart-local IDs.
// All batches live in deck space. Store one immutable snapshot per batch.
export function cartAssembly(stock) {
  const nodes = new Map();
  function define(id, anchor, support = [], axis) {
    const node = { id, label: label(id), anchor, support, axis, instances: [] };
    nodes.set(id, node);
    return node;
  }
  for (const { id, x, y, z, axis } of wheels) {
    define(id, [x, y, z], ['axle/' + (x < 0 ? 'left' : 'right')], axis);
  }
  for (const [i, x] of boxes.entries()) {
    const side = i ? 'right' : 'left';
    define('crate/' + side, [x, deck, -.29], ['deck/1', 'deck/2', 'deck/3']);
    define('axle/' + side, [i ? .498 : -.498, .398, 0], ['spring/front', 'spring/rear'], [0, 0, 1]);
  }
  for (const [side, sign] of [['front', 1], ['rear', -1]]) {
    define('spring/' + side, [0, .411, sign * .446], ['rail/' + side]);
    define('rail/' + side, [0, .793, sign * .441], ['cross/1', 'cross/2', 'cross/3']);
    define('side/' + side, [0, deck, sign * .527], ['deck/' + (sign > 0 ? 7 : 1)]);
    for (const end of ['left', 'right']) {
      define('corner/' + side + '-' + end, [end === 'left' ? -1.04 : 1.04, deck + .045, sign * .513],
        ['side/' + side, 'side/' + end]);
    }
  }
  for (const [i, x] of [-.76,0,.76].entries()) define('cross/' + (i + 1), [x,.79,0]);
  for (let i = 0; i < 7; i++) define('deck/' + (i + 1), [0, deck - .022, -.45 + .15*i], ['cross/1','cross/2','cross/3']);
  define('plate', [0,deck,plateZ], ['side/front']);
  for (const {id,x} of screws) define(id, [x,deck,seatZ], ['plate','side/front'], [0,0,1]);
  for (const bowl of bowls) define('bowl/' + bowl.type, [bowl.x, bowl.base, bowl.z], supports(bowl));
  const point = new THREE.Vector3();
  stock.traverse(mesh => {
    const parts = mesh.userData.parts;
    if (!parts) return;
    const rest = mesh.instanceMatrix.array.slice();
    parts.forEach((id, index) => {
      point.fromArray(rest, index * 16 + 12);
      point.y += deck;
      const node = nodes.get(id) ?? define(id, point.toArray());
      node.instances.push({ mesh, index, rest });
    });
  });
  // Resolve parents after every batch has been seen. Propagate children
  // bottom-up so a fruit carries its net, and a basket carries them both.
  const depth = n => n.id.split('/').length;
  for (const node of [...nodes.values()].sort((a, b) => depth(b) - depth(a))) {
    let parent = node.id;
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'));
      if (!nodes.has(parent)) continue;
      node.parent = parent;
      nodes.get(parent).instances.push(...node.instances);
      break;
    }
  }
  nodes.get('edge/lemongrass/price').support = ['side/front'];
  for (let i = 1; i <= 4; i++) {
    nodes.get('edge/tamarind/' + i).support = ['deck/' + (1 + Math.round((i-1)*.094/.15))];
    nodes.get('edge/lemongrass/' + i).support = ['deck/6', 'deck/7'];
  }
  nodes.get('edge/lemongrass/5').support = ['edge/lemongrass/2', 'edge/lemongrass/3'];

  const matrix = new THREE.Matrix4(), local = new THREE.Matrix4();
  const toDeck = new THREE.Matrix4().makeTranslation(0, -deck, 0);
  const toCart = new THREE.Matrix4().makeTranslation(0, deck, 0);
  function pose(id, delta) {
    const { instances } = nodes.get(id);
    if (delta) local.multiplyMatrices(toDeck, delta).multiply(toCart);
    let previous;
    for (const { mesh, index, rest } of instances) {
      if (delta) mesh.setMatrixAt(index, matrix.fromArray(rest, 16 * index).premultiply(local));
      else mesh.instanceMatrix.array.set(rest.subarray(16 * index, 16 * index + 16), 16 * index);
      if (mesh !== previous) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingBox = mesh.boundingSphere = null;
        previous = mesh;
      }
    }
  }
  function spin(id, angle, dy = 0) {
    const [x, y, z] = nodes.get(id).anchor;
    if (!angle && !dy) return pose(id);
    const rotation = new THREE.Matrix4().makeRotationZ(angle);
    rotation.setPosition(x, y + dy, z).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z));
    pose(id, rotation);
  }
  return { nodes, pose, spin, stock };
}
