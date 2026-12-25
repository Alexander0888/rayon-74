// Subtle sheen on the folded steel and ABS. Use the fixture's local
// coordinates, so the grain follows moved or copied equipment.
export function powderCoat(material) {
  material.onBeforeCompile = (shader) => {
    const field = 'varying vec3 powderPoint;\n';
    shader.vertexShader =
      field +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n powderPoint = position;');
    shader.fragmentShader =
      field +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 ray = reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
      vec2 uv = powderPoint.xy + powderPoint.z * vec2(.53,1.7);
      float sheen = smoothstep(.22,.92,ray.y);
      float fleck = fract(sin(dot(floor(uv*2750.),vec2(78.233,12.9898)))*4424.94);
      float grain = (fleck - .5)*(1.-smoothstep(.0002,.0015,length(fwidth(uv))));
      float reflectivity = smoothstep(.002,.042,diffuseColor.g);
      vec3 ambient = vec3(.005,.0055,.006) + .004*cos(19.*powderPoint.y+ray.x*3.);
      outgoingLight *= .91+.18*grain;
      outgoingLight += reflectivity * (ambient + vec3(.009,.011,.014)*(sheen+.82*grain));
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

export function woundPlastic(material) {
  material.onBeforeCompile = (shader) => {
    const field = 'varying vec3 rollPoint;\n';
    shader.vertexShader =
      field +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n rollPoint = position;');
    shader.fragmentShader =
      field +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float x = abs(rollPoint.x);
      float y = rollPoint.y;
      float r = length(rollPoint.yz);
      vec2 p = vec2(x, y);
      float growth = sin(r*5403. + 2.2*sin(rollPoint.z*451.+y*310.));
      float occluded = smoothstep(.006,.04,y)+.53*smoothstep(.109,.134,x);
      float shadow = (1.-smoothstep(.017,.035,x+abs(y)*.8));
      float punch = abs(length(p-vec2(.087,.001))-.0058);
      float circle = 1.-smoothstep(.0,.00052,punch);
      float detail = 1.-smoothstep(.0002,.0016,length(fwidth(p)));
      float ridges = .07 * growth * smoothstep(.129,.131,x) * detail;
      float wash = sin(y*268.+28.*x)*.04 + .013*sin(392.*y+697.*x);
      outgoingLight *= 1. + ridges + wash - .32*occluded - .28*shadow;
      outgoingLight += vec3(.12,.126,.154)*circle*detail;
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

// One texture carries both the LCD and an unlit sample label. The glass
// picks up shallow reflections without compromising the weight readout.
export function screenGlass(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye,normal)*mat3(viewMatrix);
      float rim = pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float strip = 1.-smoothstep(.02,.22,abs(ray.x-.29*ray.z+.34));
      vec3 glare = vec3(.8,.91,1.) * (.004 + .072*rim + .026*strip*strip);
      vec3 lcd = diffuseColor.rgb*vec3(.91,.985,1.) + glare;
      vec3 paper = diffuseColor.rgb*.53 + .32*min(vec3(1.),outgoingLight);
      outgoingLight = mix(lcd,paper,step(.836,vMapUv.x));
      #include <opaque_fragment>
    `,
    );
  };
  return material;
}
