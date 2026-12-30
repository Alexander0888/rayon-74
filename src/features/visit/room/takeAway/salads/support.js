// Deposit garnishes onto the actual top surface. Coordinates are in mm in
// the container frame. Discard shavings which would be caught by the lid.
export function surfaceSupport(g, ceiling, floor) {
  const stride=201, mid=(stride-1)/2;
  const field=new Float32Array(stride*stride).fill(floor);
  const {positions:p,full}=g;
  function add(start){
    for(let j=start;j<full.length;j+=3){
      const a=3*full[j], b=3*full[j+1], c=3*full[j+2];
      const ux=p[b]-p[a],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vz=p[c+2]-p[a+2];
      const det=ux*vz-uz*vx;
      if(Math.abs(det)<1e-6)continue;
      const x0=p[a]+mid,z0=p[a+2]+mid;
      const x1=x0+Math.max(0,ux,vx), z1=z0+Math.max(0,uz,vz);
      for(let z=Math.ceil(z0+Math.min(0,uz,vz));z<=z1;z++){
        for(let x=Math.ceil(x0+Math.min(0,ux,vx));x<=x1;x++){
          const u=((x-x0)*vz-(z-z0)*vx)/det,v=((z-z0)*ux-(x-x0)*uz)/det;
          if(u<0||v<0||u+v>1)continue;
          const i=z*stride+x;
          field[i]=Math.max(field[i],p[a+1]+u*(p[b+1]-p[a+1])+v*(p[c+1]-p[a+1]));
        }
      }
    }
  }
  add(0);
  return function place(emit){
    const first=p.length, f=full.length, m=g.medium.length, d=g.distant.length;
    emit();
    let lift=-Infinity,top=-Infinity;
    for(let i=first;i<p.length;i+=3){
      const k=(Math.round(p[i+2])+mid)*stride+mid+Math.round(p[i]);
      lift=Math.max(lift,field[k]-p[i+1]);
      top=Math.max(top,p[i+1]);
    }
    if(!Number.isFinite(lift)||top+lift>ceiling){
      p.length=g.colors.length=first;
      g.detail.length=first/3*4;
      full.length=f;g.medium.length=m;g.distant.length=d;
      return false;
    }
    for(let i=first+1;i<p.length;i+=3)p[i]+=lift;
    add(f);
    return true;
  };
}
