import { DoubleSide } from 'three';
import { caseProfile, saladShelves, shelfValue } from './shelves.js';

// Reflections are evaluated in the cabinet frame, so they move with the
// camera and continue around a mitre without a second scene render.
function finish(stock, name, options, light) {
  const material = stock.material({ toneMapped: false, ...options });
  material.customProgramCacheKey = () => 'takeaway-' + name;
  material.onBeforeCompile = shader => {
    const vary = 'varying vec3 cupboard; varying vec2 uvPad; varying float bayJoint;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      cupboard = (instanceMatrix * vec4(transformed,1.)).xyz;
      uvPad = uv;
      // End boards are split at 550 / 1250 mm. Compensate for the
      // different bumper overhang at the square and mitred ends.
      bayJoint = abs(modelMatrix[0].z)>.95 ? -sign(modelMatrix[0].z) *
        ${(.35-(caseProfile.bumper*Math.tan(Math.PI/8)-.015)/2).toFixed(7)} : 0.;
    `);
    shader.fragmentShader = vary + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 sight = normalize(vViewPosition);
      vec3 mirror = reflect(-sight,normal) * mat3(viewMatrix);
      float height = cupboard.y;
      float depth = ${((caseProfile.rear - caseProfile.bumper) / 2).toFixed(4)} - cupboard.z;
      float grazing = pow(1.-clamp(dot(sight,normal),0.,1.),3.);
      ${light}
      #include <opaque_fragment>
    `);
  };
  return material;
}

const reflections = `
  float along = cupboard.x + .48*mirror.x;
  float hot = pow(max(0., cos(7.62*along+2.4*mirror.z)),38.);
  float cool = pow(max(0., cos(5.13*along-.82*mirror.z)),21.);
  float streak = .5+.5*cos(12.9*mirror.y+2.1*mirror.x);
  float satin = .48+.23*streak+.16*cos(mirror.x*11.+4.1*mirror.y);
`;

const shelf = reflections + `
  float lamp = ${shelfValue("height", level => level.light[0].toFixed(4))};
  float gap = ${shelfValue("height", level => level.clearance.toFixed(4))};
  float wash = exp(-5.*abs(depth-lamp));
  float lightDistance = abs((lamp-depth)*mirror.y - gap*mirror.z);
  float line = 1.-smoothstep(.003,.024+fwidth(lightDistance),lightDistance);
  float shine = smoothstep(.005,.5,mirror.y)*line;
  float shade = 1.-.54*smoothstep(.74,.946,depth);
  float brush = sin(1831.*depth + 2.*sin(along*147.)) * (1.-smoothstep(.0007,.0025,fwidth(depth)));
  vec3 steel = mix(vec3(.055,.056,.069), vec3(.125,.148,.187),wash);
  steel += vec3(.003*brush) + vec3(.15,.22,.32)*shine + vec3(.136,.115,.08)*hot*.35;
  // Flush mechanical joints stop on the mitre, never above the support.
  float dx = cupboard.x - bayJoint;
  float joint = abs(dx - 1.25*round(dx/1.25));
  float aa = min(.01,fwidth(joint));
  float seam = 1.-smoothstep(.0003,.001+aa,joint);
  outgoingLight = (steel*(satin+.48)+.06*min(totalSpecular,vec3(.6))) * shade *
    (1.-.74*seam*.001/(aa+.001));
`;

const satin = reflections + `
  float brush = .012*sin(height*3060.+sin(cupboard.x*7.))*(1.-smoothstep(.0002,.0019,fwidth(height)));
  float glint = (.45+.55*streak)*(hot*.69+cool*.28);
  vec3 reflected = mix(vec3(.105,.101,.11),vec3(.48,.50,.57),satin);
  outgoingLight = diffuseColor.rgb*(reflected+vec3(brush)+vec3(.86,.78,.64)*glint+
      .23*grazing+.19*min(totalSpecular,vec3(.62)));
`;

const liner = `
  // Staggered punched holes, with a small folded highlight at the rim.
  // The perforation follows the cabinet, including the two 90° returns.
  vec2 p = cupboard.xy / .0072;
  vec2 grad = fwidth(p);
  p.x += .5*mod(floor(p.y),2.);
  vec2 uvHole = fract(p)-.5;
  float hole = length(uvHole);
  float aa = .5*max(grad.x,grad.y)+.015;
  float ink = smoothstep(.22-aa,.22+aa,hole);
  float bevel = smoothstep(.22-aa,.22+aa,hole)*(1.-smoothstep(.285-aa,.285+aa,hole));
  float ledY = ${shelfValue("height", level => level.light[1].toFixed(4))};
  float fall = smoothstep(.015,.206,ledY-height);
  float bright = .73+.24*cos(cupboard.x*4.9+9.6*mirror.x)+.07*mirror.y;
  vec3 steel = mix(vec3(.009,.009,.016),vec3(.069,.080,.101),fall)*bright;
  if (height > ${caseProfile.diffuser} - .0001) {
    float low = smoothstep(${caseProfile.diffuser},${caseProfile.underside},height);
    steel = mix(vec3(.057,.064,.073),vec3(.017,.019,.025),low)*bright;
  }
  vec3 enamel = mix(vec3(.002,.002,.004),steel,ink) + max(0.,uvHole.y)*bevel*.094;
  outgoingLight = mix(enamel,steel*.81,smoothstep(.43,1.4,aa));
`;

const glass = `
  float strip = 1.-smoothstep(.008,.047,abs(mirror.y-.33));
  float glint = pow(max(0.,cos(11.2*mirror.x + 2.4*cupboard.x)),60.);
  float streak = strip*(.29+.71*glint);
  outgoingLight = mix(vec3(.065,.117,.109),vec3(.82,.91,1.),.21+.47*streak+.2*glint);
  diffuseColor.a = .027 + .112*grazing + .142*streak + .025*glint;
`;

export function coldFinishes(stock, shared) {
  const panel = stock.textures?.['4m-counter'] ?? shared.wood.map;
  const fascia = stock.textures?.['4m-fascia'] ?? panel;
  const oak = (name, map, strength) => finish(stock, name, {
    map, bumpMap: map, bumpScale: .00036, roughness: .68,
  }, `
    float shadow = height < .50 ? 1.-.65*smoothstep(.386,.466,height) : 1.;
    float face = .94+.06*sin(cupboard.x*5.3) + .28*smoothstep(.27,.78,mirror.y);
    outgoingLight = (diffuseColor.rgb*vec3(1.04,.88,.75)*${strength}*face
      + min(totalSpecular,vec3(.18))*.28)*shadow;
  `);
  return {
    endPanel: finish(stock,'black-end',{color:0x201e21,side:DoubleSide,roughness:.24},reflections+`
      float light = .39 + .53*satin + .57*hot + .34*cool;
      outgoingLight = vec3(.011,.010,.013)*light + .044*grazing + .12*min(totalSpecular,vec3(.24));
    `),
    wire: finish(stock, 'enamel', {color:0x1f1a18,roughness:.26,metalness:.55}, `
      float rim = pow(max(0.,mirror.y),16.);
      float gleam = 1.-smoothstep(.0,.070+fwidth(mirror.z),abs(mirror.z-.47));
      outgoingLight = vec3(.003,.0027,.0036) + vec3(.11,.11,.14)*rim +
        vec3(.048,.055,.072)*gleam + .08*grazing + .23*min(totalSpecular,vec3(.56));
    `),
    wireShade: finish(stock, 'wire-foot', { color:0x151118, transparent:true, depthWrite:false }, `
      vec2 v = abs(uvPad-.5)*2.;
      float edge = max(v.x,v.y);
      float ao = 1.-smoothstep(.65,1.,edge);
      float wire = 1.-smoothstep(.0,.13,abs(edge-.72));
      diffuseColor.a = .27*ao + .18*wire;
      outgoingLight = vec3(.005,.004,.007);
    `),
    railPost: stock.material({color: 0x474852, roughness: .44, metalness: .43}),
    ticketRail: finish(stock, 'ticket-rail', {roughness:.28}, reflections + `
      outgoingLight = vec3(.58,.62,.70)*(.69+.35*streak)+vec3(.22*cool+.35*hot);
    `),
    tags: tickets(shared),
    planks: oak('planks', panel, '.69'),
    cap: oak('oak-rail', fascia, '1.63'),
    lettering: stock.material({ color: 0x171419, roughness: .59, toneMapped: false }),
    brushed: finish(stock, 'brushed', { roughness: .35, metalness: .41 }, satin),
    liner: finish(stock, 'punched', { roughness: .46 }, liner),
    deck: finish(stock, 'shelf', { roughness: .43, metalness: .25 }, shelf),
    pane: finish(stock, 'clear', { transparent: true, depthWrite: false, roughness: .08,
      side: DoubleSide, forceSinglePass: true }, glass),
    glassLip: finish(stock, 'glass-rim', { transparent: true, depthWrite: false, roughness: .13,
      opacity: .48, side: DoubleSide, forceSinglePass: true }, reflections + `
      outgoingLight = mix(vec3(.009,.067,.045),vec3(.69,.84,.88),.066+.25*streak+.12*cool+.36*hot);
      diffuseColor.a = .33 + .35*grazing + .17*hot;
    `),
    edge: stock.material({ color: 0x76978b, transparent: true, opacity: .53, depthWrite: false,
      roughness: .16, metalness: .25, toneMapped: false }),
    rail: finish(stock, 'rail', { roughness: .31, metalness: .41 }, reflections + `
      float t = height - (height < .86 ? ${(saladShelves[1].y-.033).toFixed(4)} :
        height < 1.08 ? ${(saladShelves[2].y-.033).toFixed(4)} : ${(saladShelves[3].y-.033).toFixed(4)});
      float lower = exp(-abs(t-.006)*274.);
      float edge = exp(-abs(t-.027)*630.);
      float band = .065+.31*lower+.085*edge;
      float brush = .015*sin(t*3260.)*(1.-smoothstep(.0003,.002,fwidth(t)));
      vec3 base = vec3(.84,.88,1.06)*(band+brush+.038*streak);
      outgoingLight = base + (.32+lower)*(.052*cool+vec3(.48,.36,.25)*hot) + .09*grazing;
    `),
  };
}

// Only the tickets visible on 28/113731 and 29/113815. These belong to
// dressings and cutlery, never to the salad immediately behind a rail.
function tickets(shared) {
  if (!shared.print) return;
  return [
    ['Caesar Dressing 60g', '', '–.95'],
    ['Curry & Mango Dressing', '60g', '–.95'],
    ['Mustard & Honey', 'Dressing 60g', '–.95'],
    ['SET EN BOIS', 'FOURCHETTE / COUTEAU', '–.20'],
    ['SET CUILLÈRE EN BOIS', 'AVEC SERVIETTE', '–.15'],
  ].map(([name, size, price]) => shared.print(384,180,(ctx,w,h) => {
    ctx.fillStyle='#f6f4ed'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#231f20';
    ctx.font='500 21px Arial,sans-serif';
    ctx.fillText(name,14,32,270);
    ctx.fillText(size,14,56,270);
    ctx.font='bold 45px Arial,sans-serif';
    ctx.textAlign='right';
    ctx.fillText(price,285,121);
    // Narrow hatch hint, no real stock code.
    for (let i=0; i<31; i++) ctx.fillRect(301,21+i*4.2,48,i%5 === 2 ? 3 : 1.6);
    ctx.fillStyle='#797875'; ctx.fillRect(14,159,251,1.2);
  },.18));
}
