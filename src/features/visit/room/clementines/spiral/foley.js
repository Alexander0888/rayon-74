import { randomSource } from '../../../model.js';
import { wav } from '../sound.js';
import { snaps } from './bonds.js';

// Short non-periodic friction transients and damped contacts. Leave
// the interval between peel and septa digitally silent.
export function separation(rate = 44100) {
  const rng = randomSource(925113);
  const signal = new Float32Array(Math.ceil(11.46*rate));
  function scrape(at,span,volume,cutoff,highpass,attack=.24) {
    const start = Math.floor(at*rate);
    const n = Math.floor(span*rate);
    const a=1-Math.exp(-6.2832*cutoff/rate), b=1-Math.exp(-6.2832*highpass/rate);
    let high=0,mid=0,low=0;
    for(let j=0;j<n;j++) {
      const f=j/n;
      const up=Math.min(1,f/attack);
      const env=up*(2-up)*Math.exp(-3.17*f)*(1-f*f);
      high+=a*(2*rng()-1-high);
      mid+=a*(high-mid);
      low+=b*(mid-low);
      signal[start+j]+=volume*(mid-low)*env;
    }
  }
  function tear(t,volume,span) {
    scrape(t,span*1.29,volume*.86,1040,132,.154);
    for(let i=0;i<25;i++) {
      const at=t+span*rng()**1.24, width=.018+.126*rng()**1.72;
      const body=1130+4510*rng()**1.36;
      scrape(at,width,volume*(.09+.61*rng()**1.83),body,body*(.13+.19*rng()),.06+.269*rng());
    }
  }
  function wet(t,volume,size) {
    // A small, lossy air pocket released between damp films.
    const start=Math.round(t*rate);
    const span=.031+.055*size;
    const base=(224+244*rng())/size;
    let phase=0, low=0;
    for(let j=0;j<Math.floor(span*rate);j++) {
      const f=j/(span*rate), fall=Math.exp(-6.21*f);
      phase+=(6.2832/rate)*base*(1+.36*f-.21*fall);
      low+=.189*(2*rng()-1-low);
      signal[start+j]+=volume*Math.min(1,17*f)*fall*(.485*Math.sin(phase)+1.38*low);
    }
    scrape(t-.017,.153*size,volume*.66,1787,353,.214);
  }
  scrape(.183,.173,.023,953,157,.361);
  tear(.319,.052,.073);
  tear(.413,.022,.111);
  wet(.424,.009,.86);
  for (const t of [.752,1.482,2.236,3.173,3.849,4.387,4.917,5.432,5.978]) {
    const power=(t<3.6?.0148:.0191)*(.8+.3*rng());
    scrape(t-.147,.693,power,969,282,.51);
    scrape(t-.016,.583,power*.64,3658,1269,.31);
    scrape(t,.32,power*.591,5276,3218,.37);
  }
  for(const t of [.829,1.061,1.37,1.739,2.103,2.427,2.768,3.151,3.624,
    3.941,4.128,4.43,4.643,4.919,5.192,5.58,5.95,6.178,6.38]) {
    const f=.55+.41*rng();
    const strength=t>2.4 && t<3.58?.66:t>4.1 && t<5.3?1.13:1;
    tear(t,.024*strength*f,.138+.176*rng());
    scrape(t-.06,.29,.014*f,1542+847*rng(),741,.38);
  }
  for (const id of [0,3,9,16,17,19,22,28,30,32,36,42,46]) {
    const t=snaps[id];
    scrape(t-.071,.085,.0072,3802,1735,.62);
    scrape(t,.042,.012,4760,1257,.073);
    scrape(t+.006,.029,.01,2812,723,.068);
    wet(t+.009,.0038,.57+.28*rng());
  }
  for(const t of [8.263,8.534,8.837,9.038,9.277,9.454,9.601,9.856,10.161,10.428,10.675]) {
    scrape(t-.087,.33,.015,1461,241,.379);
    for(let i=0;i<7;i++) {
      const k=.52+.62*rng();
      wet(t+.167*rng(),(.0036+.0085*rng()**2)*k,k);
    }
    tear(t+.014,.0064,.149);
  }
  return signal;
}

export function createTrack(sound) {
  const clip = sound.attach(wav(separation(),44100));
  return {
    stop:clip.stop, dispose:clip.dispose,
    play(t) {
      if (t>11.08 || (t>=6.96 && t<8.02)) clip.stop();
      else clip.sync(t);
    },
  };
}
