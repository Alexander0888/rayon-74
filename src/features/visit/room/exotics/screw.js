import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { pitch, seatZ, shank } from './plateMount.js';

const along = [Math.PI/2,0,0];
const root = .00086, crest = .00131, point = .00212;

// Sweep the V section up one right-handed helix, including the vanishing
// thread on the point and the short runout under the shoulder.
function thread() {
  const vertices = [], indices = [];
  const profile = [[-.00043,-.05],[-.00010,.94],[-.00004,1],[.000045,1],[.000095,.92],[.00038,-.05]];
  const first = -shank+.00054, last = -.00106;
  const revolutions = (last-first)/pitch;
  const segments = Math.ceil(revolutions*56);
  for (let i=0; i<=segments; i++) {
    const u = i/segments, a = u*revolutions*2*Math.PI;
    const lead = THREE.MathUtils.smoothstep(u,0,.12)*(1-THREE.MathUtils.smoothstep(u,.9,1));
    for (const [dz,height] of profile) {
      const z = first + u*(last-first) + dz;
      const r = (root + (crest-root)*height*lead) * Math.min(1,(z+shank)/point);
      vertices.push(r*Math.cos(a),r*Math.sin(a),z);
      if (i && dz!==profile[0][0]) {
        const b = vertices.length/3-1, a = b-profile.length;
        indices.push(a-1,b-1,b,a-1,b,a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// The two cheeks stand above a blued floor. The slot cuts right through
// the rim. A tiny, off-centre punch mark makes full turns easy to read.
function head() {
  const r = .00214, stop = Math.asin(.000405/r);
  const halves = [0,Math.PI].map(phase => {
    const half = new THREE.Shape();
    half.absarc(0,0,r,stop+phase,Math.PI-stop+phase,false);
    half.closePath();
    return half;
  });
  const dimple = new THREE.Path();
  dimple.absarc(.00075,.00121,.000203,0,Math.PI*2,true);
  halves[0].holes.push(dimple);
  const blank = new THREE.ExtrudeGeometry(halves,{
    depth: .00043, bevelThickness: .000113, bevelSize: .000081, bevelSegments: 3, curveSegments: 16,
  }).translate(0,0,.00062);
  // A shallow convex crown picks up the strip light on each turn.
  // Subdivide the long chords of the slot before giving them curvature.
  const g = new TessellateModifier(.00062,7).modify(blank);
  blank.dispose();
  const { position, normal } = g.attributes;
  const n = new THREE.Vector3();
  const height = .000234, width = .00223;
  for (let i=0; i<position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const scale = 1 + height/.000656*(1-(x*x+y*y)/(width*width));
    position.setZ(i,.000507+(z-.000507)*scale);
    n.fromBufferAttribute(normal,i);
    n.z /= scale;
    const slope = 2*height*(z-.000507)/(.000656*width*width);
    n.x += n.z*slope*x;
    n.y += n.z*slope*y;
    n.normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  return g;
}

export function mountScrew(p, m, kit, screw, deck) {
  const body = p.part(screw.id).child([screw.x,deck,seatZ],[0,0,screw.slot]);
  kit.turn(body, m.iron, [0,0,0], [
    [0,-shank],[root,-shank+point],[root,-.0009],[.00107,-.00046],[.00107,0],[0,0],
  ], along, 40);
  body.put(kit.shape('Filet droit',thread),m.steel,[0,0,0]);
  kit.turn(body, m.steel, [0,0,0], [
    [0,0],[.00204,0],[.00217,.00009],[.00224,.00021],[.00224,.00039],[.0022,.00046],[.00216,.000507],
  ], along, 64);
  // The floor closes the shoulder by itself. A second disk under the
  // slot would shimmer when the two surfaces share a depth sample.
  kit.turn(body, m.slot, [0,0,0], [[.00216,.000507],[0,.000507]], along, 64);
  body.put(kit.shape('Tête fendue',head),m.steel,[0,0,0]);
}
