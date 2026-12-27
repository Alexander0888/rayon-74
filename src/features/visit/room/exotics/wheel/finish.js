import * as THREE from 'three';

// One studio, seen both from outside and from inside. Long strip lights
// articulate the fillets. The reflection vector is in wheel space, so the
// lights travel over the metal as the eye flies past a stationary part.
const vertex = 'varying vec3 turned, station, axisCentre, lap;\n';
const declarations = `
  varying vec3 turned, station, axisCentre, lap;
  uniform vec3 polish;
  uniform float finish, roughCut;
  uniform vec4 bearingOut, bearingIn;
  uniform vec2 cageAngle;
  float toothHash(vec2 p) {
    vec3 h = fract(p.xyx*vec3(.1031,.113,.0871));
    h += dot(h,h.yzx+31.32);
    return fract((h.x+h.z)*h.y);
  }
  // Rectangular studio lights with soft edges. Use their true solid
  // angles instead of a great circle running all the way around a ball.
  float panel(vec3 d,vec3 dir,vec2 size,float blur) {
    vec3 N=normalize(dir), X=normalize(cross(vec3(0.,1.,0.),N));
    float z=dot(d,N);
    vec2 uv=abs(vec2(dot(d,X),dot(d,cross(N,X)))) / max(.01,z);
    return (1.-smoothstep(0.,blur,max(uv.x-size.x,uv.y-size.y)))*step(.0,z);
  }
  vec3 room(vec3 d,float softness) {
    vec3 blue=vec3(.59,.754,1.), honey=vec3(1.,.745,.399);
    float gold=1.-smoothstep(.06,.6,abs(d.y+.66+.08*d.x));
    float blueCeiling=smoothstep(.07,.961,d.y);
    vec3 colour=blue*(.019+.48*blueCeiling)*(.5+.38*d.z)+honey*(.024+.155*gold);
    float bank = panel(d,vec3(-.65,.85,.49),vec2(1.3,.168),softness);
    float slit = panel(d,vec3(.87,.12,-.74),vec2(.166,1.19),softness);
    float over = panel(d,vec3(-.345,.72,-.844),vec2(1.4,.06),softness);
    float rear = panel(d,vec3(-.72,-.23,-.62),vec2(.16,.74),softness);
    float front= panel(d,vec3(.5,.12,1.),vec2(.061,.61),softness);
    float cut = panel(d,vec3(.43,-.8,.54),vec2(.67,.039),softness);
    colour+=vec3(.957,.96,1.)*bank*2.7 + blue*(1.85*slit+.92*over+.72*front);
    colour+=honey*(1.22*rear+.71*cut);
    return colour;
  }

  // A ray reflected off a ball can intersect either half of the moving
  // cage. Inside the circular windows the polished race is visible.
  vec3 raceLight(vec3 d,vec3 colour,float z) {
    float t=(z-station.z)/(d.z+.000001);
    if (t<=0.) return colour;
    vec2 p=station.xy+t*d.xy;
    float r=length(p);
    float mask=smoothstep(.0182,.0194,r)*(1.-smoothstep(.0328,.034,r));
    float seat=1.-smoothstep(.0028,.00365,abs(r-.02635));
    float lip=1.-smoothstep(.0002,.00083,abs(abs(r-.02635)-.00345));
    float light=.51+.34*dot(p/max(.001,r),vec2(-.64,.76));
    vec3 silver=vec3(.68,.76,.875)*light*(1.-.53*seat+.65*lip);
    return mix(colour,silver,mask);
  }
  vec3 cageLight(vec3 d,vec3 colour,float z,float angle) {
    float t=(z-station.z)/(d.z+.000001);
    if (t<=0.) return colour;
    vec2 p=station.xy+t*d.xy;
    float r=length(p);
    float mask=smoothstep(.0185,.0201,r)*(1.-smoothstep(.03295,.0341,r));
    float a=mod(atan(p.y,p.x)-angle+.261799,.523599)-.261799;
    float opening=length(vec2(r*cos(a)-.02635,r*sin(a)));
    float lip=1.-smoothstep(.00024,.00084,abs(opening-.00562));
    float sheen=.52+.27*sin(a*16.+d.z*5.)+.25*pow(abs(d.x),3.);
    vec3 face=vec3(1.46,.687,.15)*(sheen+lip);
    return mix(colour,face,mask*smoothstep(.0049,.00581,opening));
  }
  vec3 adjacent(vec3 colour,vec3 ray,float side) {
    vec3 neighbour = vec3(mat2(.8660254,.5*side,-.5*side,.8660254)*axisCentre.xy,axisCentre.z);
    vec3 diff=neighbour-station;
    float along=dot(diff,ray);
    vec3 n=ray*along-diff;
    float coverage=1.-smoothstep(.0049,.00525,length(n));
    if(along<=0. || coverage==0.)return colour;
    vec3 hit=normalize(n-ray*sqrt(max(0.,.00512*.00512-dot(n,n))));
    return mix(colour,room(reflect(ray,hit),.143)*.79+vec3(.08,.045,.02),coverage);
  }
`;

const optics = `
  vec3 eye=normalize(vViewPosition);
  vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  float facing=clamp(dot(eye,normal),0.,1.);
  float fresnel=pow(1.-facing,3.);
  float r=length(station.xy);
  float grainScale=1.-smoothstep(.00009,.00071,length(fwidth(turned)));
  float brush=toothHash(floor(turned.xy*vec2(3760.,27000.)+turned.z*16311.))-.5;
  float groove=r+.31*turned.z;
  float bands=1.-smoothstep(.000018,.00017,fwidth(groove));
  float tooling=sin(groove*58720.+.27*brush)*.46+.29*sin(groove*18670.);
  float cut=(.155*tooling*bands+.176*brush*grainScale);
  vec3 softbox=room(ray,.084+roughCut*.41);
  float w=.5+.5*sin(15.*ray.x-12.*ray.y+5.*ray.z);
  float fillet=1.-smoothstep(.83,.997,max(abs(lap.x),max(abs(lap.y),abs(lap.z))));
  float hair=1.-smoothstep(.012,.125,abs(ray.y-.25*ray.x-.29));
  vec3 rim=vec3(.72,.854,1.)*(.43*fresnel+.24*fillet);
  outgoingLight*=1.+cut;
  outgoingLight+=polish*(softbox*(.273+.24*w+.18*fresnel)+rim+.081+.089*hair);
  // A radial satin grind on the annular faces. Tangents are in wheel
  // space, so the fans of light change only with the viewing angle.
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  float ground=(1.-finish)*smoothstep(.8,.98,abs(N.z))
    *smoothstep(.0175,.019,r)*(1.-smoothstep(.041,.055,r));
  vec2 tangent=vec2(-station.y,station.x)/max(.001,r);
  float satin=dot(tangent,normalize(vec2(-.67,.92)+.56*ray.xy));
  float lobe=exp(-9.*satin*satin);
  float soft=exp(-2.4*satin*satin);
  float rub=sin(r*26710.+brush*.48);
  outgoingLight *= 1.+ground*(.13*(soft-.5)+.055*rub*bands);
  outgoingLight += ground*polish*(.11*lobe+.048*soft)*(1.+cut);
  if (finish > .5) {
    vec3 chrome=room(ray,.048);
    float edge=1.-smoothstep(.0,.18,abs(ray.y+.38+.096*sin(4.*ray.x)));
    chrome+=vec3(.37,.18,.053)*edge;
    // Each ball sees its own pair of races and the moving brass
    // retainer. The other bearing may still be fully seated.
    vec4 stack=axisCentre.z>0. ? bearingOut : bearingIn;
    float angle=axisCentre.z>0. ? cageAngle.x : cageAngle.y;
    chrome=raceLight(ray,chrome,stack.x);
    chrome=raceLight(ray,chrome,stack.w);
    chrome=cageLight(ray,chrome,stack.y,angle);
    chrome=cageLight(ray,chrome,stack.z,angle);
    chrome=adjacent(chrome,ray,-1.);
    chrome=adjacent(chrome,ray,1.);
    outgoingLight = .12*outgoingLight + chrome*(.78+.21*fresnel) + .18*rim;
  }
  float inner = (1.-finish)*(1.-smoothstep(.020,.024,r))
    *max(0.,dot(N,vec3(-station.xy/max(r,.001),0.)));
  float marks=sin(turned.z*31920.+.38*brush);
  float grain=1.-smoothstep(.00004,.00023,fwidth(turned.z));
  outgoingLight *= 1.+inner*(.16*grain*marks+.068*sin(turned.z*7120.)+.135*grainScale*brush);
  outgoingLight += inner*polish*(.135+.22*hair+.2*fresnel);
`;

export function finishes() {
  const owned = [];
  const bearingOut = {value:new THREE.Vector4()}, bearingIn = {value:new THREE.Vector4()};
  const cageAngle = {value:new THREE.Vector2()};
  function metal(name,tint,shine,roughness,mirror=false) {
    const mat = new THREE.MeshStandardMaterial({color:tint,roughness,metalness:mirror ? .94 : .77});
    mat.name = name;
    const polish = {value:new THREE.Color(shine)};
    mat.customProgramCacheKey = ()=>'roue-optique-1';
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,{bearingOut,bearingIn,cageAngle,polish,finish:{value:mirror?1:0},roughCut:{value:roughness}});
      shader.vertexShader = vertex + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        turned = position;
        lap = normal;
        axisCentre = (modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        station = (modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      `);
      shader.fragmentShader = declarations+shader.fragmentShader.replace('#include <opaque_fragment>',
        optics+'\n#include <opaque_fragment>');
    };
    owned.push(mat);
    return mat;
  }
  return {
    tyre:metal('Bandage · acier noirci',0x20222a,0x62666e,.52),
    ebony:metal('Filet noir',0x090f16,0x25272c,.52),
    black:metal('Acier bleui',0x1f2730,0x778592,.342),
    iron:metal('Fer forgé bruni',0x3b383a,0x9297a3,.395),
    satin:metal('Acier satiné',0x59544a,0xb8aa8d,.34),
    steel:metal('Acier brossé',0x979a9e,0xd1dfec,.286),
    silver:metal('Acier poli',0xa4a5a8,0xe1efff,.195),
    bronze:metal('Bronze patiné',0xb88343,0xefb467,.32),
    brass:metal('Laiton tourné',0xd7a346,0xf7bd60,.26),
    lightGold:metal('Laiton poli',0xffd890,0xffe4a1,.192),
    mirror:metal('Acier chromé',0xdadbe1,0xf3f9ff,.101,true),
    bearingOut, bearingIn, cageAngle,
    dispose() { for (const mat of owned) mat.dispose(); },
  };
}

export function illumination(scene) {
  const sky = new THREE.HemisphereLight(0xe0ebff,0xffca8a,.92);
  function strip(tint,intensity,x,y,z) {
    const light = new THREE.DirectionalLight(tint,intensity);
    light.position.set(x,y,z);
    scene.add(light);
    return light;
  }
  const key = strip(0xffe2bd,3.4,-1.2,1.1,.93);
  strip(0x9fc8ff,2.37,.84,.45,-1.04);
  strip(0xffc579,1.33,.36,-1,.37);
  scene.add(sky);
  key.castShadow=true;
  key.shadow.mapSize.setScalar(1536);
  Object.assign(key.shadow.camera,{near:.48,far:3,left:-.74,right:.74,top:.74,bottom:-.74});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.00047;
  key.shadow.bias=-.00014;
  key.shadow.intensity=.53;
  key.shadow.radius=2.3;
  return {
    dispose(){ key.shadow.dispose(); },
  };
}
