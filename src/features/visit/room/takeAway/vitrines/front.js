// Coordinates in metres, measured along the 6.10 m face, including the
// products extending left and right of the two seams of the Plats sign.
export function preparedMeals(stack) {
  for (let i=0;i<3;i++) for(let j=0;j<4;j++){
    stack('escargot',0,3.143+i*.183,.121+j*.186+.008*Math.sin(4*i+j),
      j===0?1+(i!==1):j===3?i%2:2,.138*Math.sin(i*3.7+j*2));
  }
  for (let j=0;j<3;j++) {
    stack('puffs',0,3.697,.175+j*.196,1+(j===1),.034*Math.cos(j*3));
    stack(j===1?'lasagne':'penne',0,3.867,.119+j*.198,2,.05*Math.cos(j*7));
    stack(j===1?'caponata':'rigatoni',0,4.011,.132+j*.192,j===2?1:2,-.038*Math.sin(1+j));
  }
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
    stack(i===0?'beef':i===1?'prawns':'aigreDoux',0,4.178+i*.18,.096+.149*j+.006*Math.sin(i+j),
      j>0&&j!==2?2:1,.052*Math.sin(i+j*2.5));
  }
  for(let i=0;i<2;i++) for(let j=0;j<3;j++){
    stack('bites',1,3.294+i*.174,.486+j*.15+.007*Math.cos(i+j),j===1?2:1,.075*Math.cos(i*4+j));
  }
  for(const [i,type] of ['lasagne','caponata','bolognese'].entries()) {
    stack(type,1,3.717+i*.116,.495+.006*Math.cos(i),[4,2,3][i],.028*Math.sin(i+1));
    stack(type,1,3.717+i*.116,.662,2,.031*Math.sin(i*5));
  }
  for(let i=0;i<2;i++)for(let j=0;j<3;j++) {
    stack('rice',1,4.107+i*.182,.482+j*.148+.006*Math.sin(i+j),j===0?1:2,.053*Math.cos(j+i*5));
  }
  stack('tree',2,3.849,.624,1,-.015);
  stack('lasagne',2,4.029,.595,1,.037);
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    stack('noodles',2,4.187+i*.181,.585+j*.159+.004*Math.cos(i+j),j?2:1,.059*Math.cos(i+j*4));
  }
  stack('bio',3,4.022,.704,4,-.023);
}
