// Local reflections of two tracks of lights and a strip over the aisle.
// Work in world space so the highlights travel when the visitor moves.
const highlights = `
  vec3 eye = normalize(vViewPosition);
  vec3 reflected = reflect(-eye, normal) * mat3(viewMatrix);
  float sky = smoothstep(.12, .68, reflected.y);
  float strip = (1. - smoothstep(.009, .068, abs(reflected.x + .237))) * sky;
  float spot = max(dot(reflected, vec3(-.445, .884, .143)), dot(reflected, vec3(.263, .894, -.362)));
  float shine = smoothstep(.984, .999, spot);
  float fresnel = pow(1. - clamp(dot(eye, normal), 0., 1.), 3.);
`;

const surfaceNoise = `
  float grainAt(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .103, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec4 noiseValues(vec4 v) {
    vec4 q = fract(v * .1031);
    q *= q + 33.33;
    return fract(2. * q * q);
  }
  float veins(vec3 p) {
    vec3 f = smoothstep(0., 1., fract(p));
    vec4 grid = dot(floor(p), vec3(1., 57., 113.)) + vec4(0., 1., 57., 58.);
    vec4 corners = mix(noiseValues(grid), noiseValues(grid + 113.), f.z);
    vec2 line = mix(corners.xz, corners.yw, f.x);
    return mix(line.x, line.y, f.y);
  }
`;

function finish(material, key, lighting, varyings = '', vertex = '') {
  material.customProgramCacheKey = () => 'olive-' + key;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      ${vertex}
    `);
    shader.fragmentShader = varyings + surfaceNoise + shader.fragmentShader.replace('#include <opaque_fragment>', `
      ${highlights}
      ${lighting}
      #include <opaque_fragment>
    `);
  };
  return material;
}

function clearShell(stock) {
  const plastic = stock.material({ roughness: .26, transparent: true, depthWrite: false, toneMapped: false });
  return finish(plastic, 'lid', `
    // Closely spaced flutes on the snap-fit rim. Fade them out below
    // a pixel, leaving a narrow highlight rather than a grey film.
    float angle = atan(shell.x, shell.z + .0001) * 106.;
    float flutes = 1. - smoothstep(.8, 3.1, fwidth(angle));
    float lip = smoothstep(.72, .92, shell.y);
    float ridge = (.85 + .15 * cos(angle) * flutes * lip) * shell.w * smoothstep(.362,.41,length(shell.xz));
    float wall = 1. - smoothstep(.86, .97, shell.y);
    float sparkle = strip * (.095 + .286 * ridge) + shine * (.108 + .62 * ridge);
    float edge = fresnel * (.226 + .261 * ridge);
    // Fine beads of oil catch the light inside the container, mainly
    // below the cap. Use object coordinates so they follow the packet.
    vec2 film = (shell.xz + vec2(.287, .5) * shell.y) * 65.;
    float drop = grainAt(floor(film));
    vec2 q = fract(film) - .5;
    float bead = smoothstep(.82, .98, drop) * (1. - smoothstep(.085, .158, length(q)))
      * (1. - smoothstep(.16, .53, length(fwidth(film))));
    float sparkleDot = smoothstep(-.06, .035, q.y + q.x * .5);
    float rim = smoothstep(.18,.76,ridge);
    outgoingLight = mix(vec3(.105,.132,.135), vec3(.9,.937,.961), .15 + .82 * sky);
    outgoingLight = mix(outgoingLight, vec3(sparkleDot), bead);
    outgoingLight += vec3(sparkle + .083 * rim);
    diffuseColor.a = min(.94, .027 + .039 * wall + .45 * ridge + sparkle + edge + .48 * bead);
  `, 'varying vec4 shell;\n', 'shell = vec4(position, uv.y);');
}

function skin(stock) {
  const material = stock.material({ roughness: .328, vertexColors: true, envMapIntensity: .58, toneMapped: false });
  material.userData.castShadow = false;
  return finish(material, 'skin', `
    // The small dark flecks are locked to the individual fruit, never to
    // screen pixels. The vertex colour shades the recessed flesh and stalk.
    vec3 p = fruitPoint;
    float detail = 1. - smoothstep(.011, .077, length(fwidth(fruitPoint)));
    float marble = veins(3.6 * p);
    float pore = veins(32. * p);
    float pigment = .924 + .20 * marble + detail * .236 * (pore - .5);
    float specks = smoothstep(.674, .944, veins(13.1 * p + .518 * pore)) * detail;
    float oil = (.54 * shine + .153 * strip) * smoothstep(.004, .09, max(vColor.r, vColor.g));
    vec3 skin = .123 * diffuseColor.rgb + .766 * totalDiffuse;
    skin *= pigment * mix(vec3(.904,.868,.82), vec3(1.047,1.075,1.017), marble);
    skin = mix(skin, vec3(.018,.039,.003), specks * seasoning.x);
    // Cured black olives have short dark folds across the skin.
    if (seasoning.y > .5) {
      float crease = veins(p * vec3(7.6, 4.3, 6.8) + marble * 1.3);
      float furrow = (1. - smoothstep(.01, .16, abs(crease - .49))) * detail;
      skin *= .89 + .064 * pore - .59 * furrow;
      oil *= 1. - .76 * furrow;
      totalSpecular *= 1. - .51 * furrow;
    }
    outgoingLight = skin + (.346 * totalSpecular + vec3(.93,.927,.871) * (oil + .027 * fresnel))
      * (1. + detail * (pore - .5) * 1.14);
  `, 'varying vec3 fruitPoint; varying vec2 seasoning;\n', 'fruitPoint = position * 78.; seasoning = uv;');
}

export function oliveMaterials(stock, atlas) {
  const print = stock.material({ map: atlas, roughness: .48, alphaTest: .39, toneMapped: false });
  // Photo ink already includes a soft light. Retain the black type even
  // where a ceiling spot catches the silver shoulder of the band.
  finish(print, 'print', `
    outgoingLight = diffuseColor.rgb * .66 + totalDiffuse * .29 + .21 * totalSpecular
      + vec3(.054 * shine + .023 * strip + .028 * fresnel);
  `);
  const brine = stock.material({ roughness: .32, toneMapped: false, transparent: true, depthWrite: false });
  finish(brine, 'marinade', `
    diffuseColor.a = .72 - .49 * depthInOil;
    outgoingLight = diffuseColor.rgb * (.14 + .078 * depthInOil) + .072 * totalDiffuse
      + vec3(.073 * strip + .167 * shine + .025 * fresnel);
  `, 'varying float depthInOil;\n', 'depthInOil = uv.y;');
  const contact = stock.material({ transparent: true, depthWrite: false, roughness: 1, toneMapped: false });
  // Keep the shadow under the brine and both under the clear shell, even
  // if two transparent batches swap their order as the camera moves.
  contact.userData.stockOrder = -2;
  brine.userData.stockOrder = -1;
  contact.customProgramCacheKey = () => 'olive-contact';
  contact.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec2 contactUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      contactUV = 2.0 * uv - 1.0;
    `);
    shader.fragmentShader = 'varying vec2 contactUV;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 p = pow(abs(contactUV), vec2(2.4));
      outgoingLight = vec3(.007, .004, .001);
      diffuseColor.a = .708 * (1. - smoothstep(.22, .97, p.x + p.y));
      #include <opaque_fragment>
    `);
  };
  return { plastic: clearShell(stock), print, flesh: skin(stock), brine, contact };
}
