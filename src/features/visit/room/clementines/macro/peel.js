import { studio } from './studio.js';

const flavedo = /* glsl */`
  uniform sampler2D atlas;
  uniform highp sampler3D tissue;
  uniform vec3 tint;
  uniform float relief;
  varying vec3 eastV;

  // Both the dry peel and the wet bed call this function. A pore has
  // exactly one address, even if it is currently behind a refracting ray.
  vec3 complexion(vec2 chart, vec3 point, out vec2 slope, out float rough) {
    // An isotropic, object-space cuticle. The surface can be viewed along
    // any axis without streaking the cell pattern into the poles.
    vec4 grain = texture(tissue,point*(3.72/64.));
    vec4 cells = texture(tissue,point.yzx*(9.48/64.)+.21);
    vec4 silk = texture(tissue,point.zxy*(24.87/64.)+.57);
    float width = max(length(dFdx(point)),length(dFdy(point)));
    float near = 1.-smoothstep(.095,.38,width);
    vec2 warp = .00047*(grain.rg-.5) + .00026*(cells.xy-.5);
    vec4 gland = textureGrad(atlas,chart+vec2(warp.x,warp.y*1.7)*near,dFdx(chart),dFdy(chart));
    vec2 oldUV = vec2(chart.x + fract(variation*9.7), (194.+508.*chart.y)/704.);
    vec3 old = texture2D(original,oldUV).rgb - vec3(.502,.502,.732);
    float latitude = chart.y*3.14159265;
    float equator = sin(latitude);
    float intact = smoothstep(.13, .61, equator);
    vec4 mottle = texture(tissue,point*(.32/64.));
    float stain = (gland.b-.698)*1.15 + old.b*intact*.32;
    float oil = saturate1((.66-gland.b)*3.37);
    float weak = smoothstep(.69,.83,mottle.b+.13*grain.r);
    float fleck = .36 * (cells.y-.5) + .19 * (silk.x-.5) + .45 * (grain.z-.5);
    float mottled = (.117*(mottle.r-.5)+.152*(grain.x-.5)+.206*fleck+.184*near*(silk.z-.5));
    float cheek = dot(point.xz,vec2(cos(6.28*variation),sin(6.28*variation))) / 32.;
    float shoulder = (point.y/30.);
    vec3 base = tint * vec3(1.22,1.156,1.35) + vec3(0.,.005,.0012);
    base.g *= 1. + .145*cheek + .073*shoulder;
    float bloom = .66*mottle.a+.34*grain.x;
    float calyx = smoothstep(.726,1.,shoulder+.062*(bloom-.5));
    float olive = smoothstep(.823,1.02,shoulder+.215*(bloom-.5));
    base.r *= 1. - calyx * variation * .58;
    base = mix(base,vec3(.29,.234,.013),olive*.86);
    float umbilicus = 1. - smoothstep(.005,.038,chart.y+.006*(grain.r-.5));
    base = mix(base,vec3(.37,.116,.014),umbilicus);
    base *= max(vec3(.33), 1. + vec3(.68,1.15,.68)*stain + vec3(.76,1.11,.42)*mottled);
    base *= 1. - .095*weak*grain.b;
    // A few abrasions on opposing cheeks with fractured, waxy edges.
    float rub = bell((point.y+6.1-(point.x-17.)*.53)*2.4) * bell((point.x-17.)*.41) * step(0.,point.z)
      + bell((point.y-3.5+.14*point.x+.11*sin(3.*point.x))*2.85) * bell((point.x+26.)*.5)*step(point.z,0.);
    rub *= smoothstep(.3,.67,.47*cells.x+.53*grain.b);
    base = mix(base,vec3(.572,.30,.128),.58*rub);
    float wax = (.66+.54*mottle.g+.12*grain.r);
    slope = relief * (wax*(gland.rg-.502)*1.026 + .22*intact*old.rg
      + (.072*(grain.gb-.5)+.093*(cells.rb-.5)+.109*(silk.gb-.5)) * smoothstep(.02,.19,equator));
    rough = clamp(.37+.16*oil+.19*(mottle.y-.5)+.167*(cells.a-.5)+.18*(silk.w-.5)+.34*rub,.21,.82);
    return base;
  }

  vec3 radiance(vec3 albedo, vec3 N, vec3 V, float lit, float rough) {
    float lambert = dot(N,L), nv = saturate1(dot(N,V));
    float soft = (.23 + softness*.085);
    float key = saturate1((lambert+soft)/(1.+soft));
    float sky = .157 + .057*N.y + .12*saturate1(dot(N,fill));
    float rim = pow(saturate1(dot(N,edge)),2.4);
    vec3 bounce = vec3(.148,.096,.039) * max(0., -N.y);
    vec3 diffuse = albedo * (vec3(sky) + bounce + intensity *
      (key * (1.093*warm) * (.168+.832*lit) + vec3(.288,.328,.411)*rim));
    vec3 r = reflect(-V,N);
    float reflectionDot = saturate1(dot(r,L));
    float wax = .29*panel(r,rough) + .71*pow(reflectionDot,23.);
    float grazing = pow(1. - nv, 3.);
    float polish = pow(reflectionDot,(117.-61.*rough)/softness) * sq(1.23-rough);
    float spec = .32 * wax * sq(1.11-rough) + .038 * pow(reflectionDot,4.) + .72 * polish;
    vec3 reflection = warm * spec * intensity * (.08+.92*lit) * (.87+grazing*2.12);
    reflection += vec3(.18,.209,.275)*(.31+grazing)*pow(saturate1(dot(r,edge)),12.);
    reflection += vec3(.032,.039,.059) * (grazing*.65 + .12) * (.5+.5*r.y);
    return diffuse + reflection;
  }
`;

export const peel = studio + flavedo + /* glsl */`
  uniform vec4 beads[DROP_COUNT];
  void main() {
    vec3 V = normalize(toEye), N = surfaceNormal();
    vec3 E = normalize(eastV - N*dot(N,eastV));
    vec3 B = cross(N,E);
    vec2 slope; float rough;
    vec3 body = complexion(st,local,slope,rough);
    vec3 detail = normalize(N+E*slope.x+B*slope.y);
    float nearStem = (1.-smoothstep(.6,6.3,length(local.xz))) * step(0.,local.y);
    float light = visibility(mix(.0122,.0021,nearStem));
    vec3 dry = radiance(body, detail, V, light, rough);
    float root = length(local.xz) - 2.84 - .185*sin(st.x*31.416+.82) - .087*cos(st.x*50.265);
    float socket = (1.-smoothstep(-.1,.84,root)) * step(0.,local.y);
    dry *= (1.-.61*nearStem-.26*(1.-smoothstep(.0,.032,st.y)))*(1.-.68*socket);
    for (int i=0;i<DROP_COUNT;i++) {
      vec3 delta = bodyView*(bedCoordinate-beads[i].xyz)/beads[i].w;
      float d = length(delta);
      float foot = 1.-smoothstep(.94,1.05,d);
      vec3 tangent = L-N*dot(L,N);
      float projection = length(delta + .62*tangent);
      float shadow = 1.-smoothstep(.48,1.22,projection);
      dry *= 1. - .19*foot - .45*shadow*(.33+.67*light);
    }
    gl_FragColor = printColour(dry);
  }
`;

export const water = studio + flavedo + /* glsl */`
  uniform vec2 uvStep, anchor;
  uniform vec3 lens;
  varying vec3 northV, upV;
  varying vec2 bank;

  #ifdef FOLIAGE
    uniform vec3 margins[54];
    // Angular width of a curved blade as seen from the lens. Convolve
    // its projected margins with the roughness of the water's surface.
    float branches(vec3 ray) {
      float cover = 0.;
      for (int i=0; i<3; i++) {
        vec3 prev = normalize(margins[18*i]-bedCoordinate);
        vec3 previousWidth = vec3(0.);
        for (int j=1; j<=8; j++) {
          int k = 18*i+2*j;
          vec3 a = normalize(margins[k]-bedCoordinate), b = normalize(margins[k+1]-bedCoordinate);
          vec3 centre = normalize(a+b), width = (b-a)*.5;
          vec3 segment = centre-prev;
          float t = saturate1(dot(ray-prev,segment)/max(.0001,dot(segment,segment)));
          vec3 point = normalize(prev+segment*t);
          vec3 across = cross(point,segment);
          float span = abs(dot(mix(previousWidth,width,t),across))/max(.001,length(across));
          float gap = length(ray-point);
          cover = max(cover, smoothstep(-.047,.047,span-gap)*smoothstep(.007,.062,span));
          prev = centre;
          previousWidth = width;
        }
      }
      return cover;
    }
  #endif
  void main() {
    vec3 V = normalize(toEye), N = surfaceNormal();
    vec3 E = normalize(eastV), B = normalize(northV), Z = normalize(upV);
    vec3 ray = refract(-V,N,1./1.333);
    // Snell refraction through a sessile cap. A grazing ray may meet
    // the far side of the water before meeting the curved bed.
    vec3 localRay = vec3(dot(ray,E),dot(ray,B),dot(ray,Z));
    vec2 footprint = (st-anchor)/uvStep;
    vec3 start = vec3(footprint,lens.y+bank.y);
    vec3 scale = vec3(1.,lens.z,1.);
    vec3 scaled = localRay*scale;
    float exitPath = max(.001,-2.*dot(start*scale,scaled)/dot(scaled,scaled));
    float bedPath = max(0.,bank.y)/max(.001,-localRay.z);
    float path = min(exitPath,bedPath);
    vec3 backN = normalize((start+exitPath*localRay)*scale*scale);
    vec3 outside = refract(localRay,-backN,1.333);
    vec3 farRay = mat3(E,B,Z)*outside;
    float exits = smoothstep(-.015,.016,bedPath-exitPath);
    vec2 hit = st + uvStep*localRay.xy*path;
    vec2 slope; float rough;
    #ifdef RIBBON
      vec3 bed = complexion(hit,local + transpose(chartView)*ray*path,slope,rough);
    #else
      vec3 bed = complexion(hit,local + transpose(bodyView)*ray*path,slope,rough);
    #endif
    vec3 skinNormal = normalize(Z+E*slope.x+B*slope.y);
    float light = visibility(.0122);
    vec3 wet = radiance(bed, skinNormal, -ray, light, min(.9,rough+.29));
    float cosine = saturate1(dot(V,N));
    float fresnel = .0204 + .9796*pow(1.-cosine,5.);
    vec3 R = reflect(-V,N);
    float above = smoothstep(-.062,.069,dot(R,Z));
    vec3 ceiling = vec3(.014,.023,.037) + vec3(.12,.187,.29) * max(0.,R.y);
    vec3 environment = mix(bed*.41,ceiling,above);
    float softbox = panel(R,.167);
    float hotspot = pow(saturate1(dot(R,L)),21.);
    environment += warm * (24.*softbox+22.*hotspot*softbox+3.3*hotspot) * (.14+.86*light) * intensity;
    environment += vec3(4.3,5.87,6.77) * pow(max(0.,dot(R,edge)),38.);
    #ifdef FOLIAGE
      vec3 green = vec3(.071,.164,.047) * (.64+.46*max(0.,R.y));
      environment = mix(environment,green,.64*branches(transpose(bodyView)*R));
    #endif
    vec2 focus = (footprint+path*localRay.xy)/lens.x + vec2(dot(E,L),dot(B,L))*.43;
    float caustic = bell((length(focus)-.41)*6.8)*max(.0,dot(N,normalize(Z-L*.7)))
      *smoothstep(-.025,.245,dot(N,Z*dot(L,Z)-L));
    float meniscus = smoothstep(.839,.997,bank.x);
    wet *= (.59+.21*light+.141*cosine+.43*caustic*light)*(1.-.57*meniscus);
    // Water index-matches the wax and reduces diffuse surface scatter.
    wet *= 1.-.19*max(0.,rough-.38);
    wet *= clamp(1.+.87*(texture2D(atlas,hit).b-.69),.62,1.12);
    wet += vec3(.114,.078,.012)*caustic*light;
    vec3 beyond = mix(bed*.54,ceiling*1.72,smoothstep(-.29,.12,dot(farRay,Z)));
    beyond += warm*panel(farRay,.093)*intensity*light;
    wet = mix(wet,beyond,exits);
    vec3 c = mix(wet,environment,fresnel);
    c += vec3(.153,.139,.114)*bell((bank.x-.968)*68.)*max(0.,dot(N,L));
    gl_FragColor = printColour(c);
  }
`;
