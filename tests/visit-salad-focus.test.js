import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene } from 'three';
import { createLens } from '../src/features/visit/room/saladBowls/inspection/lens.js';

// Exercise the actual lens configuration without a DOM or GPU. The offline
// browser checks also compare rendered pixels during full orbits.
function setup(t, width, height, quality = true) {
  let uniforms;
  const renderer = {
    transmissionResolutionScale: 1,
    getDrawingBufferSize: (size) => size.set(width, height),
    getRenderTarget: () => null,
    getClearAlpha: () => 1,
    setClearAlpha() {},
    setRenderTarget() {},
    render(object) {
      if (object.isMesh) uniforms = object.material.uniforms;
    },
  };
  const camera = new PerspectiveCamera(30, width / height, 0.003, 6);
  const scene = new Scene();
  const lens = createLens(renderer, quality);
  t.after(() => lens.dispose());
  return (options) => {
    lens.render(scene, camera, options);
    return {
      radius: uniforms.aperture.value,
      depth: uniforms.distanceToPlate.value,
      background: uniforms.shade.value,
    };
  };
}

test('inspection keeps the bowl plane during zoom and bounds macro softness independently of the aisle', (t) => {
  const sample = setup(t, 1400, 900);
  const distance = 0.186 * 2.34;
  for (const fresh of [true, false]) {
    let last = 0;
    for (const zoom of [0.76, 1, 1.105, 1.5, 2, 3, 4.5, 6, 12]) {
      const { radius, depth, background } = sample({ zoom, fresh, distance });
      assert.equal(background, 1);
      assert.equal(depth, distance);
      assert.ok(radius >= last && radius <= 1.5);
      if (zoom <= 1.5) assert.equal(radius, 0);
      if (zoom >= 4.5) assert.equal(radius, 1.5);
      last = radius;
    }
  }
  assert.equal(sample({ zoom: 12, strength: 0 }).radius, 0);
  assert.equal(sample({ zoom: 12, focusDepth: 0.42, distance }).depth, 0.42);
});

test('rotating the display preserves the macro radius at the same short-side resolution', (t) => {
  for (const quality of [true, false]) {
    const wide = setup(t, 1040, 600, quality);
    const tall = setup(t, 600, 1040, quality);
    for (const zoom of [1, 2, 3.9, 12]) assert.deepEqual(wide({ zoom }), tall({ zoom }));
    assert.equal(tall({ zoom: 12 }).radius, 1);
  }
});
