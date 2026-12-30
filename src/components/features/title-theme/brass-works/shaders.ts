/** Metal in warm light. Everything is one mesh: each vertex knows its part, each part has a place and an angle. */
import { R } from "./layout";
import { MAT } from "./mesh";
import { PART, PART_COUNT } from "./parts";
import { SPRING } from "./train";
import { EYE } from "./view";

const f = (n: number): string => (Number.isInteger(n) ? `${n}.` : `${n}`);

/** Room for the specks of dust after the parts. */
const PLACE = `
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec2 aLoc;layout(location=3) in vec4 aMeta;
uniform vec4 uPart[${PART_COUNT}];
uniform vec4 uCoil;uniform vec2 uHair;
const float TAU=6.2831853;
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
float coil(float a){
  float i=${f(SPRING.inner)}+${f(SPRING.gap)}*a/TAU,o=${f(SPRING.outer)}-${f(SPRING.gap)}*(uCoil.x-a)/TAU;
  return min(mix(i,o,smoothstep(0.,1.,(a-uCoil.y)/(TAU*1.5)+.5)),${f(SPRING.outer)})*${f(R.barrel)};}
vec3 place(int part,out vec3 n){
  vec4 q=uPart[part];vec3 p=aPos;n=aNormal;
  if(part==${PART.spring}||part==${PART.hair}){
    float t,r,w;
    if(part==${PART.spring}){float a=p.x*uCoil.x;t=q.w+a;r=coil(a);w=.78;}
    else{float a=p.x*uHair.y;t=q.w+a+(1.-p.x)*uHair.x;r=8.+(31.-abs(uHair.x)*1.2*(1.-p.x))*p.x;w=.42;}
    vec2 d=vec2(cos(t),sin(t));p=vec3(d*(r+p.y*w),p.z);n=vec3(d*n.x,n.z);
  }else{p.xy=turn(p.xy,q.w);n.xy=turn(n.xy,q.w);}
  return p+q.xyz;}
`;

export const SHADOW_VERT = `#version 300 es
precision highp float;precision highp int;
${PLACE}
uniform mat4 uSun;
void main(){vec3 n;gl_Position=uSun*vec4(place(int(aMeta.x+.5),n),1.);}`;
export const SHADOW_FRAG = `#version 300 es
precision mediump float;
void main(){}`;

export const VERT = `#version 300 es
precision highp float;precision highp int;
${PLACE}
uniform mat3 uRot;uniform vec3 uPivot;uniform vec4 uScreen;uniform vec4 uView;uniform mat4 uSun;uniform float uGlow[${PART_COUNT}];uniform vec4 uDust;
out vec3 vP;out vec3 vN;out vec3 vW;out vec3 vRad;out vec2 vLoc;out vec2 vKind;out vec3 vSun;flat out int vMat;out float vZ;
void main(){
  vMat=int(aMeta.y+.5);
  vec3 p,n;float glow=0.;
  if(vMat==20){
    // A speck: it drifts with the train, so it stops, jumps and goes back with it.
    float s=aNormal.x;
    p=aPos+vec3(sin(uDust.x*(.7+s)+s*40.)*26.,sin(uDust.x*(.5+aNormal.y)+s*17.)*20.,0.);
    p.x=uDust.y+mod(p.x+uDust.x*(9.+14.*s)-uDust.y,uDust.z);
    n=vec3(0,0,1);
  }else{int part=int(aMeta.x+.5);p=place(part,n);glow=uGlow[part];}
  vP=p;vLoc=aLoc;vKind=vec2(aMeta.z/255.,glow);vZ=p.z-uPart[int(aMeta.x+.5)].z;
  vec3 w=uRot*(p-uPivot);
  if(vMat==20)w.xy+=aLoc*(1.1+aNormal.z*3.4)*uDust.w;
  vW=w;vN=uRot*n;
  float a=uPart[int(aMeta.x+.5)].w;
  bool flatBar=vMat==${MAT.brushed}||vMat==${MAT.plate};
  vRad=uRot*vec3(flatBar?turn(vec2(-.51,.86),a):turn(aLoc,a),0.);
  vSun=(uSun*vec4(p,1.)).xyz*.5+.5;
  // uView: scale and middle in px; uScreen: canvas size in px, near and far.
  float k=${f(EYE)}-w.z;
  vec2 s=(uView.yz*k+vec2(w.x,-w.y)*uView.x*${f(EYE)})/uScreen.xy*2.-k;
  gl_Position=vec4(s.x,-s.y,1.6667*k-1333.3,k);
}`;

export const FRAG = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
in vec3 vP;in vec3 vN;in vec3 vW;in vec3 vRad;in vec2 vLoc;in vec2 vKind;in vec3 vSun;flat in int vMat;in float vZ;
uniform vec4 uScreen;uniform vec3 uKey;uniform vec3 uLamp;uniform float uDpr;uniform vec4 uInk;uniform vec4 uWords;uniform vec4 uTone;uniform float uShow;
uniform sampler2D sNoise;uniform sampler2D sLetters;uniform sampler2DShadow sSun;
out vec4 o;
float noise(vec2 p){return textureLod(sNoise,(p+.5)/128.,0.).r;}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
// The room: the great amber face on the right with its bars of light, a dim ceiling, a cold breath from the left.
vec3 key;
vec3 env(vec3 d){
  float a=dot(d,key);
  float disc=smoothstep(.72,.985,a);
  vec3 e=d-key*a;
  float bars=.5+.5*smoothstep(-.35,.5,sin(atan(e.y,e.z)*9.));
  vec3 c=vec3(1.,.63,.27)*(disc*bars*6.+smoothstep(.1,.85,a)*.17);
  c+=vec3(1.,.72,.42)*smoothstep(.45,.98,d.y)*.6;
  c+=vec3(1.,.64,.3)*smoothstep(.25,.9,d.x)*smoothstep(.45,-.35,d.z)*1.7;
  c+=vec3(.22,.29,.34)*smoothstep(.35,1.,-d.x)*.22;
  return c+vec3(.03,.021,.014)*(1.2+d.y);}
float sun(float slack){
  float s=0.;
  float a=noise(gl_FragCoord.xy*1.7)*6.283;
  mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.),t=float(i)*2.4;
    s+=texture(sSun,vec3(vSun.xy+m*vec2(cos(t),sin(t))*r*uTone.w,vSun.z-slack));}
  return s/8.;}
void main(){
  vec2 at=vec2(gl_FragCoord.x,uScreen.y*uDpr-gl_FragCoord.y)/uDpr;
  // Out before the words begin, and softly.
  vec2 q=max(uWords.xy-at,at-uWords.zw);
  float hold=smoothstep(-6.,46.,length(max(q,0.))+min(max(q.x,q.y),0.));
  hold*=smoothstep(uScreen.x,uScreen.x-34.,at.x);
  if(hold<=.004)discard;
  if(vMat==20){float r=dot(vLoc,vLoc);if(r>1.)discard;
    float g=(1.-r)*(1.-r)*vKind.x*smoothstep(uTone.x,uTone.y,at.x);o=vec4(vec3(1.,.62,.27)*g*hold,0.);return;}
  vec3 N=normalize(vN);
  vec3 V=normalize(vec3(0,0,${f(EYE)})-vW);
  float clean=vKind.x;
  // The bright face is near: each place sees it at another angle.
  key=normalize(uKey*760.-vW);
  float rad=length(vLoc);
  vec3 across=vRad/max(length(vRad),1e-3);
  across=normalize(across-N*dot(across,N)+vec3(1e-4,0,0));
  // What it is made of: colour of its mirror, colour of its dull part, how wide the marks smear the light.
  vec3 mirror=vec3(.82,.475,.165),dull=vec3(.17,.088,.026);
  float smear=.1,polish=.75,mark=0.;
  if(vMat==${MAT.turned}){smear=.42;polish=.62;mark=noise(vec2(rad*.83,3.))*.6+noise(vec2(rad*.31,9.))*.4-.5;}
  else if(vMat==${MAT.brushed}){smear=.3;polish=.6;mark=(noise(vec2(vLoc.x*2.3,vLoc.y*.03))+noise(vec2(vLoc.x*1.1,vLoc.y*.02+5.))-1.)*.42;mirror=vec3(.82,.51,.2);}
  else if(vMat==${MAT.plate}){smear=.34;polish=.34;mark=noise(vec2(vLoc.x*.7,vLoc.y*.02))-.5;dull*=.7;}
  else if(vMat==${MAT.flank}){smear=.12;polish=mix(.2,1.05,clean);}
  else if(vMat==${MAT.bevel}){smear=.05;polish=1.2;mirror=vec3(1.,.76,.42);}
  else if(vMat==${MAT.gilt}){smear=.1;polish=1.05;mirror=vec3(1.,.73,.35);dull=vec3(.36,.22,.08);}
  else if(vMat==${MAT.steel}||vMat==${MAT.bright}){bool b=vMat==${MAT.bright};smear=b?.1:.3;polish=b?1.05:.62;mirror=b?vec3(.6,.6,.6):vec3(.34,.35,.37);dull=vec3(.06,.06,.062);mark=b?0.:noise(vec2(rad*.8,1.))-.5;}
  else if(vMat==${MAT.spring}||vMat==${MAT.hair}){smear=.18;polish=vMat==${MAT.hair}?.9:.8;mirror=vMat==${MAT.hair}?vec3(.3,.37,.55):vec3(.42,.42,.45);dull=vec3(.045,.05,.065);}
  // Years: brown bloom in patches, dark oil where nothing rubs it off.
  float age=smoothstep(.5,.85,fbm(vP.xy*.16+vP.z*.3))*.55+smoothstep(.86,.97,noise(vP.xy*.9))*.6;
  bool brass=vMat<=${MAT.bevel}||vMat==${MAT.gilt}||vMat==${MAT.plate};
  if(brass){mirror=mix(mirror,mirror*vec3(.42,.33,.26),age*.75);dull=mix(dull,vec3(.07,.036,.014),age*.7);polish*=1.-.35*age;}
  float oil=1.-smoothstep(.02,.62,clean);
  mirror*=1.-.72*oil;dull*=1.-.86*oil;
  vec3 M=normalize(N+across*mark*.16);
  float lit=sun(.0022);
  float facing=max(dot(M,uLamp),0.);
  vec3 c=dull*(vec3(1.,.72,.42)*facing*lit*1.9+vec3(.1,.085,.075));
  vec3 shine=vec3(0);
  if(smear>.15){
    for(int i=0;i<5;i++){float k=float(i)-2.;vec3 m=normalize(M+across*k*smear*.5);shine+=env(reflect(-V,m))*(i==2?.3:abs(k)<1.5?.22:.13);}
  }else{shine=env(reflect(-V,normalize(M+across*smear)))*.5+env(reflect(-V,normalize(M-across*smear)))*.5;}
  float grazing=pow(1.-max(dot(N,V),0.),5.);
  // A wheel in another one's shadow still mirrors the room, only less of it.
  c+=mix(mirror,vec3(1),grazing*.7)*shine*polish*(.16+.84*lit);
  if(vMat==${MAT.blued}||vMat==${MAT.screw}){
    vec3 s=env(reflect(-V,normalize(N+across*.12)))*.5+env(reflect(-V,normalize(N-across*.12)))*.5;
    float g=dot(s,vec3(.33));
    c=vec3(.007,.014,.05)*(.35+1.5*facing*lit)+mix(vec3(.012,.035,.2),vec3(.4,.46,.72),smoothstep(1.2,4.2,g))*s.r*.5*(.35+.65*lit);
    if(vMat==${MAT.screw}&&N.z>.5&&rad<.93){
      float slot=smoothstep(.2,.15,abs(vLoc.y));
      c=mix(c,vec3(.004),slot*.93)+vec3(.5,.42,.4)*smoothstep(.05,.0,abs(vLoc.y+.2))*lit*.5;}
  }
  if(vMat==${MAT.ruby}){
    vec3 l=normalize(vec3(uLamp.xy,0));
    vec2 dir=rad>.01?vRad.xy/max(length(vRad),1e-3):vec2(0);
    float side=dot(dir,l.xy)*min(rad,1.);
    c=vec3(.11,.002,.008)*(.35+.65*lit)+vec3(.95,.05,.07)*smoothstep(.1,-.95,side)*smoothstep(.15,.7,rad)*(.25+.75*lit)*.75;
    c+=vec3(1.,.8,.66)*smoothstep(.16,.02,length(dir*rad-l.xy*.52))*(.2+.8*lit)*.8;
    c+=env(reflect(-V,N))*.02;
    c=mix(c,vec3(.02,.008,.006),smoothstep(.27,.2,rad));}
  // Deeper in the works it is darker; the light dies away to the left.
  c*=mix(mix(.2,1.,smoothstep(-14.,50.,vP.z)),1.,uShow);
  // Taken apart it hangs in the light of the picture: a soft second lamp from the front.
  c+=mirror*uShow*(.05+.3*pow(max(dot(N,V),0.),1.5)+.35*pow(1.-abs(dot(N,V)),3.));
  c*=mix(uTone.z,1.,smoothstep(uTone.x,uTone.y,at.x));
  c*=1.+vKind.y*1.1;
  c+=mirror*vKind.y*.05;
  // The letters stand in front: their shadow lies on the works, and right behind them these are calmer.
  if(uInk.z>0.){
    vec2 l=(at-uInk.xy)/uInk.zw;
    vec2 t=texture(sLetters,l+vec2(.021,-.052)).rg;
    float near=texture(sLetters,l).g;
    c*=(1.-.78*t.r)*(1.-.5*near);
  }
  c=1.-exp(-c*1.22);
  c=pow(c,vec3(.4545));
  float l0=dot(c,vec3(.3,.6,.1));
  c=mix(vec3(l0),c,.86)*mix(1.,l0*(3.-2.*l0),.62);
  c+=(noise(gl_FragCoord.xy*.97+vP.z)-.5)*.022;
  o=vec4(max(c,0.)*hold,hold);
}`;
