import * as THREE from 'three';
import { tau } from '../../model.js';
import { wheels } from './assembly.js';

const forward = [Math.PI / 2, 0, 0];
const down = [Math.PI, 0, 0];

// A forged spoke with a narrow waist, two shoulders and relieved corners.
// The ends disappear into mortises, never through the running surface.
function spoke() {
  const positions = [], indices = [];
  const sections = [[.043,.017,.013],[.06,.021,.015],[.088,.0195,.014],[.15,.018,.013],
    [.255,.016,.012],[.337,.0157,.012],[.358,.018,.014],[.379,.019,.0145]];
  const edge = [[-.72,-1],[.72,-1],[1,-.66],[1,.66],[.72,1],[-.72,1],[-1,.66],[-1,-.66]];
  for (const [i, [y, w, d]] of sections.entries()) {
    for (const [j, [x, z]] of edge.entries()) {
      positions.push(x*w/2, y, z*d/2);
      if (i) {
        const a = i*8+j, b = i*8+(j+1)%8;
        indices.push(a-8, a, b, a-8, b, b-8);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function wheel(p, m, kit, { id, x, y, z }) {
  const side = Math.sign(z);
  const centre = p.child([x, y, z], [0, z < 0 ? Math.PI : 0, 0]);
  const rim = centre.part(id + '/rim'), hub = centre.part(id + '/hub');
  const end = centre.part(id + '/fastener');
  const zero = [0, 0, 0];
  kit.turn(rim, m.black, zero, [[.374,-.017],[.377,-.021],[.386,-.021],[.391,-.019],[.396,-.018],
    [.401,-.015],[.403,-.01],[.403,.01],[.401,.015],[.396,.018],[.391,.019],[.386,.021],
    [.377,.021],[.374,.017],[.373,.014],[.373,-.014],[.374,-.017]], forward, 144).userData.tread = true;
  for (const sign of [-1, 1]) {
    const bead = [0, 0, sign * .0205];
    const rotation = [sign * Math.PI / 2, 0, 0];
    kit.turn(rim, m.iron, bead, [[.374,-.004],[.387,-.004],[.3865,.0007],[.384,.002],
      [.378,.002],[.375,.0012],[.374,-.004]], rotation, 144);
    rim.put(kit.shape('Filet de jante', () => new THREE.TorusGeometry(.389, .00078, 6, 144)),
      m.steel, [0, 0, sign * .0198]);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * tau / 14;
    const ray = centre.part(id + '/spoke/' + (i + 1)).child(zero, [0, 0, -a * side]);
    ray.put(kit.shape('Rayon forgé', spoke), m.iron, zero);
    kit.block(ray, m.black, [0, .3645, 0], [.023,.021,.019], .0026);
    kit.block(ray, m.steel, [0, .356, 0], [.0219,.0023,.0186], .0008);
    kit.block(ray, m.black, [0, .055, 0], [.023,.02,.019], .0027);
    kit.block(ray, m.brass, [0, .064, 0], [.0216,.00175,.018], .00065);
    for (const sign of [-1, 1]) {
      kit.cap(ray, m.steel, [0, .3807, .0224 * sign], .00325, .0014);
      kit.cap(ray, m.brass, [0, .037, .0272 * sign], .00265, .00125);
    }
  }
  // A through-bore opens up behind the withdrawn nut. Leave half a
  // millimetre of radial play around the 18 mm spindle.
  kit.turn(hub, m.iron, zero, [[.0185,-.053],[.03,-.053],[.032,-.05],[.032,-.031],[.04,-.024],
    [.047,-.019],[.047,.019],[.04,.024],[.031,.032],[.031,.041],[.03,.043],[.020,.043],
    [.0185,.0415],[.0185,-.0525],[.0185,-.053]], forward, 72);
  for (const sign of [-1, 1]) {
    const rot = [sign * Math.PI / 2, 0, 0];
    kit.turn(hub, m.black, zero, [[.026,.013],[.051,.013],[.052,.015],[.052,.021],[.048,.024],
      [.045,.026],[.034,.026],[.033,.028],[.03,.029],[.026,.026],[.026,.013]], rot, 72);
    kit.turn(hub, m.brass, zero, [[.044,.024],[.047,.024],[.0465,.026],[.045,.0269],[.044,.026]], rot, 72);
    kit.turn(hub, m.steel, zero, [[.031,.031],[.033,.031],[.033,.035],[.031,.036],[.031,.031]], rot);
  }
  kit.turn(end, m.black, zero, [[0,.041],[.019,.041],[.02,.056],[.019,.067],[0,.067]], forward);
  kit.turn(end, m.steel, zero, [[.008,.064],[.023,.064],[.024,.065],[.024,.067],
    [.022,.068],[.01,.068],[.008,.064]], forward);
  kit.turn(end, m.brass, zero, [[.006,.068],[.019,.068],[.02,.069],[.02,.071],[.018,.073],
    [.014,.073],[.014,.074],[.006,.074],[.006,.068]], forward, 72);
  kit.turn(end, m.steel, zero, [[0,.073],[.011,.073],[.012,.074],[.012,.079],[.01,.081],[0,.081]], forward, 6);
  kit.turn(end, m.black, zero, [[0,.081],[.006,.081],[.006,.082],[.005,.083],[0,.083]], forward, 32);
  kit.block(end, m.steel, [0,0,.083], [.0076,.0013,.00044], .0002, [0,0,.78]);
}

// Three spring leaves follow the same bow as the photographed silhouette.
// The shorter leaves are captured between the two axle saddles.
function leaf(layer) {
  // Offset the same centreline along its normal, rather than fitting
  // three unrelated parabolas that could cross near the shackles.
  const curve = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(.532, .394), new THREE.Vector2(.834, .394), new THREE.Vector2(.876, .776),
  );
  function edge(depth) {
    const path = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40 * [1, .795, .555][layer];
      const tangent = curve.getTangent(t);
      path.push(curve.getPoint(t).addScaledVector(new THREE.Vector2(-tangent.y, tangent.x), depth));
    }
    return [...path.map(({ x, y }) => new THREE.Vector2(-x, y)).reverse(), ...path];
  }
  const start = layer * .0119;
  const shape = new THREE.Shape([...edge(start), ...edge(start + .00925).reverse()]);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: .011, bevelThickness: .0009, bevelSize: .00085, bevelSegments: 2, curveSegments: 28,
  }).translate(0, 0, -.0055);
}

export function runningGear(root, m, kit) {
  for (const spec of wheels) wheel(root, m, kit, spec);
  for (const x of [-.498, .498]) {
    const axle = root.part('axle/' + (x < 0 ? 'left' : 'right')).child([x,.398,0]);
    kit.turn(axle, m.iron, [0,0,0], [[0,-.444],[.018,-.444],[.018,-.33],[.023,-.319],[.023,.319],
      [.018,.33],[.018,.444],[0,.444]], forward);
    for (const sign of [-1,1]) {
      const rot = [sign*Math.PI/2,0,0];
      kit.turn(axle, m.black, [0,0,0], [[.02,.297],[.028,.297],[.03,.3],[.03,.328],
        [.028,.331],[.028,.337],[.017,.337],[.02,.297]], rot);
      for (const d of [.304, .323]) kit.turn(axle, m.brass, [0,0,0], [[.029,d],[.031,d],
        [.031,d+.0027],[.029,d+.0027]], rot);
    }
  }
  for (const sign of [-1,1]) {
    const side = sign > 0 ? 'front' : 'rear', z = .446 * sign;
    const spring = root.part('spring/' + side);
    const stay = spring.part('spring/' + side + '/stay');
    const section = i => root.part('rail/' + side + '/section/' + i);
    const rot = [sign*Math.PI/2,0,0];
    for (let layer = 0; layer < 3; layer++) {
      spring.put(kit.shape('Lame ' + layer, () => leaf(layer)), layer === 1 ? m.black : m.iron, [0,0,z]);
    }
    kit.block(stay, m.black, [0,.6,z], [.031,.38,.018], .003);
    kit.block(stay, m.iron, [0,.613,z+sign*.009], [.013,.288,.003], .0014);
    kit.turn(stay, m.black, [0,.41,z], [[0,0],[.024,0],[.024,.012],[.022,.014],[0,.014]], rot);
    kit.turn(stay, m.steel, [0,.41,z], [[0,.014],[.013,.014],[.012,.019],[0,.019]], rot, 6);
    for (const x of [-.498,.498]) {
      const saddle = spring.part('spring/' + side + '/saddle/' + (x < 0 ? 'left' : 'right'));
      kit.block(saddle, m.black, [x,.409,z], [.089,.055,.018], .005);
      for (const delta of [-.033,.033]) {
        kit.block(saddle, m.iron, [x+delta,.41,z], [.008,.066,.023], .0018);
        kit.cap(saddle, m.steel, [x+delta,.423,z+sign*.012], .0039, .0016);
      }
    }
    for (const x of [-.869,0,.869]) {
      // The centre saddle is recessed in the middle crossmember.
      const mount = x ? section(x < 0 ? 0 : 3) : root.part('cross/2/shoe');
      kit.block(mount, m.iron, [x,.769,z], [.068,.048,.031], .003);
      kit.turn(mount, m.steel, [x,.764,z], [[0,.015],[.011,.015],[.011,.019],[0,.02]], rot, 6);
      kit.cap(mount, m.brass, [x,.764,z+sign*.020], .005, .0018);
    }
    // Longitudinal rails are mortised into the three timber crosspieces.
    const bars = [[-.861,.118],[-.38,.676],[.38,.676],[.861,.118]];
    for (const [i, [x, width]] of bars.entries()) {
      kit.block(section(i), m.black, [x,.793,.441*sign], [width,.047,.04], .0025);
    }
    for (const [i, x] of [-.76,0,.76].entries()) {
      const cross = root.part('cross/' + (i + 1) + '/shoe');
      kit.block(cross, m.iron, [x,.745,.441*sign], [.099,.009,.061], .002);
      for (const dx of [-.028,.028]) {
        kit.turn(cross, m.steel, [x+dx,.741,.441*sign], [[0,0],[.009,0],[.009,.004],[.008,.006],[0,.006]], down, 6);
      }
      kit.block(cross, m.black, [x,.785,.506*sign], [.081,.063,.005], .002);
      for (const dx of [-.023,.023]) kit.cap(cross, m.steel, [x+dx,.783,.509*sign], .006, .0024);
    }
  }
}
