import * as THREE from 'three';

// Shared by the atmosphere, atmospheric perspective on the fruit and
// the reflected sky in the water. All colours here are display-referred.
export const daylight = `
  vec3 horizon(vec3 v) {
    float warmth=pow(max(0.,dot(v,sun)),4.);
    vec3 base=mix(vec3(.67,.755,.752),vec3(1.,.847,.625),.25+.75*warmth);
    return mix(base,vec3(.565,.67,.485),cover*.47);
  }
  vec3 skyColour(vec3 v) {
    float h=dot(v,zenith);
    float radius=length(v-sun);
    vec3 top=mix(vec3(.113,.283,.431),vec3(.04,.108,.203),smoothstep(.27,.95,h));
    vec3 c=mix(horizon(v),top,1.-exp(-max(0.,h+.015)*3.86));
    c+=vec3(.175,.152,.103)*exp(-18.*abs(h+.016));
    c+=vec3(1.,.804,.474)*(.22*exp(-3.8*radius)+.54*exp(-15.*radius));
    c+=vec3(.98,.94,.77)*(1.-smoothstep(.014,.018,radius));
    c=mix(c,vec3(.345,.505,.605),.45*smoothstep(.03,.75,-h));
    return mix(c,c*vec3(.736,.865,.789)+vec3(.048,.103,.044),cover*.74);
  }
`;

export function atmosphere(uniforms) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false, transparent: true, toneMapped: false,
    vertexShader: `
      varying vec3 ray;
      uniform mat4 unproject;
      void main(){
        gl_Position=vec4(position.xy,1.,1.);
        ray=(unproject*vec4(position.xy,1.,1.)).xyz;
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float air, cover, opacity, time;
      uniform vec3 sun, zenith, dawn;
      uniform sampler2D grains;
      ${daylight}
      float stars(vec2 uv,float rarity) {
        vec4 seed=texelFetch(grains,ivec2(floor(uv)) & 255,0);
        vec2 r=fract(uv)-(.22+.56*seed.gb);
        return smoothstep(rarity,1.,seed.r)*exp(-dot(r,r)*(40.+seed.a*90.));
      }
      void main(){
        vec3 v=normalize(ray);
        float sunrise=smoothstep(27.51,28.93,time)*(1.-smoothstep(30.54,31.64,time));
        float limb=length(v-dawn);
        vec2 u=vec2(atan(v.x,v.z),asin(clamp(v.y,-1.,1.)));
        float dust=texture2D(grains,v.xy*.043+v.z*.028).r*.62+texture2D(grains,v.yz*.174).g*.38;
        float field=stars(u*106.,.975)+.48*stars(u*221.,.991);
        vec3 space=mix(vec3(.017,.034,.078),vec3(.082,.148,.212),dust)+field;
        float halo=pow(max(0.,dot(v,normalize(-cameraPosition))),23.);
        space+=vec3(.33,.28,.143)*halo;
        float altitude=dot(v,zenith);
        float high=exp(-abs(altitude-.13)*7.);
        float streaks=texture2D(grains,v.xy*vec2(.024,.15)+altitude*.53).r;
        float haze=texture2D(grains,v.xz*.043+altitude*.164).b;
        vec3 day=skyColour(v)+(.046*dust+.032*streaks-.039)*high;
        day+=vec3(.083,.056,.036)*(haze-.5)*smoothstep(-.72,.1,-altitude);
        day+=vec3(.14,.235,.094)*cover*pow(max(.0,v.y),3.)*(.48+.52*streaks);
        vec3 c=mix(space,day,air);
        // Rim light follows the approaching silhouette. Let the upper
        // limb of the second fruit eclipse the bright core at sunrise.
        float altitudeBand=smoothstep(47.,92.,length(cameraPosition))*(1.-smoothstep(146.,241.,length(cameraPosition)));
        float impact=length(cross(v,cameraPosition));
        c+=vec3(.236,.313,.382)*altitudeBand*exp(-.114*abs(impact-38.));
        vec3 east=normalize(cross(dawn,vec3(0.,1.,0.)));
        vec3 upward=normalize(cross(east,dawn));
        vec3 gleam=normalize(dawn+.105*east+.192*upward);
        float a=length(v-gleam);
        float light=.68*exp(-4.7*limb)+.25*exp(-19.*abs(limb-.218));
        c+=vec3(1.,.526,.19)*sunrise*light;
        c+=vec3(1.,.743,.394)*sunrise*(.68*exp(-13.*a)+1.45*exp(-55.*a));
        c+=vec3(.97,.815,.612)*sunrise*exp(-abs(dot(v-gleam,upward))*212.-5.5*a)*.17;
        c+=vec3(.23,.34,.49)*pow(max(dot(v,sun),0.),32.)*(1.-air);
        gl_FragColor=vec4(c,opacity);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function pollen(uniforms) {
  const points = new THREE.BufferGeometry(), xyz = [];
  for (let i = 0; i < 1150; i++) {
    const a = i * 2.39996323, b = 1 - 2 * i / 1150;
    const r = Math.sqrt(1 - b * b) * (42 + 6 * Math.sin(i * 1.7));
    xyz.push(r * Math.sin(a), b * 46, r * Math.cos(a));
  }
  points.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  return new THREE.Points(points, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float air, time;
      varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position+vec3(.4*sin(.5*time+position.x),.06*time,0.),1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(38./-p.z,1.,5.);
        light=.69*air*(1.-smoothstep(12.,41.,length(p.xyz)))*smoothstep(.1,1.,-p.z);
      }`,
    fragmentShader: `
      varying float light;
      void main(){
        gl_FragColor=vec4(1.,.97,.8, light*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));
      }`,
  }));
}
