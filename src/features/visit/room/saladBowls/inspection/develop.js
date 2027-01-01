import * as T from 'three';
import FoodWorker from './geometry.worker.js?worker&inline';

function bake(piece, quality, fresh, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new FoodWorker();
    function finish(data, error) {
      worker.terminate();
      signal.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(data);
    }
    const abort = () => finish(null, signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => finish(data, data.error && new Error(data.error));
    worker.onerror = (e) => finish(null, new Error(e.message));
    worker.postMessage({ piece: { id: piece.id, type: piece.type, variant: piece.variant }, quality, fresh });
  });
}

export function workerFood(signal) {
  return async (piece, root, materials, { quality, fresh }) => {
    const data = await bake(piece, quality, fresh, signal);
    signal.throwIfAborted();
    const records = new Map(),
      groups = {},
      nodes = new Map();
    function decode(entry) {
      const g = new T.BufferGeometry();
      for (const [name, a] of Object.entries(entry.attrs))
        g.setAttribute(name, new T.BufferAttribute(a.array, a.size));
      g.setIndex(new T.BufferAttribute(entry.index.array, 1));
      const m = materials[entry.material] ?? materials.wet[entry.material];
      const node = new T.Mesh(g, m);
      node.name = entry.name;
      node.matrixAutoUpdate = false;
      node.matrix.fromArray(entry.matrix);
      node.matrix.decompose(node.position, node.quaternion, node.scale);
      node.castShadow = node.receiveShadow = entry.material === 'flesh';
      if (entry.material === 'gel') node.renderOrder = 1;
      if (entry.hostVertex !== undefined) node.userData.hostVertex = entry.hostVertex;
      for (const child of entry.children) node.add(decode(child));
      nodes.set(entry.name, node);
      return node;
    }
    for (const { name, parts } of data.parts) {
      const node = new T.Group();
      root.add(node);
      node.name = piece.id + '/' + name;
      groups[name] = {
        node,
        parts: parts.map(({ key, item, support, shape }) => {
          const mesh = decode(shape);
          const record = { key, item, support, mesh, rest: mesh.matrix.clone() };
          node.add(mesh);
          records.set(key, record);
          return record;
        }),
      };
    }
    const drops = data.drops.map((drop) => ({ ...drop, mesh: nodes.get(drop.key) }));
    return { recipe: data.recipe, groups, records, drops };
  };
}
