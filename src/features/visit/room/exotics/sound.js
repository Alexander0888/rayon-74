import { rollerSamples } from './wheel/audio.js';

// A sprung latch and a loaded timber bed. Short, non-periodic impacts
// with independently damped modes. Nothing runs between gestures.
export function impactSamples(rate, landing) {
  const data = new Float32Array(Math.ceil(rate * (landing ? .32 : .22)));
  const modes = landing
    ? [[78, .235, 24], [137, .14, 32], [271, .077, 39], [448, .047, 52], [997, .018, 83]]
    : [[685, .077, 54], [1625, .081, 35], [2731, .048, 28], [4127, .035, 67], [6530, .021, 83]];
  let seed = 704, low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += (noise - low) * (landing ? .098 : .63);
    let value = (landing ? .63 * low : .27 * (noise - low)) * Math.exp(-t * (landing ? 67 : 194));
    for (const [frequency, volume, decay] of modes) {
      value += Math.sin(2 * Math.PI * frequency * t) * volume * Math.exp(-decay * t);
    }
    const attack = Math.min(1, t / (landing ? .003 : .00065));
    data[i] = value * attack * Math.min(1, (data.length - i) / (.014 * rate));
  }
  // The second cheek seats just after the first.
  const offset = Math.floor(rate * (landing ? .032 : .016));
  for (let i = data.length - 1; i >= offset; i--) data[i] += data[i - offset] * (landing ? .37 : .28);
  return data;
}

// Each contact excites a small set of lossy modes. An oak joint goes
// quiet quickly. The brass sleeve keeps a faint, irregular metallic tail.
// The first few milliseconds are the actual surface noise, before the
// local resonances settle. No samples, oscillators or timers run at rest.
const timber = [[104,.31,63],[171,.33,57],[226,.24,68],[369,.32,93],
  [487,.15,106],[687,.21,118],[938,.10,147],[1270,.09,190],[2540,.06,227]];
const sleeve = [[88,.246,52],[167,.272,40],[302,.198,67],[514,.166,80],
  [873,.095,62],[1248,.084,44],[2151,.076,43],[3679,.049,65],[5293,.028,112]];
const latch = [[420,.23,113],[765,.17,126],[1182,.15,93],[1716,.18,73],
  [2338,.105,85],[3511,.116,118],[5291,.062,151],[7271,.032,147]];
const pawl = [[348,.092,112],[572,.121,104],[946,.178,102],[1572,.188,96],
  [2465,.211,112],[3949,.206,107],[5621,.124,138],[7818,.085,192]];
const wire = [[393,.055,66],[776,.082,53],[1157,.116,36],[1862,.106,33],
  [2157,.09,30],[3003,.059,41],[4211,.061,38],[5555,.03,38]];
// Duration, peak level, contact surface, spectral scale, reflection time.
const impacts = {
  detent:  [.148,.21,pawl,.88,.007],
  shim:    [.231,.145,wire,1.36,.013],
  tang:    [.104,.137,pawl,.77,.006],
  companion:[.103,.083,pawl,.831,.007],
  rim:     [.327,.195,sleeve,.57,.018],
  bearing: [.223,.153,sleeve,1.24,.012],
  grip:    [.092,.102,pawl,.56,.008],
  notch:   [.094,.115,pawl,1.033,.006],
  stop:    [.137,.189,sleeve,.82,.012],
  latch:   [.204,.32,latch, .76,.030],
  release: [.156,.15,latch,1.22,.014],
  brush:   [.22,.028,null,1,.03],
  fruit:   [.405,.033,null,1,.042],
  wire:    [.271,.148,wire,1,.011],
  unlock:  [.174,.215,latch,.61,.017],
  spring:  [.239,.152,sleeve,1.16,.026],
  ratchet: [.153,.174,latch,.71,.024],
  roll:    [.211,.136,sleeve,.84,.025],
  lift:    [.112,.104,timber,1.25,.009],
  board:   [.158,.30,timber,1,.01],
  wheel:   [.214,.315,sleeve,1,.014],
  press:   [.161,.173,timber,1.13,.014],
  collar:  [.106,.081,pawl,.97,.007],
  loosen:  [.095,.122,pawl,.65,.009],
  tighten: [.109,.203,latch,.93,.009],
  seal:    [.135,.319,latch,1.09,.011],
};

// Short friction of a thread against grain. A broad mid band and a
// much shorter bright scrape, with a soft attack at either direction.
function threadSamples(rate, index) {
  const data = new Float32Array(Math.ceil(.161*rate));
  let seed = 3710+index*985, low = 0, high = 0, grain = 0;
  for (let i=0;i<data.length;i++) {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    const noise = seed/2147483648-1;
    low += Math.min(1,3980/rate)*(noise-low);
    high += Math.min(1,14600/rate)*(noise-high);
    grain += Math.min(1,1420/rate)*(noise-grain);
    const t = i/rate;
    const weight = Math.sin(Math.PI*i/(data.length-1));
    const scrape = Math.exp(-(((t-.024)*47)**2));
    const pressure = .34 + .42*scrape + .16*Math.sin(t*233+index) + .09*Math.cos(t*439);
    data[i] = weight*pressure*((low-grain)*.091 + (high-low)*.064*scrape);
  }
  // A small release of tension as the edge catches, with the metal
  // ringing down more quickly than the dry rubbing on the way through.
  for (const [f,w] of [[425,.015],[1366,.011],[2721,.008]]) {
    for (let i=0;i<data.length;i++) {
      const t = i/rate-.022-.003*index;
      if (t>0) data[i] += Math.sin(t*f*(1+index*.052)*2*Math.PI)*Math.exp(-t*119)*Math.min(1,t*1140)*w;
    }
  }
  return data;
}

export function jointSamples(rate, name, index = 0) {
  if (name === 'rollers') return rollerSamples(rate);
  if (name === 'thread') return threadSamples(rate,index);
  const [length,level,modes,scale,reflection] = impacts[name];
  const data = new Float32Array(Math.ceil(length*rate));
  let seed = 24974 + 31*name.charCodeAt(0) + 733*index;
  function noise() {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed/2147483648 - 1;
  }
  const wood = modes===timber;
  const variant = .079*noise();
  const peak = level*(1+.07*noise());
  const decay = wood ? 126 : modes===sleeve ? 171 : 247;
  const cutoff = Math.min(1,(wood ? 11700 : modes ? 25200 : 1880)/rate);
  let low = 0, damped = 0, maximum = 0;
  for (let i=0;i<data.length;i++) {
    const t=i/rate;
    low += cutoff*(noise()-low);
    damped += Math.min(1,2600/rate)*(low-damped);
    const attack = Math.min(1,t/(modes ? .00051 : .049));
    data[i] = attack*(modes
      ? (low-damped*.71)*1.41*Math.exp(-decay*t) + damped*.63*Math.exp(-61*t)
      : (low-.44*damped)*(.69+.24*Math.sin(95*t)+.17*Math.cos(127*t))*Math.exp(-11*t));
  }
  for(const [freq,volume,loss] of modes ?? []) {
    const omega = 2*Math.PI*freq*scale*(1+variant+.025*noise())/rate;
    const delay = Math.floor(rate*(.0006+.00046*noise()));
    const weight = volume*(1+.28*noise());
    // Two-pole impulse response. Precompute the coefficients once per mode.
    const r = Math.exp(-loss/rate), a = 2*r*Math.cos(omega), b = -r*r;
    let last = 0, previous = -Math.sin(omega)*weight;
    for(let i=delay;i<data.length;i++) {
      const tap = a*last + b*previous;
      data[i] += tap;
      previous = last;
      last = tap;
    }
  }
  // The leaf falls onto the opposite face of the tooth a few
  // milliseconds after release, with less treble than the first touch.
  if (modes===pawl) {
    const dt=Math.round(rate*(name==='grip' ? .018 : .011)*(1+variant));
    for (let i=data.length-1;i>dt;i--) data[i]+=.215*(data[i-dt]+data[i-dt-1]);
  }
  const samples = Math.round(rate*reflection*(1+.16*noise()));
  for(let i=data.length-1; i>=0; i--) {
    // Unequal contacts at the two ends and a short reflection off the bed.
    if(i>=samples)data[i] += data[i-samples]*(wood ? .42 : .34);
    if(i>=2*samples)data[i] += data[i-2*samples]*.117;
    data[i] *= Math.min(1,i/(.00032*rate),(data.length-i-1)/(.013*rate));
    maximum = Math.max(maximum,Math.abs(data[i]));
  }
  for (let i=0;i<data.length;i++) data[i]*=peak/maximum;
  return data;
}

export function cartSound(enabled) {
  let context, ticket = 0;
  const voices = new Set(), buffers = new Map();
  // Invalidate an asynchronous resume without clipping a sounding joint.
  function forget() { ticket++; }
  function stop() {
    forget();
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  function enable() {
    try {
      context ??= new AudioContext();
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch { /* A browser can block audio. Inspection is always usable. */ }
  }
  function cue(kind, index = 0, position = 0, opposite) {
    if (!enabled || document.hidden) return;
    enable();
    if (!context) return;
    const id = ++ticket;
    function strike() {
      if (!context || ticket !== id || !enabled || document.hidden || context.state !== 'running') return;
      voice(kind,index,position);
      if (opposite!=null) voice('companion',index,opposite,.016+.002*(index%3));
    }
    function voice(kind,index,position,delay) {
      const key = kind + index;
      if (!buffers.has(key)) {
        const rate = context.sampleRate;
        const data = kind === 'land' || kind === 'liftCart'
          ? impactSamples(rate,kind === 'land') : jointSamples(rate,kind,index);
        const buffer = context.createBuffer(1,data.length,rate);
        buffer.copyToChannel(data,0);
        buffers.set(key,buffer);
      }
      const source = context.createBufferSource();
      source.buffer = buffers.get(key);
      // Quiet stereo placement follows the current angle of inspection.
      const pan = position && context.createStereoPanner?.();
      if (pan) {
        pan.pan.value = Math.max(-.46,Math.min(.46,position*.55));
        if (kind==='rollers') {
          pan.pan.setValueAtTime(.42*Math.sign(position),context.currentTime);
          pan.pan.linearRampToValueAtTime(-.38*Math.sign(position),context.currentTime+.482);
        }
        source.connect(pan).connect(context.destination);
      } else source.connect(context.destination);
      source.onended = () => {
        source.disconnect();
        if (pan) pan.disconnect();
        voices.delete(source);
      };
      voices.add(source);
      if (delay) source.start(context.currentTime+delay);
      else source.start();
    }
    if (context.state === 'running') strike();
    else context.resume().then(strike).catch(() => {});
  }
  return {
    get audible() { return enabled; },
    toggle() {
      enabled = !enabled;
      if (enabled) enable();
      else stop();
    },
    play(landing = false) { stop(); cue(landing ? 'land' : 'liftCart'); },
    cue, stop, forget,
    dispose() {
      stop();
      context?.close().catch(() => {});
      context = null;
      buffers.clear();
    },
  };
}
