import * as THREE from 'three';
import { normalDuration, placeCamera } from './route.js';

// Render every view through the same on-screen MSAA / tone-mapping path.
// A single reusable full-size texture feeds a small strip. The three extra
// views are consumed, not overwritten before the GPU can use their output.
export function createStressPass({ renderer, scene, camera, department }) {
  const { x: width, y: height } = renderer.getDrawingBufferSize(new THREE.Vector2());
  const surface = new THREE.FramebufferTexture(width, height);
  surface.minFilter = surface.magFilter = THREE.LinearFilter;
  const side = Math.max(1, Math.floor(width / 6));
  const row = Math.max(1, Math.floor(height / 6));
  const strip = new THREE.WebGLRenderTarget(side * 3, row, { depthBuffer: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, uniforms: { image: { value: surface } },
    vertexShader: 'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'varying vec2 st; uniform sampler2D image; void main(){gl_FragColor=texture2D(image,st);}',
  }));
  quad.frustumCulled = false;
  const stripCamera = new THREE.Camera();
  const overview = camera.clone(), viewport = new THREE.Vector4();
  const lods = [];
  scene.traverse(node => {
    if (node.isLOD && node.autoUpdate && node.levels.some(level => level.hysteresis)) lods.push(node);
  });
  // Each extra camera owns its previous state for hysteresis. Preserve the
  // actual finish shot's state when returning from the auxiliary views.
  const histories = Array.from({ length: 4 }, () => new Uint8Array(lods.length));
  function save(slot) {
    lods.forEach((lod, i) => { histories[slot][i] = lod.getCurrentLevel(); });
  }
  function restore(slot) {
    lods.forEach((lod, i) => {
      const index = histories[slot][i];
      lod.levels.forEach((level, k) => { level.object.visible = index === k; });
    });
  }

  function draw(t, sample) {
    const autoClear = renderer.autoClear;
    const info = renderer.info.render;
    renderer.getViewport(viewport);
    const density = renderer.getPixelRatio();
    const progress = t - normalDuration;
    save(3);
    try {
      for (const [i, base] of [0, 49.6, 65.6].entries()) {
        restore(i);
        placeCamera(overview, base + progress * .25);
        department.prepareView(overview, scene.fog);
        renderer.render(scene, overview);
        save(i);
        renderer.copyFramebufferToTexture(surface);
        strip.viewport.set(i * side, 0, side, row);
        renderer.setRenderTarget(strip);
        renderer.autoClear = false;
        quad.material.uniforms.image.value = surface;
        renderer.render(quad, stripCamera);
        renderer.setRenderTarget(null);
        renderer.autoClear = autoClear;
      }
      restore(3);
      department.prepareView(camera, scene.fog);
      const { calls, triangles } = info;
      renderer.render(scene, camera);
      sample.mainCalls = info.calls - calls;
      sample.mainTriangles = info.triangles - triangles;
      quad.material.uniforms.image.value = strip.texture;
      renderer.autoClear = false;
      renderer.setViewport((width - side * 3) / (2 * density), height * .09 / density, side * 3 / density, row / density);
      renderer.render(quad, stripCamera);
    } finally {
      renderer.autoClear = autoClear;
      renderer.setRenderTarget(null);
      renderer.setViewport(viewport);
    }
  }
  return {
    draw,
    dispose() {
      strip.dispose();
      surface.dispose();
      quad.material.dispose();
      quad.geometry.dispose();
    },
  };
}
