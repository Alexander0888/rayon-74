import * as THREE from 'three';
import { renderWithoutShadow } from './shelfShadow.js';

const vertexShader = `
  varying vec2 tex;
  void main() {
    tex = position.xy * .5 + .5;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

// A separable Gaussian. Bilinear filtering combines neighbouring taps.
// Run only when the photograph or the owner's blur setting changes.
const blurShader = `
  varying vec2 tex;
  uniform sampler2D image;
  uniform vec2 stepUV;
  void main() {
    vec3 c = texture2D(image, tex).rgb * .227027;
    c += (texture2D(image, tex + 1.384615 * stepUV).rgb
        + texture2D(image, tex - 1.384615 * stepUV).rgb) * .316216;
    c += (texture2D(image, tex + 3.230769 * stepUV).rgb
        + texture2D(image, tex - 3.230769 * stepUV).rgb) * .070270;
    gl_FragColor = vec4(c, 1.);
  }`;

const backdropShader = `
  uniform vec2 pixel;
  uniform sampler2D still, soft, depth, settled;
  uniform float contact, studio, reveal;
  uniform float desaturate, dim, strength, soften, releaseDepth, depthScale;
  void main() {
    // Both images already contain the tour's display-referred colour.
    vec2 tex = gl_FragCoord.xy * pixel;
    vec3 sharp = texture2D(still, tex).rgb;
    if (contact > 0.) sharp = mix(sharp, texture2D(settled, tex).rgb, contact);
    vec3 c = mix(sharp, texture2D(soft, tex).rgb, soften);
    float gray = dot(c, vec3(.2126, .7152, .0722));
    c = mix(c, vec3(gray), strength * desaturate);
    vec2 p = tex - .5;
    c *= 1. - strength * dim * (.93 + .34 * dot(p, p));
    if (studio > 0.) {
      float centre = 1. - smoothstep(.14, .73, length(p * vec2(1.12,.83)));
      float wash = exp(-6. * dot(p+vec2(0.,.20), p+vec2(0.,.20)));
      c = mix(c, c*(.69+.25*centre) + vec3(.056,.061,.066)*wash, strength);
      vec3 slate = vec3(.026,.042,.055) + vec3(.036,.051,.078)*centre + vec3(.044,.051,.056)*wash;
      c = mix(c,c*.55+slate,reveal);
    }
    gl_FragColor = vec4(c, 1.);
    float z = texture2D(depth, tex).x;
    gl_FragDepth = mix(z < 1. ? z * depthScale : 1., 1., releaseDepth);
  }`;

export function snapshotSize(width, height, mobile) {
  const scale = Math.min(1, (mobile ? 1280 : 2048) / Math.max(width, height),
    Math.sqrt((mobile ? 950000 : 2300000) / (width * height)));
  return [width, height].map((n) => Math.max(1, Math.floor(n * scale)));
}

export function createBackdrop(renderer, world, source, grounded = false, isolate) {
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0], 3));
  const uniforms = {
    pixel: { value: new THREE.Vector2() },
    reveal: { value: 0 }, studio: { value: grounded ? 1 : 0 }, settled: { value: null }, contact: { value: 0 },
    still: { value: null }, soft: { value: null }, depth: { value: null },
    desaturate: { value: 0 }, dim: { value: 0 }, strength: { value: 0 },
    soften: { value: 0 }, releaseDepth: { value: 0 }, depthScale: { value: 1 },
  };
  const screen = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    vertexShader, fragmentShader: backdropShader, uniforms, toneMapped: false, depthFunc: THREE.AlwaysDepth,
  }));
  screen.frustumCulled = false;
  screen.renderOrder = -1000;
  const blur = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    vertexShader, fragmentShader: blurShader, toneMapped: false, depthTest: false, depthWrite: false,
    uniforms: { image: { value: null }, stepUV: { value: new THREE.Vector2() } },
  }));
  blur.frustumCulled = false;
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const buffer = new THREE.Vector2();
  const viewport = new THREE.Vector4(), physical = new THREE.Vector4();
  let still, settled, mask, scratch, soft, radius, dissolve;
  // During just the handoff, blend two fully shaded projections at the
  // same pose. No dither on thin spokes, depth fighting or second cart.
  function remember() {
    if (!dissolve) {
      const previous = new THREE.FramebufferTexture(buffer.x, buffer.y);
      dissolve = new THREE.Mesh(quad, new THREE.ShaderMaterial({
        vertexShader, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
        uniforms: { previous: { value: previous }, weight: { value: 0 } },
        fragmentShader: `
          uniform sampler2D previous;
          uniform float weight;
          void main() {
            gl_FragColor = vec4(texelFetch(previous, ivec2(gl_FragCoord.xy), 0).rgb, weight);
          }`,
      }));
      dissolve.frustumCulled = false;
    }
    renderer.copyFramebufferToTexture(dissolve.material.uniforms.previous.value);
  }
  function blend(camera, weight) {
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      dissolve.material.uniforms.weight.value = weight;
      renderer.render(dissolve, camera);
    } finally { renderer.autoClear = auto; }
  }

  let refreshShadow = false;

  function release(disposeMaterial = material => material.dispose()) {
    still?.dispose();
    settled?.dispose();
    if (dissolve) {
      dissolve.material.uniforms.previous.value.dispose();
      disposeMaterial(dissolve.material);
      dissolve = null;
    }
    mask?.dispose();
    scratch?.dispose();
    soft?.dispose();
  }

  function capture(camera, width, height, span) {
    release();
    renderer.getDrawingBufferSize(buffer);
    renderer.getViewport(viewport);
    renderer.getCurrentViewport(physical);
    uniforms.pixel.value.set(1 / buffer.x, 1 / buffer.y);
    const [w, h] = snapshotSize(buffer.x, buffer.y, Math.min(width, height) < 540);
    // With a fractional DPR, Three rounds setViewport but floors the
    // buffer size and the viewport restored after a render target. Keep
    // the exact initial projection, even if one pixel lies off canvas.
    const vw = Math.round(w * physical.z / buffer.x), vh = Math.round(h * physical.w / buffer.y);
    still = new THREE.FramebufferTexture(w, h);
    still.minFilter = still.magFilter = THREE.LinearFilter;
    mask = new THREE.WebGLRenderTarget(w, h, {
      format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(w, h),
    });
    mask.viewport.set(0, 0, vw, vh);
    const half = () => new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { depthBuffer: false });
    scratch = half();
    soft = half();
    const density = renderer.getPixelRatio();
    const setPhysical = (x, y) => renderer.setViewport(0, 0, (x + .001) / density, (y + .001) / density);
    const override = world.overrideMaterial, visible = source.visible, hidden = [];
    try {
      // Render to the normal MSAA canvas once. A linear render target would
      // bypass ACES on the furniture but not on the untonemapped apple skins.
      setPhysical(vw, vh);
      if (grounded) {
        // Keep the sun map and five real contact planes in one extra still.
        // No floor geometry travels with the model or needs a per-frame pass.
        settled = new THREE.FramebufferTexture(w, h);
        settled.minFilter = settled.magFilter = THREE.LinearFilter;
        const stock = source.children.filter(n => n.visible && !n.userData.floorContact);
        try {
          stock.forEach(n => { n.visible = false; });
          renderer.render(world, camera);
          renderer.copyFramebufferToTexture(settled);
        } finally {
          stock.forEach(n => { n.visible = true; });
        }
      }
      if (!isolate) source.visible = false;
      refreshShadow = !renderWithoutShadow(renderer, world, camera, source);
      renderer.copyFramebufferToTexture(still);

      // Preserve occlusion at the shelf without sampling a multisampled
      // default depth buffer (not portable to WebKit). Skip decals and film.
      world.traverseVisible((node) => {
        if (node.material?.depthWrite === false) {
          hidden.push(node);
          node.visible = false;
        }
      });
      // Only foreground geometry can overlap the object. Shorten the
      // depth pass and remap its perspective depth to the tour's lens.
      const nearView = camera.clone();
      const origin = new THREE.Vector3().setFromMatrixPosition(source.matrixWorld);
      nearView.far = Math.min(camera.far, Math.max(2 * span, origin.distanceTo(camera.position) + span));
      nearView.updateProjectionMatrix();
      uniforms.depthScale.value = (1 - camera.near / nearView.far) / (1 - camera.near / camera.far);
      world.overrideMaterial = depthOnly;
      renderer.setRenderTarget(mask);
      renderer.render(world, nearView);
    } finally {
      world.overrideMaterial = override;
      for (const node of hidden) node.visible = true;
      source.visible = visible;
      renderer.setRenderTarget(null);
      setPhysical(physical.z, physical.w);
    }
    uniforms.still.value = still;
    uniforms.settled.value = settled ?? still;
    uniforms.depth.value = mask.depthTexture;
    uniforms.soft.value = soft.texture;
    radius = undefined;
  }

  function update(camera, settings, strength, releaseDepth, width, height, dim = 0, lifted = 1) {
    if (radius !== settings.blur) {
      const { image, stepUV } = blur.material.uniforms;
      radius = settings.blur;
      try {
        image.value = still;
        stepUV.value.set(radius / (1.65 * width), 0);
        renderer.setRenderTarget(scratch);
        renderer.render(blur, camera);
        image.value = scratch.texture;
        stepUV.value.set(0, radius / (1.65 * height));
        renderer.setRenderTarget(soft);
        renderer.render(blur, camera);
        if ((grounded || isolate) && radius > 1.5) {
          const spread = isolate ? radius * .267 : 1.2;
          image.value = soft.texture;
          stepUV.value.set(spread / width, 0);
          renderer.setRenderTarget(scratch);
          renderer.render(blur, camera);
          image.value = scratch.texture;
          stepUV.value.set(0, spread / height);
          renderer.setRenderTarget(soft);
          renderer.render(blur, camera);
        }
      } finally {
        renderer.setRenderTarget(null);
      }
    }
    uniforms.reveal.value = grounded ? dim/.64 : 0;
    uniforms.contact.value = grounded ? 1 - lifted : 0;
    uniforms.strength.value = strength;
    uniforms.desaturate.value = settings.desaturation;
    uniforms.dim.value = settings.darkness + (1 - settings.darkness) * dim;
    uniforms.soften.value = strength * Math.min(1, radius);
    uniforms.releaseDepth.value = releaseDepth;
  }

  return { screen, capture: isolate ? (...args) => isolate(() => capture(...args)) : capture,
    update, remember, blend, dispose(disposeMaterial = material => material.dispose()) {
    if (still) {
      renderer.setViewport(viewport);
      if (!renderer.getCurrentViewport(new THREE.Vector4()).equals(physical)) renderer.setRenderTarget(null);
    }
    renderer.shadowMap.needsUpdate = refreshShadow;
    release(disposeMaterial);
    quad.dispose();
    disposeMaterial(depthOnly);
    disposeMaterial(screen.material);
    disposeMaterial(blur.material);
  } };
}
