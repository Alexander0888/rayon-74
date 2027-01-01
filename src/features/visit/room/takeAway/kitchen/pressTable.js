import { cylinder } from '../../../model.js';
import { bevel, caster, disc, fasteners, line, power, shadow, soft } from './tools.js';
import { crate, cups } from './storage.js';

function grill(root,m) {
  const contact=root.part('emporter-gril-contact').child([-.349,.906,.011]);
  shadow(contact,m,0,0,0,.55,.48);
  for(const x of [-.17,.17])for(const z of [-.152,.152]){
    contact.put(cylinder,m.dark,[x,.013,z],[.023,.026,.023]);
  }
  contact.put(bevel,m.inox,[0,.059,0],[.438,.071,.434]);
  contact.put(bevel,m.dark,[0,.098,-.025],[.413,.023,.358]);
  contact.put(bevel,m.dark,[0,.133,-.029],[.417,.035,.354],[.033,0,0]);
  contact.put(bevel,m.polished,[0,.168,-.029],[.438,.066,.358],[.033,0,0]);
  contact.rod(m.etched,[-.214,.135,-.214],[.214,.135,-.214],.019);
  for(const sign of [-1,1]){
    contact.box(m.inox,[.16*sign,.115,-.202],[.044,.139,.027]);
    contact.rod(m.trim,[.175*sign,.151,-.099],[.175*sign,.166,.196],.007);
    disc(contact,m.trim,sign*.111,.163,.152,.023,.008);
    disc(contact,m.dark,sign*.111,.163,.162,.018,.017);
    contact.put(soft,m.dark,[sign*.111,.163,.174],[.014,.041,.014],[0,0,sign*.42]);
    for(let i=0;i<5;i++)contact.box(m.dark,[sign*.218,.156,-.141+i*.031],[.004,.004,.021]);
  }
  disc(contact,m.polymer,.151,.062,.219,.021,.019,0x244977);
  disc(contact,m.polymer,-.027,.163,.153,.007,.009,0xad2c24);
  disc(contact,m.polymer,.027,.163,.153,.007,.009,0x499d5a);
  contact.rod(m.dark,[-.204,.168,.196],[.204,.168,.196],.012);
  fasteners(contact,m,0,.059,.218,.408,.048);
  const cable=root.part('emporter-fil-plancha');
  power(cable,m,-.011,1.077,-.311,true);
  power(cable,m,-.111,1.077,-.311);
  line(cable,m.dark,.005,[[-.138,1.021,-.121],[-.076,1.019,-.109],[-.018,.969,-.127],
    [.018,.915,-.063],[-.053,.913,-.006],[-.107,.914,-.054],[-.062,.914,-.148],[.019,.918,-.132],
    [.068,.939,-.094],[.099,.977,-.143],[.05,1.05,-.185],[-.011,1.077,-.217]],64);
}

export function pressTable(root,m,{w,d}) {
  const base=root.part('emporter-table-entree');
  const top=.906;
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(w/2-.032),z=t*(d/2-.041);
    base.box(m.inox,[x,.45,z],[.042,.829,.042]);
    base.put(cylinder,m.dark,[x,.018,z],[.023,.036,.023]);
  }
  base.put(bevel,m.inox,[0,top-.023,0],[w,.046,d]);
  base.box(m.trim,[0,.865,d/2-.015],[w-.006,.012,.028]);
  base.box(m.trim,[0,.917,-d/2+.006],[w,.022,.012]);
  const drawers=base.child([w/2-.257,0,-.011]);
  drawers.box(m.etched,[0,.476,-.022],[.428,.746,.499]);
  for(let i=0;i<3;i++){
    const door=drawers.part('emporter-tiroir-entree').child([0,.234+i*.247,.256]);
    door.put(bevel,m.inox,[0,0,0],[.439,.24,.042]);
    door.box(m.dark,[0,.098,.021],[.425,.024,.003]);
    door.put(bevel,m.polished,[0,.088,.033],[.413,.016,.03]);
  }
  const trolley=base.part('emporter-plateau-blanc').child([-.246,0,0]);
  for(const s of [-1,1])for(const t of [-1,1])caster(trolley,m,s*.327,t*.185,.036,.32*s*t);
  trolley.box(m.polymer,[0,.1,0],[.735,.02,.44],undefined,0xa52933);
  trolley.put(bevel,m.polymer,[0,.126,0],[.786,.032,.497],undefined,0xe8e7db);
  for(const i of [0,1,2]){
    const h=i===1?.139:.213;
    const y=[.142,.355,.494][i];
    const bin=trolley.part('emporter-caisse-pliante').child([.187,y,.016],[0,i===1?.019:-.009,0]);
    crate(bin,m,0,0,0,.37,h,.433);
    for(const s of [-1,1]){
      bin.put(bevel,m.dark,[0,h*.44,s*.208],[.333,h*.64,.006]);
      for(let j=-2;j<=2;j++)bin.box(m.dark,[j*.058,h*.352,s*.219],[.005,h*.41,.009],[0,0,j*.14]);
    }
  }
  for(const [x,z,n] of [[-.292,.117,21],[-.103,.12,34],[-.229,-.09,31],[-.117,-.077,19]]){
    cups(trolley.part('emporter-gobelets'),m,x,.142,z,n);
  }
  trolley.part('emporter-boite-entree').box(m.etched,[-.243,.2415,-.184],[.221,.199,.068]);
  grill(root,m);
}
