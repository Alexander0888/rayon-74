import * as THREE from 'three';

const vertexShader = /* glsl */`
  varying vec2 tex;
  void main() {
    tex=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }
`;

const fragmentShader = /* glsl */`
  varying vec2 tex;
  uniform sampler2D frame,depth;
  uniform float focal,scale,cap;
  uniform vec2 pixel,range;
  float circle(float value) {
    // Radius on the sensor, from the signed distance to the plane
    // of sharp focus. range reconstructs reciprocal camera depth.
    return min(cap,abs(1.-focal*(range.x+value*range.y))*scale);
  }
  void main() {
    vec3 centre=texture(frame,tex).rgb;
    float z=texture(depth,tex).x;
    float radius=circle(z);
    if (radius<.43 || z>.999999) {
      gl_FragColor=vec4(centre,1.);
      return;
    }
    vec2 p=vec2(.9238795,.3826834);
    float w=1.;
    vec3 sum=centre*centre;
    for(int i=0;i<24;i++) {
      float d=radius*sqrt((float(i)+.37)/24.);
      vec2 uv=tex+p*d*pixel;
      vec3 c=texture(frame,uv).rgb;
      float at=texture(depth,uv).x;
      // Keep the sharp near layer out of a farther blur circle.
      float foreground=1.-smoothstep(z-.0012,z-.00002,at);
      float a=1.-foreground*(1.-smoothstep(d-.46,d+.46,circle(at)));
      sum+=c*c*a;
      w+=a;
      p=mat2(-.737369,.67549,-.67549,-.737369)*p;
    }
    gl_FragColor=vec4(mix(centre,sqrt(sum/w),smoothstep(.43,1.27,radius)),1.);
  }
`;

// The macro pass reuses the inspection camera and renderer. It contains
// the photographed stand, never a second render of the department.
export function aperture() {
  const size=new THREE.Vector2(), saved=new THREE.Vector4();
  const uniforms={
    frame:{value:null},depth:{value:null},pixel:{value:new THREE.Vector2()},
    range:{value:new THREE.Vector2()},focal:{value:0},scale:{value:0},cap:{value:0},
  };
  const material=new THREE.ShaderMaterial({ vertexShader,fragmentShader,uniforms,
    toneMapped:false,depthTest:false,depthWrite:false });
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const image=new THREE.Mesh(quad,material);
  image.frustumCulled=false;
  let target;
  function render(renderer,scene,view,fit) {
    renderer.getDrawingBufferSize(size);
    const {x:w,y:h}=size;
    if(!target || target.width!==w || target.height!==h) {
      target?.dispose();
      target=new THREE.WebGLRenderTarget(w,h,{
        samples:Math.min(4,renderer.capabilities.maxSamples),
        depthTexture:new THREE.DepthTexture(w,h),
      });
      uniforms.frame.value=target.texture;
      uniforms.depth.value=target.depthTexture;
      uniforms.pixel.value.set(1/w,1/h);
    }
    const focal=fit.distance-fit.focal;
    uniforms.range.value.set(1/view.near,1/view.far-1/view.near);
    uniforms.focal.value=focal;
    uniforms.scale.value=.5*h*view.projectionMatrix.elements[5]*fit.aperture/focal;
    uniforms.cap.value=Math.min(6.2,.0058*Math.min(w,h));
    const previous=renderer.getRenderTarget();
    renderer.getViewport(saved);
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,view);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setViewport(saved);
    }
    renderer.render(image,view);
  }
  return { render,dispose() { quad.dispose(); material.dispose(); target?.dispose(); } };
}
