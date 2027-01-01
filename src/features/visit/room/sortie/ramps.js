import * as THREE from 'three';
import { Model, cylinder, plane, tubes } from '../../model.js';

const quarter = Math.PI / 2;

// Local +Z faces the shopper. On both belts the combs sit at y=0 and
// the actual tread, glass, kick plate and rails share one descent profile.
function ribs(m, across) {
  const mat = m.material({ color: across ? 0x595654 : 0x727377, roughness: .344, metalness: .51 });
  mat.customProgramCacheKey = () => 'sortie-ribs-' + across;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 deck;\n' + shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      deck = uv;
    `);
    shader.fragmentShader = 'varying vec2 deck;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float p = ${across ? 'deck.y*62.' : 'deck.x*121.'};
      float groove = (1. - smoothstep(.23,.87,fwidth(p))) * cos(p*6.2831853);
      float trim = smoothstep(.0, .085, min(deck.x,1.-deck.x));
      float falloff = smoothstep(.0, .145, min(deck.y,1.-deck.y));
      float spots = pow(abs(cos(deck.x*6.28+1.8)),9.);
      float gloss = pow(abs(cos(deck.x*6.28+1.8)),2.);
      outgoingLight *= (.75+.32*trim)*(.75+.32*falloff)*(.81 + .68*groove);
      outgoingLight += vec3(.156,.151,.132)*spots*falloff*trim + vec3(.05)*gloss;
      #include <opaque_fragment>
    `);
  };
  return mat;
}

function balustrade(model, lower, m, x, run, slope) {
  const side = model.child([x, 0, 0]);
  const path = [];
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI * (i / 18 - .5);
    path.push([0, .488 + .398 * Math.sin(a), .182 + .32 * Math.cos(a)]);
  }
  path.push([0, .99, -.365], [0, .998, -.42], [0, .998, -.76]);
  const drop = run * slope;
  const pane = new THREE.Shape(path.map(([, y, z]) => new THREE.Vector2(-z, y)));
  pane.lineTo(.76, .116);
  pane.lineTo(.05, .09);
  const glass = new THREE.ShapeGeometry(pane);
  glass.rotateY(quarter);
  side.put(glass, m.railGlass, [0, 0, 0]);
  const tail = lower.child([x, 0, 0]);
  const lowerGlass = new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(.76, .998), new THREE.Vector2(.76 + run, .998 - drop),
    new THREE.Vector2(.76 + run, .116 - drop), new THREE.Vector2(.76, .116),
  ]));
  tail.put(lowerGlass.rotateY(quarter), m.railGlass, [0, 0, 0]);
  for (let i = 0; i <= run; i += 1.2) {
    tail.box(m.steel, [0, .56 - slope * i, -.76 - i], [.011, .827, .002]);
  }
  for (const [part, line] of [[side, path], [tail, [path.at(-1), [0, .998 - drop, -.76 - run]]]]) {
    part.put(tubes([line], .032, 9), m.satin, [0, -.022, 0]);
    part.put(tubes([line], .027, 9), m.iron, [0, .015, 0], [1.6, 1, 1]);
    for (const s of [-1, 1]) part.put(tubes([line], .0035, 4), m.steel, [s * .031, -.018, 0]);
  }
  side.box(m.charcoal, [0, .068, -.2], [.153, .136, 1.116]);
  side.box(m.satin, [0, .141, -.20], [.168, .032, 1.12]);
}

function belts(model, tunnel, m, { run, slope, halfLane }) {
  const tread = ribs(m, false), apron = ribs(m, true);
  const railGlass = m.material({ color: 0x8aaaac, roughness: .167, metalness: .44,
    opacity: .32, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const floor = m.paint(0x494844, .41, .29);
  const angle = -Math.atan(slope), span = run * Math.hypot(1, slope);
  model.box(m.satin, [0, .003, .482], [3.073, .012, 1.113]);
  const icons = m.print(256, 64, (ctx) => {
    for (let i = 0; i < 4; i++) {
      const x = i * 64 + 32;
      ctx.fillStyle = i === 3 ? '#dc391a' : '#1269b6';
      ctx.beginPath(); ctx.arc(x, 32, 30, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x - 2, 15, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 2, 23); ctx.lineTo(x, 36); ctx.lineTo(x + 12, 48);
      ctx.moveTo(x, 36); ctx.lineTo(x - 9, 50);
      ctx.moveTo(x - 13, 32); ctx.lineTo(x - 2, 26); ctx.lineTo(x + 14, 30);
      if (i === 3) { ctx.moveTo(x - 19, 12); ctx.lineTo(x + 19, 52); }
      ctx.stroke();
    }
  });
  for (const sign of [-1, 1]) {
    const lane = model.child([sign * halfLane, 0, 0]);
    lane.put(plane, apron, [0, .011, .523], [1.451, 1.001, 1], [-quarter, 0, 0]);
    lane.box(m.satin, [0, .009, .003], [1.414, .018, .053]);
    lane.box(m.plain, [0, .019, -.025], [1.134, .009, .037], undefined, 0xffbb19);
    lane.put(plane, tread, [0, .013, -.401], [1.137, .718, 1], [-quarter, 0, 0]);
    const lower = tunnel.child([sign * halfLane, 0, 0]);
    const down = lower.child([0, 0, -.76], [angle, 0, 0]);
    down.box(floor, [0, -.072, -span / 2], [1.469, .143, span]);
    down.put(plane, tread, [0, .013, -span / 2], [1.137, span, 1], [-quarter, 0, 0]);
    for (let i = 1; i < span / .39; i++) {
      down.box(m.iron, [0, .0135, -i * .39], [1.141, .001, .005]);
    }
    down.box(m.plain, [0, .016, .031 - span], [1.134, .008, .048], undefined, 0xffbd26);
    for (const s of [-1, 1]) {
      const x = s * .65;
      balustrade(lane, lower, { ...m, railGlass }, x, run, slope);
      down.box(m.charcoal, [x, .068, -span / 2], [.153, .136, span - .004]);
      down.box(m.satin, [x, .141, -span / 2], [.168, .032, span]);
      lane.put(plane, icons, [x - s * .054, .158, .196], [.214, .054, 1], [-quarter, 0, quarter]);
    }
  }
}

function wallWash(m, right) {
  const panel = m.print(1536, 768, (ctx, w, h) => {
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#214622');
    shade.addColorStop(.22, right ? '#82ba54' : '#7bb04c');
    shade.addColorStop(.45, right ? '#88bf5d' : '#93be57');
    shade.addColorStop(.77, '#446645');
    shade.addColorStop(1, '#2e4e35');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(125 + i * 264, 191);
      ctx.scale(1, 1.37);
      const wash = ctx.createRadialGradient(0, -68, 1, 0, 0, 123);
      wash.addColorStop(0, right ? '#edffbe66' : '#fcffb6e2');
      wash.addColorStop(1, '#fcffb600');
      ctx.fillStyle = wash;
      ctx.fillRect(-128, -128, 256, 256);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    if (!right) {
      ctx.font = '500 95px Arial'; ctx.fillText('MANOR', 868, 180);
      ctx.font = 'bold 52px Georgia'; ctx.fillText('FOOD', 868, 247);
      ctx.fillRect(651, 278, 434, 3);
      ctx.font = '55px Georgia'; ctx.fillText('Frais &', 868, 346);
      ctx.font = '44px Georgia'; ctx.fillText('fait maison', 868, 394);
    } else {
      ctx.font = 'bold 47px Georgia'; ctx.fillText('Le Local', 680, 118);
      for (let i = 0; i < 4; i++) {
        const x = 363 + i * 201;
        ctx.save();
        ctx.beginPath(); ctx.roundRect(x - 79, 148, 158, 204, 76); ctx.clip();
        ctx.fillStyle = '#abd2df'; ctx.fillRect(x - 80, 147, 160, 206);
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = ['#f4efda', '#5e7070', '#356c36', '#acb455'][k];
          ctx.beginPath();
          ctx.moveTo(x - 80, 222 + k * 37);
          ctx.lineTo(x - 24 + 26 * (i % 3), 158 + k * 52); ctx.lineTo(x + 83, 213 + k * 31);
          ctx.lineTo(x + 83, 355); ctx.lineTo(x - 83, 355); ctx.fill();
        }
        ctx.restore();
      }
    }
  }, .6);
  panel.transparent = false;
  panel.depthWrite = true;
  panel.color.setHex(0x939393);
  panel.toneMapped = false;
  return panel;
}

function corridor(hall, m, { width, run, slope }, h) {
  const depth = run + 3.55, drop = run * slope, height = h + drop + .08;
  const half = width / 2;
  for (const s of [-1, 1]) {
    hall.box(m.charcoal, [s * (half + .06), h - height / 2, -depth / 2], [.12, height, depth]);
    hall.put(plane, wallWash(m, s > 0), [s * (half - .002), h - height / 2, -depth / 2],
      [depth, height, 1], [0, -s * quarter, 0]);
    hall.box(m.satin, [s * 1.666, .04, -.37], [.371, .103, .832]);
    hall.box(m.glass, [s * 1.65, .33, .052], [.384, .524, .011]);
    hall.box(m.steel, [s * 1.828, .33, .052], [.018, .526, .017]);
    hall.box(m.satin, [s * 1.674, -drop / 2, -.76 - run / 2], [.355, .105, run * Math.hypot(1, slope)],
      [-Math.atan(slope), 0, 0]);
  }
  hall.box(m.tile, [0, h - .336, -depth / 2], [width, .098, depth]);
  hall.box(m.tile, [0, h - .146, .007], [width, .294, .02]);
  for (let i = 0; i < 7; i++) {
    const z = -.55 - 1.7 * i;
    hall.box(m.satin, [0, h - .431, z], [1.173, .09, 1.122]);
    hall.box(m.led, [0, h - .48, z], [1.097, .009, 1.049]);
  }
  for (const offset of [-1.36, -.628, .628]) {
    hall.box(m.satin, [offset, h - .4, -depth / 2], [.026, .032, depth]);
  }
  // The lintel frames a view of the lower landing. No additional playable floor.
  const far = -run + 2.03;
  hall.box(m.plain, [0, 1.53, far], [width, 2.99, .173], undefined, 0x7ca748);
  hall.box(m.satin, [0, .005, far + .006], [width, .246, .202]);
  for (let i = 0; i < 4; i++) {
    const petal = hall.child([0, 1.476, far + .091], [0, 0, i * quarter]);
    petal.put(cylinder, m.plain, [.493, .493, 0], [.407, .012, .407], [quarter, 0, 0], 0x45622e);
    petal.box(m.plain, [.306, .306, 0], [.43, .43, .012], undefined, 0x45622e);
  }
  hall.box(m.satin, [0, -drop - .016, -run - 2.1], [width, .042, 2.704]);
  hall.box(m.iron, [0, 1.482 - drop, -depth], [width, 3, .12]);
  for (let i = 0; i < 8; i++) {
    hall.box(m.pack, [(i - 3.5) * .462, 1.202 - drop, .077 - depth], [.437, 2.343, .012],
      undefined, i % 3 ? 0x576574 : 0x74818a);
    hall.box(m.frame, [(i - 3.5) * .462, .389 - drop, .087 - depth], [.447, .777, .018]);
    hall.box(m.frame, [(i - 3.5) * .462, 1.192 - drop, .087 - depth], [.447, .043, .018]);
    hall.box(m.steel, [(i - 3.5) * .462, 1.23 - drop, .1 - depth], [.016, .461, .024]);
  }
}

function gates(m) {
  const gate = new Model();
  gate.box(m.steel, [0, .004, 0], [.089, .016, .419]);
  for (const z of [-.168, .168]) {
    gate.put(cylinder, m.satin, [0, .011, z], [.059, .032, .059]);
    gate.put(cylinder, m.steel, [0, .1, z], [.025, .2, .025]);
  }
  gate.box(m.satin, [0, .789, 0], [.051, 1.327, .414]);
  // Red fabric sleeves on the two anti-theft antennas, not freestanding posters.
  gate.box(m.pack, [0, .809, 0], [.058, 1.301, .457], undefined, 0xff1638);
  const sleeve = m.print(288, 816, (ctx, w, h) => {
    const red = ctx.createLinearGradient(0, 0, w, 0);
    for (const [v, color] of [[0, '#b51126'], [.33, '#fa2747'], [.7, '#e30723'], [1, '#bf1126']]) {
      red.addColorStop(v, color);
    }
    ctx.fillStyle = red; ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-quarter);
    ctx.fillStyle = '#fff'; ctx.font = 'italic 321px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('sale', 0, 18);
  }, .46);
  for (const sign of [-1, 1]) {
    gate.put(plane, sleeve, [sign * .03, .809, 0], [.457, 1.301, 1], [0, sign * quarter, 0]);
  }
  return gate;
}

export function travelators(m, place, overhead, { ramp, right, left }, ceiling) {
  const { x, z, width, yaw } = ramp;
  const wing = new Model();
  wing.box(m.charcoal, [0, ceiling / 2, 0], [4.145, ceiling, .423]);
  wing.box(m.steel, [0, .04, 0], [4.147, .08, .426]);
  for (let j = 0; j < 4; j++) {
    wing.box(m.frame, [j - 1.12, ceiling / 2, -.213], [.009, ceiling, .003]);
  }
  wing.rod(m.satin, [-1.39, .854, -.23], [-1.39, ceiling, -.23], .014);
  wing.box(m.frame, [-1.39, .921, -.24], [.106, .165, .055]);
  const extinguisher = m.print(128, 144, (ctx, w, h) => {
    ctx.fillStyle = '#fff9ee'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b51b1f'; ctx.fillRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = ctx.strokeStyle = '#fff9ee';
    ctx.beginPath(); ctx.roundRect(45, 46, 38, 75, [12, 12, 4, 4]); ctx.fill();
    ctx.lineWidth = 6; ctx.beginPath();
    ctx.moveTo(63, 53); ctx.lineTo(63, 29); ctx.lineTo(44, 29);
    ctx.moveTo(50, 20); ctx.lineTo(70, 30);
    ctx.bezierCurveTo(105, 30, 97, 66, 99, 84); ctx.stroke();
  }, .27);
  wing.put(plane, extinguisher, [-2.074, 2.047, -.043], [.131, .151, 1], [0, yaw, 0]);
  place('sortie-cloison', wing, { x: x - 1.774, z: right + .214 }, 4.151, .428, ceiling, {
    fixed: true, overhangs: [{ x: -1.39, z: -.242, w: .106, d: .057, base: .835, height: ceiling }],
  });
  const green = new Model();
  green.box(m.plain, [0, ceiling / 2, 0], [.691, ceiling, .123], undefined, 0x99c75c);
  place('sortie-angle', green, { x: x - .346, z: left - .067 }, .692, .13, ceiling, { fixed: true });
  const landing = new Model(), hall = new Model();
  const local = hall.child([x - .125, 0, z], [0, yaw, 0]);
  belts(landing, local, m, ramp);
  // The ribbed apron is walkable. Stop before the first handrail, across
  // the full opening, including the gaps along the walls.
  const rails = [-1, 1].flatMap(s => [-1, 1].map(t => ({
    x: s * ramp.halfLane + t * .65, z: .482, w: .099, d: .121, base: .081, height: .901,
  })));
  place('sortie-tapis', landing, { x: x - .125, z, yaw }, width - .01, .866, 1.04,
    { fixed: true, overhangs: rails });
  for (const [index, offset] of [0, 2 * ramp.halfLane].entries()) {
    place('sortie-portique-' + index, gates(m), { x: x - 1.48, z: z + offset, yaw: yaw - .172 },
      .147, .469, 1.46, { fixed: true });
  }
  corridor(local, m, ramp, ceiling);
  const banner = local.child([0, 2.533, 1.244]);
  banner.box(m.frame, [0, 0, 0], [2.096, .642, .119]);
  banner.box(m.plain, [0, 0, .006], [2.091, .635, .121], undefined, 0x88b03d);
  banner.put(plane, m.brand, [0, .003, .068], [1.593, .556, 1]);
  for (const s of [-1, 1]) banner.rod(m.satin, [s * .72, .32, 0], [s * .72, ceiling - 2.533, 0], .016);
  overhead.add(hall.finish('Manor Food · galerie des tapis roulants', false));
}
