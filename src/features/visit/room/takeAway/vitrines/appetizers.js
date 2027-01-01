import { band, clearPack, cover, flecks, seal, tray } from './packing.js';
import { pet, skin } from './shapes.js';

function mises(g,type) {
  const mushroom=type==='chestnut';
  tray(g,124,160,65.6,12,13);
  for(const x of [-27,27]) for(const z of [-34,34]) {
    const light=mushroom?0xf8dfb3:0xf7eedb;
    g.loft(x,3,z,49,49,-1,[[0,.72,.59],[4,.76,.83],[43,.93],[49,.971]],0xffffff,pet.wall,5,0);
    g.loft(x,4,z,46,46,-1,[[0,.72,.61],[8,.80,.73],[22,.85,.9],[45,.98],[47,.97,1.06]],light,skin.food,5);
    g.loft(x,51,z,48,48,-1,[[0,.96],[.9,1],[2,.97]],0xffffff,pet.edge,6,0);
    g.loft(x,51,z,42,42,-1,[[0,1],[2,.84,1.02],[3,.53,.97]],light,skin.food,5,2);
    flecks(g,x,54,z,29,30,16,[0xbe8c56,0xf5cd8c,0x806143,light],1.75,.4);
  }
  g.label(type,-24,65.82,-29,43,68);
  g.label('hot',14,65.85,-34,29,29);
  g.label('ticket',-24,65.81,13,33,10);
  const panel=(name,x,w,y,h)=>{
    const z=76.35-(y-16)*.072;
    g.patch([[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z-h*.072],[x-w/2,y+h,z-h*.072]],
      0xffffff,skin.label,name);
  };
  panel(type,-23,43,16,36);
  panel('hot',14,26,19,26);
}

function verrines(g,type) {
  const wide=type==='shrimp', fish=type==='salmon';
  const w=wide?161:116, h=wide?54:58, d=110;
  if(wide) tray(g,w,d,h-.3,8,11);
  else clearPack(g,w,d,h-.3,7);
  const tone=wide?[0x98ad51,0xd8cb90,0xffab83]:fish?[0xf49753,0xe0dec0,0xebaa5b]:[0xdba873,0xc68047,0xf5eacb];
  for(const x of wide?[-46,0,46]:[-24,24])for(const z of [-23,23]){
    g.loft(x,3,z,45,45,-1,[[0,.772],[h-11,1],[h-10,.99]],0xffffff,pet.wall,4,0);
    for(let i=0;i<3;i++) {
      const y=[3,14,33,h-9];
      g.loft(x,y[i],z,43,43,-1,[[0,.731+i*.088,.76],[y[i+1]-y[i],.819+i*.088,1.06]],tone[i],skin.food,4,i===2?2:0);
    }
    flecks(g,x,h-8.9,z,37,35,21,[tone[0],tone[1],0xab4423,wide?0x6d8a37:0xffdfb8],3.9);
    g.loft(x,h-9,z,45,45,-1,[[0,1],[2,.996],[3,.95]],0xffffff,pet.edge,5,0);
  }
  band(g,type,wide?0:-18,wide?66:38,d,h,.3);
}

function canapé(g,type) {
  const oval=type==='canape';
  const w=oval?253:187, d=oval?179:176, h=oval?42:74;
  const bh=oval?23:21;
  tray(g,w,d,0,-1,bh);
  cover(g,w,d,h-.4,-1,bh+.4,!oval);
  const set=oval?[[0,0],[-54,-35],[0,-42],[54,-35],[-76,4],[76,4],[-46,39],[5,43],[54,33]]:
    [[-31,-29],[31,-29],[-31,29],[31,29]];
  for(const [i,[x,z]] of set.entries()){
    const size=oval?39:50;
    g.at([x,4,z],[0,(i%2?1:-1)*.13,0],()=>{
      g.slab(0,0,0,size,oval?11:18,size,6,0xd8a34a,skin.toast);
      g.slab(0,oval?10:17,0,size-2,6,size-3,5,0xffedc8);
      const y=oval?17:24;
      for(let j=0;j<3;j++) {
        const a=j*2.094, accent=[0xdb5a21,0xffc449,0xde7b61,0xf9d89e][(i+j)%4];
        g.at([Math.cos(a)*size*.22,y+3,Math.sin(a)*size*.22],[.13,a+.82,.37],()=>{
          g.bead(0,0,0,size*.69,oval?11:16,size*.41,accent,skin.wet,3);
        });
      }
      if (!oval) g.bead(0,y+11,0,24,18,26,0xfbe7b3,skin.food);
      flecks(g,0,y+(oval?9:20),0,size*.66,size*.62,7,[0xdb5734,0x6e862c,0xecba69],3);
    });
  }
  g.label(oval?'canape':'mini',0,h,-23,oval?79:76,oval?47:53,-.045);
  if(oval) {
    seal(g,-4,50,d,bh,h);
  }
}

function burgers(g,type) {
  const red=type==='rossini';
  tray(g,106,148,38.5,8,13);
  for (const x of [-22,22]) for(const z of [-43,0,43]){
    g.slab(x,3,z,37,8,37,-1,0xc58949,skin.toast);
    g.slab(x,11,z,38,6,38,-1,0x5b3325,skin.wet);
    g.at([x,17,z],[0,.27,0],()=>g.slab(0,0,0,33,2,33,2,red?0xe49c79:0xffb341));
    g.loft(x,18,z,41,41,-1,[[0,.88,.72],[4,1],[11,.84,1.1],[15,.55,1.14],[16,.24,1.1]],
      red?0xcf5434:0xf1ad54,skin.toast,4);
    if(!g.coarse) for(let i=0;i<24;i++) {
      const a=i*2.39996+g.rng()*.39,t=Math.sqrt((i+.4)/24)*.794;
      // Follow the curved bun surface and orient each seed in its tangent plane.
      const dy=t<.24?0:t<.55?(t-.24)/.31:1+4*(t-.55)/.29;
      const slope=t<.24?0:t<.55?.156:.592;
      const r=t*20.5;
      g.at([x+r*Math.cos(a),34.14-dy,z+r*Math.sin(a)],[0,-a,-slope,'YXZ'],()=>{
        g.at([0,0,0],[0,g.rng()*Math.PI,0],()=>g.bead(0,0,0,2.92,.85,1.31,0xffdfa3,skin.food,2));
      });
    }
  }
  g.label(type,0,38.9,-30,86,37);
  if(!red) g.label('green',-6,38.9,41,26,26);
}

function blinis(g,type) {
  const bio=type==='bio';
  const w=bio?119:122, d=bio?151:142, h=bio?25:41;
  clearPack(g,w,d,h,10);
  const count=bio?8:5;
  for(const x of bio?[-25,25]:[-34,0,34])for(let i=0;i<count;i++){
    g.at([x,bio?6.45:4.14,(i-(count-1)/2)*(bio?13:22)],[bio?.296:.245,0,0],()=>{
      g.loft(0,0,0,bio?46:34,bio?43:33,-1,[[0,.93,.75],[1,1],[2.75,.995],[3.85,.917,1.07]],0xf3db91,skin.toast,4);
      flecks(g,0,3.9,0,32,31,8,[0xd0873f,0xac6c31,0xefcc89],2.3,.12);
    });
  }
  if(bio) band(g,'bio',0,37,d,25.3,.1);
  else g.label('blini',0,h+.3,0,97,109);
}

export const starters = {
  chestnut:mises, truffle:mises, blini:blinis, shrimp:verrines, salmon:verrines, scallop:verrines,
  mini:canapé, canape:canapé, cheese:burgers, rossini:burgers, bio:blinis,
};
