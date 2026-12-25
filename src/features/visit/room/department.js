import * as THREE from 'three';
import { loadMaterials } from '../materials.js';
import { createCarrotDisplay } from '../carrot/display.js';
import { createSaladDisplay } from '../salads/display.js';
import { createGroceriesDisplay } from '../groceries/display.js';
import { herbColumn, herbPieces, herbSlots, olivePieces, oliveSlots } from '../groceries/layout.js';
import { Model } from '../model.js';
import { createBakeryDisplay } from '../bakery/display.js';
import { inRoom, room, roomViews } from './plan.js';
import { roomFixtures, roomMaterials } from './kit.js';
import { buildArchitecture, roomFloor } from './architecture.js';
import { backdrop } from './backdrop.js';
import { refrigeratorLine } from './coldCases.js';
import { capFront, capHeight, shelves } from './fourM/layout.js';
import { chilledMaterials } from './fourM/materials.js';
import { mushroomDisplay } from './champignons/display.js';
import { finishDisplay } from './champignons/surface.js';
import { createCarrotPacks } from './emballages/carrots.js';
import { createBeanPacks } from './emballages/beans.js';
import { fillEndivePackCrate } from './emballages/endives.js';
import { cartsAndScales } from './carts.js';
import { vegetableMaterials } from './choux/materials.js';
import { loadBagBasket } from './filets/display.js';
import { basketPose, filets } from './filets/layout.js';
import { createIslands } from './islands.js';
import { seasonalStand } from './season.js';
import { prepareLighting } from './lighting.js';
import { perimeter } from './perimeter.js';

function makePacks(m, textures) {
  const carrots = createCarrotPacks(m, textures);
  return {
    bag: carrots.bag, organic: carrots.organic, beans: createBeanPacks(m),
    finish: (model, type) => finishDisplay(model, type, carrots, true, { distance: 1.25 }),
  };
}

// Refill empty positions from their own column without modifying the photographed layout.
function restocked(slots, pieces) {
  const result = pieces.slice();
  for (const [slot, { x }] of slots.entries()) {
    if (pieces.some((piece) => piece.slot === slot)) continue;
    const column = pieces.filter((piece) => slots[piece.slot].x === x && piece.layer === 0);
    const nearest = column.sort((a, b) => Math.abs(a.slot - slot) - Math.abs(b.slot - slot))[0];
    if (nearest) result.push({ id: nearest.id + '-row-' + slot, slot, layer: 0, type: nearest.type });
  }
  return result;
}

export async function createDepartment(materials, renderer, signal) {
  const cart = await loadMaterials(renderer.capabilities.getMaxAnisotropy(), { boundaryFog: false });
  const sections = [];
  const options = {
    bounds: room.bounds, partitionsVisible: false, full: true, bakeryExtension: room.bakeryExtension,
    olivesStock: restocked(oliveSlots, olivePieces), herbsStock: restocked(herbSlots, herbPieces),
    column: { ...herbColumn, height: room.ceiling, banded: true },
  };
  function dispose() {
    for (const section of sections) section.dispose();
    cart.dispose();
  }
  try {
    if (signal.aborted) return null;
    const carrots = await createCarrotDisplay(materials, null, renderer, signal, { ...options, makePacks });
    if (!carrots) return null;
    sections.push(carrots);
    carrots.root.name = 'Carottes';
    const m = roomMaterials(materials, cart.materials);
    const mushrooms = await mushroomDisplay(materials, renderer, signal);
    if (!mushrooms) return null;
    const salads = await createSaladDisplay(materials, renderer, signal, { ...options, mushrooms, fillEndives: fillEndivePackCrate });
    if (!salads) return null;
    sections.push(salads);
    const groceries = await createGroceriesDisplay(materials, cart.materials, renderer, signal, options);
    if (!groceries) return null;
    sections.push(groceries);
    const bakery = await createBakeryDisplay(materials, renderer, signal, {
      ...options, coldLine: { capFront, capHeight, shelves },
    });
    if (!bakery) return null;
    sections.push(bakery);
    const rail = new Model();
    for (const [label, x, width] of [['Sandwichs', -2.187, 0.729], ['Pâtisseries', 1.68, 0.864]]) {
      m.letters(rail, label, [x, capHeight - 0.055, capFront + 0.001], width, 0.114, 'engraved');
    }
    bakery.fixtures.find(({ id }) => id === 'pastry').node.add(rail.finish('Sandwichs', false));
    const cold = await chilledMaterials(materials, m, renderer, signal);
    if (!cold) return null;
    const vegetables = await vegetableMaterials(materials, cold, renderer, signal);
    if (!vegetables) return null;
    const islands = await createIslands(materials, m, renderer, signal, vegetables);
    if (!islands) return null;
    sections.push(islands);
    const bags = await loadBagBasket(materials, renderer, signal);
    if (!bags) return null;
    const corner = new THREE.Group();
    corner.name = 'Rayon 74 • Décembre';
    const { fixtures, place } = roomFixtures(corner);
    for (const section of sections) {
      corner.add(section.root);
      for (const spec of section.fixtures) {
        if (section !== islands) {
          const { x, z, yaw } = inRoom(spec, section === bakery);
          spec.node.position.set(x, 0, z);
          spec.node.rotation.y = yaw;
        }
        if (spec.id === 'herb-column') spec.fixed = true;
        fixtures.push(spec);
      }
    }
    const overhead = buildArchitecture(corner, m, place);
    refrigeratorLine(m, place, cold);
    backdrop(m, place, overhead);
    seasonalStand(m, place, overhead);
    perimeter(corner, m, place, overhead, vegetables);
    place(filets.id, bags, basketPose(room), 2 * filets.radius, 2 * filets.radius, filets.height, { radius: filets.radius });
    const exotic = cartsAndScales(m, place, vegetables, mushrooms.baskets);
    return {
      room, views: roomViews(), lightRoom: prepareLighting(materials, m), floor: roomFloor(m), corner, haze: 0xb8b4ac,
      editors: sections.flatMap((section) => section.editors ?? [section.crates]), fixtures,
      get hudSources() {
        return [exotic, ...islands.hudSources, ...carrots.crates.hudSources, ...salads.editors.flatMap((editor) => editor.hudSources)];
      },
      prepareView(camera, fog) {
        const { x, y, z } = camera.position;
        // Keep the islands legible when the free camera pulls back above or outside the room.
        const dx = Math.max(room.bounds.left - x, x - room.bounds.right, 0);
        const dz = Math.max(room.bounds.back - z, z - room.bounds.front, 0);
        fog.near = Math.max(11, Math.hypot(dx, y, dz) + 1);
        fog.far = fog.near + 24;
        overhead.visible = y < room.ceiling - 0.06 && x > room.bounds.left && x < room.bounds.right &&
          z > room.bounds.back && z < room.bounds.front;
      },
      dispose,
    };
  } catch (error) {
    if (!signal.aborted) dispose();
    throw error;
  } finally {
    if (signal.aborted) dispose();
  }
}
