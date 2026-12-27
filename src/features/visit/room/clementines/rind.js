import * as THREE from 'three';

// The relief sheet stores two signed slopes and a pigment value, all linear.
// Its top 512 rows wrap around the fruit. The bottom 192 hold two leaf blades.
export function clementineSkin(stock, map, relief, { density, height }) {
  relief.colorSpace = THREE.NoColorSpace;
  relief.wrapS = THREE.RepeatWrapping;
  const mat = stock.material({
    map, normalMap: relief, vertexColors: true, toneMapped: false, roughness: 0.56,
    bumpMap: map, bumpScale: 0.71, side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'clementine-peel';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `
      attribute vec4 adjacent0, adjacent1, adjacent2, adjacent3;
      varying float variation;
      varying vec3 canopy;
      float shadeFrom(vec3 point, vec4 other) {
        vec3 d = point - other.xyz;
        float reach = min(1., other.w*other.w / max(.00001, dot(d,d)));
        return reach*reach*reach;
      }
    ` + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      // Local coordinates keep the surface fixed when moving/copying a crate.
      vec3 cratePoint = (instanceMatrix * vec4(position,1.)).xyz;
      canopy = vec3(binOrigin + cratePoint.xz * ${density}. / vec2(textureSize(pileHeight,0)), cratePoint.y);
      vec3 centre = instanceMatrix[3].xyz;
      variation = fract(dot(centre, vec3(71.4,38.5,54.2)));
      if (uv.x > 1.5) {
        vNormalMapUv = vec2(uv.x + fract(variation*9.7), (194. + 508.*uv.y)/704.);

        float blocked = shadeFrom(cratePoint,adjacent0) + shadeFrom(cratePoint,adjacent1)
                      + shadeFrom(cratePoint,adjacent2) + shadeFrom(cratePoint,adjacent3);
        vColor.rgb /= 1. + 1.73 * blocked;
        float cheek = dot(position.xz, vec2(cos(6.28*variation),sin(6.28*variation)));
        vColor.g *= 1. + .145*cheek + .073*position.y;
        vColor.r *= 1. - .58*smoothstep(.68,1.,position.y)*variation;
        vColor.rgb *= 1. - .42*smoothstep(.93,1.,uv.y);
        vColor.rgb *= 1. - .18*smoothstep(.8,1.,-position.y);
      } else if (uv.x < .5 && uv.y < .3333) {
        // Invert the shared leaf UV inset before selecting a blade on the relief sheet.
        vec2 st = (vec2(uv.x,1.-uv.y) * vec2(1536.,768.) - vec2(3.,515.)) / vec2(762.,250.);
        vNormalMapUv = vec2((10. + 492.*st.x)/1024. + .5*step(.5,variation), (182.-172.*st.y)/704.);
      }
    `);
    shader.fragmentShader = `
      varying float variation;
      varying vec3 canopy;
      uniform sampler2D pileHeight;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      bool peel = vMapUv.x > 1.5;
      bool leaf = vMapUv.y < .3333 && vMapUv.x < .5;
      bool spanish = vMapUv.x > 3.5 && vMapUv.x < 5.5;
      bool tacle = vMapUv.x > 5.5;
      vec3 detail = vec3(0.);
      if (peel || leaf) {
        detail = texture2D(normalMap, vNormalMapUv).rgb;
        if (peel) {
          float pigment = (detail.b - .732) * (spanish ? .77 : 1.09) * (.58 + .78*variation);
          diffuseColor.rgb *= max(vec3(.16), 1. + pigment*vec3(1.46,2.32,1.28));
          // A small dry blossom scar opposite the green stem.
          float blossom = 1. - smoothstep(.009,.022,vMapUv.y + .012*pigment);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.58,.68,4.6),blossom);
        } else {
          vec3 blade = gl_FrontFacing ? vec3(.105,.219,.085) : vec3(.239,.373,.174);
          blade *= mix(vec3(.79,.83,1.04),vec3(1.49,1.27,1.08),variation);
          diffuseColor.rgb *= blade * max(.3,1. + (detail.b-.63)*3.6);
        }
      } else {
        #include <map_fragment>
        if (vMapUv.y < .3333 && vMapUv.x < .6667) {
          diffuseColor.rgb *= mix(vec3(.46,.72,.75),vec3(.81,.82,.98),variation);
        }
      }
    `).replace('#include <normal_fragment_maps>', `
      if (peel || leaf) {
        // The slopes filter towards zero in the distance, so the oil glands
        // break up highlights close to the eye without sparkling down the aisle.
        float grain = leaf ? 1.2 : spanish ? 1.05 : tacle ? 1.42 : 1.31;
        vec2 slope = (detail.rg - vec2(.502)) * grain * (.74 + .66*variation);
        normal = normalize(tbn * vec3(slope,1.));
        roughnessFactor = leaf ? (gl_FrontFacing ? .49 : .72)
          : clamp((spanish ? .48 : .56) + (.73-detail.b)*.52 + .1*(variation-.5), .4, .85);
      } else {
        normal = perturbNormalArb(-vViewPosition, normal, dHdxy_fwd(), faceDirection);
      }
    `).replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal) * mat3(viewMatrix);
      float visibility = min(1.,max(vColor.r,vColor.g));
      if (peel || leaf) {
        float lamp = max(0., dot(ray,normalize(vec3(.231,.94,.175))));
        float glint = .184*pow(lamp,13.) + .56*pow(lamp,95.);
        float wax = leaf ? (gl_FrontFacing ? .53 : .11) : spanish ? .98 : tacle ? .9 : .82;
        wax *= visibility * (1.27 - .52*variation);
        // Resolve the small leaf shadows between samples of the room shadow map.
        float gap = textureLod(pileHeight,canopy.xy,.86).r * ${height} - canopy.z;
        float mask = 1. - .52*smoothstep(.011,.063,gap);
        vec3 lit = .16*diffuseColor.rgb + .786*reflectedLight.directDiffuse
          + .54*reflectedLight.indirectDiffuse;
        if (peel) {
          // Roll off the brightest orange shoulders without clipping the pores.
          vec3 high = max(lit - .68, vec3(0.));
          lit = min(lit,vec3(.68)) + high/(1. + 1.62*high);
          if (tacle) lit *= vec3(.923,.906,.91);
          else if (!spanish) lit *= vec3(1.037,1.065,1.);
        }
        outgoingLight = (lit + .143*totalSpecular*visibility + vec3(1.,.96,.87)*wax*glint) * mask;
      } else {
        // Keep the original response for peanut shells, stems and paper.
        float spot = max(0.,max(dot(ray,normalize(vec3(-.42,.85,-.25))),
                                dot(ray,normalize(vec3(.312,.905,.37)))));
        float edge = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        float lobe = .084*pow(spot,32.) + .62*smoothstep(.987,.9997,spot) + .033*edge;
        outgoingLight = .173*diffuseColor.rgb + .805*reflectedLight.directDiffuse
          + .653*reflectedLight.indirectDiffuse + .14485*totalSpecular
          + vec3(1.,.966,.86)*.115*lobe*visibility;
      }
      #include <opaque_fragment>
    `);
  };
  return mat;
}
