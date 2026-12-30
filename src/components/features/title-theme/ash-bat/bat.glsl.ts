/** The bat's skin (painted once into a picture) and the woodland light on it. */
import { GLSL_COMMON } from "../kit";


/** The mesh rolled out flat: u round it, v along its skin. */
export const SKIN_VERT = `#version 300 es
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec2 aUv;layout(location=3) in float aDent;
out vec3 vP;out vec2 vUv;out float vDent;
void main(){vP=aPos;vUv=aUv;vDent=aDent;gl_Position=vec4(aUv*2.-1.,0.,1.);}`;

/**
 * Old ash. The year rings are real ones, cut by the turned shape: straight lines where the saw went across them, flames
 * where it ran along, arcs on the end. Then what happened to it: varnish left in patches, grey bare wood, bruises, a
 * drying crack, two rings of mustard paint, a mend of waxed twine, black tape over an older canvas one.
 * rgb = square root of the colour, a = height.
 */
export const SKIN_FRAG = `#version 300 es
precision highp float;
in vec3 vP;in vec2 vUv;in float vDent;uniform float uTime;out vec4 o;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
float band(float y,float a,float b,float e){return smoothstep(a-e,a+e,y)*smoothstep(b+e,b-e,y);}
void main(){
 float y=vP.y,r=max(length(vP.xz),.002),f=vUv.x*6.28318;vec3 p=vP;vec3 q=vec3(cos(f)*r,y,sin(f)*r);
 float coarse=fbm(p*vec3(26.,11.,26.)+3.),fine=fbm(p*vec3(190.,120.,190.)),mid=fbm(p*vec3(64.,30.,64.)+11.);
 // Rings of the tree, its heart a hand's width away.
 float d=length(p.xz+vec2(.150,.035))+.011*(vnoise(vec3(p.xz*8.,y*2.1))-.5)+.0025*(vnoise(vec3(p.xz*30.,y*9.))-.5);
 float ring=fract(d*178.),early=smoothstep(.0,.07,ring)*smoothstep(.50,.10,ring);
 float cap=smoothstep(.985,.996,y);
 float streak=vnoise(vec3(p.x*820.,y*mix(17.,820.,cap),p.z*820.)),pore=smoothstep(.50,.72,streak)*early;
 float fibre=vnoise(vec3(p.x*430.,y*7.,p.z*430.)+7.);
 vec3 c=mix(vec3(.330,.205,.098),vec3(.112,.060,.027),early*.88);c*=.66+.62*fibre;
 float h=.5+.05*(fibre-.5)-.10*pore-.03*early;
 c*=1.-.60*pore;
 // Bare and grey where the varnish went, dark where it stayed.
 float worn=smoothstep(.36,.60,coarse+.22*smoothstep(.62,.9,y)+.10*(mid-.5));
 c=mix(c,c*vec3(.44,.31,.21),(1.-worn)*.9);
 c=mix(c,dot(c,vec3(.45,.40,.15))*vec3(1.22,1.10,.94),worn*.62);
 // Hands, sweat and earth.
 float grime=smoothstep(.46,.74,fbm(p*vec3(38.,24.,38.)+31.));
 c=mix(c,vec3(.045,.032,.021),grime*mix(.62,.40,smoothstep(.4,.8,y))+.30*smoothstep(.50,.34,y)*(.4+fine));
 // Bruises: crushed fibres, pale at the lip, dirt in the middle.
 float speck=smoothstep(.60,.80,vnoise(vec3(p.x*150.,y*58.,p.z*150.)+17.))*smoothstep(.45,.70,mid)*smoothstep(.60,.76,y);
 c=mix(c,vec3(.36,.27,.17)*(.55+.7*fibre),speck*.6);h-=.10*speck;
 float bash=smoothstep(.05,.7,vDent+.35*(vnoise(vec3(p.x*210.,y*44.,p.z*210.)+3.)-.5)*step(.01,vDent));
 c=mix(c,vec3(.034,.025,.018),bash*(.30+.55*fine));h-=.16*bash*fine;
 // Long scrapes, across the grain a little.
 vec2 u=vec2(f*r,y);float sc=0.;for(int i=ZERO;i<5;i++){float k=float(i);vec2 a=vec2(.02+.045*k,.60+.075*k);float s=sin(k*2.4+1.)*.35;vec2 e=u-a;e=vec2(e.x-e.y*s,e.y);sc=max(sc,smoothstep(.0016,.0,abs(e.x+.0012*sin(e.y*160.)))*smoothstep(.050+.01*k,.02,abs(e.y)));}
 c=mix(c,vec3(.34,.255,.16),sc*.6);h-=.10*sc;
 // The crack: it dried out in some barn, and runs off the end.
 float w=f-1.02-.10*sin(y*21.)-.05*sin(y*63.+1.),open=smoothstep(.665,.80,y)*(1.-.65*cap);
 float gap=smoothstep(.0021*open+.0004,.0,abs(w*r))*step(.0005,open)*smoothstep(.003,.009,r),shoulder=smoothstep(.0085,.0,abs(w*r))*open;
 c=mix(c,vec3(.25,.19,.125),shoulder*.35);c=mix(c,vec3(.008,.006,.005),gap);h-=.42*gap+.06*shoulder;
 float side=f-3.9-.12*sin(y*17.);float hair=smoothstep(.0011,.0,abs(side*r))*band(y,.42,.66,.03);c*=1.-.8*hair;h-=.2*hair;
 // Two rings of paint somebody gave it: mustard, chipped down to the wood along the grain.
 float paint=max(band(y+.0015*sin(f*2.),.470,.514,.0009),band(y+.0012*sin(f+2.),.5245,.5325,.0008));
 float hold=smoothstep(.45,.52,mid*.7+.36*vnoise(vec3(p.x*260.,y*26.,p.z*260.)+5.)+.05*sin(f+1.));
 vec3 mustard=vec3(.300,.185,.042)*(.70+.45*coarse)*(1.-.45*grime);c=mix(c,mustard,paint*hold);h+=.10*paint*hold;
 // End grain drinks dirt.
 c=mix(c,c*vec3(.60,.52,.43),cap*.85);float star=smoothstep(.0011,.0,abs(fract(f*.95+.1*sin(r*160.))-.5)*r*.9)*smoothstep(.004,.02,r)*cap;c*=1.-.6*star;h-=.16*star*cap;
 // The mend: waxed twine, wound tight above the tape.
 float mend=band(y+.0012*sin(f+.6),.318,.356,.0006);
 float turn=y/.00365+f/6.28318,cord=fract(turn);float hump=sqrt(max(0.,1.-pow(abs(cord*2.-1.),2.2)));
 vec3 twine=mix(vec3(.205,.145,.078),vec3(.085,.060,.036),clamp(coarse*1.1+.25*(hash21(vec2(floor(turn),2.))-.5),0.,1.))*(.35+.75*hump)*(.75+.5*vnoise(vec3(f*30.,floor(turn)*3.,cord*3.+f*18.)));
 c=mix(c,twine,mend);h=mix(h,.62+.30*hump,mend);
 // Tape: black cloth, worn through where the hands were, an older canvas one under it.
 float ragged=.0035*sin(f+1.)+.0045*(vnoise(vec3(cos(f)*9.,sin(f)*9.,4.))-.5),tape=band(y+ragged,.0335,.309,.0007);
 float t=y*24.+f/6.28318+.05*sin(f*2.+y*50.),lap=fract(t);
 float weave=.5+.5*sin(y*5200.)*sin(f*150.);
 float through=smoothstep(.52,.62,fbm(p*vec3(58.,26.,58.)+60.)+.10*band(y,.10,.24,.05)+.06*(weave-.5)+.05*smoothstep(.9,1.,lap));
 vec3 black=vec3(.030,.029,.031)*(.75+.9*fine)+vec3(.050,.046,.040)*smoothstep(.45,.7,mid);vec3 old=vec3(.150,.122,.076)*(.45+.8*fine);
 vec3 cloth=mix(black,old,through*.8)*(.82+.30*weave);
 float fold=smoothstep(.90,.985,lap);cloth=mix(cloth,vec3(.105,.096,.085),smoothstep(.70,.93,lap)*(1.-fold)*.45);cloth*=1.-.75*fold;
 c=mix(c,cloth,tape);h=mix(h,.60+.16*lap-.20*fold-.10*through+.05*(weave-.5),tape);
 c*=1.-.45*smoothstep(.006,.0,abs(y-.3125))-.35*smoothstep(.005,.0,abs(y-.360));
 o=vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.));
}`;

/** Shared by the mesh and everything that flies: one camera over the whole hero. */
export const CAMERA = `uniform vec2 uHero;uniform vec3 uCam;
vec4 seen(vec3 p){float w=max((uCam.z-p.z)/uCam.z,1e-4);vec2 s=uCam.xy*w+(p.xy-uCam.xy);return vec4(s.x/uHero.x*2.-w,w-s.y/uHero.y*2.,0.,w);}
`;

export const BAT_VERT = `#version 300 es
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec2 aUv;layout(location=3) in float aDent;
uniform vec3 uAt;uniform mat3 uTurn;uniform float uLength;out vec3 vN;out vec3 vT;out vec3 vB;out vec3 vP;out vec2 vUv;out vec3 vR;
${CAMERA}
void main(){vec3 p=uAt+uTurn*(aPos*uLength);vP=p;vN=uTurn*aNormal;vUv=aUv;float r=max(length(aPos.xz),.002);
 // The two ends have no "round": any direction will do there.
 vec3 t=vec3(-aPos.z,0.,aPos.x)/r+vec3(1e-3,0.,0.);vT=uTurn*t;vB=uTurn*normalize(cross(t,aNormal)+vec3(0.,0.,1e-5));vR=vec3(r,aPos.y,aDent);gl_Position=seen(p);}`;

/**
 * Lying on the forest floor: a white sky full of leaves above, green on the sides, brown earth below. The light comes
 * down in patches that stay where they are while the bat turns under them; to the left it gets dark, as in the picture.
 */
export const BAT_FRAG = `#version 300 es
precision highp float;
in vec3 vN;in vec3 vT;in vec3 vB;in vec3 vP;in vec2 vUv;in vec3 vR;
uniform sampler2D uSkin,uNoise;uniform vec2 uHero;uniform vec3 uCam;uniform vec2 uDusk;uniform float uLength,uAlpha,uLit,uContact,uFloor;uniform vec2 uTexel;out vec4 o;
vec3 sky(vec3 d,float blur){
 float up=-d.y;vec2 q=d.xz/(1.15+up)*.55;
 float leaves=textureLod(uNoise,q*1.3+.21,blur).r*.6+textureLod(uNoise,q*3.1+.4,blur).r*.4;
 float hole=smoothstep(.42,.58,leaves+.16*(up-.55));
 vec3 crown=mix(vec3(.055,.075,.030),vec3(.17,.20,.075),leaves),white=vec3(1.02,1.10,1.08);
 vec3 above=mix(crown,white,hole*smoothstep(-.05,.5,up));
 return mix(vec3(.030,.026,.018),above,smoothstep(-.25,.35,up));}
void main(){
 vec4 k=texture(uSkin,vUv);vec3 c=k.rgb*k.rgb;
 float hu=texture(uSkin,vUv+vec2(uTexel.x,0.)).a-texture(uSkin,vUv-vec2(uTexel.x,0.)).a,hv=texture(uSkin,vUv+vec2(0.,uTexel.y)).a-texture(uSkin,vUv-vec2(0.,uTexel.y)).a;
 vec3 N=normalize(vN),V=normalize(vec3(uCam.xy,uCam.z)-vP);
 vec3 n=normalize(N-normalize(vT)*clamp(hu*1.5,-.8,.8)-normalize(vB)*clamp(hv*1.5,-.8,.8));
 float y=vR.y,tape=smoothstep(.032,.036,y)*smoothstep(.311,.307,y),mend=smoothstep(.317,.319,y)*smoothstep(.357,.355,y);
 float lum=dot(c,vec3(.33)),rough=mix(mix(.40,.62,smoothstep(.08,.24,lum)),.86,max(tape,mend*.7));
 // Patches of sun.
 vec2 g=(vP.xy+vec2(vP.z*.35,vP.z*.8))/uLength;
 float patch_=textureLod(uNoise,g*.85+.13,2.).r*.65+textureLod(uNoise,g*2.3+.51,1.).r*.35;patch_=smoothstep(.40,.62,patch_);
 vec3 L=normalize(vec3(.28,-.86,.42));float nl=max(dot(n,L),0.);
 vec3 sun=vec3(1.26,1.22,1.02)*(.14+1.15*patch_);
 float up=.5-.5*n.y;vec3 dome=mix(vec3(.030,.028,.018),mix(vec3(.17,.21,.13),vec3(.50,.57,.55),up),smoothstep(.0,.85,up));
 vec3 col=c*(dome*1.05+sun*nl);
 vec3 R=reflect(-V,n);float nv=max(dot(n,V),0.),fr=.04+.96*pow(1.-nv,5.)*(1.-rough*.75)*smoothstep(.2,.7,up);
 vec3 H=normalize(L+V);float a2=pow(rough,4.),nh=max(dot(n,H),0.),dd=nh*nh*(a2-1.)+1.;
 col+=sky(R,2.+rough*4.)*fr*(1.05-rough*.55)+sun*nl*min(a2/(3.1416*dd*dd),9.)*.05/mix(nv,1.,.5);
 // The bright wood behind it along its upper edge.
 col+=vec3(.42,.50,.42)*pow(1.-nv,3.2)*smoothstep(.35,.95,up)*(.08+c*1.6);
 // Close to the letters it lies in its own shade.
 col*=1.-uContact*.55*smoothstep(.55,1.,.5+.5*n.y)*smoothstep(uFloor-uLength*.05,uFloor,vP.y);
 float sx=(uCam.x+(vP.x-uCam.x)*uCam.z/max(uCam.z-vP.z,1.));
 col*=mix(uDusk.x,1.,smoothstep(.0,1.,sx/uDusk.y))*uLit;
 col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);col=pow(clamp(col,0.,1.),vec3(1./2.2));
 // The print's own colours: a little less of everything.
 col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,.88);
 o=vec4(col*uAlpha,uAlpha);
}`;


/** Letters, leaves, twigs, dust, shade: pictures on boards in space. What is far off goes behind the two men. */
export const BOARD_VERT = `#version 300 es
layout(location=0) in vec3 aPos;layout(location=1) in vec2 aUv;layout(location=2) in vec4 aTint;layout(location=3) in float aFar;
out vec2 vUv;out vec4 vTint;out float vFar;${CAMERA}
void main(){vUv=aUv;vTint=aTint;vFar=aFar;gl_Position=seen(aPos);}`;
export const BOARD_FRAG = `#version 300 es
precision highp float;in vec2 vUv;in vec4 vTint;in float vFar;uniform sampler2D uPicture,uMen;uniform vec4 uView;uniform vec2 uSize;out vec4 o;
void main(){vec4 c=texture(uPicture,vUv,-.6);vec2 p=(vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y)-uView.xy)/uView.zw;
 float men=vFar>.5?texture(uMen,clamp(p,0.,1.)).r*step(0.,p.x)*step(p.x,1.):0.;
 o=vec4(c.rgb*vTint.rgb*vTint.a,c.a*vTint.a)*(1.-men);}`;
