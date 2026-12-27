import { pairStart } from './motion.js';

const seats = [
  [.036,'detent',0,-.38],[.174,'shim',0,.45],[.41,'shim',1,-.6],
  [.684,'tang',2,.3],[1.13,'rim',0,-.26],
  ...Array.from({length:7},(_,i)=>[pairStart(i)+.074,'pair',i,Math.cos(Math.PI*i/7)*.74]),
  [3.746,'bearing',0,-.49],[4.05,'shim',2,.66],[4.488,'rollers',0,-.25],
  [5.22,'bearing',1,.48],[5.67,'detent',1,-.32],
];
// Short return: only the distinct seats that can be heard at this speed.
const returnSeats = [
  [1.13,'rim',0,-.26],[2.23,'companion',1,.67],[2.477,'companion',3,.17],
  [2.742,'companion',6,-.58],[3.748,'shim',2,.45],[4.957,'bearing',0,-.4],
];

export function wheelSounds(sound,projectSpoke) {
  function cross(list,a,b,sign) {
    for (let j=0;j<list.length;j++) {
      const [at,name,i,x] = list[a<b ? j : list.length-j-1];
      if (!(a<b ? a<at && at<=b : a>at && at>=b)) continue;
      if (name==='pair') {
        const left=projectSpoke?.(i+1) ?? x;
        const right=projectSpoke?.(i+8) ?? -x;
        sound.cue('tang',i,sign>0 ? left : right,sign>0 ? right : left);
      } else sound.cue(name,i,x*sign);
    }
  }
  return {
    stop:sound.stop,
    seat:()=>sound.cue('detent',2,0),
    closing(a,b) { cross(returnSeats,a,b,-1); },
    mechanism(a,b) { cross(seats,a,b,a<b?1:-1); },
  };
}

// Twelve diminishing contacts as the races separate. The spacing
// lengthens while the brass cage loses momentum.
export function rollerSamples(rate) {
  const out=new Float32Array(Math.ceil(rate*.58));
  let seed=314159;
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1};
  let path=0,body=0;
  for(let j=0;j<out.length;j++){
    const u=j/out.length;
    body+=Math.min(1,1240/rate)*(noise()-body);
    path+=Math.min(1,10300/rate)*(body-path);
    out[j]=.132*path*Math.sin(Math.PI*Math.sqrt(u))**2;
  }
  for(let i=0;i<12;i++) {
    const at=.005+i*.0174+i*i*.00205+.0029*noise();
    const start=Math.round(rate*at),k=(1-i*.059)*(.93+.11*noise());
    // Initial scrape and contact pressure before the chrome rings.
    let low=0;
    for (let j=0;j<.035*rate;j++){
      low+=Math.min(1,18400/rate)*(noise()-low);
      out[start+j]+=.075*k*low*Math.min(1,j/(.0004*rate))*Math.exp(-j*214/rate);
    }
    for(const [f,w,d]of [[384,.035,135],[1632,.031,105],[3880,.017,69],[5748,.013,106],[7360,.009,115]]){
      const a=2*Math.PI*f*(1+.076*noise())/rate;
      const loss=Math.exp(-d/rate);
      let signal=0,older=-Math.sin(a)*k*w;
      const step=2*loss*Math.cos(a);
      for(let j=0;j<.108*rate && start+j<out.length;j++){
        const x=step*signal-loss*loss*older;
        older=signal;signal=x;
        out[start+j]+=x*Math.min(1,j/(.00038*rate));
      }
    }
  }
  return out;
}
