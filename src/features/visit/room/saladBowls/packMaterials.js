import * as THREE from 'three';
import { randomSource } from '../../model.js';

function paperGrain() {
  const n = 384, data = new Uint8Array(n*n*4), rnd = randomSource(92);
  const fibers = new Float32Array(n*n);
  for (let i=0; i<n*n*.39; i++) {
    const x = n*rnd(), y = n*rnd(), a = 6.28*rnd(), length = 2+8*rnd();
    const tint = 43*(rnd()-.48);
    for (let k=0; k<length; k++) {
      const col = Math.floor(n+x+Math.sin(a)*k)%n, row = Math.floor(n+y+Math.cos(a)*k)%n;
      fibers[row*n+col] += tint * Math.sin(k*Math.PI/length);
    }
  }
  for (let i=0; i<n*n; i++) {
    const value = THREE.MathUtils.clamp(208 + (rnd()-.5)*54 + fibers[i] - (rnd()<.006 ? 69 : 0), 90,255);
    data.set([value,value,value,255],i*4);
  }
  const map = new THREE.DataTexture(data,n,n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function kraft() {
  const map = paperGrain();
  const material = new THREE.MeshStandardMaterial({
    color: 0xd29a5b, map, bumpMap: map, bumpScale: .00019, vertexColors: true, roughness: .82,
    toneMapped: false,
  });
  material.customProgramCacheKey = () => 'salad-kraft';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying vec3 cardboard;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncardboard = position * 1000.;');
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float outside = smoothstep(81.,81.47,length(cardboard.xz)-.094*cardboard.y);
      float wall = outside * (1.-smoothstep(44.,45.,cardboard.y));
      float stripe = abs(dot(cardboard.xz,vec2(.748,-.663)));
      float seam = (1.-smoothstep(.06,.33+fwidth(stripe),stripe))*step(0.,cardboard.x);
      float line = 1.-smoothstep(.14,.63+fwidth(cardboard.y),abs(cardboard.y-34.8));
      outgoingLight = (.27*diffuseColor.rgb + .69*totalDiffuse + .45*totalSpecular)
        * (1.-wall*(.21*line+.29*seam));
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function printed(width, height, paint, cutout = false) {
  // Node geometry and picking tests do not need a DOM.
  let map = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    paint(canvas.getContext('2d'),width,height);
    map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
  }
  const material = new THREE.MeshStandardMaterial({
    polygonOffset:true, polygonOffsetFactor:-.35, polygonOffsetUnits:-1,
    map, roughness: .54, toneMapped: false, side: THREE.DoubleSide, alphaTest: cutout ? .22 : 0,
  });
  material.userData.castShadow = false;
  material.customProgramCacheKey = () => 'salad-print';
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = .62 * diffuseColor.rgb + .32 * totalDiffuse + .17 * totalSpecular;
      #include <opaque_fragment>
    `);
  };
  return material;
}

export function plastic() {
  const material = new THREE.MeshStandardMaterial({
    transparent:true, depthWrite:false, toneMapped:false, side:THREE.DoubleSide, roughness:.21,
  });
  material.forceSinglePass = true;
  material.userData.stockOrder = 2;
  material.customProgramCacheKey = () => 'salad-pet';
  material.onBeforeCompile = (shader) => {
    const varying = 'varying float roll;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nroll = uv.y;');
    // Reflections in room coordinates. Keep the centre clear even with a
    // second pane in front. Anti-alias highlights on the thin press lines.
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 V = normalize(vViewPosition);
      vec3 R = reflect(-V,normal) * mat3(viewMatrix);
      float f = pow(1.-clamp(dot(V,normal),0.,1.),3.);
      float sky = smoothstep(.01,.62,R.y);
      float d = min(abs(R.x+.29),abs(R.x-.58));
      float aa = min(.16,fwidth(d));
      float strip = (1.-smoothstep(.009,.049 + aa,d)) * sky * .045/(.045+aa);
      float spot = smoothstep(.988,.999,max(dot(R,normalize(vec3(.42,1.,.28))),
                                            dot(R,normalize(vec3(-.27,1.,-.63)))));
      float shine = (strip*.53 + spot*.72) * (.39 + 1.25*roll);
      float rim = (.50*roll + .255*f);
      outgoingLight = mix(vec3(.024,.022,.019),vec3(.87,.92,.98),sky)
        + vec3(shine + roll*.09) + .42*min(totalSpecular,vec3(1.));
      diffuseColor.a = min(.87,.028 + rim + shine);
      #include <opaque_fragment>
    `);
  };
  return material;
}
