/** The mouse, hair by hair. Lit by the lamp over the title and by the light the letters throw back. */
import { NOISE } from "./gl";
import { BONES } from "./bones";

/** One block, sent with one call. Its order is `common` in stage-gl.ts. */
const PACK = `
uniform highp vec4 uC[17];
#define uWin uC[0]
#define uCam uC[1]
#define uBalls uC[1].w
#define uTilt uC[2]
#define uBack uC[2].w
#define uFoot uC[3]
#define uDeep uC[3].w
#define uLamp uC[4].xyz
#define uReach uC[4].w
#define uLampC uC[5].xyz
#define uSky uC[6].xyz
#define uBounce uC[7].xyz
#define uInk uC[8]
`;

export const VIEW = `#version 300 es
precision highp float;precision highp int;
uniform int uZero;
#define ZERO min(uZero,0)
${PACK}// Seen a little from above: what is further back stands higher. uFoot = the point on the floor he is turned about.
vec3 seen(vec3 p){float y=p.y-uFoot.y,z=p.z-uFoot.z;return vec3(p.x,uFoot.y+y*uTilt.x-z*uTilt.y-uFoot.z*uTilt.y,z*uTilt.x+y*uTilt.y+uFoot.z);}
vec4 place(vec3 p,out vec2 layer){vec3 q=seen(p);float k=uCam.z/(uCam.z-q.z);layer=vec2(uCam.x+(q.x-uCam.x)*k,-(uCam.y+(q.y-uCam.y)*k));
 return vec4((layer.x-uWin.x)/uWin.z*2.-1.,1.-(layer.y-uWin.y)/uWin.w*2.,-q.z/1200.,1.);}
vec3 eyeWay(vec3 p){return normalize(vec3((uCam.x-p.x)/uCam.z,uTilt.y,uTilt.x));}
float falls(vec3 p){vec3 d=uLamp-p;return 1./(1.+dot(d,d)/(uReach*uReach));}
`;
const SKIN = `
layout(location=6) in uvec4 aBone; layout(location=7) in vec4 aHold;
uniform vec4 uBone[${BONES * 3}];
// Bytes do not add up to one exactly, and far from the origin that shows.
void bones(out vec4 a,out vec4 b,out vec4 c){ivec4 k=ivec4(aBone)*3;vec4 w=aHold/dot(aHold,vec4(1));
 a=uBone[k.x]*w.x+uBone[k.y]*w.y+uBone[k.z]*w.z+uBone[k.w]*w.w;b=uBone[k.x+1]*w.x+uBone[k.y+1]*w.y+uBone[k.z+1]*w.z+uBone[k.w+1]*w.w;c=uBone[k.x+2]*w.x+uBone[k.y+2]*w.y+uBone[k.z+2]*w.z+uBone[k.w+2]*w.w;}
vec3 at(vec4 a,vec4 b,vec4 c,vec3 p){return vec3(dot(a.xyz,p)+a.w,dot(b.xyz,p)+b.w,dot(c.xyz,p)+c.w);}
vec3 way(vec4 a,vec4 b,vec4 c,vec3 v){return normalize(vec3(dot(a.xyz,v),dot(b.xyz,v),dot(c.xyz,v)));}
`;
/** Film-like curve and the screen's gamma. */
export const TONE = `vec3 tone(vec3 c){c*=1.25;c=c*(1.+c*.12)/(1.+c);return pow(c,vec3(1./2.2));}`;

/** The letters' own pixels (`ink`), and whether something behind them shows. */
export const HIDE = `uniform sampler2D sInk;
float ink(vec2 q){vec2 u=(q-uInk.xy)/uInk.zw;return any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?0.:textureLod(sInk,u,0.).r;}
// Behind the letters only what looks out between and over them is seen.
// Below their feet it is dark: nothing hangs out under the title.
float past(vec3 q){vec2 p=q.xy;if(q.z>uBack||uInk.z<1.)return 1.;float foot=uInk.y+uInk.w;return smoothstep(foot-uDeep*.3,foot-uDeep*2.2,p.y)*(1.-max(ink(p),max(ink(p+vec2(0,uDeep)),ink(p+vec2(0,uDeep*.5)))));}
`;
/** What stands between the lamp and this point: soft shadows of balls (x, y, z, radius). */
export const SHADOW = `float shadow(vec3 p,vec3 L){float s=1.;for(int i=ZERO;i<8;i++){if(float(i)>=uBalls)break;vec3 d=uC[9+i].xyz-p;float t=dot(d,L),r=uC[9+i].w;if(t<r*.55)continue;s*=1.-.82*smoothstep(r*1.25,r*.55,length(d-L*t));}return s;}
`;

export const SOLID_VS = `${VIEW}${SKIN}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aM;
out vec3 vP; out vec3 vN; out vec4 vM; out vec3 vL; out vec3 vO;
void main(){vec4 a,b,c;bones(a,b,c);vP=at(a,b,c,aP);vN=way(a,b,c,aN);vM=aM;vO=aP;vec2 q;gl_Position=place(vP,q);vL=vec3(q,vP.z);}`;

export const SOLID_FS = `${VIEW}
in vec3 vP; in vec3 vN; in vec4 vM; in vec3 vL; in vec3 vO; out vec4 o;
uniform vec3 uGlint;
${TONE}${SHADOW}${HIDE}
${NOISE}void main(){
 vec3 N=normalize(vN),V=eyeWay(vP),L=normalize(uLamp-vP);float kind=vM.y;
 float behind=step(dot(N,V),0.);if(behind>.5)N=-N;
 float rings=vM.z*400.,fine=1.-smoothstep(1.,2.6,fwidth(rings));
 float fall=falls(vP)*shadow(vP,L),nl=dot(N,L),high=clamp((vP.y-uFoot.y)/26.,0.,1.);
 vec3 H=normalize(L+V);float nh=max(dot(N,H),0.);
 vec3 amb=mix(uBounce*(1.-high*.55),uSky,N.y*.5+.5);
 vec3 c;
 if(kind<.5){ // under the coat
  // Pale below, as the hairs that grow there, or it shows between them as specks.
  float pale=vO.x>24.?smoothstep(16.4,13.2,vO.y):smoothstep(12.5,8.,vO.y),warm=smoothstep(24.,12.,vO.y);
  c=mix(mix(vec3(.050,.029,.018),vec3(.12,.066,.034),warm),vec3(.36,.31,.24),pale)*(uLampC*fall*max(nl,0.)+amb)*vM.x;
 }else if(kind<1.5||kind>4.5){ // bare skin: feet, tail
  vec3 skin=vec3(.60,.34,.27);float lines=1.;
  if(kind>4.5){float t=vM.z;lines=.82+.18*sin(rings)*fine;lines*=.9+.2*noise(vec2(t*90.,vM.w*8.));skin=mix(vec3(.25,.135,.10),vec3(.33,.19,.15),smoothstep(0.,.6,t));skin=mix(skin,vec3(.085,.052,.038),smoothstep(.12,.0,t)+.55*smoothstep(-.2,.8,N.y));}
  float wrap=clamp((nl+.45)/1.45,0.,1.);
  c=skin*lines*(uLampC*fall*(wrap*vec3(1.,.86,.8)+pow(1.-abs(dot(N,V)),2.)*vec3(.5,.18,.10)*clamp(nl+.6,0.,1.))+amb*1.1)*vM.x;
  c+=uLampC*fall*pow(nh,26.)*.06;
 }else if(kind<2.5){ // the eye: a wet black bead
  vec3 R=reflect(-V,N);float f=.035+.6*pow(1.-max(dot(N,V),0.),4.);
  vec3 room=mix(uBounce*.55,uSky*1.1,smoothstep(-.35,.2,R.y));
  c=vec3(.006,.004,.004)+room*f+uLampC*fall*(pow(max(dot(R,L),0.),220.)*5.+pow(max(dot(R,L),0.),22.)*.05);
  c+=uGlint*pow(max(dot(R,normalize(vec3(.8,.25,.55))),0.),60.)*.7;
 }else if(kind<3.5){
  float wrap=clamp((nl+.4)/1.4,0.,1.);c=vec3(.30,.13,.105)*(uLampC*fall*wrap+amb)+uLampC*fall*pow(nh,40.)*.16;
 }else{ // the ear: thin, light comes through it
  float r=vM.z,a=vM.w*6.2832;vec2 q=vec2(cos(a),sin(a))*r;
  float front=max(nl,0.),through=max(-nl,0.);
  // Which side of the dish we see, and which side the lamp is on.
  float vein=0.;for(int i=ZERO;i<4;i++){float k=float(i)-1.5;float x=q.x-k*.30*(q.y+1.)*.62-.05*sin(q.y*6.+k*2.);vein=max(vein,smoothstep(.055,.0,abs(x))*smoothstep(1.,.2,r));}
  vein+=smoothstep(.62,.7,noise(q*7.))*.25;
  vec3 skin=mix(vec3(.33,.205,.160),vec3(.25,.115,.09),vein*.6);
  skin*=mix(.72,1.,smoothstep(-1.,-.1,q.y));
  // From behind it is brown down, not bare skin.
  skin=mix(skin,vec3(.155,.092,.062)*(.8+.4*noise(q*vec2(30.,9.))),behind*.8);
  float thin=mix(1.05,.45,smoothstep(.2,-1.,q.y));
  vec3 glow=mix(vec3(1.05,.36,.17),vec3(.78,.16,.075),clamp(vein,0.,1.))*thin;
  c=skin*(uLampC*fall*(front*.75+.12)+amb*.9)+glow*uLampC*fall*(through*.72+.10);
  c+=uLampC*fall*pow(1.-abs(dot(N,V)),3.)*vec3(.35,.2,.13)*.5;
  c*=.85+.3*noise(q*14.);
 }
 float al=past(vL);if(al<.02)discard;o=vec4(tone(c)*al,al);
}`;

/** One strand: three bends, no width at the tip. `aT` = (share along it, side). */
export const HAIR_VS = `${VIEW}${SKIN}
layout(location=0) in vec2 aT; layout(location=1) in vec3 aP; layout(location=2) in vec3 aN; layout(location=3) in vec3 aD; layout(location=4) in vec4 aM;
uniform float uPx; uniform float uFull; uniform float uWild; uniform vec2 uAir; uniform float uThin;
out vec4 vC; out vec3 vL;
${TONE}${SHADOW}
void main(){vec4 a,b,c;bones(a,b,c);float t=aT.x,size=length(a.xyz);
 vec3 root=at(a,b,c,aP),N=way(a,b,c,aN),D=way(a,b,c,aD);float l=aM.x*size;
 vec3 V=eyeWay(root);
 // It leaves the skin steeply and then lies down.
 float lift=.11+uWild*.5;vec3 end=normalize(D+N*lift);end.xz+=uAir*(.3+aM.w)*.5;
 vec3 p=root+l*(N*(t*.45-t*t*.18)+end*(t*t*.55+t*.40));
 vec3 T=normalize(N*(.45-t*.36)+end*(1.1*t+.40));
 vec3 side=normalize(cross(T,V));float w=max(aM.y*size*uFull,1.05/uPx)*(1.-t*t*.92)*.5;
 // Thinner than about two pixels a strand cannot be told from its neighbour: then they share a shade, or the coat turns to sand.
 float fine=smoothstep(.6,2.6,aM.y*size*uPx);
 vec2 q;gl_Position=place(p+side*aT.y*w,q);vL=vec3(q,root.z);
 // Banded hair: slate at the root, brown, a sandy tip; some guard hairs stay black.
 float pale=aM.z,s=fract(aM.w*7.31),guard=step(.80,s)*(1.-clamp(pale*2.,0.,1.));
 vec3 back=mix(vec3(.030,.021,.016),mix(vec3(.066,.036,.019),vec3(.132,.070,.034),smoothstep(.45,.95,t)*.9),smoothstep(.12,.55,t));
 vec3 flank=mix(vec3(.08,.045,.026),vec3(.255,.142,.064),smoothstep(.10,.75,t));
 back=mix(back,vec3(.030,.020,.014),guard*mix(.12,.55,fine));back*=1.+min(pale,0.)*1.2;
 vec3 belly=mix(vec3(.28,.235,.18),vec3(.62,.54,.42),smoothstep(.0,.5,t));
 vec3 coat=mix(mix(back,flank,smoothstep(0.,.5,pale)),belly,smoothstep(.52,.95,pale))*mix(1.,.88+.24*aM.w,fine);
 vec3 L=normalize(uLamp-p);float fall=falls(p)*shadow(root,L),nl=dot(N,L);
 float wrap=clamp((nl+.30)/1.30,0.,1.);wrap*=wrap;float tl=dot(T,L);float dif=sqrt(max(0.,1.-tl*tl))*wrap;
 vec3 H=normalize(L+V);float th=dot(T,H);float sh=sqrt(max(0.,1.-th*th));
 float edge=1.-abs(dot(N,V));
 float high=clamp((p.y-uFoot.y)/30.,0.,1.);
 vec3 amb=mix(uBounce*(1.-high*.6),uSky,N.y*.5+.5);
 vec3 lit=coat*(uLampC*fall*dif*2.3+amb*1.1);
 lit+=uLampC*fall*wrap*(pow(sh,60.)*.075*vec3(1.,.9,.75)+pow(sh,14.)*coat*.8)*t;
 // Light comes through the tips where they stand off against the dark.
 lit+=uLampC*fall*edge*edge*edge*smoothstep(-.35,.6,nl)*t*t*mix(vec3(.42,.24,.115),vec3(.6,.47,.33),clamp(pale,0.,1.))*1.15;
 lit*=mix(mix(.74,.42,fine),1.,smoothstep(0.,.7,t));
 vC=vec4(tone(lit)*uThin,uThin);}`;
export const HAIR_FS = `#version 300 es
precision highp float; in vec4 vC; in vec3 vL; out vec4 o;
${PACK}${HIDE}
void main(){float al=past(vL);if(al<.02)discard;o=vC*al;}`;
