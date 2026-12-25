import * as THREE from 'three';
import { quarter } from './geometry.js';

// One continuous pressed sheet. Each station gives the half width, height,
// corner radius and occlusion from the wall, in mm, from the inside out.
// The small return underneath the rolled edge is visible from below.
const section = [
  [131, 838, 9, 1.0],
  [148, 838, 10, 0.94],
  [153, 838.1, 10, 0.78],
  [156, 839, 10, 0.75],
  [158.8, 841, 11, 0.82],
  [160.5, 843, 11, 0.91],
  [183, 878.4, 16, 1],
  [185, 881.3, 16, 1],
  [187.1, 883.3, 17, 1],
  [190, 884, 18, 1],
  [194.6, 884, 20, 1],
  [197.2, 883.4, 21, 1],
  [199.3, 881.6, 22, 1],
  [200, 879, 22, 1],
  [199.3, 876.5, 21, 0.96],
  [197.3, 874.8, 21, 0.81],
  [195, 874.3, 20, 0.75],
  [194.2, 875.4, 20, 0.7],
  [197, 877, 21, 0.7],
  [198, 879.5, 21, 0.8],
  [196, 882, 20, 0.7],
  [189, 882.1, 18, 0.67],
  [186.5, 880.6, 17, 0.77],
  [184.5, 877.5, 16, 0.87],
  [162, 842, 12, 0.84],
  [159, 838.5, 11, 0.65],
  [156, 836.7, 10, 0.56],
  [152, 836, 10, 0.43],
];

function bisector(a, b) {
  return Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b));
}

export function weighingPan(far = false) {
  const points = [],
    normals = [],
    uvs = [],
    colors = [],
    faces = [];
  const segments = far ? 3 : 9,
    count = 4 * (segments + 1);
  for (let j = 0; j < section.length; j++) {
    const [width, y, radius, light] = section[j];
    // Use the bisector of the adjacent sections. The straight spans are
    // much longer than the corner triangles and mustn't skew their normals.
    const slope = (a, b) => Math.atan2(section[b][1] - section[a][1], section[b][0] - section[a][0]);
    const tilt = j === 0 ? 0 : j === section.length - 1 ? Math.PI : bisector(slope(j - 1, j), slope(j, j + 1));
    for (let corner = 0; corner < 4; corner++) {
      for (let k = 0; k <= segments; k++) {
        const angle = (corner + k / segments) * quarter;
        const u = Math.cos(angle),
          v = Math.sin(angle);
        const x = ((corner === 0 || corner === 3 ? 1 : -1) * (width - radius) + radius * u) / 1000;
        const z = ((corner < 2 ? 1 : -1) * (width - 55 - radius) + radius * v) / 1000 + 0.06;
        points.push(x, y / 1000, z);
        normals.push(-u * Math.sin(tilt), Math.cos(tilt), -v * Math.sin(tilt));
        colors.push(light, light, light);
        uvs.push(x, z);
        const a = j * count + corner * (segments + 1) + k,
          b = j * count + ((a + 1) % count);
        if (j) faces.push(a - count, b - count, a, b - count, b, a);
        if (j === 0 || j === section.length - 1) {
          const centre = section.length * count + Number(j > 0);
          faces.push(centre, j ? a : b, j ? b : a);
        }
      }
    }
  }
  points.push(0, 0.838, 0.06, 0, 0.836, 0.06);
  normals.push(0, 1, 0, 0, -1, 0);
  colors.push(1, 1, 1, 0.4, 0.4, 0.4);
  uvs.push(0, 0.06, 0, 0.06);
  const geometry = new THREE.BufferGeometry();
  geometry.name = 'Plateau de pesée en inox';
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(faces);
  return geometry;
}

// Keep the ceiling lights in room coordinates. Approximate the dark shapes
// above the tray in its own reflection space, without another render pass.
export function stainlessSteel() {
  const steel = new THREE.MeshStandardMaterial({
    color: 0xdadbd9,
    vertexColors: true,
    metalness: 0.84,
    roughness: 0.29,
    envMapIntensity: 0.59,
    toneMapped: false,
  });
  steel.onBeforeCompile = (shader) => {
    const fields = 'varying vec3 panPoint, panNormal, panEye;\n';
    shader.vertexShader =
      fields +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      mat4 frame = modelViewMatrix;
      #ifdef USE_INSTANCING
        frame *= instanceMatrix;
      #endif
      panPoint = position;
      panNormal = normal;
      panEye = -(frame * vec4(position,1.)).xyz * mat3(frame);
    `,
      );
    shader.fragmentShader =
      fields +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray = reflect(-normalize(vViewPosition),normal) * mat3(viewMatrix);
      vec3 local = reflect(-normalize(panEye),normalize(panNormal));
      vec2 p = panPoint.xz;
      float roof = smoothstep(-.18,.64,ray.y);
      float band = abs(ray.x + ray.z * .55 + .09);
      float warm = exp(-21.*abs(ray.z - .29*ray.x - .16));
      float strip = 1. - smoothstep(.008,.078,band);
      float side = smoothstep(.36,.81,abs(ray.x));
      vec3 light = mix(vec3(.125,.085,.065),vec3(.29,.32,.36),roof);
      light += vec3(.31,.27,.22)*side + vec3(.76,.81,.85)*strip*roof + vec3(.74,.62,.44)*warm;
      light *= .46 + .54*smoothstep(-.4,.4,sin(6.1*ray.x+3.3*ray.y-2.7*ray.z));

      // Soft reflection of the monitor and the edge of the printer.
      vec2 panel = p + local.xz * ((1.2 - panPoint.y) / max(.01,local.y));
      vec2 printer = p + local.xz * ((.974 - panPoint.y) / max(.01,local.y));
      float screen = (1.-smoothstep(.122,.248,abs(panel.x)))*(1.-smoothstep(.023,.132,abs(panel.y+.11)));
      float cassette = (1.-smoothstep(.019,.102,abs(printer.x-.156)))*(1.-smoothstep(.053,.111,abs(printer.y+.121)));
      float obscured = max(screen,cassette) * smoothstep(.05,.29,local.y);
      float occlusion = (1.-smoothstep(.005,.048,length(max(abs(p-vec2(.144,-.008))-vec2(.069,.025),0.))));
      float bottom = 1.-smoothstep(.8385,.844,panPoint.y);
      float rim = smoothstep(.876,.88,panPoint.y);
      vec3 indirect = outgoingLight/(outgoingLight+.45);
      vec3 base = .19*indirect + light*diffuseColor.rgb + vec3(.074,.065,.055);
      base += vec3(.124,.104,.079)*bottom + vec3(.04)*rim;
      base *= 1.-.67*obscured;
      base *= 1.-.47*occlusion*bottom;
      // Break up the linear reflections with fine brushed grain.
      vec2 uv = p + panPoint.y * vec2(.19,1.);
      float brushed = sin(uv.y*4930. + 1.3*sin(uv.y*7100. + uv.x*93.));
      float grain = fract(sin(dot(floor(uv*1680.),vec2(17.27,43.32))) * 4123.9);
      float detail = 1.-smoothstep(.0003,.0025,length(fwidth(uv)));
      outgoingLight = base * (1. + (.064*brushed + .18*(grain-.5))*detail);
      #include <opaque_fragment>
    `,
      );
  };
  return steel;
}
