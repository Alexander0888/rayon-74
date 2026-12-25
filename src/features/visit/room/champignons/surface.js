import * as THREE from 'three';
import { patches } from '../fourM/surface.js';
import { crateShadows } from '../choux/shelter.js';

const distant = new WeakMap();
const clamp = (t) => Math.min(1, Math.max(0, t));

// A single mushroom includes several surfaces (cap, collar, stalk, cut).
// Keep their UV islands together so an entire flush fits in one instance batch.
export function shape(name, build, rows = 4) {
  function level(far) {
    const mesh = patches();
    const seams = [];
    let start = 0;
    function add(tile, nx, ny, sample, reverse = false, closed = false) {
      mesh.add(
        nx,
        ny,
        (u, v) => {
          const [x, y, z, s = u, t = v, value = 1] = sample(u, v);
          if (tile == null) return [x, y, z, s, t, value];
          return [
            x,
            y,
            z,
            ((tile % 4) + 0.024 + clamp(s) * 0.952) / 4,
            1 - (Math.floor(tile / 4) + 0.024 + clamp(t) * 0.952) / rows,
            value,
          ];
        },
        reverse,
      );
      if (closed) for (let y = 0; y <= ny; y++) seams.push([start + y * (nx + 1), nx]);
      start += (nx + 1) * (ny + 1);
    }
    build(add, far);
    const geometry = mesh.finish();
    geometry.name = name;
    const normal = geometry.attributes.normal;
    const n = new THREE.Vector3(),
      b = new THREE.Vector3();
    for (const [a, step] of seams) {
      n.fromBufferAttribute(normal, a)
        .add(b.fromBufferAttribute(normal, a + step))
        .normalize();
      normal.setXYZ(a, n.x, n.y, n.z);
      normal.setXYZ(a + step, n.x, n.y, n.z);
    }
    return geometry;
  }
  const near = level(false);
  return build.length > 1 ? withDetailLevels(near, level(true)) : near;
}

export function withDetailLevels(near, far) {
  distant.set(near, far);
  return near;
}

// Instance positions stay local to the crate when it moves or is copied.
// Share immutable vertex buffers, but keep the light-map origin per crate.
function buffers(geometry) {
  const copy = new THREE.BufferGeometry();
  copy.name = geometry.name;
  copy.setIndex(geometry.index);
  for (const [key, attr] of Object.entries(geometry.attributes)) copy.setAttribute(key, attr);
  return copy;
}

export function covered(geometry) {
  return distant.get(geometry) ?? geometry;
}

export function finishDisplay(model, name, materials, crate = false, {
  distance = crate ? 1.62 : 2.76, hysteresis = 0.06,
} = {}) {
  const group = model.finish(name);
  const low = new THREE.Group(),
    high = new THREE.Group();
  const shaded = crate ? materials.flesh : materials.produce;
  for (const mesh of [...group.children]) {
    const food = mesh.material === shaded;
    const reduced = distant.get(mesh.geometry) ?? (food ? mesh.geometry : null);
    if (food) mesh.geometry = buffers(mesh.geometry);
    if (reduced) {
      const far = mesh.clone();
      far.geometry = food ? buffers(reduced) : reduced;
      low.add(far);
      high.add(mesh);
    }
  }
  const shade = crate ? materials.shade : materials.shadeBaskets;
  if (high.children.some((mesh) => mesh.material === shaded)) shade(high);
  high.children.forEach((mesh, i) => {
    const origin = mesh.geometry.attributes.binOrigin;
    if (origin) low.children[i].geometry.setAttribute('binOrigin', origin);
  });
  const levels = new THREE.LOD();
  low.visible = false;
  levels.addLevel(high, 0);
  levels.addLevel(low, distance, hysteresis);
  group.add(levels);
  return group;
}

function lit(stock, map, key, base, diffuse, props) {
  const m = stock.material({ map, vertexColors: true, toneMapped: false, roughness: 0.57, ...props });
  m.customProgramCacheKey = () => 'champignons-' + key;
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight = ${base} * diffuseColor.rgb + ${diffuse} * reflectedLight.directDiffuse
        + .667 * reflectedLight.indirectDiffuse + .62 * totalSpecular;
      #ifdef USE_BUMPMAP
        // Soft pin lights reflected in the damp caps and the waxy rind.
        vec3 ray = reflect(-normalize(vViewPosition),normal) * mat3(viewMatrix);
        float lobe = max(dot(ray,vec3(-.462,.852,-.246)), dot(ray,vec3(.395,.834,.384)));
        float gloss = pow(max(lobe,0.), 42.)*.047 + smoothstep(.986,.999,lobe)*.063;
        outgoingLight += vec3(1.,.982,.928)*gloss*min(vColor.r,1.);
      #endif
      #include <opaque_fragment>
    `,
    );
  };
  return m;
}

// Thin, almost colourless wrap. Creases and the long ceiling light are
// visible only where their reflections would meet the eye.
export function clearFilm(stock, crinkled = false) {
  const film = stock.material({ transparent: true, depthWrite: false, toneMapped: false, roughness: 0.15 });
  film.customProgramCacheKey = () => crinkled ? 'crinkled-film' : 'champignons-film';
  film.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 sheet; varying float phase;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      sheet = uv;
      phase = dot(instanceMatrix[3].xz,vec2(71.,103.));
    `,
      );
    shader.fragmentShader =
      'varying vec2 sheet; varying float phase;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 end = abs(sheet * 2. - 1.);
      float corners = smoothstep(.19,1.01,end.x * end.y);
      float tuck = sin(phase + dot(sheet,vec2(72.,124.)) + sin(sheet.y*27.)*1.7);
      float crease = sin(sheet.x*162. - sheet.y*102. + tuck);
      vec3 eye = normalize(vViewPosition);
      vec3 n = normalize(normal + vec3(tuck, crease, 0.) * (.009 + .164*corners));
      vec3 r = reflect(-eye,n) * mat3(viewMatrix);
      float sky = smoothstep(.13,.79,r.y);
      float edge = pow(1. - clamp(dot(eye,n),0.,1.),3.1);
      float strip = 1.-smoothstep(.002,.021,abs(r.x + .26*r.z - .18));
      float light = max(dot(r,vec3(-.347,.889,.298)),dot(r,vec3(.417,.866,-.278)));
      float glint = smoothstep(.9981,.9999,light) + .47 * strip * sky;
      // Fine diagonal seams appear at the corners where the wrap is pulled tight.
      float line = end.y - end.x*(.58 + .22*sin(phase)) - .13 + .013*crease;
      float creaseLight = (1.-smoothstep(.002,.032,abs(line)))*smoothstep(.37,.95,end.x);
      float seam = 1.-smoothstep(.003,.018,abs(end.y-.933 + .015*tuck));
      float shimmer = smoothstep(.945,1.,abs(crease*tuck)) * corners;
      outgoingLight = mix(vec3(.51,.55,.60),vec3(1.16),sky);
      diffuseColor.a = min(.86,.021+.44*edge+.85*glint+.117*corners
        + .48*creaseLight + .109*seam + .37*shimmer);
      ${crinkled ? `
        // Per-packet tension breaks up the ceiling reflections in taut,
        // nearly horizontal areas between the avocado halves and tray rim.
        float grain = sin(dot(sheet,vec2(148.,-73.)) + 3.1*tuck + phase);
        float ripple = sin(dot(sheet,vec2(31.,44.)) + .57*grain + phase);
        float glimmer = smoothstep(.876,1.,grain) * smoothstep(.48,.91,ripple);
        outgoingLight += vec3(.575*glimmer + .062);
        diffuseColor.a = min(.94, .93*diffuseColor.a + (.08+.4*corners)*glimmer
          + .066*abs(ripple*tuck) + .224*seam);
      ` : ''}

      #include <opaque_fragment>
    `,
      );
  };
  return film;
}

export function mushroomMaterials(stock, { print, skins }) {
  const relief = { bumpMap: skins, bumpScale: 0.00025 };
  const flesh = lit(stock, skins, 'flesh', 0.138, 0.7, { ...relief, roughness: 0.461 });
  const produce = lit(stock, skins, 'produce', 0.114, 0.677, { ...relief, roughness: 0.402 });
  return {
    flesh,
    produce,
    shade: crateShadows(stock, flesh, { textureName: 'champignons-contact', columns: 4, rows: 3 }),
    shadeBaskets: crateShadows(stock, produce, {
      textureName: 'courges-contact',
      columns: 1,
      rows: 1,
      width: 224,
      depth: 224,
      density: 181,
      height: 1.08,
    }),
    paper: lit(stock, skins, 'paper', 0.24, 0.56, { side: THREE.DoubleSide, roughness: 0.78 }),
    print: lit(stock, print, 'print', 0.655, 0.149, { roughness: 0.86 }),
    film: clearFilm(stock),
    green: stock.material({ color: 0x197c54, side: THREE.DoubleSide, roughness: 0.29, metalness: 0.088 }),
    charcoal: stock.paint(0x171719, 0.65),
    frame: stock.paint(0x404345, 0.44, 0.34),
    reed: stock.paint(0xe1bd8c, 0.81),
    cotton: stock.paint(0xf8efdb, 0.74),
  };
}
