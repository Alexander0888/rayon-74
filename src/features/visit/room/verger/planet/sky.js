import * as THREE from 'three';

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
      void main(){
        vec3 v=normalize(ray);
        float altitude=dot(v,zenith);
        float warm=pow(max(0.,dot(v,sun)),4.);
        float sunset=smoothstep(13.92,14.47,time)*(1.-smoothstep(15.34,15.76,time));
        float limb=length(v-dawn);
        vec2 u=vec2(atan(v.x,v.z),asin(v.y));
        vec4 star=texture2D(grains,(floor(u*106.)+.5)/256.);
        float stars=smoothstep(.978,1.,star.r)*exp(-44.*dot(fract(u*106.)-.5,fract(u*106.)-.5));
        float nebula=texture2D(grains,v.xy*.054).r*.57+texture2D(grains,v.yz*.18).g*.43;
        vec3 space=mix(vec3(.026,.055,.125),vec3(.128,.242,.31),nebula)+stars;
        space+=vec3(.50,.32,.078)*pow(max(0.,dot(v,normalize(-cameraPosition))),12.);
        vec3 gold=mix(vec3(1.,.85,.48),vec3(1.,.94,.67),warm);
        float density=exp(-max(0.,altitude)*6.1);
        vec3 day=mix(vec3(.032,.24,.39),gold,density);
        day+=vec3(.42,.30,.054)*(warm*.85+.12*nebula);
        day=mix(day,vec3(.55,.77,.16),cover*.54);
        vec3 c=mix(space,day,air);
        c+=vec3(1.,.52,.08)*sunset*(.74*exp(-4.*limb)+.32*exp(-24.*abs(limb-.232)));
        c+=vec3(.19,.26,.28)*pow(max(dot(v,sun),0.),50.);
        gl_FragColor=vec4(c,opacity);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function pollen(uniforms) {
  const points = new THREE.BufferGeometry(), xyz = [];
  for (let i = 0; i < 900; i++) {
    const a = i * 2.39996323, b = 1 - 2 * i / 900;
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
        vec4 p=modelViewMatrix*vec4(position+vec3(.4*sin(.5*time+position.x),.12*time,0.),1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(40./-p.z,1.,5.);
        light=.8*air*(1.-smoothstep(12.,41.,length(p.xyz)))*smoothstep(.1,1.,-p.z);
      }`,
    fragmentShader: `
      varying float light;
      void main(){
        gl_FragColor=vec4(1.,.97,.67, light*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5))));
      }`,
  }));
}
