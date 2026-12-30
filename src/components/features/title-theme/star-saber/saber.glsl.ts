/** What lies over the hero: the light on the letters, the cuts in them, the blade with its smear, the hilt, the sparks. */
import { GLSL_COMMON } from "../kit";

const HEAD = `#version 300 es
precision highp float;
precision highp int;`;
/** Places in px of the hero, y down. uView = width, height. */
const TO_CLIP = `uniform vec4 uView; vec4 clip(vec2 p,float z){return vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,z,1.);}`;
/** The dark between the numbers of a byte: glows without rings. */
const DITHER = `float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))))-.5;}`;

/** A box (uBox = left, top, width, height) of the hero. */
export const BOX_VERT = `${HEAD}
${TO_CLIP}
uniform vec4 uBox; out vec2 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vP=uBox.xy+q*uBox.zw;gl_Position=clip(vP,0.);}`;

const SEGMENT = `
/** From p to the segment ab: x = how far, y = where on it (0..1). */
vec2 seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a,q=p-a;float k=clamp(dot(q,d)/max(dot(d,d),1e-3),0.,1.);return vec2(length(q-d*k),k);}`;

/**
 * The letters as satin gold plates: their own light, dimmer away from the blade; the blade's white on the bevels that look at it and
 * as a sheen across their faces. uBlade = mouth, tip. uGlow = blade's power, behind, whirl, px of the look. uTouch = where it cuts.
 */
export const LETTER_FRAG = `${HEAD}
uniform sampler2D uLogo; uniform vec4 uBox,uInk,uBlade,uGlow,uTouch; in vec2 vP; out vec4 outColor;
${GLSL_COMMON}
${SEGMENT}
float ink(vec2 p,float lod){vec2 u=(p-uInk.xy)/uInk.zw;return textureLod(uLogo,u,lod).a;}
void main(){
  vec2 u=(vP-uInk.xy)/uInk.zw;
  if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){outColor=vec4(0.);return;}
  float a=texture(uLogo,u).a; if(a<.004){outColor=vec4(0.);return;}
  float k=uGlow.w,e=2.1*k,lod=2.3;
  vec2 g=vec2(ink(vP+vec2(e,0.),lod)-ink(vP-vec2(e,0.),lod),ink(vP+vec2(0.,e),lod)-ink(vP-vec2(0.,e),lod));
  float edge=smoothstep(.10,.95,length(g)*1.5)*smoothstep(.2,.9,a); vec2 out2=-g/max(length(g),1e-3);
  vec3 n=normalize(vec3(out2*edge*1.25,1.));
  vec2 s=seg(vP,uBlade.xy,uBlade.zw); vec2 q=mix(uBlade.xy,uBlade.zw,s.y)-vP; float d=s.x/k;
  vec3 l=normalize(vec3(q/k,46.)); float power=uGlow.x*(1.-uGlow.y),far=1./(1.+d*d/72000.),close=exp(-d/74.);
  float brush=vnoise(vec3(vP.x*.05,vP.y*2.6/k,3.))*.6+vnoise(vec3(vP.x*.16,vP.y*5./k,9.))*.4-.5;
  // Its own light: high from the front, a little warm from the painted star on the right.
  vec3 gold=vec3(.985,.795,.235),deep=vec3(.62,.40,.075);
  float sky=.80+.16*(1.-u.y)+.10*brush+.34*dot(n.xy,normalize(vec2(.25,-1.)));
  vec3 c=mix(deep,gold,clamp(sky,0.,1.12))*(.74+.17*u.x);
  c=mix(c,c*vec3(.60,.62,.72),uGlow.y*.75);
  float nl=max(dot(n,l),0.);
  c*=1.+.40*power*far*nl;
  float face=max(dot(out2,q/max(length(q),1.)),0.),rim=edge*face*far*power;
  c=mix(c,vec3(.50,.76,1.),clamp(rim*1.5,0.,.92)); c+=vec3(.36,.62,1.)*power*(far*far*(.08+.42*brush+.20*u.x)*nl+close*(.10+.34*brush));
  // From behind, only the rims burn.
  c+=vec3(.62,.82,1.)*uGlow.x*uGlow.y*edge*edge*(.35+.95*exp(-d/120.));
  vec2 t=vP-uTouch.xy; float td=length(t)/k; c+=vec3(1.,.62,.28)*uTouch.w*exp(-td/26.)*.8;
  float top=max(c.r,max(c.g,c.b)); if(top>.92) c*=(.92+.08*(1.-exp(-(top-.92)*5.)))/top;
  outColor=vec4(min(c,1.),1.)*a;
}`;

/** Lines cut into things. Corner: place, side (-1..1), when it was cut; half its width, how far along. */
export const CUT_VERT = `${HEAD}
${TO_CLIP}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; uniform vec4 uTime; out vec4 vA; out vec2 vP; out vec2 vEnd;
void main(){vP=aA.xy;vA=vec4(aA.z,uTime.x-aA.w,aB.xy);vEnd=aB.zw;gl_Position=clip(vP-vec2(0.,uTime.y),0.);}`;
export const HEAT = `
/** The colour of hot stone and metal: dark, ember, orange, straw, white. */
vec3 heat(float t){t=clamp(t,0.,1.);float r=1.12*smoothstep(0.,.42,t);return vec3(r,r*.11+.86*pow(t,1.9)*smoothstep(.12,.5,t),r*.02+.74*pow(t,4.2));}`;
export const INK_CUT_FRAG = `${HEAD}
uniform sampler2D uLogo; uniform vec4 uInk; in vec4 vA; in vec2 vP; in vec2 vEnd; out vec4 outColor;
${GLSL_COMMON}
${HEAT}
void main(){
  float a=texture(uLogo,(vP-uInk.xy)/uInk.zw).a; float w=vA.z,age=vA.y,R=w+7.; float d=abs(vA.x)*R; if(a<.02||age>2.6){outColor=vec4(0.);return;}
  float n=vnoise(vec3(vP*.32,1.)),t=exp(-max(age-.1,0.)*1.9)*(.86+.28*n),shut=1.-smoothstep(1.4,2.5,age+.5*n),end=smoothstep(0.,16.,min(vEnd.x,vEnd.y));
  float ww=w*(.30+.30*n)*shut*(.1+.9*end); d+=(n-.5)*1.1;
  // A slit burnt through the plate, its lips still run; then only a dark seam that closes.
  float slit=smoothstep(.55,-.45,d-ww)*smoothstep(0.,.12,shut),lip=exp(-max(d-ww,0.)/1.5)*end,glow=exp(-max(d-ww,0.)/4.6)*end;
  vec3 hot=heat(t)*slit*smoothstep(.10,.55,t)*1.15+heat(min(1.,t*1.15))*lip*(1.-slit)*smoothstep(.02,.45,t)*.9+vec3(1.,.42,.10)*glow*t*t*.45;
  float cover=max(slit*.94,lip*(1.-slit)*(.25+.65*t)*smoothstep(0.,.3,shut));
  outColor=vec4(min(hot,1.)*a,clamp(cover,0.,1.)*a);
}`;

/** The way the blade has just come: a sheet of light between its last places. Corner: place, age (s), how far out (0 = mouth). */
export const SMEAR_VERT = `${HEAD}
${TO_CLIP}
layout(location=0) in vec4 aA; out vec4 vA; void main(){vA=aA;gl_Position=clip(aA.xy,0.);}`;
export const SMEAR_FRAG = `${HEAD}
uniform sampler2D uLogo; uniform vec4 uInk,uGlow; in vec4 vA; out vec4 outColor;
${DITHER}
void main(){
  float age=vA.z,v=vA.w,film=smoothstep(.030,.004,age),tail=exp(-age/.034)*smoothstep(.13,.07,age);
  float along=smoothstep(-.02,.10,v)*smoothstep(1.,.985,v)*(.72+.28*v);
  // One shutter's worth is nearly white, what the eye keeps is blue and thins out; it burns longest at the tip.
  float rim=smoothstep(.80,.99,v);
  vec3 c=vec3(.80,.92,1.)*film*.62+mix(vec3(.05,.24,.98),vec3(.22,.55,1.),tail)*tail*(.62+.5*rim);
  c*=along*uGlow.x; vec2 u=(vA.xy-uInk.xy)/uInk.zw;
  float hid=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:texture(uLogo,u).a*uGlow.y;
  float m=max(c.r,max(c.g,c.b)); c+=grain(gl_FragCoord.xy)/255.*step(.002,m);
  outColor=vec4(max(c,0.),clamp(film*.55*along*uGlow.x,0.,1.))*(1.-hid);
}`;

/**
 * The blade: a tube of light with a flat white heart, a blue skin and air that glows round it. uBlade = mouth, tip; uWide = half
 * width at the mouth and the tip, seconds, px of the look; uPast = where it was a moment ago (its glow lags a little).
 */
export const BLADE_FRAG = `${HEAD}
uniform sampler2D uLogo; uniform vec4 uBlade,uWide,uGlow,uPast,uInk,uTouch; in vec2 vP; out vec4 outColor;
${GLSL_COMMON}
${SEGMENT}
${DITHER}
void main(){
  vec2 a=uBlade.xy,b=uBlade.zw,ab=b-a; float len=length(ab),k=uWide.w,power=uGlow.x; vec2 s=seg(vP,a,b); float at=s.y*len;
  vec4 o=vec4(0.);
  if(len>1.&&power>.004){
    float w=mix(uWide.x,uWide.y,s.y),nose=clamp((len-at)/(w*3.4),0.,1.); w*=mix(.58,1.,sqrt(nose*(2.-nose)));
    float flow=vnoise(vec3(at*.045/k-uWide.z*7.,uWide.z*1.7,2.)),fine=vnoise(vec3(at*.16/k-uWide.z*17.,dot(vP-a,vec2(-ab.y,ab.x)/len)*.5/w,uWide.z*3.));
    w*=.975+.05*flow; float d=s.x-w,r=max(d,0.)/k,wk=w/k;
    float heart=smoothstep(.75,-.75-w*.22,d),depth=clamp(-d/w,0.,1.);
    vec3 c=mix(vec3(.70,.90,1.),vec3(1.),smoothstep(0.,.42,depth+.10*(fine-.5)))*heart;
    float lag=seg(vP,uPast.xy,uPast.zw).x/k; float air=min(r,max(lag-wk,0.));
    c+=vec3(.42,.78,1.)*exp(-r/(wk*.42))*.95+vec3(.055,.33,1.)*exp(-r/(wk*1.35))*.88;
    c+=vec3(.022,.150,.80)*exp(-r/(wk*4.2))*(.50+.10*flow)+vec3(.010,.060,.34)*exp(-air/(wk*13.))*.44;
    c*=power; float A=clamp(heart*power,0.,1.);
    // Where it leaves the mouth it is broken by the throat's light.
    vec2 m=vP-a; float mo=length(m)/k; c+=vec3(.50,.80,1.)*power*exp(-mo/(wk*1.5))*.55;
    o=vec4(1.-exp(-c*1.22),A);
    o.rgb=mix(o.rgb,min(c,1.),heart*.9);
  }
  if(uTouch.w>.01){ vec2 t=vP-uTouch.xy; float td=length(t)/k; o.rgb+=(vec3(1.,.97,.90)*exp(-td*td/26.)+vec3(1.,.66,.30)*exp(-td/9.)*.75+vec3(.9,.30,.07)*exp(-td/34.)*.26)*uTouch.w; }
  vec2 u=(vP-uInk.xy)/uInk.zw; float hid=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:texture(uLogo,u).a*uGlow.y;
  float lum=max(o.r,max(o.g,o.b)); o.rgb+=grain(gl_FragCoord.xy)*1.2/255.*smoothstep(0.,.02,lum);
  outColor=vec4(max(o.rgb,0.),o.a)*(1.-hid);
}`;

/** The hilt. uAt = grip (px), its length (px), size; uTurn = where it points (cos, sin), how much of it one sees, roll. */
export const HILT_VERT = `${HEAD}
${TO_CLIP}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC;
uniform vec4 uAt,uTurn; out vec3 vN; out vec3 vW; out vec3 vL; flat out float vM; out vec2 vC;
void main(){
  float cf=min(uTurn.z,1.),sf=sqrt(max(0.,1.-cf*cf)); vec3 D=vec3(uTurn.xy*cf,-sf),U=vec3(uTurn.y,-uTurn.x,0.),W=cross(U,D);
  float c=cos(uTurn.w),s=sin(uTurn.w); vec3 p=vec3(aP.x*c+aP.z*s,aP.y-.5,-aP.x*s+aP.z*c),n=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c);
  vec3 w=(U*p.x+D*p.y+W*p.z)*uAt.z*uAt.w; vN=U*n.x+D*n.y+W*n.z; vW=w; vL=aP; vM=aC.z; vC=aC.xy;
  float f=900./(900.-w.z); gl_Position=clip(uAt.xy+vec2(w.x,-w.y)*f,-w.z/900.);
}`;
export const HILT_FRAG = `${HEAD}
uniform vec4 uAt,uTurn,uGlow,uInk; uniform sampler2D uLogo; uniform vec4 uView; in vec3 vN; in vec3 vW; in vec3 vL; flat in float vM; in vec2 vC; out vec4 outColor;
${GLSL_COMMON}
/** What the metal sees: a night sky with one soft cold light high on the left, the painted star low on the right, the lit rock below. */
vec3 room(vec3 d,float rough){
  float w=mix(.03,.45,rough); vec3 c=mix(vec3(.012,.018,.040),vec3(.050,.095,.22),exp(-abs(d.y)*(5.-3.*rough)));
  c+=vec3(.62,.74,1.)*1.65*smoothstep(.80-w,.90+w*.3,dot(d,normalize(vec3(-.62,.52,.58))));
  c+=vec3(.42,.52,.75)*.60*smoothstep(.93-w,.97+w*.3,dot(d,normalize(vec3(.50,.10,.86))));
  c+=vec3(1.7,.98,.40)*1.15*smoothstep(.88-w,.97+w*.3,dot(d,normalize(vec3(.86,.34,.30))));
  c+=vec3(.10,.24,.62)*uGlow.x*.9*smoothstep(.1,-.8,d.y); return c; }
void main(){
  vec3 n=normalize(vN),v=vec3(0.,0.,1.); int m=int(vM+.5); float y=vC.x,a=vC.y; vec3 q=vL*24.;
  float blot=fbm(q*.55),fine=fbm(q*2.6),px=1./uAt.z; vec3 axis=normalize(vec3(uTurn.xy*min(uTurn.z,1.),-sqrt(max(0.,1.-uTurn.z*uTurn.z))));
  vec3 base=vec3(.56,.57,.60),glow=vec3(0.); float rough=.30+.22*fine,metal=1.,ao=1.; vec3 side=normalize(cross(axis,n)+1e-4);
  if(m==1){ base=mix(vec3(.80,.55,.21),vec3(.42,.255,.085),smoothstep(.42,.74,blot)); rough=.24+.26*fine; ao=1.-.35*smoothstep(.5,.75,blot); }
  else if(m==2){ // a strip of leather wound round the wood under it, dark in the turns, polished where the hand lies
    float t=y*21.+a*.15915,f=fract(t),roll=(f-.5)*2.; n=normalize(n+axis*roll*roll*roll*.62); float turn=smoothstep(.0,.10,f)*smoothstep(1.,.88,f);
    float pores=fbm(vec3(vL.x,vL.y*.8,vL.z)*150.); base=mix(vec3(.055,.026,.014),vec3(.205,.098,.046),smoothstep(.25,.8,pores*.6+.4*blot))*(.35+.65*turn);
    base=mix(base,vec3(.34,.19,.10),smoothstep(.62,.80,fine)*turn*.55); float stitch=smoothstep(.05,.02,abs(f-.16))*step(.45,fract(a*5.4)); base=mix(base,vec3(.42,.33,.20),stitch*.8);
    n=normalize(n+side*(pores-.5)*.30); metal=0.; rough=.50-.12*turn; ao=.45+.55*turn; }
  else if(m==3){ base=vec3(.045,.047,.052); metal=.25; rough=.42; }
  else if(m==4){ base=vec3(.10); rough=.6; float in0=smoothstep(1.,.90,y); glow+=vec3(.45,.75,1.)*uGlow.x*(.9+1.6*in0); ao=.5; }
  else if(m==5){ // the body: brushed round, scratched along, with a milled slot the light shows through
    float turned=vnoise(vec3(y*520.,2.,1.))*.6+vnoise(vec3(y*190.,a*.6,4.))*.4; n=normalize(n+axis*(turned-.5)*.16); rough=.27+.16*turned;
    float da=min(a,6.2832-a)*.0755,sy=abs(y-.583)-.082,sx=da-.0125,sl=length(max(vec2(sx,sy),0.))+min(max(sx,sy),0.);
    float wear=scratches(vec2(a*1.3,y*9.)); base=mix(base,vec3(.80,.80,.82),wear*.5); base*=mix(1.,.55,smoothstep(.55,.78,blot)); 
    if(sl<.0025){ float deep=smoothstep(.0025,-.002,sl); base=mix(base,vec3(.02),deep); metal=1.-deep; rough=.4; float line=exp(-pow(da/.0050,2.)); glow+=vec3(.16,.52,1.)*deep*(.10+uGlow.x)*(.35+1.5*line); }
    ao*=1.-.55*exp(-max(sl-.0025,0.)/.004);
    for(int i=0;i<2;i++){ float by=i==0?.482:.684; float r=length(vec2((min(abs(a-.62),abs(a-5.66)))*.0755,y-by)); base=mix(base,vec3(.30,.31,.33),smoothstep(.0068,.0056,r)); ao*=1.-.6*exp(-abs(r-.0066)/.0011); } }
  else if(m==6){ // the mouth has been hot many times: straw, purple and blue run back from it
    float turned=vnoise(vec3(y*430.,1.,1.)); n=normalize(n+axis*(turned-.5)*.12); float h=smoothstep(.845,1.,y+.035*(blot-.5)); rough=.24+.14*turned;
    vec3 tint=mix(vec3(.56,.57,.60),vec3(.72,.52,.24),smoothstep(.05,.32,h)); tint=mix(tint,vec3(.47,.22,.36),smoothstep(.34,.55,h)); tint=mix(tint,vec3(.16,.26,.62),smoothstep(.55,.76,h)); tint=mix(tint,vec3(.34,.42,.50),smoothstep(.82,1.,h)); 
    // It wears off again: bare steel in fine turned lines and scratches.
    float bare=clamp(.38+.55*smoothstep(.35,.8,turned)+.7*scratches(vec2(a*1.1,y*12.)),0.,1.); base=mix(tint,vec3(.52,.53,.56),bare); float ring=min(abs(y-.905),abs(y-.918)); base*=1.-.7*smoothstep(.0028,.0012,ring); ao*=1.-.4*smoothstep(.0030,.0010,ring); }
  else if(m==7){ float g=vnoise(vec3(y*260.,1.,5.)); rough=.30+.2*g; base=vec3(.50,.51,.53)*(.75+.4*g); }
  if(m==0){ float ka=a*7.6394,calm=1.-smoothstep(.28,.62,fwidth(ka)),kn=smoothstep(.25,.75,abs(fract(ka)-.5)*2.); n=normalize(n+side*(abs(fract(ka)-.5)*4.-1.)*.55*calm); base*=mix(.76,.55+.45*kn,calm); }
  // dirt sits in the corners, bare metal shines on the edges
  if(metal>.5){ base=mix(base,vec3(.055,.045,.035),smoothstep(.56,.80,fbm(q*1.1+7.))*.62); }
  float nv=max(dot(n,v),.03); vec3 f0=mix(vec3(.045),base,metal),F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough*.7);
  vec3 c=room(reflect(-v,n),rough)*F*ao; vec3 dif=base*(1.-metal);
  vec3 key=normalize(vec3(-.62,.52,.58)); c+=dif*(vec3(.62,.74,1.)*1.35*max(dot(n,key),0.)+vec3(1.4,.8,.34)*.55*max(dot(n,normalize(vec3(.86,.34,.30))),0.)+vec3(.030,.045,.085))*ao;
  // The blade is a lamp over the mouth.
  vec3 at=axis*(.5+.12)*uAt.z*uAt.w-vW; float dl=length(at)/(uAt.z*uAt.w); vec3 l=normalize(at); float nl=max(dot(n,l),0.),hl=pow(max(dot(n,normalize(l+v)),0.),mix(90.,8.,rough));
  c+=vec3(.42,.70,1.)*uGlow.x*(nl*(dif+f0*.42)*.55+hl*F*1.6)/(.035+dl*dl*5.);
  c=c*ao+glow; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  vec2 u=(vec2(gl_FragCoord.x,uView.w-gl_FragCoord.y)/uView.z-uInk.xy)/uInk.zw; float hid=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?0.:texture(uLogo,u).a*uGlow.y;
  outColor=vec4(c,1.)*(1.-hid);
}`;

/** One spark: where, its way (px of streak), age 0..1, size. */
export const SPARK_VERT = `${HEAD}
${TO_CLIP}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; out vec2 vQ; out float vAge; flat out float vLen;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float l=length(aA.zw); vec2 d=l>.01?aA.zw/l:vec2(0.,1.); float r=aB.y*1.9; vLen=l*.5/r; vAge=aB.x;
  vQ=vec2(q.x*(vLen+1.),q.y); gl_Position=clip(aA.xy-d*l*.5+d*q.x*(l*.5+r)+vec2(-d.y,d.x)*q.y*r,0.);}`;
export const SPARK_FRAG = `${HEAD}
in vec2 vQ; in float vAge; flat in float vLen; out vec4 outColor;
void main(){float d=length(vec2(max(abs(vQ.x)-vLen,0.),vQ.y)); float k=smoothstep(1.,.25,d),head=mix(.35,1.,smoothstep(-vLen,vLen+.1,vQ.x)); float t=1.-vAge;
  vec3 c=mix(vec3(1.,.30,.05),vec3(1.,.90,.68),smoothstep(.2,.8,t))*smoothstep(0.,.35,t); outColor=vec4(c*k*head,k*head*.25*t);}`;
