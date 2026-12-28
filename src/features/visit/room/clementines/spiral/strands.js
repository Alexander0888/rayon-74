import { Vector3 } from 'three';

const { PI, cos, sin } = Math;
const tangent = new Vector3(), u = new Vector3(), v = new Vector3(), n = new Vector3(), place = new Vector3();
const x = new Vector3(1,0,0), y = new Vector3(0,1,0);

// One indexed mesh per parent, including the broken ends. Flattened
// cross-sections follow the fibre without changing sides at a pole.
export function strands(paths, sides = 5) {
  const count = paths.reduce((n,p) => n+p.length,0)*sides;
  const position = new Float32Array(count*3), normal = new Float32Array(count*3), uv = new Float32Array(count*2);
  const index = new (count>65535?Uint32Array:Uint16Array)((count-sides*paths.length)*6);
  const geometry = { position,normal,uv,index };
  const band = paths[0][0].band && (geometry.band = new Float32Array(count*4));
  const left = paths[0][0].left && (geometry.left = new Float32Array(count*3));
  const rightSide = left && (geometry.rightSide = new Float32Array(count*3));
  let base = 0, at = 0;
  for (let i=0;i<paths.length;i++) {
    const path = paths[i];
    for (let j=0;j<path.length;j++) {
      const sample = path[j];
      for (let k=0;k<sides;k++) {
        const id = base+k;
        if (j>0) {
          const next = base+(k+1)%sides;
          index[at++] = id-sides; index[at++] = next-sides; index[at++] = id;
          index[at++] = id; index[at++] = next-sides; index[at++] = next;
        }
        if (band) band.set(sample.band,id*4);
        if (left) {
          left.set(sample.left,id*3);
          rightSide.set(sample.rightSide,id*3);
        }
        uv[id*2] = j/(path.length-1);
        uv[id*2+1] = sample.tone ?? (i*.61803)%1;
      }
      base += sides;
    }
  }
  function update() {
    let id=0;
    for (const path of paths) {
      for (let j=0;j<path.length;j++) {
        const { point,width,flat=1,rough=0 } = path[j];
        tangent.subVectors(path[Math.min(path.length-1,j+1)].point,path[Math.max(0,j-1)].point).normalize();
        if (j===0) u.copy(Math.abs(tangent.y)>.9 ? x : y);
        v.crossVectors(tangent,u).normalize();
        u.crossVectors(v,tangent);
        for (let k=0;k<sides;k++) {
          const angle = 2*PI*k/sides, c=cos(angle), s=sin(angle);
          const r = width*.001*(1+rough*(.62*sin(5*angle+.48*j)+.31*cos(9*angle-.73*j)+.2*sin(4.3*j+k)));
          place.copy(point).addScaledVector(u,r*c*flat).addScaledVector(v,r*s);
          place.toArray(position,id);
          n.copy(u).multiplyScalar(c/flat).addScaledVector(v,s).normalize().toArray(normal,id);
          id+=3;
        }
      }
    }
  }
  update();
  return { geometry,update };
}
