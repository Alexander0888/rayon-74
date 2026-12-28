// Area-weighted normals for the two flanks. Accumulate into transfer
// buffers directly in the worker, without a second temporary mesh.
export function normals({ position, index }, delta) {
  const n = new Float32Array(position.length);
  const p = delta ? position.slice() : position;
  if (delta) for (let i=0;i<p.length;i++) p[i]+=delta[i];
  for (let k=0;k<index.length;k+=3) {
    const i=index[k]*3, j=index[k+1]*3, l=index[k+2]*3;
    const x=p[j]-p[i], y=p[j+1]-p[i+1], z=p[j+2]-p[i+2];
    const a=p[l]-p[i], b=p[l+1]-p[i+1], c=p[l+2]-p[i+2];
    const nx=y*c-z*b, ny=z*a-x*c, nz=x*b-y*a;
    n[i]+=nx; n[i+1]+=ny; n[i+2]+=nz;
    n[j]+=nx; n[j+1]+=ny; n[j+2]+=nz;
    n[l]+=nx; n[l+1]+=ny; n[l+2]+=nz;
  }
  for (let k=0;k<n.length;k+=3) {
    const x=n[k], y=n[k+1], z=n[k+2];
    const r=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[k]=x*r; n[k+1]=y*r; n[k+2]=z*r;
  }
  return n;
}

export function shapeNormals(data) {
  data.normal=normals(data);
  function difference(delta) {
    const result=normals(data,delta);
    for (let i=0;i<result.length;i++) result[i]-=data.normal[i];
    return result;
  }
  data.slopeLeft=difference(data.left);
  data.slopeRight=difference(data.rightSide);
  return data;
}
