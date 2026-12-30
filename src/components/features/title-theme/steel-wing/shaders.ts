/** The steel wing: blades with rib, plates, rivets and worn edges, the arm that carries them, and the still's own night behind it (GLSL). */
import { FRAG, OWN_UNIT } from "../ring-mail/gl";

export const SHADE = OWN_UNIT;
/** How far away the eye is, css px. */
export const EYE = 1250;

const PLACE = `
uniform vec4 uShadeAt; uniform vec3 uKey; uniform float uFlat; uniform vec4 uNet; uniform vec2 uShake; uniform float uTitleZ;
vec4 place(vec3 p){
  if(uFlat>.5){vec2 q=(p.xy-uKey.xy/uKey.z*p.z-uShadeAt.xy)/uShadeAt.zw*2.-1.;return vec4(q.x,-q.y,-p.z/700.,1.);}
  float k=(${EYE.toFixed(1)}-p.z)/${EYE.toFixed(1)}; vec2 m=vec2(uSize.x*.42,uSize.y*.5),q=(p.xy+uShake-m)+m*k,c=(q-uArea.xy*k)/uArea.zw*2.-k;
  return vec4(c.x,-c.y,-p.z/700.*k,k);}
`;
const UNIFORMS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec4 uArea,uInk,uStillAt; uniform vec2 uSize; uniform float uTime,uPhone;
`;

export const FEATHER_VERT = `${UNIFORMS}${PLACE}
layout(location=0) in vec2 aAt; layout(location=1) in vec4 aBase; layout(location=2) in vec4 aDir; layout(location=3) in vec4 aFace; layout(location=4) in vec4 aLook;
out vec3 vAt; out vec4 vQ; out vec2 vT; flat out vec3 vD; flat out vec3 vN; flat out vec4 vI; flat out vec3 vSize;
float par(float a){return a*a;}
void main(){
  float t=aAt.x,s=aAt.y,L=aBase.w,W=aDir.w,plate=step(2.5,aFace.w);
  // Knife-like in front, plates one after the other behind.
  float open_=mix(.55,1.,smoothstep(0.,.16,t)),end=clamp((t-.74)/.26,0.,1.);
  float a=W*.36*open_*(1.-par(par(clamp((t-.55)/.45,0.,1.)))),steps=1.-.10*fract(t*5.-.02)*step(.18,t)*(1.-step(.5,aFace.w));
  float b=W*.64*open_*steps*sqrt(max(0.,1.-end*end));
  a=mix(a,W*.5*sqrt(max(0.,1.-par(end))),plate);
  float y=s>0.?s*a:s*b; vec3 c=cross(aFace.xyz,aDir.xyz);
  float x=t*L,bend=aLook.z;
  // Bent like a bird's: back and a little towards us.
  vec3 p=aBase.xyz+aDir.xyz*x+c*(y-W*.16*t*t*(1.-plate)-0.)+aFace.xyz*(-bend*x*x/L*.5-abs(y)*.09);
  vD=normalize(aDir.xyz-aFace.xyz*bend*t); vN=normalize(aFace.xyz+aDir.xyz*bend*t); vAt=p; vQ=vec4(x,y,a,b); vT=vec2(t,s); vI=vec4(aLook.x,aLook.y,aLook.w,aFace.w); vSize=vec3(L,W,0.);
  gl_Position=place(p);
}`;

export const FLAT_FRAG = `#version 300 es
precision highp float; out vec4 outColor; void main(){outColor=vec4(1.);}`;

const METAL = `
precision highp sampler2DShadow;
uniform sampler2DShadow uShade; uniform vec4 uShadeAt; uniform vec3 uKey; uniform vec4 uSpark; uniform vec4 uFog; uniform float uLit,uTitleZ;
float par(float a){return a*a;}
/** 1 in the light. */
float litAt(vec3 p){
  vec2 q=(p.xy-uKey.xy/uKey.z*p.z-uShadeAt.xy)/uShadeAt.zw; float s=0.;
  for(int i=ZERO;i<5;i++){float a=float(i)*2.4,r=float(i)*.62;s+=texture(uShade,vec3(q.x+cos(a)*r*1.6/uShadeAt.z,1.-q.y-sin(a)*r*1.6/uShadeAt.w,.5-(p.z+3.4)/1400.));}
  return s*.2;
}
/** The still as something steel can mirror: its bright haze above, its black river below. */
vec3 around(vec3 r,float lod){return textureLod(uStill,clamp(vec2(.40,.27)+r.xy*vec2(.34,.42),vec2(.03),vec2(.56,.9)),lod).rgb;}
/** Brushed steel: base colour, normal, direction of the brush, how rough, shadow, hidden. */
vec3 steel(vec3 base,vec3 bare,vec3 p,vec3 n,vec3 t,float shade,float open_,float gloss){
  vec3 v=normalize(vec3((vec2(uSize.x*.42,uSize.y*.5)-p.xy)*.55,${EYE.toFixed(1)}-p.z)),h=normalize(uKey+v),c=cross(n,t);
  float nl=max(0.,dot(n,uKey)),nh=max(.05,dot(n,h)),th=dot(t,h)/.16,ch=dot(c,h)/.42;
  float shine=exp(-2.*(th*th+ch*ch)/(1.+nh))*gloss;
  float graze=pow(1.-max(0.,dot(n,v)),4.);
  // The light stands over them, on the right: it dies away towards the page's dark side.
  vec3 key=vec3(.80,1.02,1.10)*uLit*mix(.42,1.25,smoothstep(-.1,.62,p.x/uSize.x))*mix(1.1,.55,smoothstep(0.,.75,p.y/uSize.y));
  vec3 col=base*(key*nl*shade*1.15+vec3(.05,.075,.085)*open_);
  col+=(bare*.8+graze*.6)*around(reflect(-v,n),4.2)*1.35*open_*mix(.35,1.,shade);
  col+=key*bare*shine*shade*3.1*smoothstep(0.,.3,nl);
  // Sparks light it for a moment.
  vec3 w=vec3(uSpark.xy,95.)-p; float d=length(w); col+=vec3(1.,.42,.12)*uSpark.w*(base+bare*.5)*max(0.,dot(n,w/d))*exp(-d/150.)*3.;
  return col;
}
/** Far away it stands in the still's haze; behind words it is dark; under the letters lies their shadow. */
vec3 airy(vec3 col,vec3 p,vec2 q){
  float fog=smoothstep(uFog.x,uFog.y,p.x-p.y*uFog.z);
  col=mix(col,stillAt(q,16.)*.92,fog*uFog.w);
  vec2 near=roomAt(q); col*=mix(.26,1.,smoothstep(-10.,150.,near.x));
  if(p.z<uTitleZ){float s=inkAt(q-vec2(-7.,11.))*.6+inkAt(q-vec2(-13.,20.))*.4; col*=mix(.34,1.,smoothstep(-6.,16.,s));
    float box=length(max(abs(q-uInk.xy-uInk.zw*.5)-uInk.zw*.5,0.)); col*=mix(.62,1.,smoothstep(0.,90.,box));}
  return col;
}
`;

export const FEATHER_FRAG = `${FRAG}${METAL}
in vec3 vAt; in vec4 vQ; in vec2 vT; flat in vec3 vD; flat in vec3 vN; flat in vec4 vI; flat in vec3 vSize; uniform vec2 uRun; uniform float uPxl;
void main(){
  vec2 q=vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl; float people=roomAt(q).y;
  float x=vQ.x,y=vQ.y,seed=vI.x,big=step(vI.w,.5),plate=step(2.5,vI.w),fw=max(fwidth(y),.35),size=vSize.y/60.;
  vec3 c=cross(vN,vD);
  float eA=(vQ.z-y),eB=(vQ.w+y);
  // Roof, rib, ground edges.
  float rib=(3.4-1.6*vT.x)*size,sY=mix(-.20,.24,smoothstep(2.,-2.,y)),sX=0.;
  sY-=clamp(y/rib,-1.,1.)*smoothstep(rib+1.2,rib-.6,abs(y))*1.15*(1.-plate);
  float edge=2.8*size; sY-=smoothstep(edge,edge*.35,eA)*1.1; sY+=smoothstep(edge*.8+fw*.2,edge*.8-fw*.2,eB)*1.1;
  // Plates that lie over each other along the back of the blade.
  float step_=vSize.x/mix(5.,1.6,step(.5,vI.w)),l=(x+(vQ.w+y)*mix(1.05,0.,plate))/step_-.02,f=fract(l)*step_,fl=max(fwidth(l)*step_,.4);
  float behind=smoothstep(1.,-1.,y+rib)*(1.-plate);
  float gap=smoothstep(.8+fl,.3,min(f,step_-f))*behind*(1.-.5*step(.5,vI.w))*mix(.45,1.,smoothstep(240.,560.,vSize.x));
  sX+=(f/step_-.5)*.16*behind*big; sY+=(noise(vec2(floor(l),seed*50.))-.5)*.10*behind*big;
  // Rivets beside the rib.
  vec2 r=vec2(mod(x+4.,24.*size)-12.*size,abs(y+.6*size)-(rib+4.2*size)); float rr=length(r)/(1.9*size),rivet=smoothstep(1.+fw*.6,.9,rr)*(1.-plate)*smoothstep(.9,.8,vT.x);
  sX+=r.x/(1.9*size)*rivet*.9; sY+=r.y/(1.9*size)*sign(y)*rivet*.9;
  float seat=smoothstep(2.,1.1,rr)*(1.-rivet)*(1.-plate);
  // Brushed along, scratched, dented.
  vec4 brush=relief(vec2(x*.045+seed*97.,y*1.15+seed*31.),58.),dent=relief(vec2(x,y)+seed*300.,260.),scr=relief(vec2(x*.5+y*.35,y*1.4-x*.12)+seed*170.,110.);
  vec3 n=normalize(vN-c*sY-vD*sX+c*brush.z*.16-(vD*dent.y+c*dent.z)*1.1);
  float shade=litAt(vAt+vN*1.),open_=mix(.22,1.,smoothstep(.0,.36,vT.x))*mix(.42,1.,shade);
  float worn=smoothstep(edge*2.6+dent.x*6.,edge*.6,min(eA,eB))+smoothstep(.62,.8,scr.x)*.55;
  vec3 base=vec3(.034,.043,.050)*(1.+.40*brush.x+.12*dent.x),bare=vec3(.31,.36,.39)*(.86+.42*brush.x+.10*dent.x);
  bare*=mix(.62,1.25,clamp(worn,0.,1.)); base*=mix(1.,1.9,clamp(worn,0.,1.));
  // Old red paint, chipped to the steel at its edges.
  float chip=smoothstep(-.25,.12,dent.x+.45*scr.x+.55-smoothstep(12.,1.,min(eA,eB))*.95-smoothstep(.86,1.,vT.x)*.5),red=vI.y*chip*smoothstep(.12,.16,vT.x);
  base=mix(base,vec3(.235,.022,.020)*(.8+.35*dent.x),red); bare=mix(bare,vec3(.075,.05,.05),red);
  float dirt=max(gap,seat*.6); base*=1.-.85*dirt; bare*=1.-.85*dirt;
  vec3 col=steel(base,bare,vAt,n,normalize(vD-n*dot(vD,n)),shade,open_*(1.-.7*gap),1.-.6*red);
  // Light from behind catches the ground edge.
  float rim=smoothstep(edge*.9+fw,edge*.25,eA)*smoothstep(.10,.3,vT.x); col+=vec3(.42,.62,.68)*rim*(.20+.35*shade)*uLit;
  // The lower ground edge is turned away from it.
  col*=mix(.16,1.,smoothstep(edge*.5,edge*.8+1.3*fw,eB));
  // A glint runs out to the tips.
  float run=exp(-par((vT.x-uRun.x-.12*seed)/.10))*uRun.y+vI.z*.35; col+=vec3(.75,.95,1.)*run*(rim*1.6+smoothstep(edge*1.4,0.,eB)*.8+.10*max(0.,.6+brush.x));
  col=airy(col,vAt,q);
  float a=max(smoothstep(-1.5,5.,people),uPhone*smoothstep(.74,.84,(q.y-uStillAt.y)/uStillAt.w)); if(a<.004) discard;
  outColor=show(col,a);
}`;

/** Rods, pistons and joints: a cylinder from a to b. */
export const ROD_VERT = `${UNIFORMS}${PLACE}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aFrom; layout(location=2) in vec4 aTo; layout(location=3) in float aKind;
out vec3 vAt; out vec3 vN; out vec3 vT; out vec4 vQ; flat out float vKind;
void main(){
  vec3 t=normalize(aTo.xyz-aFrom.xyz),s=normalize(cross(t,abs(t.z)>.9?vec3(0.,1.,0.):vec3(0.,0.,1.))),u=cross(t,s);
  float r=mix(aFrom.w,aTo.w,aAt.x)*aAt.z,a=aAt.y*6.28318; vec3 o=s*cos(a)+u*sin(a);
  vAt=mix(aFrom.xyz,aTo.xyz,aAt.x)+o*r; vN=aAt.z<.9?t:(aAt.x>1.5?t:o); vT=t; vQ=vec4(aAt.x*length(aTo.xyz-aFrom.xyz),aAt.y,aAt.z*mix(aFrom.w,aTo.w,aAt.x),aTo.w); vKind=aKind;
  gl_Position=place(vAt);
}`;

export const ROD_FRAG = `${FRAG}${METAL}
in vec3 vAt; in vec3 vN; in vec3 vT; in vec4 vQ; flat in float vKind; uniform float uPxl;
void main(){
  vec2 q=vec2(gl_FragCoord.x,uArea.w*uPxl-gl_FragCoord.y)/uPxl; float people=roomAt(q).y;
  vec3 n=normalize(vN),t=normalize(vT); float cap=step(.8,dot(n,t)),joint=step(1.5,vKind),rod=1.-joint;
  vec4 d=relief(vec2(vQ.x,vQ.y*70.)+vKind*40.,150.),b=relief(vec2(vQ.x*.1,vQ.y*200.),60.);
  vec3 base=vec3(.055,.065,.072),bare=vec3(.40,.44,.46)*(.8+.3*d.x); float dark=0.;
  // Collars on the rods; a ring of bolts on the joints.
  float w=mod(vQ.x,46.); dark+=rod*step(vKind,.5)*(smoothstep(1.6,.5,abs(w-3.))+smoothstep(1.6,.5,abs(w-14.)));
  if(joint*cap>.5){
    float r=vQ.z/vQ.w,a=vQ.y*6.28318,k=floor(vQ.y*8.)*.7854+.3927; vec2 e=vec2(cos(a),sin(a))*r-vec2(cos(k),sin(k))*.72; float bolt=length(e);
    dark+=smoothstep(.05,.02,abs(r-.52))+smoothstep(.05,.02,abs(r-.93))+smoothstep(.17,.13,bolt)*smoothstep(.10,.13,bolt)*1.2;
    vec3 s=normalize(cross(t,vec3(0.,1.,0.)))*cos(a)+cross(t,normalize(cross(t,vec3(0.,1.,0.))))*sin(a);
    n=normalize(n+s*(smoothstep(.84,1.,r)*1.3-smoothstep(.5,.0,r)*.0+.25*r)); base=mix(base,vec3(.20,.020,.018),smoothstep(.55,.53,r)*smoothstep(-.2,.1,d.x+.3)); t=normalize(cross(t,s)+.001);
  }
  n=normalize(n+vec3(b.yz*.1,0.)-vec3(d.yz*1.4,0.)*(1.-cap)); bare=mix(bare,vec3(.62,.66,.68),step(.5,vKind)*rod);
  dark=clamp(dark,0.,1.); base*=1.-.8*dark; bare*=1.-.8*dark;
  float shade=litAt(vAt+n*2.); vec3 col=steel(base,bare,vAt,n,t,shade,mix(.5,1.,shade),1.1);
  col=airy(col,vAt,q);
  float a=max(smoothstep(-1.5,5.,people),uPhone*smoothstep(.74,.84,(q.y-uStillAt.y)/uStillAt.w)); if(a<.004) discard;
  outColor=show(col,a);
}`;

/** The title in the same space: blades can pass before it and throw their shadow on it. */
export const TITLE_VERT = `${UNIFORMS}${PLACE}
out vec3 vAt; out vec2 vP;
void main(){
  vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vP=mix(uInk.xy-4.,uInk.xy+uInk.zw+4.,u);
  // Drawn so that it lies exactly where the page has it, however near it is.
  float k=(${EYE.toFixed(1)}-uTitleZ)/${EYE.toFixed(1)}; vec2 m=vec2(uSize.x*.42,uSize.y*.5); vAt=vec3((vP-m)*k+m,uTitleZ); gl_Position=place(vAt);
}`;
export const TITLE_FRAG = `${FRAG}${METAL}
in vec3 vAt; in vec2 vP;
void main(){
  vec4 c=logoAt(vP); if(c.a<.004) discard; vec3 col=c.rgb/max(c.a,.001);
  float shade=litAt(vAt); vec3 w=vec3(uSpark.xy-vP,60.); float d=length(w);
  col*=mix(.30,1.,shade); col+=col*vec3(1.,.42,.12)*uSpark.w*exp(-d/170.);
  outColor=show(col,c.a);
}`;

/** Behind the wing: the still without the page's shade, and its night, city and river carried on to the left. */
export const ROOM_FRAG = `${FRAG}
uniform vec4 uLand; uniform vec4 uGust; uniform float uPxl;
float fold(float t,float w){return w-abs(mod(t,2.*w)-w);}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl),q=(p-uStillAt.xy)/uStillAt.zw;
  vec4 big=relief(p*vec2(.6,1.)+vec2(uGust.x*.35,0.),560.),mid=relief(p*vec2(.55,1.1)+vec2(uGust.x,40.),230.);
  float out_=max(0.,-q.x),x=q.x>0.?q.x:fold(out_*.92,.44),low=max(0.,q.y-.985);
  vec2 at=uStillAt.xy+uStillAt.zw*vec2(x,min(q.y,.985));
  // Its sky without the helicopters a second time; its houses and its water as they are.
  float sky=smoothstep(.30,.18,q.y),away=smoothstep(0.,.06,out_);
  vec3 c=stillAt(at,mix(.4,mix(2.,26.,sky),away));
  c=mix(c,vec3(.0016,.0040,.0056),smoothstep(0.,.10,low));
  c*=mix(1.,.62,smoothstep(0.,.5,out_));
  // Mist over the water, driven by the wing's wind.
  float y=q.y-.47,veil=smoothstep(-.16,.02,y)*smoothstep(.34,.0,y)*smoothstep(-.25,.7,big.x+.6*mid.x+uGust.y*.5);
  c+=vec3(.030,.050,.056)*veil*(.5+1.5*uGust.y);
  c+=vec3(.10,.15,.165)*uGust.z*smoothstep(.1,.9,.45+big.x+.7*mid.x)*smoothstep(1.,.2,q.y);
  vec2 near=roomAt(p); c*=mix(.40,1.,smoothstep(-10.,170.,near.x));
  float a=1.-smoothstep(uLand.x,uLand.y,p.x);
  if(uPhone>.5){
    // The page's dark goes on under the picture; the river lies in it.
    float u=(p.y-uStillAt.y)/uStillAt.w; vec3 under=stillAt(uStillAt.xy+uStillAt.zw*vec2(.04+fold(p.x/uSize.x*.42+.02*mid.y,.42),.62+fold(max(0.,u-.8)*.18,.22)),5.)*.55;
    c=mix(stillAt(p,.5),under*mix(.45,1.,smoothstep(-10.,60.,near.x)),smoothstep(.80,1.02,u)); a=smoothstep(uLand.z,uLand.w,p.y);
  }
  outColor=show(c,a);
}`;

/** Sparks and streaks of driven mist: from, how long, direction, how wide, heat. */
export const SPARK_VERT = `${UNIFORMS}${PLACE}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aDir;
out vec2 vQ; flat out vec2 vHeat; out vec2 vP;
void main(){
  vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.,d=aDir.xy,s=vec2(-d.y,d.x); vQ=u; vHeat=aDir.zw;
  vec3 p=vec3(aAt.xy+d*u.x*aAt.w+s*u.y*abs(aDir.w),aAt.z); vP=p.xy; gl_Position=place(p);
}`;
export const SPARK_FRAG = `${FRAG}
in vec2 vQ; flat in vec2 vHeat; in vec2 vP;
void main(){
  float across=1.-vQ.y*vQ.y,along=vHeat.y>0.?smoothstep(-1.,.8,vQ.x)*smoothstep(1.,.8,vQ.x):smoothstep(1.,.0,abs(vQ.x));
  vec2 near=roomAt(vP); float a=across*across*along*smoothstep(-2.,10.,near.y);
  vec3 c=vHeat.y>0.?mix(vec3(1.,.16,.02),vec3(1.,.80,.42),clamp(vHeat.x,0.,1.))*min(1.,vHeat.x*2.5):vec3(.42,.60,.64);
  a*=vHeat.y>0.?1.:vHeat.x*mix(.3,1.,smoothstep(0.,60.,near.x));
  outColor=vec4(pow(c,vec3(.4545))*a,vHeat.y>0.?a*.4:a*.35);
}`;
