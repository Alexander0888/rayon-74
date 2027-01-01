import { cylinder, plane } from '../../../model.js';
import { bevel, disc, line, power, shadow, soft } from './tools.js';

// Local, static displays. No product database, live prices or operator ID.
function keyboard(c,w,h) {
  c.fillStyle='#c6d7dc';c.fillRect(0,0,w,h);
  function text(t,x,y,size,fill='#233f51',bold=false) {
    c.fillStyle=fill;c.font=(bold?'bold ':'')+size+'px Arial';c.fillText(t,x,y);
  }
  c.fillStyle='#ecf7f8';c.fillRect(0,0,w,129);
  for(const [x,name,value,unit] of [[16,'Tare','0.000','kg'],[267,'Poids net','0.000','kg'],
    [517,'Prix au kg','0.00','CHF/kg'],[786,'Total','0.00','CHF']]){
    text(name,x,26,17);
    text(value,x+14,84,48,'#223c4e',true);
    text(unit,x+152,84,18);
    c.fillStyle='#a4c6cb';c.fillRect(x-8,8,2,101);
  }
  text('METTLER TOLEDO',15,154,19,'#154773',true);
  text('Vente au détail',297,154,19);
  c.fillStyle='#f8fbf8';c.fillRect(10,174,241,299);
  for(let i=0;i<9;i++){
    c.fillStyle=i%2?'#f4f6f6':'#e4eeef';c.fillRect(10,175+i*32,240,32);
  }
  text('Article',22,196,17);
  const keys=['Salades','Fruits coupés','Légumes','Sandwichs','Soupes','Jus frais','Rôtisserie','Menus',
    'Garnitures','Pâtes','Volaille','Desserts','Herbes','Pains','Boissons','Promotions'];
  for(let i=0;i<keys.length;i++){
    const x=266+i%4*146,y=173+Math.floor(i/4)*75;
    c.fillStyle=i%3===0?'#91ddd2':'#abe9dc';c.fillRect(x,y,142,71);
    text(keys[i],x+10,y+40,18,'#1f5959',i%4===0);
  }
  for(const [i,t] of ['Tare','Zéro','Étiquette','Imprimer','Menu'].entries()){
    c.fillStyle=['#219cbb','#1995aa','#c15097','#4fa4bb','#d7d65b'][i];
    c.fillRect(855,172+i*75,158,71);
    text(t,875,214+i*75,20,'#143748',true);
  }
  for(let i=0;i<5;i++){
    c.fillStyle=i<2?'#ec998d':'#eef4f0';c.fillRect(10+i*168,479,162,61);
    text(['Annuler','Effacer','Recherche','Favoris','Articles'][i],22+i*168,515,18);
  }
}

export function scaleDisplays(m) {
  const screen=m.make('ecran',1024,552,keyboard,{emissiveIntensity:.56});
  const back=m.make('client',768,277,(c,w,h)=>{
    c.fillStyle='#18232c';c.fillRect(0,0,w,h);
    c.fillStyle='#dfecea';c.font='bold 39px Arial';c.fillText('MANOR FOOD',28,63);
    c.font='28px Arial';c.fillText('Bienvenue au rayon Take Away',29,120);
    c.fillStyle='#9bc7be';c.font='bold 64px Arial';c.fillText('0.000 kg',28,229);c.fillText('0.00 CHF',464,229);
  },{emissiveIntensity:.53});
  const badge=m.make('marque',640,52,(c,w,h)=>{
    c.fillStyle='#242529';c.fillRect(0,0,w,h);
    c.fillStyle='#e6e6e7';c.fillRect(10,2,5,48);
    c.font='bold 41px Arial';c.fillText('METTLER TOLEDO',38,41);
  },{emissiveIntensity:.15});
  return {screen,back,badge};
}

export function weighingStation(root,m,art) {
  const base=root.part(root.partId+'-plateforme');
  shadow(base,m,-.01,0,.07,.446,.393);
  for(const x of [-.14,.14])for(const z of [-.069,.194]){
    base.put(cylinder,m.dark,[x,.008,z],[.016,.016,.016]);
  }
  base.put(bevel,m.dark,[-.007,.033,.061],[.364,.038,.315]);
  base.put(bevel,m.inox,[-.007,.064,.061],[.374,.026,.323]);
  base.put(bevel,m.trim,[-.007,.076,.061],[.371,.005,.322]);
  disc(base,m.polymer,0,.041,.22,.003,.004,0x00bf90);
  const pole=root.part(root.partId+'-colonne');
  shadow(pole,m,.086,0,-.171,.161,.151);
  pole.put(cylinder,m.dark,[.086,.01,-.173],[.054,.02,.054]);
  pole.put(cylinder,m.enamel,[.086,.236,-.173],[.022,.455,.022]);
  pole.put(cylinder,m.dark,[.086,.036,-.173],[.03,.046,.03]);
  pole.put(bevel,m.dark,[.03,.374,-.179],[.176,.083,.075]);
  pole.box(m.dark,[.131,.214,-.172],[.081,.051,.056]);
  const face=root.part(root.partId+'-ecran').child([-.005,.42,-.124],[-.123,0,0]);
  face.put(bevel,m.enamel,[0,0,0],[.411,.242,.031]);
  face.put(plane,art.screen,[0,-.004,.0157],[.382,.205,1]);
  face.put(plane,art.badge,[-.108,.108,.0159],[.103,.0084,1]);
  const rear=root.part(root.partId+'-dos').child([.011,.427,-.222],[.063,Math.PI,0]);
  rear.put(bevel,m.dark,[0,0,0],[.348,.172,.03]);
  rear.put(plane,art.back,[0,0,.0157],[.32,.123,1]);
  for(const sign of [-1,1]){
    rear.put(bevel,m.enamel,[sign*.137,0,-.017],[.024,.129,.017]);
    for(let j=0;j<7;j++)rear.box(m.etched,[sign*.137,j*.011-.033,-.026],[.015,.003,.002]);
  }
  const printer=root.part(root.partId+'-imprimante').child([.164,.18,-.162]);
  printer.put(soft,m.dark,[0,-.037,0],[.084,.135,.148]);
  printer.put(bevel,m.enamel,[0,.027,.009],[.087,.128,.124]);
  printer.box(m.etched,[0,.038,.073],[.069,.005,.003]);
  printer.box(m.dark,[0,.012,.073],[.074,.018,.003]);
  printer.put(bevel,m.cream,[.001,.005,.082],[.06,.003,.028],[.23,0,0]);
  printer.put(cylinder,m.cream,[0,.084,.006],[.027,.063,.027],[0,0,Math.PI/2]);
  disc(printer,m.polymer,-.025,.068,.075,.004,.003,0x51dcad);
  const cable=root.part(root.partId+'-cable');
  line(cable,m.dark,.0055,[[.105,.176,-.17],[.149,.12,-.213],[.179,.028,-.202],
    [.135,.007,-.114],[.053,.009,-.111],[.021,.008,-.167],[.082,.009,-.238],
    [.172,.014,-.217],[.155,.012,-.148],[.054,.018,-.146],[.055,.058,-.092]],47);
  power(cable,m,-.159,.058,-.309,true);
  line(cable,m.dark,.0045,[[.027,.034,-.092],[-.021,.021,-.134],[-.064,.007,-.196],[-.132,.022,-.172],
    [-.161,.041,-.202],[-.159,.058,-.218]],29);
}
