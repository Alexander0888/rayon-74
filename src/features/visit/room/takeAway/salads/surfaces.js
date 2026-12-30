import { foodMaterial } from '../../saladBowls/foodMaterial.js';
import { skin } from './serving.js';

// Retain the approved shader for the leaves, fresh tomato sections and
// egg. Only the added servings compile the following surface treatments.
const finish = `
  if (kind >= ${skin.lentil}.) {
    float fib = sin(st.y*29. + st.x*4. + sin(st.x*7.)*1.5 + mottle.g*2.);
    rough=.49;
    relief=.17;
    wet=.084;
    fresher+=.083*grain.r+.072*mottle.y+.043*cloudy;
    if (kind == ${skin.lentil}.) {
      float skinline=1.-smoothstep(.012,.086,abs(length(st*vec2(.86,1.))-.78+.042*mottle.x));
      fresher+=.083*fib*clear+.11*skinline+.16*grain.b;
      wet=.245;
      diffuseColor.rgb*=vec3(1.06,.954,.862);
      rough=.317;
      relief=.117;
    } else if (kind == ${skin.corn}.) {
      vec2 p=st+vec2(-.25,.27);
      float germ=1.-smoothstep(.13,.47,length(p*vec2(1.,.74))+.095*cloudy);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.86,.41),.39*germ);
      fresher+=.039*fib;
      diffuseColor.rgb*=vec3(1.08,.96,.79);
      relief=.079;
      rough=.28;
      glow=.034;
      wet=.18;
    } else if (kind == ${skin.carrot}.) {
      fresher+=.065*fib*clear+.11*mottle.x;
      diffuseColor.rgb*=vec3(1.25,.9,.34);
      ao=.51+.49*ao;
      rough=.395;
      relief=.12;
      wet=.067;
      glow=.014;
    } else if (kind == ${skin.chicken}. || kind == ${skin.fish}.) {
      float fibre=sin(57.*st.y + 4.*sin(2.*st.x+cloudy)+.9*grain.r);
      fresher+=.063*fibre*clear+.27*grain.r+.21*mottle.g;
      relief=.26;
      if(kind==${skin.fish}.) {
        wet=.23;
        rough=.317;
        ao=.19+.81*ao;
      } else wet=.093;
      if(kind==${skin.chicken}.) rough=.51;
    } else if (kind == ${skin.toast}.) {
      float pore=smoothstep(.18,.46,grain.x+.35*mottle.z);
      fresher+=.22*cloudy+.32*grain.r-.54*pore;
      rough=.87;
      relief=.66;
      wet=.009;
    } else if (kind == ${skin.grain}.) {
      // Broken highlights at approximately one millimetre across. The
      // finer grain texture is filtered together with the larger clumps.
      vec2 b=localMM.xz;
      if (length(b)>41. && localMM.y<51.) b=vec2(49.*atan(b.y,b.x),localMM.y);
      diffuseColor.rgb*=vec3(1.14,.94,.81);
      vec4 grit=texture2D(crumb,b*.00345)-.5;
      float ridge=1.-smoothstep(.025,.18,abs(grit.g+.28*grain.y));
      fresher+=.56*grit.r+.16*cloudy+.11*grain.x-.22*ridge;
      jitter=.75*grit.xyz+.16*mottle.xyz;
      rough=.62;
      relief=.47;
      wet=.047;
      glow=.026;
    } else if (kind == ${skin.shaving}. || kind == ${skin.rice}.) {
      fresher+=.24*grain.g+.09*cloudy+.053*fib;
      rough=.59;
      relief=.29;
      glow=.059;
    } else if (kind == ${skin.pasta}.) {
      fresher+=.09*fib*clear+.065*grain.r;
      ao=.21+.79*ao;
      diffuseColor.rgb*=vec3(1.09,1.03,.91);
      wet=.18;
      relief=.09;
      rough=.36;
    } else if (kind == ${skin.bresaola}.) {
      float fleck=smoothstep(.18,.48,grain.r+.3*mottle.z);
      float vein=abs(sin(9.*st.x+4.2*st.y+.83*mottle.g+.36*grain.x+sin(st.y*7.)));
      float thread=1.-smoothstep(.012,.092,vein+.11*mottle.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.62,.42),(.31*thread+.22*fleck)*clear);
      fresher+=.29*mottle.x+.16*grain.y+.28*cloudy;
      wet=.21;
      relief=.22;
      rough=.37;
    } else if (kind == ${skin.cucumber}. || kind == ${skin.olive}.) {
      wet=.235;
      rough=.248;
      relief=.10;
      glow=.042;
    } else if (kind == ${skin.rind}.) {
      float bumps=.40*grain.y+.23*mottle.x;
      fresher+=bumps+.1*cloudy;
      wet=.14;
      relief=.66;
      rough=.45;
    } else if (kind == ${skin.avocado}.) {
      float thread=1.-smoothstep(.012,.092,abs(sin(74.*st.x+4.*st.y+1.75*mottle.x)));
      fresher+=.18*grain.z+.19*cloudy+.034*fib-.238*thread*smoothstep(.04,.4,cloudy+grain.y)*clear;
      rough=.44;
      relief=.147;
      wet=.095;
    } else if (kind == ${skin.spinach}.) {
      float mid=1.-smoothstep(.012,.05,abs(st.x));
      float wave=sin(st.y*31.4-5.7*abs(st.x)-3.1*st.x*st.x+.25*cloudy);
      float vein=1.-smoothstep(.025,.18,abs(wave));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.69,.19),(.41*mid+.17*vein)*(1.-st.y));
      fresher+=.16*mottle.g+.081*wave+.092*cloudy;
      glow=.05;
      wet=.215;
      relief=.14;
      rough=.36;
    } else if (kind == ${skin.sauce}.) {
      fresher+=.10*grain.z+.18*mottle.g;
      wet=.38;
      relief=.12;
      rough=.28;
    }
  }
`;

export function servingMaterial(){
  const mat=foodMaterial(),base=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=> 'salad-ingredients';
  mat.onBeforeCompile=(shader,renderer)=>{
    base.call(mat,shader,renderer);
    const marker='diffuseColor.rgb *= fresher;';
    shader.fragmentShader=shader.fragmentShader.replace(marker,finish+marker);
  };
  return mat;
}
