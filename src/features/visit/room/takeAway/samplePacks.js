import * as THREE from 'three';
import { Model, lathe, plane, rounded } from '../../model.js';
import { plastic, printed } from '../saladBowls/packMaterials.js';
import { bandArt, sealArt } from '../saladBowls/printing.js';
import { saladName } from '../../../../content/fr.js';
import { packageSize, samplePieces } from './saladSample.js';
import { largeSalad, labels as bowlLabels } from './salads/large.js';
import { servingMaterial } from './salads/surfaces.js';
import { avocadoTray } from './salads/avocado.js';
import { packTray, trayMould, trayPrint } from './salads/trays.js';
import { ticket } from './salads/tickets.js';
import { sampleFood } from './sampleFood.js';

const top = [-Math.PI/2, 0, 0];
const origin = [0, 0, 0];

// The shared PET shader reads the stamped rim relief from the second UV.
function pot(h) {
  const section = [
    [0,.0018,0],[.046,.0018,0],[.047,0,.2],[.049,0,.32],[.050,.002,.13],
    [.057,h-.012,0],[.0574,h-.009,.24],[.060,h-.008,.44],[.060,h-.007,.4],
    [.058,h-.006,.07],[.057,h-.002,.14],[.056,h-.0002,.36],[.054,h,.26],
    [.052,h-.0004,.1],[.051,h-.003,.22],[.046,h-.003,.04],[0,h-.003,.0],
  ];
  const g = lathe(section, 64);
  // Keep all ridges at every distance. Only the angular resolution
  // changes. Picking continues to use the original 64-sided shell.
  function indices(step) {
    const result = [], span = step * section.length;
    for (let i=0; i<64; i+=step) for (let j=0; j<section.length-1; j++) {
      const a=i*section.length+j, b=a+span;
      result.push(a,b,a+1, b,b+1,a+1);
    }
    return new Uint16Array(result);
  }
  g.userData.medium = indices(2);
  g.userData.distant = indices(2);
  const uv = g.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setY(i, section[i%section.length][2]);
  return g;
}

function curvedTicket(h) {
  const height = h > .1 ? .087 : .050;
  const geometry = new THREE.PlaneGeometry(.055,height,24,1);
  const p = geometry.attributes.position;
  for (let i=0; i<p.count; i++) {
    const y = p.getY(i) + h - .014 - height/2;
    const r = .0504 + .007 * (y-.002) / (h-.014);
    const angle = p.getX(i)/.054;
    p.setXYZ(i,r*Math.sin(angle),y,r*Math.cos(angle));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function smallTape() {
  const g = new THREE.PlaneGeometry(.112,.014,64,1), p = g.attributes.position;
  for (let i=0; i<p.count; i++) {
    const t = THREE.MathUtils.smoothstep(Math.abs(p.getX(i)), .049, .052);
    const seat = THREE.MathUtils.smoothstep(Math.abs(p.getX(i)), .044, .046);
    p.setZ(i,.0682 - seat*.0002 + t*.003);
  }
  return g.rotateX(-Math.PI/2);
}

function cartonLid(width,depth,height) {
  // Stepped sides, closed top and clear snap rim. Keep the centre smooth.
  const g = new THREE.BufferGeometry(), positions = [], uv = [], indices = [];
  const levels = [[.001,.012,.26],[0,.014,.5],[0,.016,.32],[.002,.018,.06],
    [.003,height-.004,.02],[.005,height-.001,.18],[.008,height,.09],[.011,height-.0004,0]];
  for (const [inset,y,relief] of levels) {
    const x = width/2-inset, z = depth/2-inset, a = positions.length/3;
    positions.push(-x,y,z,x,y,z,x,y,-z,-x,y,-z);
    for(let k=0; k<4; k++) {
      uv.push(0, relief);
      const i = a+k, j = a+(k+1)%4;
      if (a) indices.push(i-4,j-4,i, i,j-4,j);
    }
  }
  const a = positions.length/3-4;
  indices.push(a,a+1,a+2,a,a+2,a+3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  // Split the four corners to keep the reflections straight.
  const faces = g.toNonIndexed();
  faces.computeVertexNormals();
  return faces;
}

function paper(piece) {
  return printed(512,420,(c,w,h) => {
    c.fillStyle = '#fffdf5';
    c.fillRect(0,0,w,h);
    c.fillStyle = '#2b2522';
    c.font = 'bold 30px monospace';
    c.fillText(saladName(piece).toUpperCase(),25,85,w-50);
    c.fillRect(25,131,w-50,2);
    c.font = '26px Georgia, serif';
    c.fillText('Manor Food',25,187);
    c.font = '23px monospace';
    c.fillText('Sion',25,228);
    for (let i=25; i<w-25; i+=12) c.fillRect(i,268,5,1.6);
    c.font = 'bold 22px monospace';
    c.fillText('TAKE AWAY',25,357);
  });
}

// Provisional packaging only. The two approved recipes keep their original
// stock templates. The three other kraft bowls use that same kit unchanged.
export function createSamplePacks(shelf) {
  const owned = new Set(), cache = new Map(), labels = new Map(), shells = new Map();
  function keep(resource) {
    owned.add(resource);
    if (resource.map) owned.add(resource.map);
    return resource;
  }
  const ingredients = keep(servingMaterial());
  const art = trayPrint(keep);
  const pet = keep(plastic());
  const black = keep(new THREE.MeshStandardMaterial({ color: 0x191920, roughness:.41 }));
  const food = keep(new THREE.MeshStandardMaterial({
    vertexColors:true, side:THREE.DoubleSide, roughness:.77, toneMapped:false,
  }));
  food.userData.filling = true;
  food.customProgramCacheKey = () => 'salad-sample';
  food.onBeforeCompile = shader => {
    const varying = 'varying vec3 bits;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbits = position * 1000.;');
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 q = bits.xz + vec2(.54, .96)*bits.y;
      float detail = 1.-smoothstep(.22,1.4,length(fwidth(q)));
      vec3 seed = fract(floor(vec3(q.xy, q.x-q.y)*.85)*vec3(.7832,.3287,.1767));
      seed += dot(seed,seed.yzx+19.19);
      float fleck = fract((seed.x+seed.y)*seed.z);
      float textureMix = mix(.69,1.0,fleck) + (.15*detail)*(fleck-.5);
      outgoingLight = (.37 * diffuseColor.rgb + .49*totalDiffuse + .16*totalSpecular) * textureMix;
      #include <opaque_fragment>
    `);
  };
  const band = { side: 'right' };
  const ink = keep(printed(1024,128,(c,w,h) => bandArt(c,w,h,band)));
  const seal = keep(printed(512,512,(c,w,h) => sealArt(c,w,h,band)));
  const circle = keep(new THREE.CircleGeometry(.015,48)), tape = keep(smallTape());

  function shell(size) {
    if (!shells.has(size)) {
      const { width, depth, height } = size;
      shells.set(size, size.diameter
        ? { plastic: keep(pot(height)), label: keep(curvedTicket(height)) }
        : { plastic: keep(cartonLid(width,depth,height)) });
    }
    return shells.get(size);
  }

  function build(piece) {
    const { type, variant } = piece, size = packageSize(piece);
    if (bowlLabels[type]) {
      const batch = keep(largeSalad(piece,size));
      return shelf.empty({ band, label:bowlLabels[type], fill: group=>group.put(batch,ingredients,origin) });
    }
    if (type === 'avocado') {
      if (!shells.has(size)) shells.set(size,trayMould(size,keep));
      const shape=shells.get(size);
      if (!labels.has(type)) labels.set(type,keep(ticket(shape.label,{
        title:'AVOCAT AUX CREVETTES',
        lines:['Avocat aux crevettes et à la sauce','cocktail sur feuille de batavia.'],
        face:60,contents:['Avocat, crevettes, salade batavia,','sauce cocktail (mayonnaise et','ketchup), aneth.'],
      })));
      const pack=packTray(size,shape,art,{pet,ink,seal},labels.get(type));
      pack.part('food').put(keep(avocadoTray(piece,size)),ingredients,origin);
      return pack;
    }
    const contents = keep(sampleFood(type,variant,size));
    const fill = group => group.put(contents,food,origin);
    if (size.support === 'bowl') {
      if (type === 'maison') return shelf.empty({ fill });
      if (!labels.has(type)) labels.set(type,{ short:true, title:saladName(piece).toUpperCase() });
      return shelf.empty({ fill, band, label:labels.get(type) });
    }
    const model = new Model(), shape = shell(size);
    const key = type === 'square' ? type+variant : type;
    if (!labels.has(key)) labels.set(key,keep(paper(piece)));
    const label = labels.get(key);
    model.part('lid').put(shape.plastic, pet, origin);
    if (size.diameter) {
      model.part('label').put(shape.label,label,origin);
      if (!type.startsWith('carottes')) {
        model.part('band').put(tape,ink,origin);
        model.part('seal').put(circle,seal,[0,.0684,0],undefined,top);
      }
    } else {
      const { width:w, depth:d, height:h } = size;
      const base = model.part('tray');
      base.put(rounded,black,[0,.003,0],[w-.01,.006,d-.01]);
      for (const s of [-1,1]) {
        base.box(black,[0,.010,s*(d/2-.004)],[w-.004,.012,.004]);
        base.box(black,[s*(w/2-.004),.010,0],[.004,.012,d-.012]);
      }
      const ticket = model.part('label');
      ticket.put(plane,label,[0,h,d/2-.026],[.053,.043,1],top);
      ticket.put(plane,label,[0,(h+.004)/2,d/2-.0003],[.053,h-.004,1]);
      if (type === 'avocado') {
        const stamp = model.child([-.044,h-.0001,-.044],[0,-.80,0]);
        stamp.part('band').put(plane,ink,origin,[.082,.015,1],top);
        stamp.part('seal').put(circle,seal,[0,.0001,0],undefined,top);
      }
    }
    fill(model.part('food'));
    return model;
  }

  for (const { type } of samplePieces) {
    if (shelf.templates[type]) continue;
    shelf.templates[type] = { variant(piece) {
      const key = type + '/' + piece.variant;
      if (!cache.has(key)) cache.set(key,build(piece));
      return cache.get(key);
    } };
  }
  return () => {
    for (const resource of owned) resource.dispose();
    cache.clear();
    owned.clear();
  };
}
