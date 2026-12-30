import { printed } from '../../saladBowls/packMaterials.js';

// One continuous printed panel, sized by the arc length of its wrapper.
// Only use product facts visible in the photograph or confirmed by the owner.
export function ticket(shape,info) {
  const height=Math.round(640*shape.userData.lengthMM/(info.width||57));
  return printed(640,height,(c,w,h)=>{
    c.fillStyle='#fffdf7';c.fillRect(0,0,w,h);
    for (let j=0;j<h;j+=2) {
      c.fillStyle='rgba(90,65,34,'+(.024+.012*Math.cos(j*.064)+.013*Math.sin(j*.7))+')';
      c.fillRect(0,j,w,2);
    }
    c.fillStyle='#302b29';
    const line=(msg,y,size,weight='normal',left=40)=>{
      if(!msg)return;
      c.font=weight+' '+size+'px "Courier New",monospace';
      c.fillText(msg,left,y,w-left-38);
    };
    const width=info.width||57, mm=w/width;
    const start=info.compact?7:14;
    const ruleAt=y=>{for(let i=38;i<w-32;i+=14)c.fillRect(i,y*mm,6,1.6)};
    if(info.brand){
      c.font='500 47px Arial';c.fillText('MANOR',39,7*mm,265);
      c.font='21px Arial';c.fillText('Manor Food',410,6*mm,180);
    }
    line(info.title,start*mm,info.compact?31:34,'bold');
    if(info.price)line(info.price,(start+5.6)*mm,32,'bold',w-186);
    if(info.packed)line('Emballé le  '+info.packed,(start+9)*mm,23,'bold');
    if(info.until)line('zu verbrauchen bis   '+info.until,(start+12)*mm,22);
    let y=start+(info.packed?15:info.price?8:4);
    ruleAt(y);y+=5.3;
    for(const row of info.lines??[]) {
      c.font='27px Georgia,serif';c.fillText(row,39,y*mm,w-78);y+=3.2;
    }
    if(info.face){
      y=info.face;
      line('INGRÉDIENTS',y*mm,23,'bold');
      y+=3.6;
      for(const row of info.contents) {
        c.font='26px Georgia,serif';c.fillText(row,38,y*mm,w-78);y+=3.1;
      }
    }
    if(h>(y+10)*mm){
      ruleAt(y+2);
      line('Manor Food',(y+7)*mm,24,'bold');
      line('CH-1951 Sion',(y+10)*mm,22);
    }
  });
}
