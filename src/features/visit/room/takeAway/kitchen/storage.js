import { cylinder, lathe } from '../../../model.js';
import { bevel, line, shadow, soft } from './tools.js';

export function crate(model,m,x,y,z,w,h,d,light=false) {
  const tint=light?0xb8babe:0x26252a;
  const c=model.child([x,y,z]);
  c.box(m.polymer,[0,.006,0],[w,.012,d],undefined,tint);
  for(const s of [-1,1]){
    for(const level of [.014,h-.013]) {
      c.box(m.polymer,[0,level,s*(d/2-.006)],[w,.019,.012],undefined,tint);
      c.box(m.polymer,[s*(w/2-.006),level,0],[.012,.019,d],undefined,tint);
    }
    for(const sign of [-1,1])
      c.box(m.polymer,[sign*(w/2-.016),h/2,s*(d/2-.016)],[.028,h,.028],undefined,tint);
    for(let j=-5;j<=5;j++){
      c.box(m.polymer,[j*(w-.036)/12,h/2,s*(d/2-.009)],[.012,h-.02,.01],undefined,tint);
      c.box(m.polymer,[s*(w/2-.008),h/2,j*(d-.034)/12],[.01,h-.02,.012],undefined,tint);
    }
    for(let j=1;j<4;j++){
      c.box(m.polymer,[0,h*j/4,s*(d/2-.011)],[w,.009,.009],undefined,tint);
      c.box(m.polymer,[s*(w/2-.012),h*j/4,0],[.009,.009,d],undefined,tint);
    }
    c.put(bevel,m.polymer,[0,h-.031,s*(d/2-.001)],[w*.48,.048,.009],undefined,tint);
    c.put(soft,m.dark,[0,h-.03,s*(d/2+.004)],[w*.32,.021,.004]);
  }
}

export function pot(model,m,x,y,z,r,h) {
  const g=model.child([x,y,z]);
  shadow(g,m,0,0,0,2.44*r,2.36*r);
  const profile=[[0,0],[r-.012,0],[r-.004,.004],[r,.011],[r,h-.009],[r+.005,h-.006],
    [r+.006,h-.002],[r+.001,h],[r-.003,h-.007],[r-.004,.013],[r-.013,.008],[0,.008]];
  g.put(lathe(profile,42),m.polished,[0,0,0]);
  for(const s of [-1,1]){
    line(g,m.trim,.005,[[s*(r-.008),h*.739,-.045],[s*(r+.038),h*.795,-.044],
      [s*(r+.052),h*.82,0],[s*(r+.038),h*.795,.044],[s*(r-.008),h*.739,.045]],16);
  }
}

export function carton(model,m,x,y,z,w,h,d,open=false) {
  const box=model.child([x,y,z]);
  const kraft=0xb27b4e;
  if(open) {
    for(const s of [-1,1]){
      box.box(m.polymer,[0,h/2,s*(d/2-.003)],[w,h,.006],undefined,kraft);
      box.box(m.polymer,[s*(w/2-.003),h/2,0],[.006,h,d-.01],undefined,0xc99364);
    }
    box.box(m.polymer,[0,.004,0],[w,.008,d],undefined,0x765136);
  }else{
    box.put(bevel,m.polymer,[0,h/2,0],[w,h,d],undefined,kraft);
    box.put(soft,m.polymer,[0,h,d*.125],[w*.95,.002,.042],undefined,0xc19668);
  }
  box.put(soft,m.polymer,[0,h-.021,d/2+.001],[w*.24,.023,.002],undefined,0x482d20);
  for(let i=0;i<3;i++)box.box(m.polymer,[-.31*w,.023+i*.007,d/2+.0005],[.047,.003,.001],undefined,0x66442a);
  shadow(box,m,0,0,0,w*1.18,d*1.14);
}

export function cups(model,m,x,y,z,count) {
  const stack=model.child([x,y,z]);
  stack.put(lathe([[0,0],[.027,0],[.036,.091],[.038,.092],[.038,.095],[.035,.096],[.033,.092],
    [.025,.004],[0,.004]],22),m.polymer,[0,0,0],undefined,undefined,0xc9cdd2);
  for(let i=1;i<count;i++){
    stack.put(cylinder,m.polymer,[0,.094+.006*i,0],[.0378,.005,.0378],undefined,i%2?0xc7ced2:0xeeeef4);
  }
  stack.put(cylinder,m.etched,[0,.091+.006*count,0],[.034,.001,.034]);
  stack.put(cylinder,m.pane,[0,.053+.003*count,0],[.041,.106+count*.006,.041]);
}
