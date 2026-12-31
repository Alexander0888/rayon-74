// One native-resolution print sheet for all the glass counters. The little
// rules and registration marks stand for fine print, never for invented prices.
const sheet = [
  ['t-crevettes','#191819','#fcf8ed',['Crevettes','sautées','4²⁵'],'board'],
  ['t-doux','#1c1a1c','#fcf8ed',['Poulet','aigre-doux','3⁹⁵'],'board'],
  ['t-citron','#18191a','#fcf8ed',['Poulet','Citronelle','3⁹⁵'],'board'],
  ['t-singapour','#191919','#fcf8ed',['Poulet','Singapour','4²⁵'],'board'],
  ['sleeve','#f2e4ca','#504035',[],'kraft'],
  ['spaghetti','#f1e6c9','#131937',['CAMPANIA','SPAGHETTI n.4'],'pasta'],
  ['salento','#a43926','#eed6af',['SALENTO','NEGROAMARO','ROSSO'],'pasta'],
  ['olio','#f7e9cb','#2b3021',['OLIO EXTRA','VERGINE'],'pasta'],
  ['gazpacho','#efe5cc','#c42116',['Alvalle','GAZPACHO'],'carton'],
  ['courgette','#1e1e1d','#b7c46d',['SOUPE','COURGETTE'],'carton'],
  ['pagnotto','#cbad83','#d26812',['ALPINO','il Pagnotto'],'bag'],
  ['pagnottoRose','#dbc49c','#cf5d7d',['PRIMAVERA','il Pagnotto'],'bag'],
  ['pagnottoThon','#c7b18b','#205a80',['THON','il Pagnotto'],'bag'],
  ['pagnottoRouge','#d4b38d','#b32b23',['PAIN','il Pagnotto'],'bag'],
  ['pagnottoVert','#274c30','#e99934',['SALMONE AVOCADO','il Pagnotto'],'bag'],
  ['panini','#ff9026','#ece3c5',['Breadinos'],'burger'],
  ['italienne','#fdf2cf','#ed8529',['Sodebo','SALADE','Manhattan'],'box'],
  ['cesar','#ffffdb','#9bc35c',['Sodebo','Garden','Caesar'],'box'],
  ['bleu','#185191','#e5923d',['Suédois','Poulet'],'box'],
  ['wrap','#eca83c','#f8ce4e',['Sodebo','Wrap'],'box'],
  ['trancheRose','#cfa167','#c84347',['Schinken'],'slice'],
  ['trancheVerte','#bb8f5a','#6f9831',['GRUYÈRE'],'slice'],
  ['trancheBleue','#cd9b62','#3761a6',['THON'],'slice'],
  ['trancheOrange','#e3bb8d','#ef8428',['SAUMON'],'slice'],
  ['rougeFrais','#bd2c34','#f5edd8',[],'red'],
  ['petit','#f7efd9','#a9ba68',[],'juice'],
  ['prune','#211825','#eee2cd',[],'juice'],
  ['rouge','#fff7e8','#b93745',['SUPER','FRUIT'],'juice'],
  ['pommeBoisson','#fffae9','#9abe4b',['SUPER','FRUIT'],'juice'],
  ['mangue','#fffaf3','#ffad22',['SUPER','FRUIT'],'juice'],
  ['orange','#fff3cb','#f48d23',['Orange'],'juice'],
  ['orangeVerte','#f2edca','#97ae37',['Orange'],'juice'],
  ['orangeCitron','#fff6bd','#e9b400',['Orange'],'juice'],
  ['soupe','#211c22','#e4a33d',['Soupe'],'juice'],
  ['rougeSoupe','#c92316','#fff5e8',['Soupe'],'seal'],
  ['strawberry','#fff9ea','#262727',['FRAISES'],'white'],
  ['kiwi','#fff9ea','#262727',['KIWI'],'white'],
  ['citrus','#fff9ea','#262727',['AGRUMES'],'white'],
  ['pineapple','#fff9ea','#262727',['ANANAS'],'white'],
  ['pomme','#fff9ea','#262727',['CRUMBLE','AUX POMMES'],'white'],
  ['sweet','#fff9ea','#262727',['DESSERT'],'white'],
  ['manor','#14141a','#fffdf0',['MANOR','FOOD'],'seal'],
  ['band','#bad05e','#fffffe',[],'strip'],
  ['t-crumble','#15151a','#fffde5',['Crumble','aux pommes'],'board'],
  ['t-local','#16171a','#fffeeb',['Pâté à la viande', '', '3⁴⁵'],'board'],
  ['chestnut','#19171b','#edc176',['4 mises en bouche','CHAUDES','Champignons','châtaignes'],'gold'],
  ['truffle','#1a181c','#edc176',['4 mises en bouche','CHAUDES','Chou-fleur','truffe noire'],'gold'],
  ['hot','#1c1611','#fbc760',['NOUVEAU','CHAUD'],'seal'],
  ['blini','#fff7e7','#a12267',['Blini','25 Blinis Apéro'],'festival'],
  ['shrimp','#faf4e8','#264449',['6 VERRINES','AVOCAT','& COCKTAIL DE CREVETTES'],'tile'],
  ['salmon','#faf6e8','#253f4e',['4 VERRINES','DUO DE','SAUMONS','& CONCOMBRE'],'tile'],
  ['scallop','#f7f1df','#2c3443',['4 VERRINES','SAINT-JACQUES','& TARTARE DE','POMMES ACIDULÉES'],'tile'],
  ['mini','#ffefcf','#263a64',['Mini Canapé','TICINELLA'],'oval'],
  ['canape','#f6dfb5','#382c53',['Canapé','TICINELLA'],'oval'],
  ['cheese','#f3e9d9','#553f29',['6 mini cheeseburgers','Bœuf & Cheddar'],'burger'],
  ['rossini','#f4eee2','#2e2332',['6 mini burgers','ROSSINI','Chutney figues'],'burger'],
  ['green','#143c31','#fffcdf',['SANS','HUILE DE','PALME'],'seal'],
  ['bio','#efe2ba','#286546',['Blinis','BIO','blé tendre','& sarrasin'],'bio'],
  ['escargot','#fff8df','#4c3724',['12 Escargots de Bourgogne','Très Gros au beurre persillé'],'white'],
  ['puffs','#f7f4e6','#664125',['16 PETITS FOURS','TRAITEUR'],'white'],
  ['bites','#221c47','#ffce87',['Apéritif'],'oval'],
  ['tree','#17181c','#fff4cb',['Étoiles','Gourmandes'],'seal'],
  ['pasta','#fff7dd','#3c291c',['Pasta'],'white'],
  ['ticket','#faf8f0','#2c2a27',[],'white'],
  ['t-cheese','#fcfbef','#272323',['6 MINI CHEESEBURGERS','14.95'],'price'],
  ['t-rossini','#fcfbef','#272323',['6 Mini Burgers Rossini','21.95'],'price'],
  ['t-blini','#fcfbef','#272323',['BLINIS BIO','3.70'],'price'],
  ['t-salmon','#fcfbef','#272323',['4 verrines Saint-Jacques','8.95'],'price'],
  ['t-shells','#19191c','#fcf8ed',['Escargots','de Bourgogne','10⁹⁵'],'board'],
  ['t-beef','#1c1a1c','#fcf8ed',['Bœuf','piquant','4⁵⁵'],'board'],
  ['t-noodles','#181919','#fcf8ed',['Nouilles','sautées','2⁸⁵'],'board'],
  ['t-rice','#191819','#fcf8ed',['Riz','cantonais','3⁰⁵'],'board'],
];

const size=256, cols=8, rows=Math.ceil(sheet.length/cols);
const indices=new Map(sheet.map(([key],i)=>[key,i]));

export function labelUV(key,u,v) {
  const i=indices.get(key);
  if (i == null) throw new Error('Unknown print: '+key);
  return [((i%cols)+.02+u*.96)/cols, 1-(Math.floor(i/cols)+.98-v*.96)/rows];
}

function paint(c,[key,paper,ink,lines,style]) {
  const rect=(color,x,y,w,h)=>{ c.fillStyle=color; c.fillRect(x,y,w,h); };
  const text=(s,x,y,font,max=222,color=ink)=>{
    c.font=font; c.textAlign='center'; c.fillStyle=color; c.fillText(s,x,y,max);
  };
  const dot=(color,x,y,r)=>{
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  };
  function hatch(x,y,w,h) {
    for (let i=0;i<29;i++) rect(ink,x+i*w/29,y,w*(i%5===3?.026:.014),h);
  }
  rect(paper,0,0,size,size);
  if(style==='strip') {
    for(const y of [17,228])rect('#fbf6da',0,y,256,9);
    text('MANOR FOOD',126,155,'bold 58px Arial',207,'#fffffc');
  }else if(style==='kraft'){
    for(let i=0;i<13;i++)rect('#897960',19,17+i*8,209-((i*23)%98),i===0?5:2);
    for(let i=0;i<6;i++)rect('#927e66',32,125+i*6,204-((i*67)%95),1.8);
    c.strokeStyle='#705b40'; c.lineWidth=2.2; c.beginPath();
    c.moveTo(0,192);c.bezierCurveTo(64,155,195,159,256,192);c.stroke();
    hatch(56,197,148,36);
  }else if(style==='pasta'){
    if(key==='spaghetti') {
      for(const y of [44,104]){
        dot('#19193d',128,y,24);dot('#c9a24d',128,y,18);
        dot('#181b43',128,y,15);
        for(let j=0;j<13;j++)dot('#b09154',128+Math.cos(6.28*j/13)*12,y+Math.sin(6.28*j/13)*12,1);
      }
    }
    lines.forEach((s,i)=>text(s,128,150+i*29,'bold 24px Georgia',223));
    for(let j=0;j<4;j++)rect(ink,34+j*7,221+j*4,189-j*13,1);
  }else if(style==='carton'){
    const dark=key==='courgette';
    rect(ink,0,3,256,9);
    const accent=dark?'#e8dbb5':'#c33619';
    if(!dark){dot('#242b14',128,39,82);rect('#202416',0,13,256,48);rect(paper,0,58,256,111);}
    text(lines[0],128,49,'bold italic 39px Georgia',208,dark?ink:'#fffcde');
    text(lines[1],128,83,'bold 22px Arial',217,accent);
    if(dark) {
      dot('#d8c697',122,175,88);dot('#eadebc',122,175,79);dot('#bab875',122,175,72);
      for(let i=0;i<24;i++)dot('#62763a',122+Math.cos(7*i)*i*2.4,174+Math.sin(7*i)*i*2.4,3);
      text('GREEN',122,128,'bold 28px Arial',147,'#fef9dc');
    } else {
      for(const [x,y,r] of [[45,161,36],[122,193,49],[221,143,39]]){
        dot('#961f10',x,y,r);dot('#d6301a',x+2,y-6,r*.88);dot('#fb5822',x+8,y-13,r*.61);
        for(let j=0;j<5;j++){
          c.save();c.translate(x,y-r*.46);c.rotate(1.256*j);
          rect('#536027',0,0,24,5);c.restore();
        }
      }
      dot('#83230c',68,286,87);dot('#d93414',68,286,81);
    }
  }else if(style==='bag'){
    const green=key==='pagnottoVert';
    c.strokeStyle=green?'#53904b':'#936b49'; c.lineWidth=1.6;
    for(let i=0;i<75;i++){
      c.save();c.translate((53*i)%271,(67*i)%268);c.rotate(i*.61);
      c.beginPath();c.ellipse(0,0,12,6,0,0,Math.PI*2);c.stroke();
      c.beginPath();c.moveTo(-8,0);c.lineTo(14,2);c.stroke();c.restore();
    }
    rect(ink,53,5,150,76);
    text(lines[0],128,51,'bold 23px Arial',133,'#fff3da');
    c.strokeStyle=green?'#274c30':'#ecdcb9'; c.lineWidth=8;
    c.font='italic bold 54px Georgia';c.textAlign='center';c.strokeText(lines[1],128,177,226);
    text(lines[1],128,177,'bold italic 54px Georgia',226,green?'#ffefd2':'#543319');
    rect(green?'#f8e9c1':'#714b33',55,208,146,3);
  }else if(style==='box'){
    const blue=key==='bleu';
    rect(blue?'#15508b':'#232617',0,8,256,74);
    text(lines[0],126,65,'bold italic 57px Georgia',211,'#fffdf6');
    rect(ink,0,145,256,91);
    text(lines[1],128,137,'bold 46px Arial',203,blue?'#fffbef':'#232012');
    if(lines[2])text(lines[2],128,207,'bold 41px Arial',226,'#ffffff');
  }else if(style==='slice') {
    rect(ink,0,57,256,137);
    text(lines[0],128,145,'bold 45px Arial',213,'#fffdf6');
    hatch(40,209,161,25);
  }else if(style==='red') {
    rect(ink,104,97,142,131);
    for(let i=0;i<11;i++)rect('#796a5c',119,117+i*8,90-((13*i)%40),3);
    for(let i=0;i<4;i++)dot(ink,32+i*17,126+Math.sin(i*2.1)*27,8-i);
    rect(ink,15,200,53,4);
  }else if(style==='juice'){
    // Ink follows the bottle wall. Hand-drawn leaf and fruit sections
    // remain readable at thumbnail size as a change in hue on the shelf.
    const dark=key==='prune'||key==='soupe';
    rect(ink,0,6,256,11);
    rect(ink,0,234,256,12);
    if(!dark){
      for(const [x,y] of [[38,54],[224,172],[60,210]]){
        dot(ink,x,y,34);dot('#ffefc1',x,y,31);dot(ink,x,y,28);
        for(let j=0;j<8;j++){
          c.save(); c.translate(x,y); c.rotate(j*Math.PI/4);
          rect('#fff4c5',0,-1.5,29,3); c.restore();
        }
        c.fillStyle='#67813c';c.beginPath();c.ellipse(x+21,y-27,19,6,-.61,0,Math.PI*2);c.fill();
      }
    }
    if(key==='orange'||key==='orangeVerte'||key==='orangeCitron') {
      const fill=key==='orange'?'#e07a2e':key==='orangeVerte'?'#8d9e39':'#eda828';
      rect(fill,34,32,183,179);rect('#fff3cd',43,45,164,4);
      text('JUS',124,117,'bold 47px Arial',144,'#fff5d8');
      text('Orange',124,154,'bold 27px Georgia',157,'#fff5d1');
      rect('#ffefc9',60,182,121,3);
    } else if(key==='petit'||key==='prune') {
      dot('#141310',121,127,47);
      text('MANOR',121,127,'bold 17px Arial',75,'#fffdfa');
      text('FOOD',121,145,'bold 17px Arial',75,'#fffdfa');
    } else {
      lines.forEach((s,i)=>text(s,131,98+31*i,'500 29px Arial',111,dark?'#ffd25b':'#324239'));
    }
  }else if(style==='gold'){
    rect(ink,13,9,7,238);
    for(let i=0;i<23;i++)rect('#553923',12,14+10*i,i%3?4:10,2);
    lines.forEach((s,i)=>text(s,136,37+39*i,i===1?'bold 39px Georgia':'bold 23px Arial',213));
    rect('#c88338',117,170,41,5); rect('#e9bb7c',122,175,31,12);
    rect('#a6774a',126,187,23,24); rect(ink,112,221,53,2);
  }else if(style==='seal'){
    c.clearRect(0,0,256,256);
    dot(ink,128,128,121); dot(paper,128,128,113);
    dot(ink,128,29,5); dot(ink,128,225,5);
    lines.forEach((s,i)=>text(s,128,147+(i-(lines.length-1)/2)*47,'bold 43px Arial',195));
  }else if(style==='tile'){
    for (let i=0;i<14;i++) for(const y of [0,221]){
      c.save();c.translate(i*19+5,y+16);c.rotate(Math.PI/4);
      rect(['#397978','#ccc19f','#ad714a','#82aba3'][i%4],-8,-8,16,16);
      rect(paper,-4,-4,8,8);c.restore();
    }
    lines.forEach((s,i)=>text(s,128,71+43*i,'bold 25px Arial',219));
    rect('#ae906a',33,86,190,1.7);
  }else if(style==='burger'){
    rect('#211d1c',5,5,63,246);
    dot(key==='cheese'?'#c7802f':'#ac3e24',37,84,27);
    rect('#59311e',10,85,54,18); rect('#efbd4b',11,81,52,6);
    hatch(196,207,41,28);
    lines.forEach((s,i)=>text(s,162,80+50*i,i?'italic 29px Georgia':'bold 30px Arial',169));
    rect('#b49371',90,31,143,1.8);
  }else if(style==='festival'||style==='bio'||style==='oval'){
    const accent=style==='festival'?'#b31c60':style==='bio'?'#26653d':'#1e2e59';
    for(let i=0;i<15;i++){
      rect(i%2?accent:'#e0b34b',i*18,6,11,6);
      rect(i%2?accent:'#e0b34b',i*18,244,11,6);
    }
    if(style==='festival'){
      for(let i=0;i<20;i++)dot(i%2?'#bc407f':'#45266c',128+85*Math.cos(i*.314),98+82*Math.sin(i*.314),8);
      dot('#172357',128,98,66);
      text(lines[0],128,115,'bold italic 49px Georgia',110,'#fff8d8');
      rect(accent,0,182,256,52);text(lines[1],128,218,'bold 30px Georgia',237,'#ffffff');
    }else if(style==='bio'){
      for(const x of [11,238])rect(accent,x,0,5,256);
      lines.forEach((s,i)=>text(s,128,57+i*40,i<2?'bold 41px Arial':'23px Georgia',186));
      rect('#72a645',103,195,50,37);
      for(let i=0;i<9;i++)dot('#ffffe4',113+i*3,221-i*2,2.8);
    }else{
      text(lines[0],126,80,'italic 44px Georgia',213);
      rect(accent,15,116,226,75);
      text(lines[1]||lines[0],128,168,'bold 35px Georgia',208,'#ffedce');
    }
  }else if(style==='board'){
    c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(10,10,236,236);
    const chalk='"Chalkboard SE", "Comic Sans MS", cursive';
    if (key==='t-crumble'||key==='t-local') {
      rect('#b5bf5b',10,10,236,53);
      text(key==='t-crumble'?'Frais & fait maison':'Local',128,48,'bold 29px Georgia',222,'#211f18');
      text(lines[0],127,144,'56px '+chalk,219);
      if(lines[1])text(lines[1],128,201,'39px '+chalk,193);
    } else {
      text(lines[0],105,74,'51px '+chalk,175);text(lines[1],128,124,'46px '+chalk,191);
    }
    if(lines[2]) {
      text(lines[2],178,216,'bold 71px '+chalk,117);
      text(key==='t-local'?'pce':key==='t-shells'?'12 pce':'100 g',53,221,'26px '+chalk,73);
    }
  }else if(style==='price'){
    text(lines[0],106,75,'bold 31px Arial',181);text(lines[1],148,188,'bold 62px Arial',102);
    c.save();c.translate(238,35);c.rotate(Math.PI/2);hatch(0,0,166,30);c.restore();
    rect('#8f8684',17,216,176,2);
  }else{
    rect('#b7a886',9,13,238,4);
    if(!lines.length){
      for(let i=0;i<6;i++)rect('#847766',16,29+11*i,209-((13*i)%32),i===0?5:2.4);
    }
    lines.forEach((s,i)=>text(s,128,55+32*i,'bold 25px Georgia',225));
    for(let i=0;i<10;i++)rect('#908379',20,105+i*9,126-((i*17)%55),2.5);
    hatch(157,131,76,60);rect('#81786e',18,212,218,2);
  }
}

export function printMap(shared) {
  if (!shared.print) return null;
  return shared.print(size*cols,size*rows,ctx=>{
    sheet.forEach((entry,i)=>{
      ctx.save();
      ctx.translate((i%cols)*size,Math.floor(i/cols)*size);
      ctx.beginPath();ctx.rect(0,0,size,size);ctx.clip();
      paint(ctx,entry);ctx.restore();
    });
  }).map;
}
