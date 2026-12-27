import * as THREE from 'three';

// The red channel of each data map is relief. The other two store
// the vein network and mottling, or the carrot striations and pigment.
function skin(stock, map, kind, scale, roughness) {
  map.colorSpace = THREE.NoColorSpace;
  const material = stock.material({
    map,
    bumpMap: map,
    bumpScale: scale,
    roughness,
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'primeurs-' + kind;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 grain = texture2D(map, vMapUv).rgb;
      ${
        kind === 'leaf'
          ? `
        diffuseColor.rgb *= clamp(-.013 + grain.b * 1.428, .35, 1.36);
        float fibre = pow(max(grain.g - .035, 0.), 1.36);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.812,.415) * (.55 + .45*grain.b),
          fibre * min(.88, .042 + dot(diffuseColor.rgb, vec3(.56,.69,.16))));
      `
          : `
        diffuseColor.rgb *= clamp(grain.g * 2.96 - 1.428, .162, 1.27);
        diffuseColor.rgb *= vec3(1.0, .525 + grain.b * .978, .115 + grain.b * 2.12);
      `
      }
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      outgoingLight = .114*diffuseColor.rgb + .79*reflectedLight.directDiffuse
        + .62*reflectedLight.indirectDiffuse + .79*totalSpecular;
      // Two strips of soft reflected light above the sloped display.
      vec3 reflected = reflect(-normalize(vViewPosition), normal) * mat3(viewMatrix);
      float spot = max(dot(reflected,vec3(-.442,.858,.262)),dot(reflected,vec3(.373,.863,-.341)));
      float shine = .031*pow(max(0.,spot),48.) + .088*smoothstep(.981,.999,spot);
      outgoingLight += vec3(1.,.98,.92)*shine*min(1.,dot(vColor.rgb,vec3(2.2,3.4,.45)));
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

export function produceMaterials(stock, { epiderme, nervures }) {
  epiderme.wrapS = THREE.RepeatWrapping;
  return {
    leaf: skin(stock, nervures, 'leaf', 0.00091, 0.475),
    carrot: skin(stock, epiderme, 'carrot', 0.00058, 0.54),
    stem: stock.material({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.68 }),
  };
}
