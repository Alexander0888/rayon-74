import { shelfValue } from './shelves.js';

// Add only the contribution of this case, after the shelf kit's own
// lighting. Its ink, relief, cut surfaces and geometry are left intact.
const varying = 'varying vec3 packPoint;\n';
const strip = `
  float py = packPoint.y;
  vec2 lineLamp = ${shelfValue("py", level => 'vec2(' + level.light.map(n => n.toFixed(4)).join(',') + ')')};
  float lampY = lineLamp.y - py;
  float lampZ = lineLamp.x + packPoint.z;
  float cone = lampY/max(.03,length(vec2(lampY,lampZ)));
  float wash = clamp(.14+.72*cone-.30*smoothstep(.66,.947,-packPoint.z),.0,1.);
  vec3 lampWhite = vec3(1.01,1.045,1.08);
`;

const shell = `
  // The line is reflected in the embossed plastic. The broad ceiling
  // lights catch the other side of the rim even at a grazing angle.
  vec3 toEye = normalize(vViewPosition);
  vec3 refl = reflect(-toEye, normal) * mat3(viewMatrix);
  float upward = smoothstep(.045,.29,refl.y);
  float diff = lampZ*refl.y - lampY*refl.z;
  float blur = min(.023,.7*fwidth(diff));
  float led = (1.-smoothstep(.002,.018+blur,abs(diff)))*upward;
  float beam = pow(max(0.,cos(12.0*refl.x+3.1*refl.y)),68.);
  float ceiling = 1.-smoothstep(.024,.086+blur,abs(refl.z-.43));
  float skyLine = upward*(.35*beam + .41*ceiling + .11*refl.y);
  float edgeSpark = (.23+.77*beam) * (.35+.65*upward) * roll;
  float gleam = .52*led + .55*skyLine + .76*edgeSpark;
  float window = smoothstep(.72,1.,abs(dot(toEye,normal)));
  diffuseColor.a = clamp(diffuseColor.a*.89 + .024*window + gleam*(.60+roll),.0,.84);
  outgoingLight = mix(outgoingLight, lampWhite, min(.82, gleam*1.63)) + vec3(.16*gleam);
`;

const kraft = `
  vec3 n = normal * mat3(viewMatrix);
  float low = 1.-smoothstep(.0,12.,cardboard.y);
  float curled = smoothstep(41.,49.,cardboard.y);
  float key = .68+.29*n.y+.075*n.x+.095*wash;
  outgoingLight *= vec3(1.0,.91,.815)*(key-.27*low+.16*curled);
  outgoingLight += vec3(.07,.059,.035)*curled*wash;
`;

const inside = `
  float spread = max(0.,(normal * mat3(viewMatrix)).y);
  vec3 bounce = lampWhite * (.13+.40*wash)*(.53+.47*spread);
  outgoingLight *= vec3(.93,.93,.91) + .73 * bounce;
`;

export function lightPackages(frame) {
  const coatings = { 'salad-ingredients': inside, 'salad-sample': inside, 'salad-food': inside, 'salad-print': 'outgoingLight *= vec3(.87,.86,.79)+lampWhite*.13*wash;',
    'salad-kraft': kraft, 'salad-pet': shell, 'salad-snap': shell, 'salad-window': shell };
  for (const { material } of frame.children) {
    const id = material.customProgramCacheKey();
    if (!Object.hasOwn(coatings, id)) continue;
    const original = material.onBeforeCompile;
    material.customProgramCacheKey = () => id + '-takeaway';
    material.onBeforeCompile = function(shader, renderer) {
      original.call(this, shader, renderer);
      shader.vertexShader = varying + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        packPoint = (instanceMatrix * vec4(transformed,1.)).xyz;
      `);
      shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>',
        strip + coatings[id] + '\n#include <opaque_fragment>');
    };
  }
}
