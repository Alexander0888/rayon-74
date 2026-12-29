import * as THREE from 'three';
import { tau } from '../../model.js';

// Cross sections are easier to survey in mm. Convert once at the buffer boundary.
function surface(name, rows, count, point, closed = false) {
  const positions = [], uv = [], color = [];
  const stride = closed ? count : count + 1;
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < stride; i++) {
      const [x, y, z, u, v, shade = 1] = point(rows[j], i / count, j);
      positions.push(x * .001, y * .001, z * .001);
      uv.push(u, v);
      color.push(shade, shade, shade);
    }
  }
  function triangles(step) {
    const indices = [];
    for (let j=1; j<rows.length; j++) {
      for (let i=0; i<count; i+=step) {
        const a = (j-1)*stride+i, b = (j-1)*stride+(i+step)%stride;
        indices.push(a,b,b+stride,a,b+stride,a+stride);
      }
    }
    return indices;
  }
  const g = new THREE.BufferGeometry();
  g.name = name;
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(triangles(1));
  if (count >= 100) {
    g.userData.medium = new Uint16Array(triangles(2));
    g.userData.distant = new Uint16Array(triangles(4));
  }
  g.computeVertexNormals();
  return g;
}

export function kraftBowl() {
  // Underside, double thickness foot, side wall, rolled edge and lined interior.
  const section = [
    [0,7.6,.92], [72,7.6,.92], [79,7.6,.57], [79.8,7.2,.39], [79.8,.35,.65],
    [80,0,.85], [81.2,0,.95], [81.5,.34,.86], [81.56,1,.86],
    [81.86,4,1], [84.5,32,1], [85.22,39.7,.83], [85.62,44.8,.5],
    [87.7,44.3,.61], [89.5,44.8,.78], [90.55,46,1], [90.7,47.6,1.14],
    [89.85,49.25,1.15], [88.3,50,1.04], [86.75,49.85,1],
    [85.37,48.9,.95], [84.87,47.35,.9], [84.7,45,.86],
    [81.6,10,.55], [80.4,8.4,.42], [73,8.4,.74], [0,8.4,.96],
  ];
  const g = surface('Carton kraft', section, 112, ([r, y, shade], t, j) => {
    const x = r * Math.sin(t * tau), z = r * Math.cos(t * tau);
    const flat = j <= 3 || j >= 24;
    return [x,y,z,flat ? x / 60 : t * 9,flat ? z / 60 : y / 60,shade];
  });
  // Smooth the texture seam while retaining separate U coordinates.
  const normals = g.attributes.normal;
  for (let i = 0; i < normals.count; i += 113) {
    const a = new THREE.Vector3().fromBufferAttribute(normals, i);
    a.add(new THREE.Vector3().fromBufferAttribute(normals, i + 112)).normalize();
    normals.setXYZ(i, a.x, a.y, a.z);
    normals.setXYZ(i + 112, a.x, a.y, a.z);
  }
  return g;
}

export function snapLid() {
  // Radius, outer height, optical edge weight, optional rise of the two
  // stacking rails. Leave a flat passage on each side for the paper seal.
  const section = [
    [92.65,39,.9], [93,39.18,1], [92.95,39.46,.65], [91,42.8,.18], [90.8,43.6,.52],
    [91.65,46,.16], [91.6,48.2,.22], [90.92,49.56,.65], [89.55,50.15,.35],
    [88.3,50.35,.08], [86,50.64,.05], [83.1,51.8,.22], [82.5,52,.24],
    [79,52,.12], [77.95,51.45,.12], [76.8,51.1,.07], [75,51.1,.03],
    [73.8,51.1,.22,.27], [73.1,51.1,.46,.81], [71.65,51.1,.10,6.58],
    [71.1,51.1,.25,7.18], [70.25,51.1,.32,7.5], [64.15,51.1,.035,7.5],
    [63.4,51.1,.25,7.2], [62.7,51.1,.36,6.5], [60.6,51.1,.08,.9],
    [59.85,51.1,.26,.24], [59.1,51.1,.15,0], [57,51.1,0], [0,51.1,0],
  ];
  const shell = surface('Couvercle PET', section, 128, ([r,y,edge,rise], t, j) => {
    const a = t * tau, c = Math.cos(a), s = Math.sin(a);
    const arc = THREE.MathUtils.smoothstep(Math.abs(c), .36, .51);
    const notch = 1 - THREE.MathUtils.smoothstep(Math.abs(c), .115, .18);
    if (rise !== undefined) {
      y += arc * rise;
      edge *= arc;
    }
    if (j < 4) r -= .46 * notch;
    if (j >= 10 && j <= 14) y -= .34 * notch;
    if (j === 4) r -= .64 * (1 + Math.cos(12 * a)) * .5;
    return [r * s,y,r * c,r / 93,edge];
  }, true);
  return shell;
}

// The little moulded four-petal mark is visible on both sides of the tape.
export function emboss() {
  return surface('Relief du couvercle', [[10.1,0,.2],[9.75,.18,.45],[9.3,1.2,.12],
    [9,1.5,.44],[8.5,1.6,.24],[0,1.6,.015]], 24, ([r,y,edge],t) => {
    const x = Math.sin(t * tau), z = Math.cos(t * tau);
    const k = x < 0 && z < 0 ? 1 / Math.max(-x,-z) : 1;
    return [r * x * k, y, r * z * k, r / 93, edge];
  }, true);
}

const wall = (y) => 81.65 + y * .094;

// Shared fold around the foot. Unroll on the underside without twisting the
// print. A narrow tucked edge clears the rails even when labels are misaligned.
function fold(end) {
  return [[wall(3),3], [81.8,1.25], [81.65,.44], [81.51,.08], [81.27,0], [79.89,0],
    [79.64,.3], [79.4,1.38], [79.18,5.78], [78.8,6.81], [77.8,7.25], [75,7.34],
    [70,7.4,.35], [62,7.4,.87], [55,7.4,1], [end,7.4,1]];
}

function strip(name, rows, width, columns, tape) {
  const lengths = [0];
  for (let i = 1; i < rows.length; i++) {
    const [z,y] = rows[i], [prev,h] = rows[i-1];
    lengths.push(lengths[i-1] + Math.hypot(z-prev, y-h));
  }
  const geometry = surface(name, rows, columns, ([r,y,flat = 0],u,j) => {
    const offset = (u-.5) * width, v = lengths[j] / lengths.at(-1);
    const a = offset / (r || 1);
    const x = THREE.MathUtils.lerp(r * Math.sin(a), offset, flat);
    const z = THREE.MathUtils.lerp(r * Math.cos(a), r, flat);
    return [x,y,z, tape ? v : u, tape ? u : 1-v];
  });
  // The paper is read from the outer (upwards, then outwards) side.
  const idx = geometry.index.array;
  for (let i=0; i<idx.length; i+=3) [idx[i],idx[i+1]] = [idx[i+1],idx[i]];
  geometry.computeVertexNormals();
  geometry.userData.lengthMM = lengths.at(-1);
  return geometry;
}

export function ticket(short) {
  return strip('Étiquette pliée', [[wall(42),42],[wall(37),37],[wall(16),16],...fold(short ? 17 : -2)],58,24,false);
}

export function ribbon() {
  return strip('Bande de fermeture', [
    [-39,51.46,1],[-34,51.27,1],[-28,51.33,1],[-22,52.42,1],[-18,52.93,1],
    [17,52.93,1],[23,52.39,1],[30,51.27,1],[50,51.27,1],[74,51.27,1],
    [77,51.33,.46],[79,51.86],[82.5,51.86],[85,51.33],[88.7,50.75],
    [90.5,50.2],[91.61,49.3],[92,47.8],[92.15,43.8],[93,39.2],[92.84,38],
    [91.84,36.9],[86.4,33.7],[wall(30),30],[wall(13),13], ...fold(55.1).slice(0,-2),[55,7.4,1],
  ],17.6,10,true);
}
