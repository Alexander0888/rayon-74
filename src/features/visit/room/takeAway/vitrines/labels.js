// One native-resolution print sheet for all the glass counters. The little
// rules and registration marks stand for fine print, never for invented prices.
const sheet = [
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
  ['t-salmon','#fcfbef','#272323',['4 verrines Duo de saumons','8.95'],'price'],
  ['t-shells','#19191c','#fcf8ed',['Escargots','de Bourgogne','10⁹⁵'],'board'],
  ['t-beef','#1c1a1c','#fcf8ed',['Bœuf','piquant','4⁵⁵'],'board'],
  ['t-noodles','#181919','#fcf8ed',['Nouilles','sautées','2⁸⁵'],'board'],
  ['t-rice','#191819','#fcf8ed',['Riz','cantonais','3⁶⁵'],'board'],
];

const size=256, cols=8;
const indices=new Map(sheet.map(([key],i)=>[key,i]));

export function labelUV(key,u,v) {
  const i=indices.get(key);
  if (i == null) throw new Error('Unknown print: '+key);
  return [((i%cols)+.02+u*.96)/cols, 1-(Math.floor(i/cols)+.98-v*.96)/cols];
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
  if(style==='gold'){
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
    text(lines[0],105,74,'51px '+chalk,175);text(lines[1],128,124,'46px '+chalk,191);
    if(lines[2])text(lines[2],178,216,'bold 71px '+chalk,117);
  }else if(style==='price'){
    text(lines[0],106,75,'bold 31px Arial',181);text(lines[1],148,188,'bold 62px Arial',102);
    c.save();c.translate(238,35);c.rotate(Math.PI/2);hatch(0,0,166,30);c.restore();
    rect('#8f8684',17,216,176,2);
  }else{
    rect('#b7a886',9,13,238,4);
    lines.forEach((s,i)=>text(s,128,55+32*i,'bold 25px Georgia',225));
    for(let i=0;i<10;i++)rect('#908379',20,105+i*9,126-((i*17)%55),2.5);
    hatch(157,131,76,60);rect('#81786e',18,212,218,2);
  }
}

export function printMap(shared) {
  if (!shared.print) return null;
  if (sheet.length>cols*cols) throw new Error('Full counter print sheet');
  return shared.print(size*cols,size*cols,ctx=>{
    sheet.forEach((entry,i)=>{
      ctx.save();
      ctx.translate((i%cols)*size,Math.floor(i/cols)*size);
      ctx.beginPath();ctx.rect(0,0,size,size);ctx.clip();
      paint(ctx,entry);ctx.restore();
    });
  }).map;
}
