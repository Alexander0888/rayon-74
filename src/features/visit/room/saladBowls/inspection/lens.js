import * as T from 'three';
import { snapshotSize } from '../../../focus/backdrop.js';

// Only the selected dish gets a depth buffer. The aisle remains a frozen
// projection of real neighbours and the shelf with this one pack removed.
const compose = `
  uniform sampler2D sceneRGB, sceneZ, aisle, original;
  uniform vec2 pixels, clip;
  uniform float flight, layer;
  uniform sampler2D wide;
  uniform float focal, aperture, framing, shade, fade, distanceToPlate;
  uniform bool store, softContact;
  varying vec2 v;
  float depthAt(vec2 uv) {
    float raw=texture2D(sceneZ,uv).r;
    return clip.x*clip.y/(clip.y-raw*(clip.y-clip.x));
  }
  vec3 storeLight(vec2 uv) {
    if(!store)return vec3(.010,.015,.012);
    vec3 scene=mix(texture2D(aisle,uv).rgb,textureLod(aisle,uv,3.6).rgb,smoothstep(.0,.71,shade));
    vec2 d=uv-.5;
    float l=dot(scene,vec3(.2126,.7152,.0722));
    vec3 slate=mix(scene,vec3(l),.55);
    return mix(scene,slate*(.084-.095*dot(d,d))+vec3(.004,.008,.006),shade);
  }
  // Paired depth probes reject planar slopes. Retain the soft contact
  // under a folded leaf without adding permanent ink to the food.
  float occlusion(float z, vec2 delta, float r) {
    vec2 h=z-vec2(depthAt(v+delta),depthAt(v-delta));
    vec2 w=smoothstep(.00018,r*.79,h)*(1.-smoothstep(r*1.2,r*3.2,h));
    if(softContact) {
      // On a convex or inclined surface the two probes have opposing
      // slopes. Darken concavities only. This keeps the far side of pale
      // ingredients smooth when a camera skims the top of the bowl.
      float valley=smoothstep(.068,.81,(h.x+h.y)/r);
      return (w.x+w.y)*valley;
    }
    return max(0.,w.x+w.y-.69*smoothstep(.0,.53*r,-min(h.x,h.y)));
  }
  void main(){
    vec4 light=texture2D(sceneRGB,v);
    vec3 behind=storeLight(v);
    if(flight>.0){
      vec2 edge=(v-.5)*vec2(1.14,1.);
      float glow=max(0.,1.-2.46*dot(edge,edge));
      vec3 backdrop=vec3(.004,.008,.006)+vec3(.019,.026,.018)*glow+behind*.175;
      behind=mix(behind,backdrop,flight);
    }
    vec3 base=behind;
    float z=depthAt(v);
    if(light.a>.001){
      float ao=0.;
      if(z<clip.y*.96){
        vec2 unit=vec2(focal/max(.01,z))/pixels;
        for(int i=0;i<6;i++){
          float a=.523599*float(i)+.124;
          vec2 dir=vec2(cos(a),sin(a))*unit;
          ao+=occlusion(z,dir*.00134,.0023)+occlusion(z,dir*.00457,.0062);
        }
      }
      vec4 col=light;
      // Keep the focus band fixed to the bowl. A leaf passing through
      // the centre of the frame must not refocus the whole dish.
      float offset=abs(z-distanceToPlate)/max(distanceToPlate,clip.x);
      float blur=aperture*smoothstep(.04,.15,offset);
      if(blur>.3&&z<clip.y*.96&&light.a>.9) {
        vec4 sum=col;
        float w=1.;
        for(int j=0;j<8;j++){
          float a=2.399963*float(j);
          vec2 dv=vec2(cos(a),sin(a))*sqrt((float(j)+.5)/8.)*blur/pixels;
          vec4 s=texture2D(sceneRGB,v+dv);
          float weight=smoothstep(.1,.99,s.a);
          sum+=s*weight;
          w+=weight;
        }
        col=mix(col,sum/w,.55*smoothstep(.3,1.5,blur));
      }
      if(softContact)ao*=mix(1.03,.263,smoothstep(.082,.322,min(col.r,min(col.g,col.b))));
      vec3 c=col.rgb*mix(1.,max(.54,exp(-ao*.063)),framing);
      c=mix(c,max(vec3(.0),c*(1.041+.072*c)-vec3(.0032)),framing);
      base=behind*(1.-col.a)+c;
    }
    if(layer>0.&&layer<1.){
      vec4 previous=texture2D(wide,v);
      vec3 room=behind*(1.-previous.a)+previous.rgb*1.055;
      base=mix(room,base,layer);
    }
    vec3 composite=base;
    if(fade<1.) composite=mix(sRGBTransferEOTF(texture2D(original,v)).rgb,base,fade);
    gl_FragColor=vec4(composite,1.);
    #include <colorspace_fragment>
  }`;

export function createLens(renderer, quality = true) {
  const target = new T.WebGLRenderTarget(2, 2, {
    samples: quality ? 4 : 2,
    depthTexture: new T.DepthTexture(2, 2),
    colorSpace: T.SRGBColorSpace,
  });
  const back = new T.WebGLRenderTarget(2, 2, {
    colorSpace: T.SRGBColorSpace,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  let previous;
  let initial = new T.FramebufferTexture(2, 2);
  const quad = new T.BufferGeometry();
  quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const u = {
    sceneRGB: { value: target.texture },
    sceneZ: { value: target.depthTexture },
    aisle: { value: back.texture },
    original: { value: initial },
    clip: { value: new T.Vector2() },
    pixels: { value: new T.Vector2() },
    flight: { value: 0 },
    layer: { value: 0 },
    wide: { value: null },
    store: { value: false },
    softContact: { value: false },
    shade: { value: 1 },
    focal: { value: 1 },
    framing: { value: 1 },
    aperture: { value: 0 },
    fade: { value: 1 },
    distanceToPlate: { value: 1 },
  };
  const screen = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: compose,
    }),
  );
  screen.frustumCulled = false;
  // This pass samples only the canvas. In particular, it cannot bind a
  // background or a depth attachment while that attachment is resizing.
  const copy = new T.Mesh(quad, new T.ShaderMaterial({
    uniforms: { original: u.original },
    vertexShader: screen.material.vertexShader,
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D original;
      void main() { gl_FragColor = sRGBTransferEOTF(texture2D(original, v)); }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  }));
  copy.frustumCulled = false;
  const size = new T.Vector2();
  function resize() {
    renderer.getDrawingBufferSize(size);
    const [w, h] = snapshotSize(size.x, size.y, !quality);
    if (w !== target.width || h !== target.height) {
      target.setSize(w, h);
      target.depthTexture = new T.DepthTexture(w, h);
    }
    u.pixels.value.set(w, h);
    back.setSize(w, h);
    if (size.x !== initial.image.width || size.y !== initial.image.height) {
      initial.dispose();
      initial = new T.FramebufferTexture(size.x, size.y);
      u.original.value = initial;
    }
    // setSize can replace the depth attachment in different Three versions.
    u.sceneZ.value = target.depthTexture;
  }
  async function prime(scene, camera) {
    resize();
    const old = renderer.getRenderTarget();
    let detail;
    try {
      renderer.setRenderTarget(target);
      detail = renderer.compileAsync(scene, camera);
    } finally {
      renderer.setRenderTarget(old);
    }
    await Promise.all([detail, renderer.compileAsync(screen, camera)]);
  }
  function capture(scene, camera, handoff = false) {
    resize();
    const old = renderer.getRenderTarget();
    try {
      // The original shelf blends PET against the display framebuffer.
      // Preserve its exact colours on the first and last transition frame.
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.copyFramebufferToTexture(initial);
      if (!handoff) {
        // Keep the hall's ACES + MSAA result. A second material pass into
        // an offscreen target would compile the whole visible store again.
        renderer.setRenderTarget(back);
        renderer.render(copy, camera);
      }
      u.store.value = true;
    } finally {
      renderer.setRenderTarget(old);
    }
  }
  function render(
    scene,
    camera,
    {
      strength = 1,
      fade = 1,
      zoom = 1,
      distance = 0.4,
      focusDepth = distance,
      fresh = false,
      airborne = 0,
      isolation = 0,
      isolate,
    } = {},
  ) {
    resize();
    const old = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha(),
      transmission = renderer.transmissionResolutionScale;
    try {
      renderer.setClearAlpha(0);
      renderer.transmissionResolutionScale = quality ? transmission : Math.min(0.53, transmission);
      u.layer.value = isolation;
      if (isolation > 0 && isolation < 1) {
        previous ??= new T.WebGLRenderTarget(target.width, target.height, { colorSpace: T.SRGBColorSpace });
        previous.setSize(target.width, target.height);
        renderer.setRenderTarget(previous);
        renderer.render(scene, camera);
        u.wide.value = previous.texture;
        renderer.shadowMap.needsUpdate = true;
      }
      renderer.setRenderTarget(target);
      const reveal = isolation > 0 ? isolate?.() : null;
      try {
        renderer.render(scene, camera);
      } finally {
        reveal?.();
      }
      renderer.setRenderTarget(old);
      u.softContact.value = fresh;
      u.flight.value = T.MathUtils.smoothstep(airborne, 0.08, 0.78);
      u.clip.value.set(camera.near, camera.far);
      u.focal.value = 0.5 * target.height * camera.projectionMatrix.elements[5];
      u.distanceToPlate.value = focusDepth;
      // Limit softness in render pixels even at 12x, with the same
      // resolution factor for portrait and landscape.
      const resolution = Math.min(1, Math.min(target.width, target.height) / 900);
      u.aperture.value = strength * 1.5 * T.MathUtils.smoothstep(zoom, 1.5, 4.5) * resolution;
      u.framing.value = strength;
      u.shade.value = strength;
      u.fade.value = fade;
      renderer.render(screen, camera);
    } finally {
      renderer.transmissionResolutionScale = transmission;
      renderer.setClearAlpha(alpha);
      renderer.setRenderTarget(old);
    }
  }
  return {
    capture,
    prime,
    render,
    resize,
    dispose() {
      previous?.dispose();
      target.dispose();
      initial.dispose();
      back.dispose();
      quad.dispose();
      screen.material.dispose();
      copy.material.dispose();
    },
  };
}
