// All distances passed to the fragment stages are in millimetres.
// Use the focus light's real view-space direction and PCF depth atlas.
export const vertex = /* glsl */`
  varying vec2 st;
  varying vec3 local, normalV, toEye, shadowUV;
  #ifdef BLADE
    uniform mat4 bladeToBody;
    attribute vec3 along;
    varying vec3 mid;
    attribute float bladeFace;
    varying float faceSide;
    varying vec3 onBranch;
  #endif
  #if NUM_DIR_LIGHT_SHADOWS > 0
    uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  #endif
  #ifdef PEEL
    varying vec3 eastV;
  #endif
  #ifdef WATER
    uniform vec3 east, north, up;
    attribute vec2 shore;
    varying vec3 eastV, northV, upV;
    varying vec2 bank;
  #endif
  #include <morphtarget_pars_vertex>
  #ifdef VESICLES
    attribute vec2 flank;
    varying vec2 layer;
    varying mat3 tissueView;
  #endif
  void main() {
    #ifdef VESICLES
      layer = flank;
      tissueView = normalMatrix;
    #endif
    st = uv;
    local = position * 1000.;
    vec3 objectNormal = normal;
    #include <morphnormal_vertex>
    vec3 transformed = position;
    #include <morphtarget_vertex>
    #ifdef RIBBON
      Frame f = station(band.x);
      vec3 point = warp(f,position);
      chartView = normalMatrix * f.r;
      displaced = (carrierMatrix * vec4(point,1.)).xyz * 1000.;
      mat3 frame = chartView;
    #else
      vec3 point = transformed;
      mat3 frame = normalMatrix;
    #endif
    normalV = frame * objectNormal;
    #ifdef BLADE
      onBranch = 1000. * (bladeToBody * vec4(position,1.)).xyz;
      faceSide = bladeFace;
      mid = mat3(modelViewMatrix) * along;
    #endif
    vec4 view = modelViewMatrix * vec4(point, 1.);
    toEye = -view.xyz * 1000.;
    #if NUM_DIR_LIGHT_SHADOWS > 0
      shadowUV = (directionalShadowMatrix[0] * modelMatrix * vec4(point,1.)).xyz;
    #else
      shadowUV = vec3(0.);
    #endif
    #ifdef PEEL
      float a = uv.x * 6.283185307;
      eastV = frame * vec3(cos(a), 0., -sin(a));
    #endif
    #ifdef WATER
      eastV = frame * east;
      northV = frame * north;
      upV = frame * up;
      bank = shore;
    #endif
    gl_Position = projectionMatrix * view;
  }
`;

export const studio = /* glsl */`
  varying vec2 st;
  varying vec3 local, normalV, toEye, shadowUV;
  uniform sampler2D grains, original;
  uniform mat3 bodyView;
  #ifdef RIBBON
    varying vec3 displaced;
    varying mat3 chartView;
    vec3 surfaceNormal() {
      vec3 before = chartView*normalize(cross(dFdx(local),dFdy(local)));
      vec3 now = normalize(cross(dFdx(toEye),dFdy(toEye)));
      return normalize(normalize(normalV)+now-before);
    }
    #define bedCoordinate displaced
  #else
    vec3 surfaceNormal() { return normalize(normalV); }
    #define bedCoordinate local
  #endif
  uniform float intensity, softness, variation;
  struct Key { vec3 direction; vec3 color; };
  uniform Key directionalLights[NUM_DIR_LIGHTS];
  #if NUM_DIR_LIGHT_SHADOWS > 0
    uniform highp sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  #endif
  const vec3 warm = vec3(1.,.948,.861);
  const vec3 fill = vec3(.710,.272,.65);
  const vec3 edge = vec3(.667,.551,-.501);
  #define L directionalLights[0].direction
  float saturate1(float a) { return clamp(a, 0., 1.); }
  float sq(float x) { return x*x; }
  float bell(float x) { return exp(-x*x); }
  vec4 noiseAt(vec2 p) {
    vec2 t = fract(p);
    return textureGrad(grains,(floor(p)+.5+t*t*(3.-2.*t))/256.,dFdx(p)/256.,dFdy(p)/256.);
  }
  vec2 plane(vec3 p) { return p.xy + p.z * vec2(.747, -.638); }
  // Shoulder in linear space, before sRGB. Keep structure even where
  // the red channel of the orange approaches sensor saturation.
  vec4 printColour(vec3 light) {
    vec3 high = max(light - .73, 0.);
    vec3 tone = min(light, vec3(.73)) + .27 * (1. - exp(-high / .27));
    // The captured room is already display-referred. Match that
    // encoding both on screen and in the macro lens' colour buffer.
    return sRGBTransferOETF(vec4(max(tone, vec3(0.)), 1.));
  }

  // Deterministic taps in the actual light's depth map. Compensate the
  // slope of the receiving triangle, even when the eye is at a grazing
  // angle. No animated sampling or per-pixel random rotation.
  float visibility(float radius) {
    #if NUM_DIR_LIGHT_SHADOWS > 0
      vec3 a = dFdx(shadowUV), b = dFdy(shadowUV);
      vec3 face = cross(a,b);
      vec2 slope = clamp(-face.xy * sign(face.z) / max(abs(face.z),1.e-14),vec2(-2.),vec2(2.));
      float sum = 0.;
      vec2 p = vec2(.92388,.38268);
      for (int i=0;i<28;i++) {
        vec2 offset = p * (sqrt((float(i)+.5)/28.) * radius * softness);
        float dz = dot(slope,offset) - .00056;
        #ifdef BLADE
          dz -= .00144;
        #endif
        #if defined(RIBBON)
          dz -= .00053;
        #elif defined(PEEL) || defined(WATER)
          dz = -.00056;
        #endif
        sum += texture(directionalShadowMap[0],shadowUV + vec3(offset,dz));
        p = mat2(-.737369,.67549,-.67549,-.737369)*p;
      }
      return sum / 28.;
    #else
      return 1.;
    #endif
  }

  // A tall diffusion panel, seen through a rough lobe. The same panel
  // is resolved sharply by the water and breaks into flecks in the wax.
  float panel(vec3 ray, float roughness) {
    vec3 x = normalize(cross(vec3(0.,1.,0.), L)), y = cross(L,x);
    vec2 uv = vec2(dot(x,ray),dot(y,ray));
    float front = max(dot(L,ray),0.);
    vec2 size = vec2(.248,.41) * sqrt(softness);
    vec2 q = abs(uv) / max(.2, front);
    vec2 feather = vec2(.024 + roughness * .35);
    vec2 rect = 1. - smoothstep(size-feather,size+feather,q);
    return front * (rect.x*rect.y*.72 + .28*exp(-dot(q,q)/(.148*softness)));
  }
`;
