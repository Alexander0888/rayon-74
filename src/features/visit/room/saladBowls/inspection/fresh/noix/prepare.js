import { BufferAttribute, BufferGeometry } from 'three';
import { kernelShape, count } from './shapes.js';

// The sizing object belongs to one bowl kit and is shared by its
// variants. Cached shapes never reach the GPU. Each serving has a copy.
const batches = new WeakMap();
function decode({ attributes, index }) {
  const g = new BufferGeometry();
  for (const [name, size, array] of attributes) g.setAttribute(name, new BufferAttribute(array, size));
  g.setIndex(new BufferAttribute(index, 1));
  g.computeBoundingBox();
  return g;
}

export function prepareKernels(kit, signal) {
  let store = batches.get(kit);
  if (!store) batches.set(kit, (store = []));
  let stop,
    closed = false;
  async function background() {
    if (store.filter(Boolean).length === count || typeof Worker !== 'function') return;
    const { default: Carver } = await import('./carve.worker.js?worker&inline');
    if (signal?.aborted || closed) return;
    const worker = new Carver();
    await new Promise((resolve) => {
      stop = () => {
        worker.terminate();
        signal?.removeEventListener('abort', stop);
        stop = null;
        resolve();
      };
      signal?.addEventListener('abort', stop, { once: true });
      worker.onerror = (event) => {
        event.preventDefault();
        stop?.();
      };
      worker.onmessageerror = () => stop?.();
      worker.onmessage = ({ data }) => {
        try {
          if (!closed && !signal?.aborted && data?.length === count) {
            const decoded = data.map(decode);
            for (let i = 0; i < count; i++) store[i] = decoded[i];
          }
        } finally {
          stop?.();
        }
      };
      worker.postMessage(null);
    });
  }
  // Some file: viewers prohibit blob workers. The caller already yields
  // between pieces and can carve one at a time on the main thread.
  const ready = background().catch(() => {
    stop?.();
  });
  return {
    ready,
    take(index) {
      return (store[index] ??= kernelShape(index)).clone();
    },
    close() {
      closed = true;
      stop?.();
    },
  };
}
