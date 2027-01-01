import * as THREE from 'three';
import { loadDisplayTextures } from '../../texture.js';
import { crateShadows } from '../choux/shelter.js';

// Both peel maps store slopes and pigmentation, not sRGB colours.
// Only the leaves, stems and dry blossom ends use the clementine atlas.
function skin(stock, map, zest, flavedo) {
  const mat = stock.material({
    map, vertexColors: true, toneMapped: false, roughness: 0.53,
    bumpMap: map, bumpScale: 0.97, side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'agrumes-skin';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.zestMap = { value: zest };
    shader.uniforms.flavedoMap = { value: flavedo };
    shader.vertexShader = `
      attribute vec4 adjacent0, adjacent1, adjacent2, adjacent3;
      float blocked(vec3 at, vec4 other) {
        vec3 d = at - other.xyz;
        float reach = min(1., other.w*other.w / max(.00001, dot(d,d)));
        return reach*reach*reach;
      }
    ` + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      if (uv.x > 1.5) vBumpMapUv.x += fract(dot(instanceMatrix[3].xyz, vec3(71.,39.,53.)));
    `).replace('#include <color_vertex>', `
      #include <color_vertex>
      // Keep the little calyx green even when instanced with the fruit.
      if (uv.y < .333 && uv.x > .5 && uv.x < 1.) vColor.rgb = color.rgb;
      vec3 at = (instanceMatrix * vec4(position,1.)).xyz;
      float occlusion = blocked(at,adjacent0) + blocked(at,adjacent1)
                      + blocked(at,adjacent2) + blocked(at,adjacent3);
      vColor.rgb /= 1. + 1.45 * occlusion;
    `);
    shader.fragmentShader = 'uniform sampler2D zestMap, flavedoMap;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      bool rind = vMapUv.x > 1.5;
      bool lemon = rind && vMapUv.x < 9.5;
      float grade = floor((vMapUv.x + (lemon ? 0. : .5)) * .5);
      bool green = grade > 9.5;
      // Navel, leafy/BIO, blood oranges, Chocolat, grapefruit, lime, bergamot.
      float relief = grade == 5. ? .88 : grade == 6. ? 1.11 : grade == 7. ? 1.02
        : grade == 8. ? .86 : grade == 9. ? .76 : grade == 10. ? .98 : 1.26;
      float wax = grade == 8. || grade == 10. ? 1. : grade == 9. ? .54
        : grade == 6. ? .66 : .78;
      vec3 peel = vec3(.5,.5,.72);
      if (lemon) {
        peel = texture2D(zestMap, vBumpMapUv).rgb;
        float fleck = smoothstep(.35,.68,peel.b);
        diffuseColor.rgb *= vec3(.74+.33*fleck,.58+.46*fleck,.76+.3*fleck)
          * max(.24,1.+1.4*(peel.b-.72));
      } else if (rind) {
        // One hemisphere-height strip per family, with clearance for mipmaps.
        vec2 st = vec2(vBumpMapUv.x, .488*vBumpMapUv.y + (green ? .006 : .506));
        peel = texture2D(flavedoMap,st).rgb;
        float pigment = peel.b - .74;
        diffuseColor.rgb *= max(vec3(.15), 1. + pigment *
          (green ? vec3(2.95,1.76,1.25) : vec3(1.09,1.91,1.35)));
      } else {
        #include <map_fragment>
        // Retain the original atlas response at the antialiased edges
        // of the leaves next to the old peel tile.
        if (vMapUv.y > .333) diffuseColor.rgb *= vec3(1.12,1.375,2.36);
      }
    `).replace('#include <normal_fragment_maps>', `
      if (rind) {
        // Surface slopes in the two tangent directions. Mipmaps average
        // subpixel pits into an even finish from across the aisle.
        vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
        vec2 du = dFdx(vBumpMapUv), dv = dFdy(vBumpMapUv);
        vec3 vx = cross(dy,normal), vy = cross(normal,dx);
        vec3 u = vx * du.x + vy * dv.x, v = vx * du.y + vy * dv.y;
        vec2 slope = (peel.rg-vec2(.502)) * (lemon ? .68+.105*grade : relief);
        normal = normalize(normal + slope.x * u * inversesqrt(max(1.e-18, dot(u,u)))
                                  + slope.y * v * inversesqrt(max(1.e-18, dot(v,v))));
        roughnessFactor = lemon ? clamp(.52 + .026*grade + (.72-peel.b)*.36, .43, .91)
          : clamp(.76 - .29*wax - .41*(peel.b-.74), .43, .88);
      } else {
        #include <normal_fragment_maps>
      }
    `).replace('#include <opaque_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 r = reflect(-eye, normal) * mat3(viewMatrix);
      float lamps = max(0., max(dot(r,normalize(vec3(-.42,.85,-.25))),
                                 dot(r,normalize(vec3(.312,.905,.37)))));
      float rim = pow(1.-clamp(dot(normal,eye),0.,1.),3.);
      float exposure = clamp(max(vColor.r,vColor.g)*1.8,0.,1.);
      if (lemon) {
        float sheen = (.135*pow(lamps,23.) + .185*pow(lamps,112.)) * (1.08-.127*grade);
        outgoingLight = .173*diffuseColor.rgb + .674*reflectedLight.directDiffuse
          + .518*reflectedLight.indirectDiffuse + .29*totalSpecular*exposure
          + vec3(1.,.964,.79)*exposure*(sheen + .012*rim);
      } else if (rind) {
        // Dark fruit reflects the ceiling even on a deep green cheek.
        float visibility = min(1., exposure * (green || grade == 8. ? 2.25 : 1.2));
        float sheen = wax * (.154*pow(lamps,15.) + .273*pow(lamps,86.));
        if (green || grade == 8.) sheen += .065*pow(lamps,11.) + .074*pow(lamps,64.);
        outgoingLight = .156*diffuseColor.rgb + .745*reflectedLight.directDiffuse
          + .517*reflectedLight.indirectDiffuse + .39*totalSpecular*visibility
          + vec3(1.,.966,.86)*visibility*(sheen + .016*rim);
      } else {
        float glint = vMapUv.y > .333 ? .93 : .24;
        float spot = .112*pow(lamps,26.) + .48*smoothstep(.986,.9991,lamps) + .024*rim;
        outgoingLight = .127*diffuseColor.rgb + .726*reflectedLight.directDiffuse
          + .539*reflectedLight.indirectDiffuse + (.11+.27*glint)*totalSpecular*exposure
          + vec3(1.,.969,.881)*glint*spot*exposure;
      }
      #include <opaque_fragment>
    `);
  };
  return mat;
}

function ink(stock, map, shiny) {
  const mat = stock.material({
    map, vertexColors: true, toneMapped: false, roughness: shiny ? 0.31 : 0.8,
    side: shiny ? THREE.DoubleSide : THREE.FrontSide,
  });
  mat.customProgramCacheKey = () => shiny ? 'agrumes-ribbon' : 'agrumes-card';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .55 * diffuseColor.rgb + .32 * outgoingLight;
      ${shiny ? `
        vec3 r = reflect(-normalize(vViewPosition),normal) * mat3(viewMatrix);
        float strip = 1. - smoothstep(.002,.056,abs(r.x-.22*r.z-.19));
        outgoingLight += .32*totalSpecular + .38*strip*smoothstep(.31,.76,r.y);
      ` : ''}
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// Integrated diamond coverage keeps translucent yarn from sparkling when
// the pitch of the strands becomes smaller than one screen pixel.
function net(stock) {
  const mat = stock.material({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, roughness: 0.41,
    // The bottom threads lie directly on the crate floor.
    polygonOffset: true, polygonOffsetUnits: -2,
  });
  mat.forceSinglePass = true;
  mat.customProgramCacheKey = () => 'agrumes-net';
  mat.onBeforeCompile = (shader) => {
    const uv = 'varying vec2 thread;\n';
    shader.vertexShader = uv + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      thread = uv;
    `);
    shader.fragmentShader = uv + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = thread * vec2(1.,27.);
      p += .064*sin(p.yx*1.85 + p*2.46);
      vec2 d = vec2(p.x+p.y,p.x-p.y);
      vec2 fw = max(vec2(.001),fwidth(d));
      vec2 gap = abs(fract(d+.5)-.5);
      float gather = smoothstep(.3,.5,abs(thread.y-.5));
      float radius = .062 + .14*gather;
      vec2 coverage = clamp((radius-gap)/fw+.5,0.,1.);
      coverage = min(coverage,2.*radius/fw);
      coverage = mix(coverage,vec2(2.*radius),smoothstep(.33,1.,fw));
      float stitch = coverage.x*coverage.y;
      diffuseColor.a = (coverage.x+coverage.y-stitch)*.94;
      float fiber = .45 + .55*cos(p.x*27.-p.y*34.);
      outgoingLight = .58*diffuseColor.rgb + .25*outgoingLight + .042*fiber + .115*stitch;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export function citrusMaterials(stock, {
  skins, print, zest = stock.textures['agrumes-zest'], flavedo = stock.textures['agrumes-flavedo'],
}) {
  for (const texture of [zest, flavedo]) {
    if (!texture) continue;
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
  }
  const flesh = skin(stock, skins, zest, flavedo);
  return {
    flesh, card: ink(stock, print, false), ribbon: ink(stock, print, true), net: net(stock),
    casework: stock.material({ vertexColors: true, roughness: 0.48, metalness: 0.055 }),
    stalk: stock.paint(0x6d7728, 0.74),
    clip: stock.paint(0x272929, 0.38), crimp: stock.paint(0xd8a073, 0.31, 0.57),
    shade: crateShadows(stock, flesh, {
      textureName: 'agrumes-contact', columns: 6, rows: 4, width: 100, depth: 148, density: 222, height: 0.355,
    }),
  };
}

export async function loadCitrus(stock, renderer, signal, skins) {
  const urls = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
  const maps = await loadDisplayTextures(stock, urls, renderer.capabilities.getMaxAnisotropy(), signal, 'agrumes-');
  return maps && citrusMaterials(stock, { ...maps, skins });
}
