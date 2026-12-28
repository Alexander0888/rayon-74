import * as THREE from 'three';
import StripWorker from './cut.worker.js?worker&inline';
import path from './strip.bin?url';
import { drops } from '../macro/dew.js';
import { vertex } from '../macro/studio.js';
import { turnAt } from './chart.js';
import { stripRig, columns, duration, freeEdge, opening } from './rig.js';
import { stripDepth, stripVertex } from './deform.js';
import { pith, flesh } from './materials.js';
import { fibrous } from './fibrous.js';
import { bridges } from './bonds.js';
import { spray } from './oil.js';
import { openWedge, relax, coreRelease } from './opening.js';
import { wedges } from './wedges.js';

export { timeline } from './timeline.js';
export { createTrack } from './foley.js';

const { smoothstep: smooth } = THREE.MathUtils;

function cutSkin({ skin, radii }, signal) {
  return new Promise((resolve, reject) => {
    const worker = new StripWorker();
    function finish(data, error) {
      signal.removeEventListener('abort',cancel);
      worker.terminate();
      if (error) reject(error);
      else resolve(data);
    }
    const cancel = () => finish(null);
    signal.addEventListener('abort',cancel,{ once:true });
    worker.onmessage = e => finish(e.data);
    worker.onerror = e => finish(null,new Error(e.message));
    // Keep the uncut buffers live while the user is still inspecting.
    worker.postMessage({ skin, radii });
  });
}

function geometry({ position, normal, uv, band, flank, index, left, rightSide }) {
  const geo = new THREE.BufferGeometry();
  for (const [key, data, size] of [['position',position,3],['normal',normal,3],['uv',uv,2],
    ['band',band,4],['flank',flank,2]]) {
    if (data) geo.setAttribute(key, new THREE.BufferAttribute(data,size));
  }
  geo.setIndex(new THREE.BufferAttribute(index,1));
  if (!normal) geo.computeVertexNormals();
  if (left && rightSide) {
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [left,rightSide].map(d => new THREE.BufferAttribute(d,3));
    geo.morphAttributes.normal = [left,rightSide].map(delta => {
      const free = new THREE.BufferGeometry();
      const positions = position.slice();
      for (let i=0;i<positions.length;i++) positions[i] += delta[i];
      free.setAttribute('position',new THREE.BufferAttribute(positions,3)).setIndex(geo.index);
      free.computeVertexNormals();
      const normals = free.attributes.normal;
      for (let i=0;i<normals.array.length;i++) normals.array[i] -= geo.attributes.normal.array[i];
      return normals;
    });
  }
  return geo;
}

function prepareWater(mesh) {
  const geo = mesh.geometry;
  const uv = geo.attributes.uv, band = new Float32Array(4*uv.count);
  for (let k=0;k<uv.count;k++) band[k*4] = turnAt(uv.getX(k),uv.getY(k));
  geo.setAttribute('band',new THREE.BufferAttribute(band,4));
  return geo;
}

export async function developSpiral(detail, signal) {
  const [sections, response] = await Promise.all([cutSkin(detail.parts,signal),fetch(path,{signal})]);
  if (!sections || signal.aborted) return;
  if (!response.ok) throw new Error('Calabre '+response.status);
  const data = await response.arrayBuffer();
  if (signal.aborted) return;
  return assemble(detail,sections,stripRig(new Int16Array(data)));
}

function assemble({ model, parts }, { cut, inside, wall, sections, core, floss, veins }, rig) {
  const { rind, waterMeshes, lenses, crown, scar, add, skin, common, impulses } = parts;
  const group = new THREE.Group(), carrier = new THREE.Group();
  group.name = 'Clémentine · spirale';
  carrier.name = 'Écorce continue';
  group.add(carrier);
  carrier.matrixAutoUpdate = false;
  const charts = new THREE.DataTexture(rig.table, columns, 3, THREE.RGBAFormat, THREE.FloatType);
  const transport = { charts:{ value:charts }, buckle:{ value:rig.buckle }, carrierMatrix:{ value:rig.carrier } };
  const depth = stripDepth(transport);
  const beads = rind.material.uniforms.beads.value.map(v => v.clone());
  const mounts = drops.map(d => turnAt(d.u,d.v));
  function mounted(mesh) {
    mesh.frustumCulled = false;
    mesh.material.vertexShader = stripVertex + vertex;
    mesh.customDepthMaterial = depth;
    return mesh;
  }
  // Compile on private meshes. The actual seven visible objects keep
  // their identities, original texture uniforms and wet footprints.
  const originals = [rind,...waterMeshes].map((source,i) => {
    const material = source.material;
    const geo = i ? prepareWater(source) : geometry(cut);
    const sample = mounted(add(carrier,source.name,geo,material.fragmentShader,{
      ...material.uniforms, ...transport, ...(i ? {} : { beads:{ value:beads } }),
    }, { ...material.defines, RIBBON:1 }, !i));
    return { source, sample, material, geo:source.geometry, cast:source.castShadow };
  });
  const inner = geometry({ ...cut, position:inside });
  const lining = mounted(add(carrier,'Albédo',inner,pith,transport,{ RIBBON:1 }));
  lining.material.side = THREE.BackSide;
  mounted(add(carrier,'Lèvre déchirée',geometry(wall),pith,transport,{ RIBBON:1, WALL:1 }));
  mounted(add(carrier,'Barbes de l’albédo',geometry(floss),fibrous,transport,{ RIBBON:1 },false));
  const column=add(group,'Columelle',geometry(core),fibrous);
  const opened = { value:0 };
  const fruit = sections.map((data,i) => {
    const wedge = wedges[i];
    const mesh = add(group,wedge.id,geometry(data),flesh,{
      variation: { value:wedge.seed }, opened,
      heading:{ value:new THREE.Vector2(Math.cos(wedge.angle),-Math.sin(wedge.angle)) },
    },{VESICLES:1});
    mesh.matrixAutoUpdate = false;
    const lace = add(mesh,'Faisceaux '+(i+1),geometry(veins[i]),fibrous,{}, {},false);
    lace.morphTargetInfluences = mesh.morphTargetInfluences;
    return mesh;
  });
  const mist=spray(group,add,skin,rig);
  const bonds=bridges({ skin,cut,inside,wall,sections,core },rig);
  const ties=add(group,'Filaments en tension',geometry(bonds.geometry),fibrous,{}, {},false);
  ties.frustumCulled=false;
  for (const attr of ['position','normal']) ties.geometry.attributes[attr].setUsage(THREE.DynamicDrawUsage);
  let bound = false;
  function bind(value) {
    if (bound === value) return;
    bound = value;
    if (value) model.add(group);
    else group.removeFromParent();
    for (const { source, sample, geo, material, cast } of originals) {
      if (value) {
        sample.removeFromParent();
        carrier.add(source);
      } else {
        model.add(source);
        carrier.add(sample);
      }
      source.geometry = value ? sample.geometry : geo;
      source.material = value ? sample.material : material;
      source.frustumCulled = !value;
      source.castShadow = value ? sample.castShadow : cast;
      source.customDepthMaterial = value ? depth : undefined;
    }
  }

  const centre = new THREE.Vector3();
  function setPose(fraction) {
    const progress = THREE.MathUtils.clamp(fraction,0,1), time = progress*duration;
    group.userData.progress = progress;
    bind(progress>0);
    rig.setTime(time);
    charts.needsUpdate = true;
    carrier.matrix.copy(rig.carrier);
    rig.matrixAt(1,crown.matrix).premultiply(carrier.matrix);
    rig.matrixAt(4.4,scar.matrix).premultiply(carrier.matrix);
    crown.matrixWorldNeedsUpdate = scar.matrixWorldNeedsUpdate = carrier.matrixWorldNeedsUpdate = true;
    common.release.value = smooth(time,.31,1.66);
    column.morphTargetInfluences[0] = coreRelease(0,time);
    column.morphTargetInfluences[1] = coreRelease(1,time);
    bonds.update(time);
    mist(time);
    ties.geometry.attributes.position.needsUpdate = ties.geometry.attributes.normal.needsUpdate = true;
    for (let i=0;i<beads.length;i++) {
      rig.deform(centre.copy(lenses[i].center),mounts[i]).applyMatrix4(carrier.matrix).multiplyScalar(1000);
      beads[i].set(centre.x,centre.y,centre.z,drops[i].a);
    }
    for (let i=0;i<3;i++) {
      const kick = (start, strength) => {
        const dt = Math.max(0,time-start-.017*i);
        return strength*Math.exp(-3.6*dt)*Math.sin(dt*(13.7-i*1.34));
      };
      impulses[i] = (kick(.35,.028)+kick(.94,-.038)+kick(1.72,.023)+kick(2.6,-.017)+
        kick(6.56,.029)+kick(7.27,-.048)+kick(7.84,.037)+kick(8.84,-.019))*(1-smooth(time,10,12.21));
    }
    opened.value = smooth(time,opening,opening+1.78);
    fruit.forEach((mesh,i) => {
      openWedge(wedges[i],time,mesh.matrix);
      mesh.morphTargetInfluences[0] = relax(i,0,time);
      mesh.morphTargetInfluences[1] = relax(i,1,time);
      mesh.matrixWorldNeedsUpdate = true;
    });
  }
  return {
    group, rig, fruit, setPose, links:bonds.links,
    edge: () => freeEdge(skin,rig),
    dispose() {
      if (bound) setPose(0);
      group.traverse(node => {
        if (!node.isMesh) return;
        if (!waterMeshes.some(w => w.geometry===node.geometry)) node.geometry.dispose();
        node.material.dispose();
      });
      for (const mesh of waterMeshes) mesh.geometry.deleteAttribute('band');
      charts.dispose();
      depth.dispose();
    },
  };
}
