import { common, pigment } from './surfaces.js';

// Trace both interfaces in the actual ellipsoid's local frame. A ray
// either hits the skin inside the bead or emerges through the far side.
// The viewer stays outside. Distances here, like the flight path, are mm.
export const ocean = common + pigment + `
  uniform sampler2D ground;
  uniform mat4 projectionMatrix;
  uniform vec3 shore;

  vec3 wetPeel(vec2 uv, vec3 hit, float weight){
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*(hit-cameraPosition),1.);
    vec2 tex=.5+.5*clip.xy/max(.0001,clip.w);
    float edge=smoothstep(.0,.085,min(min(tex.x,1.-tex.x),min(tex.y,1.-tex.y)));
    vec2 flecks;
    vec3 wax=complexion(uv,flecks);
    vec3 screen=texture2D(ground,clamp(tex,.001,.999)).rgb;
    return mix(wax,screen,edge*weight);
  }

  // Angular image of the folded blade, including its stalk and veins.
  // A weak, reversed copy is visible in the back surface of the lens.
  vec3 reflectedLeaf(vec3 c, vec3 origin, vec3 ray, float intensity) {
    vec2 uv=blade(origin,ray);
    uv.y*=.68;
    vec3 rib=veins(uv);
    float green=.59+.17*uv.y+.26*noiseAt(uv*vec2(72.,21.));
    vec3 pigment=vec3(.143,.371,.109)*green+vec3(.26,.31,.081)*(rib.x+.58*rib.y);
    float visible=rib.z*smoothstep(.003,.092,uv.x)*(1.-smoothstep(.91,1.,uv.x));
    return mix(c,pigment,intensity*visible);
  }

  void main(){
    vec3 N=normalize(n), V=normalize(-relative);
    float facing=sat(dot(V,N));
    float fresnel=.021+.979*pow(1.-facing,4.65);
    mat3 toLocal=mat3(dropSpace), toWorld=transpose(toLocal);
    vec3 hit=toLocal*(p-pool);
    vec3 through=toLocal*refract(-V,N,1./1.333);
    vec3 r=through/waterSize;
    float exitLength=max(.0,-2.*dot(hit/waterSize,r)/dot(r,r));
    vec3 farPoint=hit+through*exitLength;
    vec3 farN=normalize(farPoint/(waterSize*waterSize));
    float h=max(0.,hit.z-inset);
    float bedLength=h/max(.00001,-through.z);
    vec3 bed=hit+through*min(bedLength,exitLength);
    vec3 root=pool+toWorld*bed;
    float exits=smoothstep(-.003,.003,farPoint.z-inset+.012*dot(farPoint.xy,farPoint.xy));
    vec3 outside=refract(through,-farN,1.333);
    float internal=1.-step(.001,dot(outside,outside));
    outside=mix(outside,reflect(through,farN),internal);

    // The far side sees either the opposite horizon or the continuation
    // of the convex cheek. Approximate that cheek by its local radius.
    vec3 sphere=farPoint+vec3(0.,0.,40.-inset);
    float b=dot(sphere,outside);
    float delta=b*b+1600.-dot(sphere,sphere);
    float range=clamp(-b-sqrt(max(0.,delta)),0.,12.);
    float seesPeel=smoothstep(-13.,29.,delta)*(1.-smoothstep(-.98,.24,b));
    vec3 farther=farPoint+outside*range;
    vec3 backSky=mix(horizon(toWorld*outside),skyColour(toWorld*outside),.75);
    vec3 remote=wetPeel(farther.xy,pool+toWorld*farther,.57);
    vec3 farColour=mix(backSky,remote,seesPeel);
    vec3 under=wetPeel(bed.xy,root,.31+.5*(1.-air));

    // Caustic crescent inside the contact ring. Gold still shows through
    // the lower face. The oblique upper face picks up the cool sky.
    float focus=length(bed.xy/waterSize.xy-vec2(-.28,-.28));
    float caustic=exp(-sq((focus-.63)*10.));
    under*=.68+.17*facing+.38*caustic;
    vec3 lens=mix(under,farColour,exits);
    lens=mix(lens,remote,.16*air*exits);
    float path=min(exitLength,bedLength);
    lens*=exp(-vec3(.165,.091,.051)*path*air);
    lens+=vec3(.018,.051,.096)*path*air;
    vec3 reflection=reflect(-V,N);
    float altitude=dot(reflection,shore);
    vec3 sky=skyColour(reflection);
    vec3 mirror=mix(vec3(.212,.237,.131),sky,smoothstep(-.15,.07,altitude));
    mirror=reflectedLeaf(mirror,p,reflection,.83);
    vec3 c=mix(lens,mirror,sat(fresnel+.128*air+.11*internal));
    vec3 bounce=reflection-2.*shore*dot(reflection,shore);
    c=reflectedLeaf(c,p,bounce,.34*air);
    c+=vec3(.204,.273,.334)*exp(-41.*abs(altitude+.046))*air;
    // The footprint cuts the convex peel below its tangent. Use the
    // actual curved height for a fine meniscus instead of a flat stripe.
    float shoreHeight=hit.z-inset+.012*dot(hit.xy,hit.xy);
    float contact=1.-smoothstep(.0,.13,shoreHeight);
    float lip=exp(-sq((shoreHeight-.012)*117.));
    vec2 edgeUV=hit.xy+hit.z*vec2(.43,.87);
    float ripples=.49+.46*noiseAt(edgeUV*28.42)+.24*noiseAt(edgeUV*71.);
    c*=1.-.34*contact;
    c+=vec3(.91,.952,.85)*(.22*lip*ripples+.7*pow(1.-facing,6.));
    c+=vec3(.81,.63,.29)*.23*exp(-abs(shoreHeight-.071)*26.)*ripples;
    c+=vec3(.19,.273,.318)*exp(-16.*abs(altitude-.136))*air;

    // Two small highlights, also recognisable edge-on. In view space the
    // separation foreshortens naturally as the camera passes the shore.
    vec3 eyeN=mat3(viewMatrix)*N;
    vec3 facingEye=normalize(mat3(viewMatrix)*(cameraPosition-pool));
    vec2 a=eyeN.xy-mix(vec2(-.31,.38),facingEye.xy+vec2(.008,.354),air);
    a*=.72+air*2.12;
    float first=exp(-117.*(a.x*a.x+3.*a.y*a.y));
    float second=exp(-320.*dot(a-vec2(.26,.078),a-vec2(.26,.078)));
    float halo=.16*exp(-19.*dot(a,a));
    c+=vec3(.94,.996,1.)*(first*2.23+1.7*second+halo);
    gl_FragColor=vec4(shoulder(mix(c,fog(c,length(relative)),.24)),1.);
  }`;
