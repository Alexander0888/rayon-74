import { DoubleSide } from 'three';
import { heatedShelves } from '../shelves.js';

const metal = `
  float brush=sin(vRack.y*4917.0+.61*sin(vRack.x*327.))*(1.-smoothstep(.0003,.0018,fwidth(vRack.y)));
  float band=.46+.33*sin(reflection.y*7.15+reflection.z*2.5)+.13*sin(reflection.x*31.+vRack.z*1.83);
  float bright=pow(max(0.,cos(reflection.z*8.6+reflection.x*4.14)),29.);
  vec3 cool=vec3(.32,.42,.56)*smoothstep(.58,.96,reflection.y);
  vec3 inox=mix(vec3(.036,.033,.029),vec3(.42,.402,.357),band);
  float reflectionBand=pow(max(0.,cos(18.2*reflection.x+5.9*reflection.y+3.1*vRack.x)),11.);
  float tint=.91+.024*cos(vRack.x*162.+vRack.y*1.18)+.12*sin(reflection.y*7.4+vRack.x*23.);
  tint+=.07*sin(vRack.x*24.67+vRack.z*8.7);
  inox*=tint;
  inox+=vec3(.44,.42,.383)*reflectionBand*.56;
  inox+=vec3(.021*brush+.09*fresnel)+warm*(.35*bright+.53*pool)+.19*cool;
  outgoingLight=diffuseColor.rgb*inox+.23*min(totalSpecular,vec3(.92));
`;

const deck = `
  // Offset perforations in the dark non-stick deck, in millimetres.
  vec2 st=vec2(vRack.x,vRack.z)/.0042;
  float aa=min(.47,.41*length(fwidth(st)));
  st.x+=.5*mod(floor(st.y),2.);
  vec2 point=fract(st)-.5;
  float hole=smoothstep(.219-aa,.219+aa+.001,length(point));
  float lip=(1.-smoothstep(.015,.081+aa,abs(length(point)-.25)))*max(0.,point.y);
  float sky=.5+.5*sin(11.8*reflection.x+7.1*reflection.z);
  float fade=1.-smoothstep(.25,.49,aa);
  vec3 surface=vec3(.033,.021,.017)*(.76+.39*sky)+.037*fresnel;
  vec3 enamel=surface*(1.-.83*(1.-hole)*fade)+vec3(.24,.19,.139)*lip*fade;
  outgoingLight=enamel+warm*(.13+.21*mix(.5,hole,fade))*pool+.148*min(totalSpecular,vec3(.55));
`;

const wall = `
  // A brushed, reflective backing on the cupboard side. Broad reflections
  // are evaluated in the material, without duplicating the stock or heaters.
  vec2 uv=vec2(vRack.x+.38*reflection.z,vRack.y+.32*reflection.y);
  float tiles=.5+.5*cos(9.6*uv.x);
  vec3 shop=mix(vec3(.056,.064,.079),vec3(.302,.299,.251),tiles);
  shop*=.48+.52*smoothstep(.34,1.85,uv.y);
  float highShelf=smoothstep(.06,.15,sin(17.6*uv.y+1.2));
  float slats=.5+.5*cos(48.*uv.x);
  vec3 stripe=mix(vec3(.124,.14,.066),vec3(.26,.078,.049),slats);
  shop+=stripe*.48*highShelf;
  shop*=.615+.238*sin(uv.y*18.7+.71*slats);
  shop+=vec3(.031,.042,.044)*slats;
  shop+=vec3(.1,.17,.23)*pow(max(0.,cos(5.8*uv.x)),9.);
  outgoingLight=shop+warm*pool*.62+.27*min(totalSpecular,vec3(.64));
`;

const glazing = `
  float sheen=.5+.5*sin(reflection.z*16.0+reflection.y*6.9);
  float spec=smoothstep(.92,.994,sheen);
  outgoingLight=mix(vec3(.20,.32,.36),vec3(.94,.92,.86),spec)+warm*pool;
  diffuseColor.a=clamp(.044+.16*spec+.19*fresnel+.23*pool,.03,.49);
`;

function finish(stock,id,fragment,transparent=false) {
  const m=stock.material({transparent,depthWrite:!transparent,forceSinglePass:true,roughness:.31,
    metalness:.31,side:DoubleSide,toneMapped:false});
  m.customProgramCacheKey=()=>'emporter-chaud-'+id;
  m.onBeforeCompile=shader=>{
    const v='varying vec3 vRack;\n';
    shader.vertexShader=v+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vRack=(instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader=v+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 sight=normalize(vViewPosition);
      vec3 reflection=reflect(-sight,normal)*mat3(viewMatrix);
      float fresnel=pow(1.-clamp(dot(sight,normal),0.,1.),3.);
      float level=vRack.y+vRack.z*${Math.tan(heatedShelves.slope).toFixed(7)};
      float fromLamp=abs(level-1.827);
      ${heatedShelves.frontHeights.slice(1).map(y=>'fromLamp=min(fromLamp,abs(level-'+(y-.044).toFixed(3)+'));').join('\n')}
      float row=abs(fract((vRack.x+reflection.z*.24)/.354)-.5);
      float pool=(1.-smoothstep(.052,.32,row))*exp(-13.*fromLamp);
      vec3 warm=vec3(1.,.51,.228);
      ${fragment}
      #include <opaque_fragment>
    `);
  };
  return m;
}

export function heatedFinishes(stock) {
  return {
    heatedSteel:finish(stock,'inox',metal),
    heatedDeck:finish(stock,'metal-perfore',deck),
    heatedBack:finish(stock,'fond',wall),
    heatedGlass:finish(stock,'vitre',glazing,true),
    lipTint:stock.material({color:0x173736,opacity:.68,transparent:true,depthWrite:false}),
    quartz:stock.material({color:0xffefd8,emissive:0xff9940,emissiveIntensity:3,toneMapped:false}),
  };
}
