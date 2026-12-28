import { Box3, Matrix4, Ray, Raycaster, Vector3 } from 'three';

// Bound patches of the actual displaced grid once, on the first press.
// The final test still sees every pore on its silhouette and rejects
// leaves, calyx, wood and the blossom scar in front of the orange surface.
export function skinPicker({ skin, rind, crown, scar }) {
  const { position, uv } = skin;
  const nx = Math.round(1/uv[2]), stride = nx+1, ny = position.length/3/stride - 1;
  const ray = new Ray(), caster = new Raycaster(), inverse = new Matrix4();
  const p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3();
  const tiles = [];
  const at = (v,k) => v.fromArray(position,k*3);
  for (let j=0;j<ny;j+=16) for (let i=0;i<nx;i+=24) {
    const box = new Box3();
    const x = Math.min(nx,i+24), y = Math.min(ny,j+16);
    for (let row=j;row<=y;row++) for (let col=i;col<=x;col++) {
      box.expandByPoint(at(p,row*stride+col));
    }
    tiles.push({ i,j,x,y,box });
  }
  return (ndc,view) => {
    caster.setFromCamera(ndc,view);
    ray.copy(caster.ray).applyMatrix4(inverse.copy(rind.matrixWorld).invert());
    let near = Infinity;
    for (const tile of tiles) {
      if (!ray.intersectsBox(tile.box)) continue;
      for (let j=tile.j;j<tile.y;j++) for (let i=tile.i;i<tile.x;i++) {
        const k = j*stride+i;
        at(a,k); at(b,k+1); at(c,k+stride); at(d,k+stride+1);
        if (ray.intersectTriangle(a,b,c,true,p) || ray.intersectTriangle(c,b,d,true,p)) {
          near = Math.min(near,p.applyMatrix4(rind.matrixWorld).distanceTo(caster.ray.origin));
        }
      }
    }
    if (!Number.isFinite(near)) return false;
    caster.far = near;
    return caster.intersectObjects([crown,scar],true).length === 0;
  };
}
