// Disposing an InstancedMesh makes Three search the renderer's VAOs.
// One inspection owns about 180 such buffers. Remove the copy immediately,
// then retire its private GPU resources in short tasks between frames.
export function cartCleanup() {
  const pending = [];
  const delay = 4;
  let timer = null, closed = false;
  function drain() {
    const end = performance.now() + 2;
    try {
      // Also bound each slice when the browser reduces clock precision.
      for (let i = 0; i < 12 && pending.length; i++) {
        pending.pop().dispose();
        if (performance.now() >= end) break;
      }
    } finally {
      timer = pending.length ? setTimeout(drain, delay) : null;
    }
  }
  return {
    release(resource) {
      if (closed) return resource.dispose();
      pending.push(resource);
      if (timer === null) timer = setTimeout(drain, delay);
    },
    dispose() {
      closed = true;
      clearTimeout(timer);
      timer = null;
      while (pending.length) pending.pop().dispose();
    },
  };
}
