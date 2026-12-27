import * as THREE from 'three';
import { deck } from '../layout.js';
import { mechanismTracks, railShift } from './mechanism.js';
import { produceTracks } from './produce.js';
import { seconds } from './score.js';
import { wheelDrive } from './drive.js';

// Bind once at the first hub tap or confirmed rim gesture. The exact airborne matrices
// already contain the lift, spring deflection and unfinished wheel travel.
// Parents include descendants in assembly.nodes, so claim each address
// by its direct owner exactly once, at both levels of detail.
export function explosionRig(assembly, selected, momentum = 0) {
  const { nodes } = assembly;
  const tracks = new Map(), batches = new Map(), dirty = new Set();
  const q = new THREE.Quaternion(), angles = new THREE.Euler(), anchor = new THREE.Vector3();
  let writing;
  function turn(x,y,z,rx,ry,rz,dx,dy,dz) {
    q.setFromEuler(angles.set(rx,ry,rz));
    anchor.set(-x,-y,-z).applyQuaternion(q);
    writing.makeRotationFromQuaternion(q).setPosition(anchor.x+x+dx,anchor.y+y+dy,anchor.z+z+dz);
  }
  function add(id, start, end, move, inherit = true) {
    const parent = inherit && tracks.get(nodes.get(id).parent);
    tracks.set(id, { id, parent, start, end, move, slots: [],
      local: new THREE.Matrix4(), world: new THREE.Matrix4(), time: NaN, changed: false });
  }
  const drive = wheelDrive();
  mechanismTracks(add, nodes, selected, momentum, deck - assembly.stock.position.y,
    (id, angle) => drive.resolve(tracks.get(id),angle,last));
  produceTracks(add, nodes);
  for (const node of nodes.values()) {
    let owner = node;
    while (!tracks.has(owner.id)) owner = nodes.get(owner.parent);
    const track = tracks.get(owner.id);
    for (const {mesh,index} of node.instances) {
      if (mesh.userData.parts[index] !== node.id) continue;
      if (!batches.has(mesh)) batches.set(mesh, mesh.instanceMatrix.array.slice());
      track.slots.push({mesh, index, section:mesh.userData.sections?.[index], rest:batches.get(mesh)});
    }
  }

  const working = new THREE.Matrix4(), local = new THREE.Matrix4();
  const toDeck = new THREE.Matrix4().makeTranslation(0,-deck,0);
  const toCart = new THREE.Matrix4().makeTranslation(0,deck,0);
  function flush() {
    for (const mesh of dirty) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingBox = mesh.boundingSphere = null;
    }
    dirty.clear();
  }
  let last = 0, spacing = 0;
  const layout = { rise:0, wide:0 };
  function restore() {
    for (const [mesh,rest] of batches) {
      mesh.instanceMatrix.array.set(rest);
      dirty.add(mesh);
    }
    for (const track of tracks.values()) {
      track.time = NaN;
      track.angle = track.natural = 0;
      track.local.identity();
      track.world.identity();
    }
    flush();
    last = spacing = 0;
  }
  // Optional signed layout parameter, independent of the mechanism clock:
  // extra headroom in metres on tall canvases, lateral clearance on wide ones.
  function sample(stroke, space = 0) {
    const next = THREE.MathUtils.clamp(stroke,0,1);
    const resize = space !== spacing;
    if (last === next && (!resize || next===0)) return false;
    if (next === 0) {
      restore();
      // Matrices are already exactly home. Keep the unwrapped phase
      // under the finger until the stop is actually released.
      for (const track of tracks.values()) {
        if (drive.drives(track.id)) drive.resolve(track,0,0);
      }
      return true;
    }
    last = next;
    spacing = space;
    layout.rise = Math.max(0,space);
    layout.wide = Math.max(0,-space);
    const time = next * seconds;
    for (const track of tracks.values()) {
      const t = THREE.MathUtils.clamp(time,track.start,track.end);
      const update = resize || track.time !== t || drive.drives(track.id);
      track.changed = update || Boolean(track.parent?.changed);
      if (!track.changed) continue;
      if (update) {
        track.time = t;
        writing = track.local;
        if (t === track.start && !drive.drives(track.id)) writing.identity();
        else track.move(t, writing, turn, layout);
      }
      if (track.parent) track.world.multiplyMatrices(track.parent.world,track.local);
      else track.world.copy(track.local);
      if (!track.slots.length) continue;
      local.multiplyMatrices(toDeck,track.world).multiply(toCart);
      for (const {mesh,index,rest,section} of track.slots) {
        working.fromArray(rest,index*16).premultiply(local);
        if (section != null) working.elements[12] += railShift(section,t);
        mesh.setMatrixAt(index,working);
        dirty.add(mesh);
      }
    }
    flush();
    return true;
  }
  return {
    sample, tracks,
    engage(id,sign) { drive.engage(id,sign,last,tracks); },
    disengage() { drive.disengage(last,tracks); },
    restore() { drive.clear(); restore(); },
    get stroke() { return last; },
    get spacing() { return spacing; },
  };
}
