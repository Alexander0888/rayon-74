import * as THREE from 'three';

const {lerp,smoothstep} = THREE.MathUtils;
export const distance = 2.42;
export const inspectionNear = .24;
export const rotation = (pitch,yaw) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch,yaw,0));
export const sideYaw = side => side>0 ? 0 : Math.PI;

export function overview(side,size) {
  const portrait = smoothstep((size.height-size.top-size.bottom)/size.width,.86,1.53);
  return [lerp(.173,1.125,portrait),sideYaw(side)-lerp(.928,.212,portrait),0];
}

export function cameraPose(camera,position,q,focal,x,y,size) {
  camera.position.copy(position);
  camera.quaternion.copy(q).invert();
  camera.aspect = size.width/size.height;
  camera.zoom = 1;
  camera.fov = 360 * Math.atan(size.height/(2*focal))/Math.PI;
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -x;
  camera.projectionMatrix.elements[9] = -y;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}

// Calculate the silhouette from the live axial stations. Sampling a
// handful of circles avoids projecting thousands of individual triangles.
export function wheelFraming(model) {
  const map = new Map([...model.parts.values()].map(p=>[p.key,p]));
  const p = new THREE.Vector3();
  const rim = map.get('rim/tyre'), inside = map.get('rim/inner'), outside=map.get('rim/outer');
  const capA = map.get('hub/outer/cap'),capB = map.get('hub/inner/cap');
  const ring = Array.from({length:64},(_,i)=>[Math.cos(i*Math.PI/32),Math.sin(i*Math.PI/32)]);
  function frame(q,size,zoom=1,pan=new THREE.Vector2()) {
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    function encompass(x,y,z) {
      p.set(x,y,z).applyQuaternion(q);
      const k=1/(distance-p.z);
      x0=Math.min(x0,k*p.x); x1=Math.max(x1,k*p.x);
      y0=Math.min(y0,k*p.y); y1=Math.max(y1,k*p.y);
    }
    function circle(radius,z) {
      for (const [x,y] of ring) encompass(x*radius,y*radius,z);
    }
    circle(.405,rim.shift-.018);
    circle(.405,rim.shift+.018);
    circle(.391,inside.shift-.025);
    circle(.391,outside.shift+.025);
    circle(.036,capA.shift+.044);
    circle(.036,capB.shift-.054);
    circle(.381+map.get('spoke/1').shift,0);
    const {width:w,height:h,top,bottom} = size;
    const usable = Math.max(1,h-top-bottom);
    const focal = .893*zoom*Math.min(w/(x1-x0),usable/(y1-y0));
    return {
      position:new THREE.Vector3(0,0,distance).applyQuaternion(q.clone().invert()),
      q,focal,
      x: pan.x - (x0+x1)*focal/w,
      y: pan.y + (bottom-top)/h - (y0+y1)*focal/h,
    };
  }
  return frame;
}

export function applyFrame(camera,frame,size) {
  camera.near = inspectionNear;
  cameraPose(camera,frame.position,frame.q,frame.focal,frame.x,frame.y,size);
}

// Exact source projection, including the cart's view offset, lens shift
// and off-axis centre of the selected tyre. No assumed spoke phase.
export function transfer(camera,origin,target,u,size) {
  if (u>=1) return applyFrame(camera,target,size);
  camera.near = inspectionNear;
  const e=origin.projection.elements;
  const v=origin.position.clone().applyQuaternion(origin.orientation);
  const focal=e[5]*size.height/2;
  const q=origin.orientation.clone().slerp(target.q,u);
  const factor=target.focal/distance/(focal/v.z);
  const depth=lerp(v.z,distance,u);
  const ratio=focal/v.z * factor**u;
  const x=lerp(-e[8]-v.x*e[0]/v.z,target.x,u);
  const y=lerp(-e[9]-v.y*e[5]/v.z,target.y,u);
  v.set(v.x*(1-u),v.y*(1-u),depth);
  cameraPose(camera,v.clone().applyQuaternion(q.clone().invert()),q,ratio*depth,
    x+2*ratio*v.x/size.width,y+2*ratio*v.y/size.height,size);
}
