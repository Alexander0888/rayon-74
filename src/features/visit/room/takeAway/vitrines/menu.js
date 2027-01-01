import { plane, printFace } from '../../../model.js';
import { caseProfile } from '../shelves.js';
import { ornaments } from './attachments.js';

// Single-line chalk strokes in a 20 x 36 cell. Drawing the characters
// keeps the narrow hand, raised centimes and ligatures in offline WebKit.
const strokes = {
  P:[23,'M4 34 Q4 22 6 2 M3 18 C6 -8 28 -1 20 12 Q16 19 6 20'],
  o:[17,'M13 14 C2 7 -2 35 7 34 C17 33 18 11 10 13 C7 15 11 22 18 18'],
  u:[18,'M3 13 C0 34 1 39 8 31 Q12 26 14 14 Q10 42 18 31'],
  l:[9,'M3 25 C11 11 10 -5 6 1 Q1 9 2 30 Q4 37 9 32'],
  e:[15,'M2 25 C17 24 15 11 9 13 Q2 14 2 27 C3 37 12 35 16 28'],
  t:[12,'M8 4 Q3 29 6 33 Q9 37 13 30 M0 15 Q8 14 17 13'],
  n:[18,'M3 13 L2 34 Q10 5 14 16 Q14 33 18 32'],
  i:[8,'M4 14 Q1 40 8 31 M5 6 l0 -3'],
  r:[15,'M2 15 L3 34 Q9 4 15 19'],
  C:[22,'M19 8 Q19 -3 10 3 C-3 12 -2 45 20 29'],
  s:[15,'M13 15 C9 9 -1 19 7 23 C23 29 5 38 1 32 Q3 25 17 23'],
  d:[19,'M15 17 Q8 7 3 21 C-3 39 9 39 15 19 L18 1 Q11 40 20 32'],
  p:[18,'M4 14 L3 44 M4 29 C9 10 16 8 16 21 C16 33 7 38 4 31'],
  S:[22,'M21 5 C14 -5 1 7 5 14 C9 19 24 18 17 28 C12 37 1 35 1 30 Q2 26 22 21'],
  a:[17,'M14 16 C7 4 -6 35 6 34 Q11 33 14 17 Q12 41 18 30'],
  à:[17,'M14 16 C7 4 -6 35 6 34 Q11 33 14 17 Q12 41 18 30 M5 3 L11 8'],
  k:[15,'M4 1 L2 34 M3 26 L14 13 M7 23 Q15 36 16 31'],
  D:[23,'M5 3 L4 33 M2 5 C27 -9 28 36 3 33'],
  m:[25,'M3 14 L2 33 Q10 1 11 22 L11 34 Q20 4 21 21 Q20 38 25 32'],
  c:[15,'M14 18 C12 5 0 19 3 29 Q6 39 16 28'],
  g:[19,'M15 17 C10 4 -5 35 7 34 Q11 31 15 14 Q19 47 7 46 Q1 46 1 41'],
  '-':[12,'M1 23 L11 22'], ' ':[15,''], '/':[15,'M1 34 L14 6'], ',':[7,'M5 31 L2 39'],
  0:[17,'M11 2 C1 -2 -4 33 7 33 C16 34 20 0 9 2'],
  1:[12,'M1 17 L10 2 L6 33'],
  2:[21,'M1 14 C8 -11 26 6 14 18 L3 33 L20 31'],
  3:[19,'M3 10 Q18 -6 17 5 Q15 14 8 17 C28 9 15 43 3 31 L1 27'],
  4:[19,'M12 2 L1 24 L18 23 M15 11 L13 33'],
  5:[20,'M20 2 L7 4 L3 18 C21 4 21 37 2 32'],
  6:[20,'M18 6 C11 -8 -5 24 5 32 C14 39 21 19 15 15 Q9 11 4 23'],
  9:[19,'M15 9 C14 -6 0 8 3 16 Q9 25 16 7 Q14 30 4 34'],
};

function chalk(ctx,text,x,y,h,w,weight=2.7) {
  const length=[...text].reduce((s,k)=>s+strokes[k][0],0);
  ctx.save();
  ctx.translate(x,y);
  ctx.transform(w/length,0,-h/650,h/36,0,0);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(const [i,k] of [...text].entries()){
    const [advance,path]=strokes[k];
    ctx.save();
    ctx.translate(0,.56*Math.sin(i*4.7));
    ctx.rotate(.044*Math.sin(i*3.75));
    const mark=new Path2D(path);
    ctx.strokeStyle='#fff9e7';ctx.lineWidth=weight;ctx.stroke(mark);
    ctx.translate(.8,.37);ctx.lineWidth=.86;ctx.strokeStyle='#d9cdb8';ctx.stroke(mark);
    ctx.restore();
    ctx.translate(advance,0);
  }
  ctx.restore();
}

const rows = [
  [['Poulet entier'],'12','90','pce'],
  [['Cuisse','de poulet'],'2','95','/ 100 g'],
  [['Steak de','poulet'],'3','60','/ 100 g'],
  [['Demi-poulet'],'6','95','pce'],
];

function frame(c,w,h,small) {
  c.fillStyle='#171615'; c.fillRect(0,0,w,h);
  c.strokeStyle='#f8edd5'; c.lineWidth=small?6:7;
  const q=small?17:44;
  c.strokeRect(q,q,w-q*2,h-q*2);
}

function menu(c,w,h) {
  frame(c,w,h,false);
  chalk(c,'Poulet',172,81,161,418,2.85);
  c.strokeStyle='#fff4dd';c.lineWidth=6;c.beginPath();
  c.moveTo(124,272);c.quadraticCurveTo(409,263,679,270);c.stroke();
  for (const [i,[words,integer,cents,unit]] of rows.entries()) {
    const y=350+i*209;
    if(words.length===1)chalk(c,words[0],76,y+13,111,403);
    else {
      chalk(c,words[0],76,y-26,96,words[0].length*36);
      chalk(c,words[1],182,y+48,93,words[1].length*32);
    }
    const width=integer.length===2?109:77;
    chalk(c,integer+',',646-width,y+9,116,width,3.35);
    chalk(c,cents,638,y+4,66,76,3.23);
    chalk(c,unit,unit==='pce'?707:660,y+89,54,unit==='pce'?75:119,2.9);
  }
}

function sausage(c,w,h) {
  frame(c,w,h,true);
  chalk(c,'Saucisse',86,54,108,412,3.7);
  chalk(c,'de porc',122,164,98,343,3.7);
  chalk(c,'à la moutarde',97,283,79,425,3.4);
  chalk(c,'Suisse',34,402,56,153,3.2);
}

export function menuSurfaces(shared) {
  if(!shared.print)return {menu:shared.frame,sausage:shared.frame};
  return {menu:shared.print(864,1232,menu,.28),sausage:shared.print(744,502,sausage,.34)};
}

export function pouletBoard(model,m) {
  const {x,depth}=ornaments['emporter-plats-cote'];
  const frame=model.part('emporter-carte-poulet').child([x,caseProfile.height,-depth]);
  frame.box(m.frame,[0,.003,0],[.225,.006,.126]);
  frame.box(m.brushed,[0,.009,.04],[.219,.006,.014]);
  const sign=frame.child([0,.006,.037],[-.061,0,0]);
  sign.box(m.frame,[0,.167,0],[.222,.334,.014]);
  sign.put(plane,m.menu,[0,.168,printFace(.014)],[.207,.309,1]);
  for(const side of [-1,1]){
    frame.rod(m.frame,[side*.086,.008,-.053],[side*.086,.188,.018],.004);
  }
}
