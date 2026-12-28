import { thickness } from './chart.js';

// The same through-thickness sample is used by both banks. There are
// two distinct faces after the tear, and no slots between them at rest.
export function laminate({ position, normal, band, edges, vertexCount }) {
  const inside = new Float32Array(position.length);
  const layers = [0, .136, .297, .51, .78, 1];
  const stride = layers.length;
  const count = (position.length / 3 - vertexCount) * stride;
  const wall = {
    position: new Float32Array(3*count), uv: new Float32Array(2*count),
    band: new Float32Array(4*count), index: new Uint32Array(edges.length*6*(stride-1)),
  };
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i]*1000, y = position[i+1]*1000, z = position[i+2]*1000;
    const depth = thickness(x,y,z);
    const width = depth / Math.sqrt(x*x+y*y+z*z);
    for (let r=0; r<3; r++) inside[i+r] = position[i+r]*(1-width);
    if (i < vertexCount*3) continue;
    const h = Math.sqrt(x*x+z*z);
    const n = [-x*normal[i+1]/h, h/31, -z*normal[i+1]/h];
    for (let j=0; j<stride; j++) {
      const k = (i/3-vertexCount)*stride+j, t = layers[j];
      const fray = j===0 || j===stride-1 ? 0 : (.000045+.000029*t)*(
        Math.sin(4.7*x-.74*y+2.7*z+t*4.39) + .69*Math.sin(7.6*z+17*t-3.72*y+1.75*x));
      for (let r=0; r<3; r++) {
        wall.position[3*k+r] = (1-t)*position[i+r]+t*inside[i+r]+n[r]*fray;
      }
      for (let r=0; r<4; r++) wall.band[4*k+r] = band[i/3*4+r];
      wall.uv[2*k] = depth;
      wall.uv[2*k+1] = t;
    }
  }
  let k = 0;
  for (let i=0; i<edges.length; i+=2) {
    for (let bank=0; bank<2; bank++) {
      const u = (edges[i+bank]+bank-vertexCount)*stride;
      const v = (edges[i+1-bank]+bank-vertexCount)*stride;
      for (let j=0; j<stride-1; j++) {
        const a = u+j, b = v+j;
        // Match the diagonal of each non-planar quad across the
        // tear. Flipping the diagonal would leave tiny wedges at rest.
        if (bank===0) {
          wall.index[k++] = a; wall.index[k++] = a+1; wall.index[k++] = b;
          wall.index[k++] = b; wall.index[k++] = a+1; wall.index[k++] = b+1;
        } else {
          wall.index[k++] = b; wall.index[k++] = a; wall.index[k++] = b+1;
          wall.index[k++] = a; wall.index[k++] = a+1; wall.index[k++] = b+1;
        }
      }
    }
  }
  return { inside, wall };
}
