import { MeshDepthMaterial, RGBADepthPacking } from 'three';
import { columns, density, divisions } from './rig.js';

// The depth pass and the photograph must see exactly the same edge.
const transport = /* glsl */`
  attribute vec4 band;
  uniform highp sampler2D charts;
  uniform vec2 buckle;
  struct Frame { mat3 r; vec3 t; };
  vec4 sampleRow(int i, int row, float s) {
    return mix(texelFetch(charts,ivec2(i,row),0),texelFetch(charts,ivec2(i+1,row),0),s);
  }
  Frame station(float u) {
    float x=clamp((u-1.)*${density*divisions}.,0.,${columns-1}.);
    int i=min(int(floor(x)),${columns-2});
    float w=x-float(i);
    vec4 a=sampleRow(i,0,w), b=sampleRow(i,1,w), c=sampleRow(i,2,w);
    return Frame(transpose(mat3(a.xyz,b.xyz,c.xyz)),vec3(a.w,b.w,c.w));
  }
  vec3 compression(Frame f, vec3 p) {
    Frame next=station(band.x+1.);
    vec3 offset=vec3(0.,buckle.x*band.y,0.);
    vec3 d=transpose(next.r)*(f.r*(p+offset)+f.t-next.r*p-next.t);
    vec3 radial=normalize(p);
    vec3 side=normalize(vec3(p.z,0.,-p.x));
    float skew=min(.66,.00313/length(p.xz));
    vec3 b=normalize(cross(radial,side)-side*skew);
    side=cross(b,radial);
    float len=length(d), depth=abs(dot(d,radial));
    float gap=abs(dot(d,side))*.592+depth*.266-dot(d,b);
    float hook=smoothstep(4.01,4.13,band.x)*(1.-smoothstep(4.243,4.334,band.x));
    float pad=min(.000063,len*1.82)*hook*(1.-smoothstep(.000075,.000226,len));
    float shift=min(.00113,max(0.,gap)+min(.000216,len*.56)+pad)*
       (1.-smoothstep(.004,.007,len))*(1.-smoothstep(.0024,.0041,depth));
    return b*(shift*band.w);
  }
  vec3 warp(Frame f, vec3 p) {
    #ifndef WATER
      if (band.w>0.) p+=compression(f,p);
      p.y+=dot(buckle,band.yz);
    #endif
    return f.r*p+f.t;
  }
`;

export const stripVertex = transport + /* glsl */`
  uniform mat4 carrierMatrix;
  varying vec3 displaced;
  varying mat3 chartView;
`;

export function stripDepth(uniforms) {
  const mat = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader = transport + shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed = warp(station(band.x),position);');
  };
  return mat;
}
