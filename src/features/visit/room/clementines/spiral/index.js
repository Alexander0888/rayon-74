import * as THREE from 'three';
import StripWorker from './cut.worker.js?worker&inline';
import path from './strip.bin?url';
import { drops } from '../macro/dew.js';
import { vertex } from '../macro/studio.js';
import { turnAt } from './chart.js';
import { stripRig, columns, duration, freeEdge } from './rig.js';
import { stripDepth, stripVertex } from './deform.js';
import { pith, flesh } from './materials.js';
import { fibrous } from './fibrous.js';
import { bridges } from './bonds.js';
import { response } from './inertia.js';
import { aperture } from './aperture.js';
import { spray } from './oil.js';
import { openWedge, relax, coreRelease } from './opening.js';
import { wedges } from './wedges.js';
import { measureGaps } from './separation.js';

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

function geometry({ position, normal, uv, band, flank, index, left, rightSide, slopeLeft, slopeRight }) {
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
    if (slopeLeft) geo.morphAttributes.normal = [slopeLeft,slopeRight].map(d => new THREE.BufferAttribute(d,3));
  }
  return geo;
}

function prepareWater(mesh) {
  const geo = mesh.geometry.clone();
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

function assemble(detail, { cut, inside, wall, sections, core, floss, veins, pulp }, rig) {
  const { model,parts } = detail;
  const { rind, waterMeshes, lenses, crown, scar, add, skin, common, impulses,stem,foliage,base } = parts;
  const lens = aperture();
  const bend = response(rig,foliage,base);
  const rest = new THREE.Matrix4(), zero = [0,0,0];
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
  // Both faces share GPU buffers for UVs, frames, normals and indices.
  const outer = originals[0].sample.geometry;
  const inner = new THREE.BufferGeometry().setIndex(outer.index);
  inner.setAttribute('position',new THREE.BufferAttribute(inside,3));
  for (const key of ['normal','uv','band']) inner.setAttribute(key,outer.attributes[key]);
  const lining = mounted(add(carrier,'Albédo',inner,pith,transport,{ RIBBON:1 }));
  lining.material.side = THREE.BackSide;
  mounted(add(carrier,'Lèvre déchirée',geometry(wall),pith,transport,{ RIBBON:1, WALL:1 }));
  mounted(add(carrier,'Barbes de l’albédo',geometry(floss),fibrous,transport,{ RIBBON:1 },false));
  const column=add(group,'Columelle',geometry(core),fibrous);
  const filling = new THREE.DataArrayTexture(pulp.data,pulp.width,pulp.height,pulp.depth);
  filling.generateMipmaps = true;
  filling.minFilter = THREE.LinearMipmapLinearFilter;
  filling.magFilter = THREE.LinearFilter;
  filling.needsUpdate = true;
  const gaps = wedges.map(() => new THREE.Vector3());
  const fruit = sections.map((data,i) => {
    const wedge = wedges[i];
    const mesh = add(group,wedge.id,geometry(data),flesh,{
      variation: { value:wedge.seed },
      leftGap:{ value:gaps[i] }, rightGap:{ value:gaps[(i+1)%gaps.length] },
      filling:{ value:filling }, page:{ value:i*2 },
    },{VESICLES:1});
    mesh.matrixAutoUpdate = false;
    const lace = add(mesh,'Faisceaux '+(i+1),geometry(veins[i]),fibrous,{}, { FASCICLE:1 },false);
    lace.morphTargetInfluences = mesh.morphTargetInfluences;
    return mesh;
  });
  const measure=measureGaps(fruit,gaps);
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
    bend(time,stem,impulses);
    detail.bend(rest,zero,1);
    fruit.forEach((mesh,i) => {
      openWedge(wedges[i],time,mesh.matrix);
      mesh.morphTargetInfluences[0] = relax(i,0,time);
      mesh.morphTargetInfluences[1] = relax(i,1,time);
      mesh.matrixWorldNeedsUpdate = true;
    });
    measure();
  }
  return {
    group, rig, fruit, setPose, links:bonds.links, lens,
    edge: () => freeEdge(skin,rig),
    dispose() {
      if (bound) setPose(0);
      group.traverse(node => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        node.material.dispose();
      });
      lens.dispose();
      filling.dispose();
      charts.dispose();
      depth.dispose();
    },
  };
}
