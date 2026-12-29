import * as THREE from 'three';
import { Model } from '../../model.js';
import { createProductEditor } from '../../groceries/editor.js';
import { roomFixtures } from '../kit.js';
import { baskets } from './baskets.js';
import { drinksCabinet } from './cooler.js';
import { sushiMaterials } from './materials.js';
import { packages } from './packages.js';
import { giftRack, juiceRack } from './stands.js';
import { fitsSeat, giftStock, juiceStock, sizes } from './stock.js';

function backing(m, { w, d }, front) {
  const model = new Model();
  const h = front ? 1.454 : 1.54;
  const panel = front ? w - .084 : w;
  model.box(m.satin, [0, .043, 0], [w - .008, .096, d - .014]);
  model.box(m.darkOak, [0, (h + .091) / 2, 0], [panel, h - .091, d - .004]);
  if (front) {
    const z = d / 2;
    const oak = model.child([.45, .849, z - .001]);
    m.letters(oak, 'SUSHIZEN', [0, 0, .0008], 1.292, .192, 'white');
    for (let i = -8; i <= 8; i++) {
      oak.box(m.pack, [i * .063, .22 + i * i * .00125, .0001], [.066, .036, .001],
        [0, 0, i * .039], 0xd82b17);
    }
    model.box(m.pack, [0, h + .007, 0], [panel, .014, d], undefined, 0xca341c);
    model.box(m.pane, [0, h + .246, z - .057], [panel, .464, .008]);
    // The wood terminates at the posts; coplanar caps flicker from the juice side.
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - .021);
      model.box(m.frame, [x, .7795, 0], [.042, 1.377, d - .004]);
      model.box(m.frame, [x, 1.707, z - .052], [.042, .478, .091]);
    }
  }
  return model;
}

export function assembleCorner(m, plan) {
  const root = new THREE.Group();
  root.name = 'Sushizen • Jus, vins et chocolats';
  const { fixtures, place } = roomFixtures(root);
  const templates = packages(m);
  function display(initial, furniture, layout, kind, type) {
    const node = new THREE.Group();
    const proxy = furniture.finish(initial.id + '-structure');
    node.add(proxy);
    const products = new THREE.Group();
    products.name = kind;
    root.add(products);
    const editor = createProductEditor({
      root: products, initial: { ...initial, floorY: -.005 }, proxy, ...layout, sizesByType: sizes, templates, bounds: plan.bounds, kind,
      allowFloor: true, shelfStep: 15, seatFits: fitsSeat, strictSeats: true, precisePick: true,
    });
    const { id, w, d, height } = initial;
    place(id, node, initial, w, d, height, { proxy, follow: editor.setStandPose, type });
    return editor;
  }
  const editors = [
    display(plan.juice, juiceRack(m), juiceStock, 'daval-product', 'sushi-juice'),
    display(plan.wine, giftRack(m), giftStock, 'sushi-gift', 'sushi-gifts'),
  ];
  const { baskets: stacks, fascia, partition, cooler } = plan.sushiFixtures;
  for (const [i, stand] of stacks.entries()) {
    place(stand.id, baskets(m, i === 1), stand, stand.w, stand.d, stand.height);
  }
  for (const side of [fascia, partition]) {
    const node = place(side.id, backing(m, side, side === fascia), side, side.w, side.d, side.height, { fixed: true });
    // Only opaque wood blocks the view. Leave the space above the red lip
    // and the whole glass screen open to the room's visibility checks.
    const w = side.w / 2 - .01;
    node.userData.opaquePanels = [[[-w, .01, 0], [w, .01, 0], [w, 1.45, 0], [-w, 1.45, 0]]];
  }
  place(cooler.id, drinksCabinet(m, cooler), cooler, cooler.w, cooler.d, cooler.height, { fixed: true });
  return { fixtures, editors, root, dispose() { for (const editor of editors) editor.dispose(); } };
}

export async function createSushiCorner(stock, roomMaterials, renderer, signal, plan) {
  const m = await sushiMaterials(stock, roomMaterials, renderer, signal);
  return m ? assembleCorner(m, plan) : null;
}
