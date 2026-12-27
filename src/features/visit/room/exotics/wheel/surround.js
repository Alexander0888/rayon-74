import * as THREE from 'three';

const vertexShader = `
  varying vec2 uvScreen;
  void main() {
    uvScreen=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

const backdrop = `
  varying vec2 uvScreen;
  uniform sampler2D still;
  uniform float shade;
  uniform vec2 pixel;
  void main() {
    vec2 screen = uvScreen-.5;
    float r=length(screen);
    vec2 v=uvScreen;
    vec2 d=pixel*(1.+shade*2.6);
    vec3 soft=texture2D(still,v).rgb*.24;
    for(int i=0;i<12;i++){
      float n=float(i);
      soft+=texture2D(still,clamp(v+vec2(cos(n*2.4),sin(n*2.4))*sqrt(.16+n*.19)*d,.001,.999)).rgb*.063333;
    }
    vec3 light = vec3(.035,.062,.082)+vec3(.145,.17,.188)*exp(-6.9*dot(screen,screen));
    light+=vec3(.062,.039,.015)*max(0.,.48-screen.x+screen.y)*exp(-8.*r*r);
    vec3 room = mix(soft,vec3(dot(soft,vec3(.25,.61,.14))),.29);
    vec3 studio=light*.81+room*.115;
    studio*=1.-.38*smoothstep(.25,.71,r);
    gl_FragColor=vec4(mix(soft,studio,shade),1.);
  }`;

// The first exposure includes foreground occluders. Dissolve them while
// the wheel is still in its exact source pose. The second, shadow-correct
// exposure contains all the remaining parts, including the loose nut.
export function surroundings(renderer,scene) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const uniforms = {
    still:{value:null}, pixel:{value:new THREE.Vector2()}, shade:{value:0},
  };
  function plane(shader,uniforms,top) {
    const material = new THREE.ShaderMaterial({
      uniforms,vertexShader,fragmentShader:shader,transparent:top,
      depthTest:false,depthWrite:false,toneMapped:false,
    });
    const mesh = new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=top ? 5000 : -1000;
    scene.add(mesh);
    return mesh;
  }
  const ground = plane(backdrop,uniforms,false);
  const over = { photo:{value:null}, weight:{value:0} };
  const veil = plane(`
    varying vec2 uvScreen;
    uniform sampler2D photo;
    uniform float weight;
    void main(){gl_FragColor=vec4(texture2D(photo,uvScreen).rgb,weight);}
  `,over,true);
  const pixels = new THREE.Vector2();
  function snap(uniform) {
    renderer.getDrawingBufferSize(pixels);
    const tex = uniform.value;
    if (!tex || tex.image.width!==pixels.x || tex.image.height!==pixels.y) {
      tex?.dispose();
      uniform.value = new THREE.FramebufferTexture(pixels.x,pixels.y);
      uniform.value.minFilter = uniform.value.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(uniform.value);
  }
  function capture(parent,source) {
    snap(over.photo);
    source.withoutWheel(()=>{
      renderer.shadowMap.needsUpdate = true;
      renderer.render(parent.scene,parent.subject.view);
      snap(uniforms.still);
    });
    renderer.shadowMap.needsUpdate = true;
  }
  function place(fade,shade,size) {
    veil.visible = fade<1;
    over.weight.value=1-fade;
    uniforms.shade.value=shade;
    uniforms.pixel.value.set(1/size.width,1/size.height);
  }
  function dispose() {
    geometry.dispose();
    ground.material.dispose();
    veil.material.dispose();
    uniforms.still.value?.dispose();
    over.photo.value?.dispose();
  }
  return {capture,place,dispose};
}
