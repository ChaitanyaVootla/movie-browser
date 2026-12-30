/** The Niffler, hair by hair: blue-black fur that only the sky and the gold bring out, a pale bill, pink hands, wet black eyes. */
import { DAY, NOISE, TONE, VIEW } from "./view.glsl";
import { BONES } from "./niffler-bones";

const SKIN = `
layout(location=6) in uvec4 aBone; layout(location=7) in vec4 aHold;
uniform vec4 uBone[${BONES * 3}];
void bones(out vec4 a,out vec4 b,out vec4 c){ivec4 k=ivec4(aBone)*3;vec4 w=aHold/dot(aHold,vec4(1));
 a=uBone[k.x]*w.x+uBone[k.y]*w.y+uBone[k.z]*w.z+uBone[k.w]*w.w;b=uBone[k.x+1]*w.x+uBone[k.y+1]*w.y+uBone[k.z+1]*w.z+uBone[k.w+1]*w.w;c=uBone[k.x+2]*w.x+uBone[k.y+2]*w.y+uBone[k.z+2]*w.z+uBone[k.w+2]*w.w;}
vec3 at(vec4 a,vec4 b,vec4 c,vec3 p){return vec3(dot(a.xyz,p)+a.w,dot(b.xyz,p)+b.w,dot(c.xyz,p)+c.w);}
vec3 way(vec4 a,vec4 b,vec4 c,vec3 v){return normalize(vec3(dot(a.xyz,v),dot(b.xyz,v),dot(c.xyz,v)));}
// In the case it is dark but for the gold: what is under the rim gets no daylight.
uniform vec3 uRim;
// What hangs over the front of it is out in the street, whatever its height.
uniform vec4 uWall;
float outside(vec3 p){return uRim.y<.5?1.:max(smoothstep(-.4,.5,(p.y-uRim.x)/uUnit),smoothstep(-.25,.12,(dot(uWall.xyz,p)-uWall.w)/uUnit));}
// The bright street stands to his right wherever he is, and draws his edge.
uniform vec3 uKey;
vec3 keyC(){return vec3(1.,.96,.90)*uDayK*(1.-uStorm*.7)+vec3(.8,.88,1.)*uFlash*2.;}
`;

export const BODY_VS = `${VIEW}${SKIN}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aM;
out vec3 vP; out vec3 vN; out vec4 vM; out vec2 vL; out vec3 vO; out float vOut; out vec3 vK; out float vLow;
void main(){vec4 a,b,c;bones(a,b,c);vP=at(a,b,c,aP);vN=way(a,b,c,aN);vM=aM;vO=aP;vOut=outside(vP);vK=uKey;vLow=uRim.y<.5?1.:vP.y-uRim.z;gl_Position=place(vP,vL);}`;

export const BODY_FS = `${VIEW}
in vec3 vP; in vec3 vN; in vec4 vM; in vec2 vL; in vec3 vO; in float vOut; in vec3 vK; in float vLow; out vec4 o;
${DAY}${TONE}${NOISE}
void main(){
 // The case is deeper than it looks: what is below its floor is not in the street.
 if(vLow<0.)discard;
 vec3 N=normalize(vN),V=eyeWay(vP);if(dot(N,V)<0.)N=-N;float kind=vM.y;vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);
 vec3 L=normalize(vK);float nl=dot(N,L);vec3 K=(vec3(1.,.96,.90)*uDayK*(1.-uStorm*.7)+vec3(.8,.88,1.)*uFlash*2.);
 vec3 amb=dayOn(N)*vOut+GOLD*vec3(1.1,1.2,1.5)*uGold*uWell*(1.-vOut)*(.55-.25*N.y),key=K*vOut,gold=goldOn(vP,N,3.6,.35)*1.6;vec3 c;
 if(kind<.5){c=vec3(.016,.018,.026)*(amb*(1.+2.*uWell*(1.-vOut))+key*max(nl,0.)*.8+gold)*vM.x;}
 else if(kind<1.5){ // bare hands and feet
  float n=noise(vO.xz*3.);vec3 s=mix(vec3(.46,.235,.185),vec3(.30,.135,.105),n*.7);s*=.8+.3*noise(vO.xz*vec2(9.,1.5));
  float w=clamp((nl+.5)/1.5,0.,1.);c=s*(amb+key*w*.9+gold)+vec3(.5,.14,.08)*pow(1.-nv,2.5)*(key*clamp(nl+.6,0.,1.)*.4+gold*.25)+K*vOut*pow(max(dot(R,L),0.),18.)*.07;}
 else if(kind<2.5){ // a wet black bead that holds the sky
  c=vec3(.004)+around(R,.1)*(.05+.5*pow(1.-nv,4.))*vOut+K*(pow(max(dot(R,normalize(vec3(.30,.80,.52))),0.),70.)*2.6+pow(max(dot(R,L),0.),90.)*1.2)*max(vOut,.25)+GOLD*uGold*pow(max(dot(R,normalize(uGoldAt-vP)),0.),30.)*1.6;}
 else if(kind<3.5){ // the bill: thin pale skin over bone
  float t=vM.z;vec3 s=mix(vec3(.60,.47,.365),vec3(.66,.45,.36),smoothstep(.3,.9,t));s=mix(s,vec3(.34,.225,.17),smoothstep(.22,.0,t)*.7);
  s*=.86+.2*noise(vO.xz*2.2)+.1*noise(vO.xz*7.);
  vec2 h=vec2(vO.x-58.6,abs(vO.z)-1.9);float hole=smoothstep(1.,.55,length(h*vec2(.75,1.25)));if(vN.y<0.)hole*=0.;s*=1.-.85*hole*step(vM.x,1.01)*step(.9,vM.x);
  float w=clamp((nl+.45)/1.45,0.,1.);c=s*(amb+key*w*.95+gold)+vec3(.55,.20,.12)*pow(1.-nv,2.)*key*.16+K*vOut*pow(max(dot(R,L),0.),22.)*.10+skyC()*vOut*pow(max(dot(R,SKYWAY),0.),12.)*.06;c*=vM.x;}
 else{ // claws: old horn, dark at the root
  float t=vM.z;vec3 s=mix(vec3(.30,.20,.135),vec3(.80,.70,.55),smoothstep(.0,.45,t));c=s*(amb+key*max(nl*.7+.3,0.)+gold)+K*vOut*pow(max(dot(R,L),0.),30.)*.35+skyC()*vOut*pow(max(dot(R,SKYWAY),0.),14.)*.16;}
 o=vec4(tone(c),1.)*uSeen;
}`;

/** One strand: three bends, no width at the tip. `aT` = (share along it, side). */
export const HAIR_VS = `${VIEW}${SKIN}
layout(location=0) in vec2 aT; layout(location=1) in vec3 aP; layout(location=2) in vec3 aN; layout(location=3) in vec3 aD; layout(location=4) in vec4 aM;
uniform float uWild; uniform vec2 uAir; out vec4 vC;
${DAY}${TONE}
void main(){vec4 a,b,c;bones(a,b,c);float t=aT.x,size=length(a.xyz);
 vec3 root=at(a,b,c,aP),N=way(a,b,c,aN),D=way(a,b,c,aD);float l=aM.x*size*(1.+uWild*.25);
 vec3 V=eyeWay(root);
 float lift=.20+uWild*.8;vec3 end=normalize(D+N*lift);end.xz+=uAir*(.3+aM.w)*.6;end.y-=.12*t;
 vec3 p=root+l*(N*(t*.5-t*t*.2)+end*(t*t*.55+t*.40));
 vec3 T=normalize(N*(.5-t*.4)+end*(1.1*t+.40));
 vec3 side=normalize(cross(T,V));float w=max(aM.y*size,1.1/uPx)*(1.-t*t*.9)*.5;
 // A strand thinner than two pixels cannot be told from its neighbour: then they share a shade, or the coat turns to sand.
 float fine=smoothstep(.7,2.6,aM.y*size*uPx);vec2 layer;gl_Position=place(p+side*aT.y*w,layer);
 float pale=clamp(aM.z,0.,1.),s=fract(aM.w*7.31);
 vec3 coat=mix(vec3(.004,.0045,.008),mix(vec3(.008,.0095,.017),vec3(.019,.022,.036),smoothstep(.4,1.,t)),smoothstep(.1,.6,t));
 coat=mix(coat,vec3(.040,.036,.040),pale*.7*t)*mix(1.,.70+.6*s,fine);
 vec3 L=normalize(uKey);float seen_=outside(root);vec3 K=keyC()*seen_;float nl=dot(N,L);
 float wrap=clamp((nl+.35)/1.35,0.,1.);wrap*=wrap;float tl=dot(T,L),dif=sqrt(max(0.,1.-tl*tl))*wrap;
 // Velvet: it hardly takes colour, it takes sheen, in bands that run round the body.
 float sh=0.;
 vec3 H=normalize(L+V);float th=dot(T,H);sh=sqrt(max(0.,1.-th*th));
 vec3 H2=normalize(SKYWAY+V);float t2=dot(T,H2);float sk=sqrt(max(0.,1.-t2*t2));float up=clamp(N.y*.6+.5,0.,1.);
 float edge=1.-abs(dot(N,V));
 vec3 lit=coat*(K*dif*2.4+dayOn(N)*seen_*1.5);
 lit+=K*wrap*wrap*(pow(sh,48.)*.055+pow(sh,12.)*.014)*vec3(.78,.90,1.2)*(.3+.7*t);
 lit+=skyC()*seen_*up*up*up*(pow(sk,30.)*.070+pow(sk,7.)*.012)*vec3(.78,.90,1.18)*(.3+.7*t);
 // The bright street shines through the tips where they stand off.
 lit+=K*edge*edge*edge*smoothstep(-.45,.6,nl)*t*t*vec3(.30,.33,.40)*.75;
 vec3 g=uGoldAt-p;float near_=1./(1.+dot(g,g)/pow(3.6*uUnit,2.));float gn=clamp(dot(N,normalize(g))*.6+.4,0.,1.);
 lit+=GOLD*uGold*near_*gn*(coat*5.+.07*(.3+.7*t)+edge*edge*t*.22);
 // In the open case the light is all round him, and warm.
 lit+=GOLD*uGold*uWell*(1.-seen_)*(coat*4.+.012*(.35+.65*t)+edge*edge*(.02+.09*t));
 lit*=mix(mix(.72,.38,fine),1.,smoothstep(0.,.7,t));
 vC=vec4(tone(lit),1.)*uSeen;if(uRim.y>.5&&root.y<uRim.z)gl_Position=vec4(2.,2.,2.,1.);}`;
export const HAIR_FS = `#version 300 es
precision mediump float; in vec4 vC; out vec4 o; void main(){o=vC;}`;
