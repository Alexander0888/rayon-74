import { studio } from './studio.js';

export const leaf = studio + /* glsl */`
  uniform vec3 tint;
  uniform float transmission, release;
  varying vec3 onBranch;
  varying float faceSide;
  varying vec3 mid;
  float line(float x, float width) {
    float aa = .57*fwidth(x);
    return (1.-smoothstep(width*.29,width+aa,abs(x)))*min(1.,width/max(.0001,aa));
  }
  void main() {
    vec3 V = normalize(toEye);
    bool top = faceSide >= 0.;
    vec3 N = normalize(normalV)*(gl_FrontFacing?1.:-1.);
    float u = st.x, t = st.y*2.-1.;
    float width = .014+.986*pow(max(0.,sin(3.14159265*u)),.85);
    vec2 q = vec2(u*79., t*11.5*width);
    vec4 cloud = noiseAt(.18*q+variation);
    vec4 grain = noiseAt(5.9*q+cloud.xy);
    vec4 fibre = noiseAt(1.57*q);
    vec2 oldUV = vec2((10.+492.*st.x)/1024.+.5*step(.5,variation),(182.-172.*st.y)/704.);
    vec3 old = texture2D(original,oldUV).rgb;
    float stem = line(q.y+.025*sin(17.*u),.31-.24*u);
    // Alternating spiral insertion, not mirror images across the midrib.
    float veins = 13.7*u-1.43*pow(abs(t),1.38) - .14*t - .26*sin(11.*u+1.4*t)
      + (t<0.?.37:.0) + .034*(fibre.g-.5) + .18*(cloud.r-.5);
    float distance = abs(fract(veins)-.5);
    float taper = (1.-smoothstep(.54,.99,abs(t)))*smoothstep(.02,.25,u);
    float branch = line(distance,.027-.017*abs(t))*taper;
    float groove = line(distance,.085)*taper;
    float ridge = line(abs(t)-.974,.018)*width;
    // Smaller veins fork away from the larger curved pairs. Break and
    // fade each branch before it reaches the next, leaving finer areoles.
    float away = fract(veins)-.5;
    float fork = abs(q.y)*.63-2.33*away + .21*sin(7.*away+q.x*1.44)+.07*(fibre.x-.5)+.28*cloud.y;
    float branches = line(fract(fork)-.5,.047)*taper*(1.-smoothstep(.17,.47,distance));
    float fine = abs(fract(veins*3.87+abs(q.y)*.97+.47*fibre.x)-.5);
    float network = line(fine,.055)*(.27+.79*groove)*taper;
    float cells = line(grain.z-.46,.041)*smoothstep(.12,.61,fibre.z);
    // Derive the slope of each vein in the leaf frame. The normal is
    // continuous across the midrib, also when the vein is subpixel.
    vec3 T = normalize(mid-N*dot(mid,N)), B = cross(N,T);
    float distanceToRib = (fract(veins)-.5);
    float widthRib = .041 + min(.12,.33*fwidth(veins));
    float ridgeSlope = bell(distanceToRib/widthRib)*distanceToRib/widthRib;
    float mainSlope = .063*q.y*bell(2.8*q.y);
    float folds = (.076*sin(6.28318*veins)*(.31+cloud.g)+.225*ridgeSlope)*taper*smoothstep(.01,.105,abs(t));
    vec2 surface = .082*(grain.yz-.5)+.064*(fibre.zx-.5)+.057*(old.rg-.5);
    float grooved = .047*network+.049*branch+.041*branches+.037*cells;
    N = normalize(N + (folds+surface.x+grooved)*T + (mainSlope+surface.y-.66*sign(t)*folds)*B);
    float dry = smoothstep(.943,.997,u+.009*(grain.r-.5))+.21*ridge;
    vec3 base = top ? vec3(.036,.105,.034) : vec3(.154,.238,.111);
    base *= mix(vec3(.76,.88,1.15),vec3(1.15,1.02,.9),variation);
    base *= mix(vec3(.77),tint, .34)+.17;
    float marbling = .46*(cloud.b-.5)+.267*(grain.x-.5)+.176*(fibre.y-.5)+.91*(old.b-.628);
    base *= 1.+marbling+.057*sin(5.4*t+6.*u);
    base = mix(base,vec3(.278,.363,.112),.47*stem+.111*branch+.049*network+.085*branches+.027*cells+.125*ridge);
    base = mix(base,vec3(.245,.138,.032),min(1.,dry*(.71+.47*cloud.w)));
    float spot = smoothstep(.8,.96,grain.b*.66+.34*fibre.r)*smoothstep(.29,.78,cloud.r);
    base += vec3(.183,.158,.093)*spot;
    float d = dot(N,L), view = saturate1(dot(N,V));
    vec3 toLight = transpose(bodyView) * L;
    vec3 closest = onBranch - toLight * min(0.,dot(toLight,onBranch));
    float rayRadius = length(closest * vec3(1.,1.062,1.));
    float shadeWidth = max(.4,-dot(toLight,onBranch)*.184*softness);
    float sky = smoothstep(32.-shadeWidth,32.+shadeWidth,rayRadius);
    float shadow = visibility(.0026) * mix(sky,1.,release);
    float thin = max(0.,1.-.83*stem-.44*branch-.091*network-.24*groove-.12*branches);
    float through = transmission*thin*max(0.,-d)*(.18+.82*shadow);
    vec3 diffuse = base*(.247+.102*N.y+.147*max(0.,dot(N,fill))
      + intensity*(.17+.98*shadow)*max(0.,d)+.31*max(0.,dot(N,edge)));
    diffuse += vec3(.134,.239,.061)*intensity*through*(.56+.73*cloud.r+.23*grain.x);
    // Warm light reflected up by the cheek just below the petiole.
    float bounce = sq(saturate1(32./length(onBranch))) * saturate1(dot(N,bodyView * -normalize(onBranch)));
    diffuse += vec3(.055,.019,.001) * bounce * intensity * (1.-release);
    vec3 r = reflect(-V,N);
    float wax = top?.148:.052;
    float spec = wax*(.17+.83*shadow)*(.7+.45*grain.g)*(.54*panel(r,.62)+.46*pow(saturate1(dot(r,L)),11.));
    vec3 gloss = warm*spec*intensity+vec3(.069,.085,.108)*pow(saturate1(dot(r,edge)),8.);
    gloss += (.012+.019*r.y)*pow(1.-view,2.)*vec3(.8,.96,1.3);
    gl_FragColor = printColour(diffuse + gloss*(1.-.48*dry));
  }
`;

export const wood = studio + /* glsl */`
  uniform float kind;
  void main() {
    vec3 V = normalize(toEye), N = normalize(normalV)*(gl_FrontFacing?1.:-1.);
    vec2 q = st*2.-1.;
    float r = length(q);
    vec4 slow = noiseAt(st*vec2(8.,3.));
    vec4 bark = noiseAt(st*vec2(81.,9.)+.61*slow.rg);
    vec4 fleck = noiseAt(st*vec2(153.,117.));
    float grain = .49*(slow.g-.5)+.68*(fleck.b-.5)+.97*(bark.x-.5);
    if (kind > 4.5 || (kind > 1.5 && kind < 3.5)) {
      vec2 p = local.xz + .46*local.y;
      grain = .64*(noiseAt(4.1*p).b-.5)+.54*(noiseAt(24.37*p).g-.5)+.47*(noiseAt(45.21*p).a-.5);
    }
    vec3 dye;
    if (kind < .5) {
      float scratch = smoothstep(.62,.86,bark.b*.61+.39*slow.y);
      dye = mix(vec3(.025,.067,.018),vec3(.111,.176,.047),.33+.54*slow.w);
      float rough = smoothstep(.53,.73,.51*bark.r+.26*slow.a+.23*fleck.g);
      dye = mix(dye,vec3(.257,.228,.163),.57*rough+scratch*.41+.34*smoothstep(.78,1.,st.y));
      dye *= .31+.69*smoothstep(.14,.29,st.y);
    } else if (kind < 1.5) {
      float ring = smoothstep(.74,.86,r+.091*grain);
      dye = mix(vec3(.765,.655,.462),vec3(.102,.109,.028),ring);
      float heart = 1.-smoothstep(.26,.54,r+.11*grain);
      dye *= .86+.115*sin(r*31.+2.4*grain)+.16*heart;
      float split = bell((q.y+.28*q.x+.015*grain)*43.)*smoothstep(.21,.62,q.x);
      dye *= 1.-.66*split;
    } else if (kind < 2.5) {
      float dry = smoothstep(.53,.98,st.y+.24*grain+.12*abs(q.x));
      dye = mix(vec3(.093,.146,.018),vec3(.27,.117,.028),dry);
      dye += vec3(.097,.067,.052)*bell(11.*q.x);
      dye *= .5+.41*st.y;
    } else if (kind < 3.5) {
      dye = mix(vec3(.137,.048,.012),vec3(.353,.193,.069),bell((r-.59)*4.6));
    } else if (kind < 4.5) {
      dye = mix(vec3(.068,.105,.019),vec3(.064,.129,.035),st.y);
      dye *= .49+.51*smoothstep(.11,.32,st.y);
    } else {
      dye = mix(vec3(.075,.107,.021),vec3(.216,.197,.067),slow.g);
      dye *= .27+.71*bell((st.y-.53)*3.18);
    }
    dye *= max(.21,1.+.83*grain);
    if (kind < .5) {
      float scar = smoothstep(.46,.72,.64*bark.y+.23*slow.x+.13*fleck.r);
      float cork = smoothstep(.69,.87,slow.r*.37+bark.a*.47+.23*fleck.x);
      dye = mix(dye,vec3(.182,.113,.043),.36*scar);
      dye = mix(dye,vec3(.49,.418,.289),.82*cork);
    }
    N = normalize(N + .151*(bark.xyz-.5)+.097*(fleck.xyz-.5));
    float shade = visibility(.00185);
    float direct = max(0.,dot(N,L));
    float spec = panel(reflect(-V,N),.84)*.042;
    vec3 finalLight = dye*(.234+.136*max(0.,dot(N,fill))+.38*max(0.,dot(N,edge))
      + intensity*direct*(.12+.97*shade)) + warm*spec*shade;
    gl_FragColor = printColour(finalLight);
  }
`;
