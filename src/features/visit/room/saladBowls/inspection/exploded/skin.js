import { BufferAttribute, Vector3, MathUtils } from 'three';

// The sheen and falloff belong to the airborne shot. Shade in the
// moving softbox's frame, while the fibre pattern remains in food space.
const softbox = `
 if(airStrength>0.){
   vec3 Nair=normal;
   vec3 Vair=normalize(vViewPosition);
   vec3 Rair=reflect(-Vair,Nair);
   float edgeAir=pow(1.-clamp(abs(dot(Nair,Vair)),0.,1.),2.2);
   float amber=smoothstep(-.62,.96,dot(Nair,normalize(vec3(-.811,.62,.42))));
   float lightBox= (1.-smoothstep(.023,.146,abs(Rair.x+.46*Rair.y+.132)))*smoothstep(.44,.79,Rair.y);
   float whiteFlash=smoothstep(.976,.9993,dot(Rair,normalize(vec3(.39,.81,.51))));
   float windowAir=smoothstep(.931,.998,dot(Rair,normalize(vec3(-.712,.48,.32))));
   vec3 glint=vec3(1.,.972,.882)*(.118*lightBox+.225*whiteFlash+.152*windowAir);
   vec3 natural=outgoingLight;
   //FINISH
   float hero=1.-step(.49,abs(numberAir-heroAir));
   float strength=1.-.337*focusAir*(1.-hero);
   vec3 falloff=mix(vec3(.88,.94,.965),vec3(1.),strength);
   outgoingLight=mix(outgoingLight,natural*strength*falloff,airStrength);
 }
 #include <opaque_fragment>
`;

const finish = `
 if(k<5.5){
    float red=k==3.?1.:0.;
    float vivid=smoothstep(.012,.28,natural.g-natural.r);
    vec3 passage=mix(vec3(.84,.931,.682),vec3(.577,.935,.531),vivid);
    natural*=mix(passage,vec3(1.24,.727,.925),red)*(.548+.58*amber);
    natural+=vec3(.023,.052,.009)*amber*amber+glint*(.346+.277*vivid);
    natural+=vec3(.031,.061,.023)*edgeAir;
 }else if(k==6.||k==8.) {
    float curd=k==8.?1.:0.;
    natural*=mix(vec3(.733,.726,.72),vec3(1.073,1.048,1.011),amber);
    natural+=glint*(.256+.41*curd)+.071*edgeAir;
    natural=min(natural,vec3(.987));
 }else if(k==7.) {
    natural*=vec3(1.04,.986,.8)*(.827+.224*amber);
 }else if(k==13.){
    float fat=smoothstep(.043,.36,natural.g);
    natural*=vec3(1.086,.857,.782)*(.669+.484*amber);
    natural+=glint*(.793+.426*fat)+vec3(.104,.022,.006)*edgeAir;
 }else{
    natural*=vec3(1.01,.953,.901)*(.811+.269*amber);
    natural+=glint*.656+vec3(.074,.002,.001)*edgeAir;
 }
`;

export function airborneSurfaces(detail) {
  const { flesh, gel, wet } = detail.materials;
  const airStrength = { value: 0 },
    heroAir = { value: -1 },
    focusAir = { value: 0 };
  const ids = new Map(),
    tuned = new Set();
  const point = new Vector3();
  detail.model.updateMatrixWorld(true);
  function tune(material) {
    if (tuned.has(material)) return;
    tuned.add(material);
    const base = material.onBeforeCompile,
      key = material.customProgramCacheKey();
    const bead = material === wet.water || material === wet.oil;
    const grade =
      material === flesh
        ? finish
        : material === gel
          ? 'natural+=glint*1.377;'
          : bead
            ? 'natural+=glint*1.9+vec3(.285,.289,.297)*edgeAir;'
            : 'natural*=vec3(1.02,.965,.921)*(.62+.448*amber); natural+=glint*.221;';
    material.customProgramCacheKey = () => key + '-air-03';
    material.onBeforeCompile = (shader) => {
      base.call(material, shader);
      Object.assign(shader.uniforms, { airStrength, focusAir, heroAir });
      shader.vertexShader =
        'attribute vec3 plateUV; varying float numberAir; uniform float airStrength;\n' +
        shader.vertexShader
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n numberAir=plateUV.z;')
          .replace(
            'onPlate=(modelMatrix*vec4(position,1.)).xyz*1000.;',
            'onPlate=(modelMatrix*vec4(position,1.)).xyz*1000.; if(airStrength>0.)onPlate.xz=plateUV.xy;',
          );
      shader.fragmentShader =
        'varying float numberAir; uniform float airStrength,heroAir,focusAir;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', softbox.replace('//FINISH', grade));
    };
  }
  for (const part of detail.food.records.values()) {
    const { mesh, item } = part;
    const id = ids.size;
    ids.set(part.key, id);
    mesh.traverse((o) => {
      if (!o.isMesh) return;
      tune(o.material);
      const attr = o.geometry.attributes.position;
      const packed = new Float32Array(attr.count * 3);
      for (let i = 0; i < attr.count; i++) {
        point.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
        packed[i * 3] = point.x * 1000;
        packed[i * 3 + 1] = point.z * 1000;
        packed[i * 3 + 2] = id;
      }
      o.geometry.setAttribute('plateUV', new BufferAttribute(packed, 3));
    });
    const g = mesh.geometry,
      positions = g.attributes.position;

    if (!['rosette', 'rib', 'lettuce', 'radicchio'].includes(item.kind)) continue;
    // A relative shape for just the tips. Root and the complete contact
    // patch of each droplet are pinned; Three uses the same morph for
    // picking, visible faces and the depth pass.
    const delta = new Float32Array(positions.count * 3);
    const phase = item.seed % 41,
      rosette = item.kind === 'rosette';
    const droplets = detail.food.drops.filter((drop) => drop.host === part.key);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i);
      const x = point.x * 1000,
        z = point.z * 1000;
      const r = Math.hypot(x, z);
      let k = MathUtils.smoothstep(r, rosette ? 11 : 5, rosette ? 39 : 22);
      for (const drop of droplets) k *= MathUtils.smoothstep(point.distanceTo(drop.mesh.position), 0.004, 0.012);
      delta[i * 3] = point.x * 0.047 * k;
      delta[i * 3 + 1] = k * (0.0019 * Math.sin(0.087 * x + 0.081 * z + phase) + 0.0014);
      delta[i * 3 + 2] = point.z * 0.058 * k;
    }
    g.morphAttributes.position = [new BufferAttribute(delta, 3)];
    g.morphTargetsRelative = true;
    mesh.updateMorphTargets();
    g.computeBoundingSphere();
  }
  return (progress, mix, key) => {
    airStrength.value = MathUtils.smoothstep(progress, 0, 0.53);
    focusAir.value = mix || 0;
    heroAir.value = ids.get(key) ?? -1;
  };
}
