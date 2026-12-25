import * as THREE from 'three';
import { bundles } from './packing.js';

// The room's shadow map cannot resolve seams in a pile of white fabric.
// Evaluate soft contact against the nearest OTHER roll in local coordinates.
// The same small uniform arrays serve paper, cloth, cords and toggles.
const centres = bundles.map((b) => new THREE.Vector3(b.x, b.y, b.z));
const axes = bundles.map((b) => new THREE.Vector3(b.dx, b.dy, b.dz));
function contact(material, weave, sleeves) {
  material.customProgramCacheKey = () => 'filets-' + weave + '-' + sleeves;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.packCentres = { value: centres };
    shader.uniforms.packAxes = { value: axes };
    const vary = 'varying vec2 fabricUv; varying float occlusion;\n';
    shader.vertexShader =
      vary +
      `
      uniform vec3 packCentres[${centres.length}], packAxes[${centres.length}];
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      fabricUv=uv;
      occlusion=1.;
      vec3 item=instanceMatrix[3].xyz;
      vec3 pt=(instanceMatrix*vec4(position,1.)).xyz;
      if(item.y>.38){
        float cover=0.,overhead=0.;
        for(int i=0;i<${centres.length};++i){
          vec3 axis=packAxes[i];
          vec3 delta=pt-packCentres[i];
          vec3 d=delta-axis*clamp(dot(delta,axis),-.058,.058);
          float light=1.-smoothstep(.025,.059,length(d));
          float other=step(.014,distance(item,packCentres[i]));
          cover+=other*light*(.73+.22*smoothstep(-.016,.013,-d.y));
          vec2 shadow=d.xz-vec2(.07,-.12)*d.y;
          float under=smoothstep(.002,.027,-d.y)*(1.-smoothstep(.056,.11,-d.y));
          overhead=max(overhead,other*under*(1.-smoothstep(.018,.043,length(shadow))));
        }
        occlusion=max(.105,(1.-.75*min(cover,1.))*(1.-.55*overhead)*(.62+.38*smoothstep(.427,.506,pt.y)));
      }
    `,
      );
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 n = normal * mat3(viewMatrix);
      float fill = .61+.39*smoothstep(-.68,.87,n.y);
      outgoingLight=(diffuseColor.rgb*${sleeves ? '.41' : '.312'}+outgoingLight*${sleeves ? '.46' : '.513'})*occlusion*fill;
      ${
        weave
          ? `
        vec2 thread=fabricUv*vec2(145.,36.);
        float closeUp=1.-smoothstep(.31,1.75,length(fwidth(thread)));
        float rung=cos(6.283*thread.x);
        float knit=sin(6.283*thread.y+2.*rung);
        float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight*=1.+closeUp*(.102*rung+.21*knit);
        outgoingLight+=vec3(.066)*edge;
      `
          : ''
      }
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

export function bagMaterials(stock, band) {
  const fabric = {
    color: 0xfbfaff,
    vertexColors: true,
    toneMapped: false,
    roughness: 0.61,
    side: THREE.DoubleSide,
  };
  const footprint = stock.material({ color: 0x110e09, transparent: true, depthWrite: false, roughness: 1 });
  footprint.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 baseUv;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n baseUv=uv;');
    shader.fragmentShader =
      'varying vec2 baseUv;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float dist=length(baseUv-.5);
      diffuseColor.a*=.64*(1.-smoothstep(.298,.343,dist))+.21*(1.-smoothstep(.29,.47,dist));
      #include <opaque_fragment>
    `,
      );
  };
  const wicker = stock.material({ color: 0xd5b58d, vertexColors: true, roughness: 0.67 });
  wicker.onBeforeCompile = (shader) => {
    const field = 'varying vec2 reedUv;\n';
    shader.vertexShader =
      field + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n reedUv=uv;');
    shader.fragmentShader =
      field +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float grain=sin(78.*reedUv.y+sin(39.*reedUv.x)+.8*sin(126.*reedUv.y+36.*reedUv.x));
      float fibre=1.-smoothstep(.01,.097,fwidth(reedUv.y));
      float pores = fract(sin(dot(floor(reedUv*vec2(1411.,61.)),vec2(65.011,78.233)))*4321.);
      float sheen = .48+.42*smoothstep(-.45,.74,(normal*mat3(viewMatrix)).y);
      outgoingLight=outgoingLight*sheen*(1.+.093*grain*fibre+.135*(pores-.5))+.029*diffuseColor.rgb;
      #include <opaque_fragment>
    `,
      );
  };
  return {
    wicker,
    footprint,
    ribs: stock.paint(0x835837, 0.77),
    lining: stock.material({ color: 0x795333, roughness: 0.96, side: THREE.DoubleSide, vertexColors: true }),
    straw: stock.material({ color: 0xb9996c, roughness: 0.87, vertexColors: true }),
    sleeve: contact(
      stock.material({
        map: band,
        vertexColors: true,
        toneMapped: false,
        roughness: 0.69,
        side: THREE.DoubleSide,
      }),
      false,
      true,
    ),
    net: contact(stock.material(fabric), true, false),
    cord: contact(stock.material({ color: 0xfff9ef, roughness: 0.57, toneMapped: false }), false, false),
    lock: contact(stock.material({ ...fabric, color: 0xeeefee, roughness: 0.31 }), false, false),
  };
}
