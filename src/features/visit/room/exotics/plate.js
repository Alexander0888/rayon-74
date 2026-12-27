import * as THREE from 'three';
import { bore, oakFace, plateZ, screws, seatZ } from './plateMount.js';
import { mountScrew } from './screw.js';
import { deck } from './layout.js';

// Hand-cut lettering in millimetres. The face is pierced, with a dark
// backing .49 mm below the lip. The sloping walls actually reflect light.
function engraving() {
  function polygon(points, x = 0, y = 0, sx = 1, sy = 1) {
    return new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(x + u * sx, y + v * sy)));
  }
  const face = polygon([[-33.9,-13.4],[-31.9,-15.4],[31.9,-15.4],[33.9,-13.4],
    [33.9,13.4],[31.9,15.4],[-31.9,15.4],[-33.9,13.4]]);
  const counters = [];
  const oval = (x, y, a, b) => polygon(Array.from({ length: 32 }, (_, i) => {
    const t = Math.PI * i / 16;
    return [Math.cos(t), Math.sin(t)];
  }), x, y, a, b);
  function letter(x, outline, counter) {
    face.holes.push(polygon(outline, x, 7.04, .78, .78));
    if (counter) counters.push(polygon(counter, x, 7.04, .78, .78));
  }
  letter(-14.4, [[0,0],[0,6.6],[3.1,6.6],[4.27,6.26],[4.94,5.5],[5,4.25],[4.62,3.41],[3.41,2.68],
    [5.28,0],[3.97,0],[2.15,2.58],[1.08,2.58],[1.08,0]],
    [[1.08,3.56],[3.09,3.56],[3.82,3.98],[3.96,4.7],[3.68,5.37],[3.05,5.62],[1.08,5.62]]);
  letter(-8.48, [[0,0],[2.45,6.6],[3.66,6.6],[6.1,0],[4.94,0],[4.3,1.8],[1.78,1.8],[1.15,0]],
    [[2.07,2.75],[3.05,5.42],[4.02,2.75]]);
  letter(-2.16, [[0,6.6],[1.31,6.6],[2.88,3.87],[4.52,6.6],[5.78,6.6],[3.42,2.84],[3.42,0],[2.33,0],[2.33,2.84]]);
  face.holes.push(oval(6.35,9.6,2.33,2.68));
  counters.push(oval(6.35,9.6,1.48,1.9));
  letter(10.65, [[0,0],[0,6.6],[1.1,6.6],[4.24,1.88],[4.24,6.6],[5.3,6.6],[5.3,0],[4.22,0],[1.06,4.82],[1.06,0]]);
  face.holes.push(polygon([[-13.18,3.87],[-1.1,3.87],[-1.1,2.86],[-4.72,-5.01],[-6.68,-12.16],
    [-10.07,-12.16],[-7.28,-5.02],[-2.94,1.29],[-10.81,1.29],[-12.28,-1.34],[-13.38,-1.34]]));
  face.holes.push(polygon([[8.26,4.11],[10.28,4.11],[10.28,-6.65],[12.75,-6.65],[12.75,-8.4],
    [10.28,-8.4],[10.28,-10.85],[12.03,-11.17],[12.03,-12.16],[5.09,-12.16],[5.09,-11.17],
    [7.36,-10.85],[7.36,-8.4],[.26,-8.4],[.26,-6.83]]));
  counters.push(polygon([[2.18,-6.65],[7.36,.58],[7.36,-6.65]]));
  for (const sign of [-1, 1]) {
    face.holes.push(polygon([[15.8,-4.21],[21.4,-3.86],[22.8,-4.21],[21.4,-4.56]], 0, 0, sign, 1));
    face.holes.push(oval(sign * 28.5, 0, 3, 3));
  }
  const geo = new THREE.ExtrudeGeometry([face, ...counters], {
    depth: .33, bevelThickness: .16, bevelSize: .145, bevelSegments: 3, curveSegments: 8,
  });
  return geo.scale(.001, .001, .001);
}

const along = [Math.PI/2, 0, 0];
const pilot = .00148;

function drill(shape, radius) {
  for (const {x} of screws) {
    const hole = new THREE.Path();
    hole.absarc(x,0,radius,0,Math.PI*2,true);
    shape.holes.push(hole);
  }
  return shape;
}

// Replace just the flat front of the oak rail. Its roundover, fibre
// coordinates and the back and ends of the board remain untouched.
export function drillRail(geometry, depth) {
  const {position,normal} = geometry.attributes;
  const keep = [], face = new THREE.Box2();
  for (let i=0;i<position.count;i+=3) {
    if (normal.getZ(i) < .99999 || normal.getZ(i+1) < .99999 || normal.getZ(i+2) < .99999) {
      keep.push(i,i+1,i+2);
    } else {
      for (let j=i;j<i+3;j++) face.expandByPoint(new THREE.Vector2(position.getX(j),position.getY(j)));
    }
  }
  const {min,max} = face;
  const panel = new THREE.Shape([min,new THREE.Vector2(max.x,min.y),max,new THREE.Vector2(min.x,max.y)]);
  const flat = new THREE.ShapeGeometry(drill(panel,pilot),32);
  const count = keep.length + flat.index.count;
  for (const key of ['position','normal']) {
    const source = geometry.attributes[key], insert = flat.attributes[key];
    const target = new THREE.BufferAttribute(new Float32Array(count*3),3);
    keep.forEach((from,to) => target.copyAt(to,source,from));
    for (let i=0;i<flat.index.count;i++) {
      const j = flat.index.getX(i);
      target.setXYZ(i+keep.length,insert.getX(j),insert.getY(j),key === 'position' ? depth/2 : 1);
    }
    geometry.setAttribute(key,target);
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(count*2),2));
  geometry.clearGroups();
  flat.dispose();
}

// Both backing sheets are pierced all the way through. The lettering
// still has a dark bed, but the two outer holes open onto the wood.
function backing(width,height,thickness) {
  const x = width/2, y = height/2, c = .00165, lip = .000145;
  const outline = new THREE.Shape([[-x,-y+c],[-x+c,-y],[x-c,-y],[x,-y+c],
    [x,y-c],[x-c,y],[-x+c,y],[-x,y-c]].map(v=>new THREE.Vector2(...v)));
  return new THREE.ExtrudeGeometry(drill(outline,bore+lip), {
    depth: thickness-2*lip, bevelThickness: lip, bevelSize: lip, bevelSegments: 3, curveSegments: 32,
  }).translate(0,0,lip);
}

export function makerPlate(p, m, kit) {
  const plate = p.part('plate').child([0, deck, plateZ]);
  plate.put(kit.shape('Semelle percée', () => backing(.0645,.0287,.00155)), m.black, [0,0,oakFace-plateZ]);
  plate.put(kit.shape('Fond percé', () => backing(.066,.0292,.00230)), m.recess, [0,0,-.00145]);
  plate.put(kit.shape('RAYON 74', engraving), m.plate, [0,0,.00101]);

  for (const screw of screws) {
    // The pilot is blind. Its tapered bottom belongs to the timber.
    kit.turn(p.part('side/front'), m.recess, [screw.x,deck,oakFace], [
      [pilot,0],[.00116,-.00032],[.00116,-.00485],[.00086,-.00532],[0,-.00635],
    ], along, 64);
    // Turned countersink with a polished, raised outer lip. The flat
    // annulus under the screw head is the exact stop of the helix.
    const seat = seatZ-plateZ;
    kit.turn(plate, m.brass, [screw.x,0,0], [
      [bore,.00085],[.00280,.00085],[.00280,.00153],[.00270,.00166],
      [.00256,.00166],[.00243,.00156],[.00236,seat],[.00173,seat],[bore,.00113],[bore,.00085],
    ], along, 64);
    mountScrew(p,m,kit,screw,deck);
  }
}
