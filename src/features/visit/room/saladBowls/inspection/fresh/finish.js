// These materials share the same embedded grain texture and studio lights
// with the reference edition. Coordinates are local, in physical millimetres.
export const newCuts = `
    if (k<=3.) {
      float lace = smoothstep(.18,.88,abs(st.x));
      float veins2 = nearLine(sin(st.x*43.+2.*st.y+.78*flesh.b),.241);
      if(k==3.){
        tone=pow(max(tone,vec3(.00001)),vec3(.90,1.02,.91))*vec3(1.13,1.,1.);
        tone+=vec3(.039,.008,.016)*veins2;
      } else {
        vec3 pale=vec3(.982,1.028,.691);
        float green=clamp(1.12*(tone.g-tone.r)+.31*st.y+.1*clouds.g,0.,1.);
        if(k==2.){
          tone=mix(tone,pale,.161);
          tone*=vec3(1.04,1.125,.934);
        }else{
          tone*=mix(vec3(1.02,1.25,.86),vec3(.65,1.347,.682),green);
          tone+=vec3(.023,.056,.008)*(1.-green);
        }
        tone+=vec3(.045,.046,.031)*veins2*(.42+.4*lace);
      }
      ao=mix(.105,1.,ao);
      gloss+=.047;
      rough-=.039;
      scatter+=.037;
    }
  } else if(k==6.||k==7.){
    float face=smoothstep(-1.1,-.16,p.y);
    float mixYolk=smoothstep(.175,.806,bladeUV.z-6.);
    float seam=smoothstep(.602,.703,detailUV.y)*(1.-mixYolk);
    float strokes=p.x*.866+p.z*.49+.003*pulp.x;
    float drag=sin(strokes*23.4+.61*pores.r);
    float line=nearLine(sin(strokes*6.36+.167*pulp.r),.136);
    float colourFlow=.54+.279*clouds.g+.098*flesh.g;
    vec3 white=mix(vec3(.916,.86,.717),vec3(1.003,.98,.946),colourFlow+.19*face);
    float flake=smoothstep(.15,.56,pulp.x+.46*pores.b+.267*fine.x)*seam;
    float drift=smoothstep(.067,.363,clouds.x+.3*flesh.g+.154*pulp.b);
    float trace=seam*(.216+.29*drift+.23*strain+.518*flake);
    trace+=.175*drift*max(.01,1.-smoothstep(.99,1.35+flesh.r*.3,length(st)))*face;
    white=mix(white,vec3(1.042,.634,.121),clamp(trace,0.,.74));
    float split=nearLine(flesh.g+.21*pulp.r+.098*pores.g,.061)*smoothstep(.057,.351,clouds.b+.096*pores.g);
    float dull=nearLine(pulp.r+.28*pores.b+.157*fine.b,.078)*smoothstep(.1,.319,flesh.y);
    float finePiece=smoothstep(.145,.39,pores.r+.55*fine.g);
    float groove=detailUV.w;
    float centre=1.-smoothstep(.18,1.,length(st));
    vec3 yolk=mix(vec3(1.21,.285,.003),vec3(1.31,.665,.115),
      clamp(.613-.207*centre+.31*clouds.x+.23*flesh.r+.14*pulp.g+.173*finePiece,0.,1.));
    yolk.gb*=1.-.194*split-.146*dull-.169*groove;
    vec3 foodPigment=mix(white,yolk,mixYolk);
    tone=foodPigment;
    float shellDraw=nearLine(sin(strokes*2.78+.117*flesh.b+.073*pulp.r),.054)*hd;
    float whiteHeight=face*(.008*shellDraw+.0022*hd*drag+.0047*line+.003*pores.g+.008*pulp.x+.017*flesh.z+.019*flake);
    float yolkHeight=.06*pores.x+.036*fine.g+.012*dust.x+.067*finePiece-.096*split-.042*dull;
    height=mix(whiteHeight,yolkHeight,mixYolk);
    grain=mix(.023*strain+.008*line+.017*pores.g,.104*pores.b+.116*pulp.x+.098*fine.r-.078*split-.069*dull-.075*groove,mixYolk);
    scatter=mix(.33,.169,mixYolk);
    rough=mix(.258+.057*face+.039*pores.r,.826,mixYolk);
    gloss=mix(.226+.056*strain,.015,mixYolk);
    ao=mix(.765+.235*ao,.832+.168*ao,mixYolk);
  } else if(k==8.) {
    float knot=detailUV.w;
    float flow=p.y+.26*p.x+.09*p.z+1.57*sin(p.z*.48+.296*p.x)+.336*flesh.g;
    float strand=nearLine(sin(flow*3.68+sin(flow*2.04)+.38*pulp.r),.217);
    float sub=sin(flow*19.83+pulp.g*1.29+pores.x);
    float whey=smoothstep(-.21,.4,flesh.r+.377*pulp.x);
    height+=.011*strand+.002*sub*hd+.026*pulp.r+.013*pores.g+.031*flesh.x;
    tone=mix(vec3(1.078,1.024,.895),vec3(.998,.805,.463),.19*knot+.058*strand+.076*flesh.g);
    grain=.03*fine.g+.052*pores.g-.028*strand-.111*knot+.044*flesh.x;
    rough=.24+.029*strand-.037*whey;
    gloss=.332+.242*whey;
    scatter=.351;
    ao=.667+.333*ao;
  } else if(k==9.) {
    float abscission=1.-smoothstep(.041,.14,length(st)+.018*pores.x);
    tone=mix(vec3(.642,.004,.003),vec3(1.09,.025,.005),clamp(.632+strain*.51,0.,1.));
    tone=mix(tone,vec3(.383,.155,.019),abscission);
    height=.0054*pores.b+.008*pulp.r+.0011*hd*dust.r+.018*abscission*pulp.g;
    grain=.085*strain+.068*pores.y+.064*abscission*fine.r;
    rough=.189+.024*pulp.b+.231*abscission;
    gloss=.665;
    scatter=.183;
    ao=.33+.67*ao;
  } else if(k==10.){
    float r=length(st);
    float b=clamp(detailUV.w,0.,1.);
    float membrane=clamp(tone.r,0.,1.);
    float fibres=clamp(tone.b,0.,1.);
    float around=1.-smoothstep(.135,.414,r+.037*pulp.g+.057*flesh.r);
    float septum=membrane*(1.-smoothstep(.42,.77,r));
    float heart=smoothstep(.03,.934,septum*.963+around+.164*flesh.r+.113*pulp.g);
    float redEdge=smoothstep(.897,.992,r+.014*pores.b);
    float strands=sin(110.*r+pulp.r*4.5+pores.b*2.4);
    float small=smoothstep(.21,.384,pores.x+.61*fine.y+.29*pulp.b);
    float granule=smoothstep(.173,.481,fine.y+.267*dust.g);
    float vessel=nearLine(flesh.g+.289*pulp.b+.214*pores.r,.074)*smoothstep(.118,.41,clouds.g);
    vec3 fleshRed=mix(vec3(.642,.006,.003),vec3(1.064,.044,.013),clamp(.33+.467*strain+.24*vessel,0.,1.));
    vec3 pith=mix(vec3(1.061,.086,.015),vec3(1.28,.293,.079),.549+.374*pulp.g+.329*flesh.r+.154*strands);
    vec3 depth=mix(vec3(.273,.001,.0004),vec3(.539,.011,.001),.51+.46*strain);
    tone=mix(mix(fleshRed,pith,heart),depth,b);
    float halo=smoothstep(.04,.96,detailUV.z);
    tone=mix(tone,vec3(1.156,.206,.053),clamp(.592*fibres+.191*halo,0.,1.)*b);
    tone=mix(tone,vec3(.618,.003,.001),redEdge*.845);
    tone+=vec3(.107,.038,.012)*(small+.43*granule)*(1.-b);
    height=(.011*pores.x+.017*pulp.b+.006*fine.g+.014*small+.013*granule+.015*vessel)*(1.-.75*b);
    grain+=.17*strain+.067*small+.088*granule+.08*vessel;
    gloss=.312-.14*b+.179*granule;
    rough=.26-.042*small;
    scatter=.243;
    ao=.47+.53*ao;
  } else if(k==11.) {
    float deep=detailUV.w;
    float side=smoothstep(.63,.96,abs(st.x));
    float coat=1.-smoothstep(.31,.84,abs(detailUV.y-.642));
    vec3 golden=mix(vec3(1.,.112,.005),vec3(1.37,.691,.092),clamp(.973-.56*deep-.32*side+.15*flesh.b+.124*pores.x,0.,1.));
    float goldenEnd=coat*smoothstep(.17,.716,detailUV.y)*(1.-.617*deep);
    tone=mix(vec3(.926,.057,.001),golden,goldenEnd);
    height=.007*pores.x+.005*fine.r;
    rough=.227;
    gloss=.167;
    scatter=.25;
    ao=.951;
  } else if(k==12.) {
    float depression=tone.r, pith=tone.g, crack=tone.b;
    float network=nearLine(flesh.g+.267*pulp.g+.142*pores.b,.053)*smoothstep(-.15,.24,clouds.r+.2*pulp.r);
    float threads=nearLine(sin(p.z*2.11+sin(p.x*1.33)+1.72*flesh.b+.97*pulp.x),.206);
    float pores2=abs(pores.g+.33*fine.g);
    float skin=smoothstep(.401,.699,.497+.42*clouds.x+.376*flesh.x+.11*pulp.g);
    float trough=clamp(.916*depression+.697*crack+.283*network+.123*threads,0.,1.);
    vec3 roast=mix(vec3(.605,.251,.084),vec3(1.081,.623,.236),skin);
    float curl=st.y*7.61+(1.27*st.y+.43)*st.x+.37*sin(st.x*4.75+p.z*.21)+.19*flesh.b+.078*pulp.r;
    float seam=nearLine(sin(curl),.058+min(.16,fwidth(curl))*.32)*smoothstep(-.18,.196,flesh.r+.36*clouds.g);
    float branch=nearLine(sin(st.y*11.61+.93*st.x+1.15*sin(st.x*3.1+st.y)+.28*flesh.g+.131*pulp.b),.076);
    float split=branch*smoothstep(.04,.22,clouds.x+.316*pulp.g);
    vec3 kernel=mix(roast,vec3(.077,.014,.002),pow(trough,.871));
    kernel*=1.-.48*seam-.319*split;
    float fracture=smoothstep(.23,.82,pith+.332*pulp.g+.191*pores.r);
    tone=mix(kernel,vec3(1.114,.837,.478)*(.942+.309*pores.r),fracture);
    grain+=.197*strain+.21*pores.r+.183*pulp.r+.075*fine.g-.239*network-.141*threads;
    height=.028*fine.g+.035*pores.g+.053*pulp.x-.031*network-.018*threads-.055*crack+.019*pores2-.023*seam-.016*split;
    rough=.347+.125*fracture+.1*trough;
    gloss=.242-.126*fracture;
    scatter=.14;
    ao=.24+.76*ao;
  } else if(k==13.) {
    float toast=tone.r;
    float cut=smoothstep(.017,.533,tone.b);
    vec2 qf=vec2(p.x+.254*p.y,p.z*.712-.237*p.y)+vec2(.074,-.204)*onPlate.xz;
    vec4 weave=fleck(qf*.574+clouds.xy*.83);
    vec4 marbling=fleck(qf*vec2(2.165,1.588)+flesh.xz*.56+weave.rg*.733);
    vec4 strands=fleck(qf*vec2(8.61,4.594)+marbling.zx*.72+weave.rb*1.328);
    vec4 threads=fleck(qf*vec2(18.13,14.8)+strands.rg*.36);
    float fat=smoothstep(.169,.747,tone.g+.391*marbling.r+.41*weave.x+.106*pores.b+.126*strands.b+.09*clouds.x);
    float fibre=smoothstep(.13,.59,strands.r+.319*threads.y+.49*marbling.g);
    float tendon=smoothstep(.161,.547,marbling.g+.38*strands.x+.481*weave.g)*smoothstep(-.05,.351,clouds.r);
    float rim=smoothstep(.707,.97,abs(st.x)+.096*pores.g);
    float grill=smoothstep(.337,.936,toast+.32*flesh.g+.288*pulp.x+.187*pores.b-.127*cut);
    float crack=nearLine(weave.b+.431*marbling.x+.226*strands.g,.061)*smoothstep(.008,.354,flesh.r+.146*strands.r);
    float pore=marbling.b+.318*pores.x+.342*strands.g;
    float bubble=nearLine(pore,.091)*smoothstep(-.02,.31,weave.b);
    float glisten=smoothstep(-.063,.46,pulp.r+.38*pores.g+.183*fine.x+.263*strands.b);
    float lightness=clamp(.409+strain*.651+.109*cut+.127*fibre+.329*marbling.r+.174*weave.r,0.,1.);
    vec3 muscle=mix(vec3(.169,.003,.003),vec3(.995,.111,.032),lightness);
    vec3 adipose=mix(vec3(.892,.124,.014),vec3(1.24,.531,.232),.452+.563*strain+.077*fibre+.119*cut+.322*weave.r);
    tone=mix(muscle,adipose,clamp(fat+.433*tendon,0.,1.));
    vec3 amber=mix(vec3(.119,.002,.001),vec3(.917,.156,.008),clamp(.049+.671*fat+.27*pulp.g+.24*rim,0.,1.));
    tone=mix(tone,amber,.765*grill+.099*rim);
    tone+=vec3(.133,.056,.017)*fibre*(.37+.37*fat);
    tone=mix(tone,tone*vec3(.96,1.1,1.122)+vec3(.042,.014,.017),cut);
    grain+=.237*strain+.293*pores.r+.119*pulp.b+.244*marbling.r+.131*strands.g+.089*threads.b-.069*bubble-.237*crack;
    height=.019*pulp.r+.016*pores.g+.007*fine.r+.016*strands.x+.007*threads.x-.019*bubble-.031*crack+.009*tendon+.026*marbling.g;
    scatter=.074+.136*fat;
    rough=.276-.121*fat+.123*grill-.084*glisten+.089*cut;
    gloss=(.213+.571*fat+.292*glisten)*(1.-.376*grill);
    ao=.133+.867*ao;
  }
`;

export const bounce = `
  if(k==13.) {
    float seam=smoothstep(.175,.85,detailUV.w);
    float moisture=smoothstep(-.047,.412,flesh.g+.361*pores.y+.69*pulp.g);
    float key=pow(clamp(dot(reflected,normalize(vec3(-.63,.728,.218))),.001,1.),19.);
    float softbox=pow(clamp(dot(reflected,normalize(vec3(.46,.846,-.62))),.001,1.),53.);
    float beam=pow(clamp(dot(reflected,normalize(vec3(-.12,.99,-.25))),.001,1.),71.);
    float oil=.256+.533*seam+.421*moisture;
    float windowTop=smoothstep(.898,.999,dot(reflected,normalize(vec3(-.291,.89,-.44))));
    float flash=smoothstep(.966,.999,dot(reflected,normalize(vec3(.139,.814,-.568))));
    float spark=smoothstep(.073,.448,pores.r+.491*fine.g+.312*pulp.b);
    float sparkle=.057+.368*spark+.575*moisture;
    float highlight=dot(reflected,normalize(vec3(-.41,.955,-.376)));
    float lobe=pow(max(.001,highlight),8.)*.19+pow(max(.001,highlight),36.)*.7;
    float beads=smoothstep(.206,.453,pores.r+.35*fine.g+.648*pulp.z+.283*pores.g);
    float spangle=smoothstep(.141,.413,fine.r+.513*dust.g+.417*pores.b)*(.47+.53*hd);
    float line=smoothstep(.45,.78,reflected.y)*(1.-smoothstep(.033,.179,abs(reflected.z+.432+reflected.x*.236)));
    float direct=.28+.22*key+.32*softbox+.194*beam+.315*windowTop+.369*flash;
    float spot=(.008+.172*beads+.139*spangle)*direct*oil + (.062+.096*sparkle+.84*spangle*beads)*oil*(lobe+.533*line+.44*flash);
    float skinline=abs(reflected.x+.25*reflected.z+.24);
    float trace=(1.-smoothstep(.011,.104,skinline))*smoothstep(.43,.926,reflected.y);
    float glossMask=smoothstep(-.622,.337,flesh.g+.546*clouds.b+.076*pores.r);
    float fire=smoothstep(.832,.995,dot(reflected,normalize(vec3(-.218,1.,-.548))));
    float flare=smoothstep(.117,.42,fine.r+.31*pores.g+.32*dust.g+.347*pulp.y);
    spot+=glossMask*oil*(.344*trace+.218*fire)*(.36+.434*moisture+1.331*flare);
    glossFood*=.48;
    glossFood+=vec3(1.103,.942,.807)*spot*.865;
    lit*=vec3(1.072,.834,.637)*(.917+.147*seam);
    lit+=vec3(.091,.064,.004)*seam*(.316+moisture);
  }
  // White protein receives diffuse light through its volume. Do not let
  // visibility from above turn the curved side into a hard grey imprint.
  if(k==6.||k==8.) {
    vec3 subsurface = k==6.?vec3(1.02,.963,.839):vec3(1.031,.967,.818);
    float upFacing=smoothstep(-.67,.82,N.y);
    float coolCard=clamp(dot(N,normalize(vec3(.73,.1,.8))),0.,1.);
    vec3 bounce=subsurface*(.262+.061*upFacing)+vec3(.049,.051,.061)*coolCard;
    vec3 soft=lit*.69+bounce*diffuseColor.rgb*(.64+.36*ao);
    lit=mix(soft,lit,.35*upFacing);
    float film=smoothstep(-.13,.42,clouds.g+.473*flesh.g);
    if(k==6.) {
     float under=1.-smoothstep(-.82,.54,N.y);
     lit*=vec3(.906,.901,.886)*(.963+.059*film-.102*under);
     float stroke=sin(p.x*3.329+p.z*2.067+.38*pores.g+.61*flesh.r+1.071*clouds.z);
     glossFood+=vec3(.049,.047,.036)*film*smoothstep(.799,1.,stroke)*smoothstep(-.42,-.071,p.y);
     glossFood+=vec3(.087,.082,.069)*film*smoothstep(.77,.993,dot(reflected,normalize(vec3(-.44,.77,-.3))));
    }else{
      lit*=.814+.096*upFacing;
      glossFood*=1.045;
    }
  }
`;

// The liquid is separate geometry and bends over the seed pockets.
// Its highlights are in reflection space, never printed on the cut.
export const freshGel = `
    vec3 V=normalize(vViewPosition);
    vec3 R=reflect(-V,normal)*mat3(viewMatrix);
    float rim=pow(1.-clamp(abs(dot(V,normal)),0.,1.),2.);
    float box=smoothstep(.98,.9988,dot(R,normalize(vec3(-.28,.91,.319))));
    float streak=abs(R.x+.202*R.z-.427);
    float edge=(1.-smoothstep(.006,.042+min(.06,fwidth(streak)),streak))*smoothstep(.58,.961,R.y);
    float above=smoothstep(.976,.9994,dot(R,normalize(vec3(.11,.87,-.593))));
    float hot=smoothstep(.987,.9998,dot(R,normalize(vec3(-.529,.754,-.736))));
    float spec=.194*box+.077*edge+.158*rim+.451*above+.604*hot+.454*min(totalSpecular.r,1.);
    float film=clamp(detailUV.z,0.,1.);
    vec3 syrup=mix(vec3(.602,.007,.001),vec3(1.,.079,.002),film*.872);
    outgoingLight=mix(syrup,vec3(1.176,1.069,.945),clamp(spec,0.,1.));
    diffuseColor.a=clamp(detailUV.w*(.316+.721*spec+.096*film),0.,.96);
`;

// Roll off bright speculars before the lens adds its final contrast.
// The brightest curd folds should retain colour as well as the cut edge.
export const paleHighlights = `
  if (k==6. || k==8.) {
    float whitePoint = k==6.? .704 : .641;
    float span = .942 - whitePoint;
    vec3 highKey = max(vec3(0.), outgoingLight - whitePoint);
    outgoingLight = min(outgoingLight,vec3(whitePoint)) + span*(1.-exp(-highKey/span));
  }
`;
