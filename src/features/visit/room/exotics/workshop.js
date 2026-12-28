import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Model } from '../../model.js';
import { deck } from './layout.js';
import { boardStarts } from './explode/score.js';
import { wheels } from './assembly.js';
import { finishes } from './finishes.js';
import { runningGear } from './mechanics.js';
import { drillRail, makerPlate } from './plate.js';

// Nothing is allocated until a wheel is selected. The cache is local
// to this inspection so the last close can release all GPU resources.
function tooling() {
  const cache = new Map();
  function shape(key, build) {
    if (!cache.has(key)) {
      const geometry = build();
      geometry.name = key;
      cache.set(key, geometry);
    }
    return cache.get(key);
  }
  function block(model, material, at, size, bevel, angle) {
    const geometry = shape('Bloc ' + size + '/' + bevel, () => new RoundedBoxGeometry(...size, 1, bevel));
    model.put(geometry, material, at, undefined, angle);
  }
  function turn(model, material, at, profile, angle, steps = 48) {
    const geo = shape('Tour ' + steps + '/' + profile, () =>
      new THREE.LatheGeometry(profile.map(pair => new THREE.Vector2(...pair)), steps));
    model.put(geo, material, at, undefined, angle);
    return geo;
  }
  function cap(model, material, at, width, height) {
    const geometry = shape('Rivet', () => new THREE.SphereGeometry(1, 12, 8));
    model.put(geometry, material, at, [width, width, height]);
  }
  return { shape, block, turn, cap, dispose() { for (const g of cache.values()) g.dispose(); } };
}

function board(size, pine, drilled) {
  const geo = new RoundedBoxGeometry(...size, 2, pine ? .0013 : .0027);
  if (drilled) drillRail(geo,size[2]);
  const { position, normal, uv } = geo.attributes;
  const grain = [];
  const [long, broad, thin] = [0,1,2].sort((a,b) => size[b] - size[a]);
  for (let i = 0; i < position.count; i++) {
    const along = position.getComponent(i, long), across = position.getComponent(i, broad);
    const deep = position.getComponent(i, thin), end = normal.getComponent(i, long);
    const top = Math.abs(normal.getComponent(i, thin)) > .67;
    const side = Math.abs(end) > .67;
    const u = side ? across : along;
    const v = top ? across : deep;
    uv.setXY(i, .5 + u / (pine ? .68 : 1.35), .5 + v / (pine ? .22 : .213));
    grain.push(along, across, deep, end);
  }
  geo.setAttribute('grainAxis', new THREE.Float32BufferAttribute(grain, 4));
  return geo;
}

function joinery(low, p, m, kit) {
  const matrix = new THREE.Matrix4(), point = new THREE.Vector3(), q = new THREE.Quaternion(), scale = new THREE.Vector3();
  for (const mesh of low.children) {
    mesh.userData.parts.forEach((id, i) => {
      const kind = id.split('/')[0];
      if (!['deck','side','cross','crate','corner'].includes(kind)) return;
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(point, q, scale);
      point.y += deck;
      const node = p.part(id);
      const at = point.toArray(), size = scale.toArray();
      if (mesh.geometry.type !== 'BoxGeometry') {
        node.put(kit.shape('Clou', () => new THREE.SphereGeometry(1, 14, 8)),
          kind === 'corner' ? m.iron : m.steel, at, size, q);
      } else if (kind === 'corner') {
        kit.block(node, m.black, at, size, .0015, q);
      } else if (!id.endsWith('/shoe')) {
        // The joist terminates flush with the bottom of the seven boards.
        if (kind === 'cross') { size[1] = .0735; at[1] = .78325; }
        const pine = kind === 'crate';
        const drilled = id === 'side/front';
        const key = drilled ? 'Chêne percé ' : pine ? 'Sapin ' : 'Chêne ';
        const shape = kit.shape(key + size, () => board(size, pine, drilled));
        const color = new THREE.Color();
        if (mesh.instanceColor) mesh.getColorAt(i, color);
        node.put(shape, m.timber(mesh.material), at, undefined, q, color);
      }
    });
  }
  for (const [i, x] of [-.76,0,.76].entries()) {
    const cross = p.part('cross/' + (i + 1));
    for (let j = 0; j < 7; j++) {
      const z = -.45 + j*.15;
      for (const dx of [-.022,.022]) {
        kit.turn(cross, m.black, [x+dx,.7465,z], [[0,0],[.0065,0],[.0065,.0008],[.0054,.0017],[0,.0017]],
          [Math.PI,0,0], 16);
      }
    }
  }
}

// A few bolts share an iron batch with the sign clips. Split that batch
// on the temporary copy only. The source matrices and labels stay untouched.
function separate(stock) {
  const low = new THREE.Group();
  low.name = 'Châssis · départ';
  for (const mesh of [...stock.children]) {
    const ids = mesh.userData.parts;
    if (!ids) continue;
    const hardware = [], goods = [];
    ids.forEach((id, i) => (/^(bowl|edge)\//.test(id) ? goods : hardware).push(i));
    if (!hardware.length) continue;
    if (!goods.length) { low.add(mesh); continue; }
    function subset(indices) {
      const batch = mesh.clone();
      batch.count = indices.length;
      batch.userData.parts = indices.map(i => ids[i]);
      const matrix = new THREE.Matrix4(), tint = new THREE.Color();
      indices.forEach((i, j) => {
        mesh.getMatrixAt(i, matrix);
        batch.setMatrixAt(j, matrix);
        if (mesh.instanceColor) { mesh.getColorAt(i, tint); batch.setColorAt(j, tint); }
      });
      batch.boundingSphere = batch.boundingBox = null;
      return batch;
    }
    stock.add(subset(goods));
    low.add(subset(hardware));
    stock.remove(mesh);
    mesh.dispose();
  }
  stock.add(low);
  return low;
}

function pinLight({ x, y, z }, eye) {
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 } }, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `varying vec2 point;
      void main() {
        point = position.xy * 2.;
        vec4 p = modelViewMatrix * vec4(0.,0.,0.,1.);
        p.xy += position.xy * .208;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform float strength; varying vec2 point;
      void main() {
        float d = length(point);
        float star = exp(-21. * abs(point.y - point.x * .21)) * exp(-4.8 * d);
        gl_FragColor = vec4(vec3(1.,.68,.27), strength * (exp(-6.*d)+.56*star+exp(-28.*d)));
      }`,
  });
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  // A rear wheel seen through a front one presents the *inside* cap.
  const facing = eye ? Math.sign(eye.z - z) : Math.sign(z);
  flare.position.set(x, y - deck, z + facing * (facing === Math.sign(z) ? .085 : .055));
  flare.visible = false;
  return flare;
}

export function workshop(stock, wheel, eye) {
  const kit = tooling(), m = finishes(), model = new Model();
  const base = model.child([0, -deck, 0]);
  const low = separate(stock);
  joinery(low, base, m, kit);
  runningGear(base, m, kit);
  makerPlate(base, m, kit);
  const close = model.finish('Châssis · atelier');
  const freeLight = { value: 0 }, woodLight = { value: 0 }, lustre = { value: 0 }, borrowed = new Map();
  // Timber geometry is owned by this workshop, one batch per size.
  // Freeze the original stock coordinate used for the grain phase.
  for (const mesh of close.children) {
    // The central clamp is a hit surface for its hub but travels with
    // the spring. Keep the stage-01 mechanism address and ownership.
    mesh.userData.parts.forEach((id,i,ids) => {
      if (id.includes('/section/')) {
        const [rail,section] = id.split('/section/');
        (mesh.userData.sections ??= [])[i] = Number(section);
        ids[i] = rail;
        return;
      }
      if (!id.includes('/saddle/')) return;
      const [spring, end] = id.split('/saddle/');
      (mesh.userData.seats ??= [])[i] = 'wheel/' + spring.split('/')[1] + '-' + end;
      ids[i] = spring;
    });
    if (!mesh.geometry.hasAttribute('grainAxis')) continue;
    const seed = Float32Array.from(mesh.userData.parts, (_,i) => mesh.instanceMatrix.getComponent(i,14));
    mesh.geometry.setAttribute('grainOrigin', new THREE.InstancedBufferAttribute(seed,1));
    const cues = Float32Array.from(mesh.userData.parts, id =>
      id.startsWith('deck/') ? boardStarts[Number(id.slice(5))-1] : id === 'side/front' ? -3 : -2);
    mesh.geometry.setAttribute('liftAt', new THREE.InstancedBufferAttribute(cues,1));
    mesh.material.userData.freeLight = woodLight;
    mesh.material.userData.separatedTint = { value: mesh.userData.parts[0].startsWith('crate/')
      ? new THREE.Color(.757,.658,.592) : new THREE.Color(.459,.367,.322) };
  }
  // Keep all animation uniforms private. Neither the shop materials nor
  // the lighting on a duplicate cart can be changed by this inspection.
  const surfaces = [];
  let detached = false;
  stock.traverse(mesh => {
    const material = mesh.material;
    const wire = mesh.userData.parts?.every(id => id.endsWith('/wire') || id.endsWith('/stand'));
    if (!material?.userData.cartShelter && !wire) return;
    if (!borrowed.has(material)) {
      const copy = material.clone();
      copy.onBeforeCompile = material.onBeforeCompile;
      copy.customProgramCacheKey = material.customProgramCacheKey;
      copy.userData.freeLight = freeLight;
      if (wire) illuminateWire(copy,lustre);
      borrowed.set(material,copy);
    }
    surfaces.push({ mesh, material, lifted: borrowed.get(material) });
  });
  const selected = wheels.find(spec => spec.id === wheel);
  const flare = pinLight(selected, eye);
  const home = flare.position.clone();
  stock.add(close, flare);
  close.visible = false;
  const { smoothstep } = THREE.MathUtils;
  return {
    select(near) {
      low.visible = !near;
      close.visible = near;
    },
    update(p, phase, reduced, action) {
      if (detached !== Boolean(action)) {
        detached = Boolean(action);
        for (const {mesh,material,lifted} of surfaces) mesh.material = detached ? lifted : material;
      }
      freeLight.value = action?.freeLight ?? 0;
      woodLight.value = action?.wood ?? 0;
      lustre.value = action?.rim ?? 0;
      m.mechanism.value = action?.rim ?? 0;
      m.mount.value = action?.mount ?? m.rest;
      m.time.value = action?.time ?? 0;
      if (action) {
        flare.visible = action.pulse > 0;
        if (flare.visible) {
          flare.position.copy(action.pin);
          flare.material.uniforms.strength.value = action.pulse;
        }
        return;
      }
      flare.position.copy(home);
      const pulse = phase === 'opening' && !reduced ? smoothstep(p,.004,.036)*(1-smoothstep(p,.043,.158)) : 0;
      flare.visible = pulse > 0;
      flare.position.x = selected.x + .019 * smoothstep(p,0,.135) - .008;
      flare.material.uniforms.strength.value = pulse * .95;
    },
    dispose(release = material => material.dispose()) {
      flare.geometry.dispose();
      release(flare.material);
      kit.dispose();
      for (const material of borrowed.values()) release(material);
      m.dispose(release);
    },
  };
}

// Thin wire reflects an elongated bronze softbox once the load releases.
// Only the inspection copy sees this light; wire gauges remain unchanged.
function illuminateWire(material, lustre) {
  material.customProgramCacheKey = () => 'charrette-wire-studio';
  material.onBeforeCompile = shader => {
    shader.uniforms.lustre = lustre;
    shader.fragmentShader = 'uniform float lustre;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 look = normalize(vViewPosition);
      vec3 r = reflect(-look,normal);
      float softbox = pow(.5+.5*cos(dot(r,vec3(3.5,2.4,.83))),3.);
      float rim = 1.-max(0.,dot(normal,look));
      outgoingLight += lustre * (vec3(.125,.082,.053) +
        vec3(.319,.232,.142)*softbox + vec3(.17,.19,.228)*rim*rim);
      #include <opaque_fragment>
    `);
  };
}
