import * as T from 'three';
import { populateFood } from './food.js';

// Only transferable numeric buffers cross the boundary. No GPU objects,
// textures, shared materials or references back to the active shelf.
globalThis.onmessage = async ({ data: { piece, quality, fresh } }) => {
  try {
    const root = new T.Group();
    const materials = {
      flesh: new T.MeshBasicMaterial({ side: T.DoubleSide }),
      gel: new T.MeshBasicMaterial({ side: T.DoubleSide }),
      wet: { water: new T.MeshBasicMaterial(), oil: new T.MeshBasicMaterial() },
    };
    const { recipe, groups, drops } = await populateFood(piece, root, materials, { quality, fresh });
    const transfer = [];
    function serialize(attr) {
      transfer.push(attr.array.buffer);
      return { array: attr.array, size: attr.itemSize };
    }
    function mesh(node) {
      const { geometry: g, material: m } = node;
      const attrs = Object.fromEntries(Object.entries(g.attributes).map(([name, a]) => [name, serialize(a)]));
      const material =
        m === materials.flesh ? 'flesh' : m === materials.gel ? 'gel' : m === materials.wet.water ? 'water' : 'oil';
      node.updateMatrixWorld(true);
      return {
        attrs,
        index: serialize(g.index),
        name: node.name,
        material,
        matrix: node.matrix.toArray(),
        hostVertex: node.userData.hostVertex,
        children: node.children.map(mesh),
      };
    }
    const parts = Object.entries(groups).map(([name, g]) => ({
      name,
      parts: g.parts.map((record) => ({
        key: record.key,
        item: record.item,
        support: record.support,
        shape: mesh(record.mesh),
      })),
    }));
    globalThis.postMessage(
      { recipe, parts, drops: drops.map(({ key, radius, host, oil }) => ({ key, radius, host, oil })) },
      transfer,
    );
  } catch (error) {
    globalThis.postMessage({ error: String(error) });
  }
};
