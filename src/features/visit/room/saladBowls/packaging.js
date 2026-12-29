import * as THREE from 'three';
import { Model } from '../../model.js';
import { bowlDimensions } from './dimensions.js';
import { kraftBowl, snapLid, emboss, ribbon, ticket } from './packGeometry.js';
import { kraft, plastic, printed } from './packMaterials.js';
import { bandArt, sealArt, baseArt, labelArt } from './printing.js';

class Bowl extends Model {
  finish(name, shadows = true) {
    const group = super.finish(name,shadows);
    for (const mesh of group.children) {
      mesh.renderOrder = mesh.material.userData.stockOrder ?? 0;
      if (mesh.material.userData.castShadow === false) mesh.castShadow = false;
    }
    return group;
  }
}

// Call on a dedicated stock root or a loose copy before disposing the kit.
// stockMeshes owns a private index buffer for its distance levels.
export function releaseBowls(root) {
  root.removeFromParent();
  root.traverse((mesh) => {
    if (!mesh.isInstancedMesh) return;
    if (mesh.geometry.userData.detailOffsets) mesh.geometry.dispose();
    mesh.dispose();
  });
  root.clear();
}

const origin = [0,0,0];

// Use one kit per display. The label and band objects are shared by identity.
// The caller owns the optional filling, added in nominal bowl coordinates.
export function createBowlKit(options) {
  const size = bowlDimensions(options);
  const geometries = new Set(), inks = new Map(), bands = new Map();
  const materials = new Set(), maps = new Set();
  let disposed = false;
  function part(name, geometry, material, position = origin, rotation = origin) {
    geometries.add(geometry);
    materials.add(material);
    if (material.map) maps.add(material.map);
    return { name, geometry, material, position, rotation };
  }
  const shell = plastic();
  const body = part('bowl',kraftBowl(),kraft());
  const lid = part('lid',snapLid(),shell);
  const petal = emboss();
  const mark = Array.from({ length:4 }, (_,i) => {
    const a = i*Math.PI/2;
    return part('lid',petal,shell,[.0119*(Math.sin(a)+Math.cos(a)),.05108,.0119*(Math.cos(a)-Math.sin(a))],[0,a,0]);
  });
  const base = part('stamp',new THREE.PlaneGeometry(.046,.0105),printed(512,120,baseArt,true),
    [0,.00748,-.016],[Math.PI/2,0,.85]);
  const tape = ribbon(), circle = new THREE.CircleGeometry(.01755,56);
  const tickets = [ticket(false),ticket(true)];
  for (const geometry of [tape,circle,...tickets]) geometries.add(geometry);

  function bandParts(band) {
    if (!bands.has(band)) {
      const sign = band.side === 'left' ? -1 : 1;
      const strip = printed(2048,166,(ctx,w,h) => bandArt(ctx,w,h,band));
      const badge = printed(512,512,(ctx,w,h) => sealArt(ctx,w,h,band));
      bands.set(band, [
        part('band',tape,strip,origin,[0,sign*Math.PI/2,0]),
        part('seal',circle,badge,[sign*.0594,.05158,0],[-Math.PI/2,0,0]),
      ]);
    }
    return bands.get(band);
  }

  function labelPart(label) {
    if (!inks.has(label)) {
      const shape = tickets[label.short ? 1 : 0];
      const ink = printed(768,Math.round(shape.userData.lengthMM*768/58),(ctx,w,h) => labelArt(ctx,w,h,label));
      inks.set(label,part('label',shape,ink));
    }
    return inks.get(label);
  }

  function create({ label, band, fill } = {}) {
    if (disposed) throw new Error('Bowl kit already disposed');
    const template = new Bowl();
    template.size = size;
    template.components = [body,base,lid,...mark];
    if (label) template.components.push(labelPart(label));
    if (band) template.components.push(...bandParts(band));
    const scaled = template.child(origin,origin,size.scale);
    for (const { name,geometry,material,position,rotation } of template.components) {
      scaled.part(name).put(geometry,material,position,undefined,rotation);
    }
    fill?.(scaled.part('food'));
    return template;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const resource of [...geometries,...materials,...maps]) resource.dispose();
    inks.clear();
    bands.clear();
  }
  return { size, create, dispose };
}
