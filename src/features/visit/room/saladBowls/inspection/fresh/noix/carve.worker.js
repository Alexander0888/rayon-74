import { kernelShape, count } from './shapes.js';

// Only immutable, unplaced walnut surfaces. No recipe or shelf data.
globalThis.onmessage = () => {
  const buffers = [];
  const kernels = [];
  for (let i = 0; i < count; i++) {
    const g = kernelShape(i);
    const attributes = Object.entries(g.attributes).map(([name, a]) => [name, a.itemSize, a.array]);
    for (const [, , array] of attributes) buffers.push(array.buffer);
    buffers.push(g.index.array.buffer);
    kernels.push({ attributes, index: g.index.array });
  }
  globalThis.postMessage(kernels, buffers);
};
