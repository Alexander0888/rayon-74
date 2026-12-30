import { Matrix4 } from 'three';
import { printed, plastic } from '../saladBowls/packMaterials.js';
import { bandArt, sealArt } from '../saladBowls/printing.js';
import { packageSize, samplePieces } from './saladSample.js';
import { fillingFor } from './sampleFood.js';
import { labels as bowlLabels } from './salads/large.js';
import { servingMaterial } from './salads/surfaces.js';
import { ricePaper, rollTicket } from './salads/rolls.js';
import { packTray, trayMould, trayPrint, trayWindow } from './salads/trays.js';
import { ticket } from './salads/tickets.js';
import { clearPotMaterial, packPot, potMould, potTicket } from './salads/pots.js';

const origin = [0,0,0];
const avocado = {
  title:'AVOCAT AUX CREVETTES',
  lines:['Avocat aux crevettes et à la sauce','cocktail sur feuille de batavia.'],
  face:60,contents:['Avocat, crevettes, salade batavia,','sauce cocktail (mayonnaise et','ketchup), aneth.'],
};

// One resource set for this case. The approved shelf owns the common kraft
// shells and both accepted fillings. Only the other recipes are registered.
export function createSamplePacks(shelf) {
  const owned = new Set(), cache = new Map(), labels = new Map(), shells = new Map();
  function keep(resource) {
    owned.add(resource);
    if (resource.map) owned.add(resource.map);
    return resource;
  }
  const band = { side:'right' };
  const inks = {
    ink:keep(printed(1024,128,(c,w,h)=>bandArt(c,w,h,band))),
    seal:keep(printed(512,512,(c,w,h)=>sealArt(c,w,h,band))),
  };
  const art = trayPrint(keep);
  const pots = { ...inks, pet:keep(plastic()), shell:keep(clearPotMaterial()) };
  const trays = { ...inks, pet:keep(trayWindow()) };
  const ingredients = keep(servingMaterial()), paper=keep(ricePaper());

  function build(piece) {
    const { type }=piece, size=packageSize(piece);
    const {food,wrap}=fillingFor(piece,size);
    keep(food);
    const fill = group => group.put(food,ingredients,origin);
    if(size.support==='bowl'){
      if(type==='maison')return shelf.empty({fill});
      const pack=shelf.empty({band,label:bowlLabels[type],fill});
      if(type==='fermiere'){
        // Keep all four tomato cuts visible. Turn just the closed lid
        // and its seal as a unit so the strip still fits between the rails.
        const turn=new Matrix4().makeRotationY(piece.variant?-.72:.71);
        for(const {parts,entries} of pack.batches.values()){
          entries.forEach(([matrix],i)=>{
            if(['lid','seal','band'].includes(parts[i]))matrix.premultiply(turn);
          });
        }
      }
      return pack;
    }
    if(!shells.has(size))shells.set(size,(size.diameter?potMould:trayMould)(size,keep));
    const shape=shells.get(size);
    if(size.diameter){
      if(!labels.has(type))labels.set(type,keep(potTicket(shape,type)));
      const pack=packPot(size,shape,art,pots,labels.get(type),piece);
      fill(pack.part('food'));
      return pack;
    }
    if(!labels.has(type)){
      if(type==='avocado')labels.set(type,keep(ticket(shape.label,avocado)));
      if(type==='rolls')labels.set(type,keep(rollTicket(shape.label)));
    }
    const pack=packTray(size,shape,art,trays,labels.get(type));
    fill(pack.part('food'));
    if(wrap)pack.part('food').put(keep(wrap),paper,origin);
    return pack;
  }

  for(const {type} of samplePieces){
    if(shelf.templates[type])continue;
    shelf.templates[type]={variant(piece){
      const key=type+'/'+piece.variant;
      if(!cache.has(key))cache.set(key,build(piece));
      return cache.get(key);
    }};
  }
  return ()=>{
    for(const resource of owned)resource.dispose();
    owned.clear();
    cache.clear();
    labels.clear();
    shells.clear();
  };
}
