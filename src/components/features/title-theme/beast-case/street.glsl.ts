/** The street of the still in another light: gold from the open case, a storm that comes down, and Newt in front of what stands behind him. */
import { NOISE, VIEW } from "./view.glsl";

const CARD = `layout(location=0) in vec2 aT; uniform vec4 uCard; out vec2 vL;
void main(){vL=uCard.xy+vec2(aT.x,aT.y*.5+.5)*uCard.zw;gl_Position=vec4((vL.x-uWin.x)/uWin.z*2.-1.,1.-(vL.y-uWin.y)/uWin.w*2.,.99,1.);}`;
export const STREET_VS = `${VIEW}${CARD}`;

export const STREET_FS = `${VIEW}
in vec2 vL; out vec4 o;
uniform sampler2D sStill; uniform vec4 uPic; uniform vec4 uVeil; uniform vec3 uBase; uniform vec4 uSrc; uniform vec2 uFan; uniform float uNewt; uniform float uShade;
${NOISE}
const vec3 GOLD=vec3(1.,.60,.20);
float veil(vec2 p){float l=smoothstep(0.,max(uVeil.x,.01),p.x-uPic.x),b=smoothstep(uVeil.z,uVeil.z+uVeil.y,uPic.y+uPic.w-p.y);return l*b;}
// Things that rise through the light: two beating wings and a tail each, seen only as what they take away.
float flyer(vec2 q,float i){float t=uTime*(.34+.07*i)+i*.37,k=fract(t),n=floor(t);float side=hash(vec2(n,i))*2.-1.;
 vec2 c=vec2(side*.34+.14*sin(k*7.+i*2.),mix(.05,1.25,k));q=(q-c)*vec2(1.,1.)/(.10+.07*hash(vec2(n,i+5.)));float a=.5*sin(k*7.*1.3+i);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
 float beat=sin(uTime*(11.+3.*i)+i*2.)*.75+.25,x=abs(q.x);float y=q.y-beat*x*(1.25-x*.45);
 float wing=smoothstep(.20*(1.05-x)+.02,.0,abs(y+.10*x))*smoothstep(1.05,.85,x);
 float body=smoothstep(.16,.05,length(q*vec2(1.,.45)));float tail=smoothstep(.05,.0,abs(q.x-.12*sin(q.y*5.+uTime*9.)))*smoothstep(-1.5,-.3,q.y)*step(q.y,0.);
 return max(max(wing,body),tail*.8)*smoothstep(0.,.12,k)*smoothstep(1.,.75,k);}
void main(){
 vec2 p=vL,u=(p-uPic.xy)/uPic.zw;bool pic=all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)));
 vec4 T=pic?textureLod(sStill,u,0.):vec4(0);vec3 S=T.rgb,lin=S*S*(.4+.6*S);float him=T.a,v=pic?veil(p):0.;
 vec2 d=(p-uSrc.xy)/uSrc.z;float gold=uSrc.w;vec3 add=vec3(0);float dark=0.;
 float haze=.72+.56*fbm(p*.006+vec2(uTime*.05,-uTime*.09))*1.0;
 if(gold>.002){
  // On the wet road it lies long and flat and breaks up in the puddles; on the houses it climbs.
  float road=smoothstep(.50,.60,u.y);vec2 g=d*vec2(.62,1.9);float wet=.75+.7*smoothstep(.35,.7,S.g)*road;
  float pool=exp(-dot(g,g)*1.5)*1.35*wet+.42/(1.+dot(g,g)*3.);
  float wall=.95/(1.+dot(d*vec2(.55,.42),d*vec2(.55,.42))*2.6);
  float on=mix(wall,pool,road);
  // He is lit from below, on the side the case stands; his face only softly.
  vec2 f=(u-vec2(.615,.27))/vec2(.065,.13);float me=mix(.25,1.15,smoothstep(.70,.44,u.x))*(1.-.45*exp(-dot(f,f)));
  on*=mix(1.,me,him);
  add+=(lin*GOLD*on*2.5+GOLD*on*on*.018)*gold*v;
  // The shaft itself, wide, dusty, with rays that wander.
  float up=-d.y,w=.20+up*(.30+.40*uFan.x);vec2 q=vec2((d.x-up*uFan.y)/max(w,.05),up);
  float lone=0.,shut=0.;if(up>-.05){float a=q.x;float rays=.55+.9*noise(vec2(a*5.+uTime*.25,uTime*.12))*noise(vec2(a*11.-uTime*.2,3.));
   float beam=smoothstep(1.,.15,abs(a))*rays*exp(-up*.75)*smoothstep(-.05,.12,up);
   if(uFan.x>.12){for(int i=ZERO;i<3;i++)shut=max(shut,flyer(vec2(a*.55,up*.95),float(i)));}
   lone=beam;beam*=1.-.93*shut;add+=GOLD*mix(vec3(1),vec3(1.05,1.25,1.7),exp(-up*2.4)*.6)*beam*haze*gold*uFan.x*1.15*(1.-.8*him);
   shut*=exp(-up*.8)*smoothstep(1.,.4,abs(a));}
  // The eye goes to the brighter light: the day sinks round the shaft.
  float sink=mix(.30*(1.-min(on,1.)),.42,smoothstep(-.55,.35,up))*(1.-.75*min(lone*1.4,1.));
  dark=max(dark,max(sink*gold*v*(1.-.5*him),shut*.35)*uFan.x);
  add+=GOLD*.10*gold*exp(-dot(d,d)*1.6)*haze;
 }
 // The storm: the daylight goes, the colour with it.
 float fog=fbm(p*.004+vec2(-uTime*.35,uTime*.04));
 dark=max(dark,uStorm*(.70+.20*fog)*v*(1.-.30*him));
 add+=lin*vec3(.30,.42,.62)*uStorm*.35*v;
 add+=(lin*vec3(.85,.95,1.25)*1.6+vec3(.05,.06,.09)*(1.-u.y))*uFlash*v*(.35+.9*fog);
 // A shadow that falls over everything when something great passes.
 dark=max(dark,uShade*v);
 add=1.-exp(-add);add*=1.-S*.55*v;
 if(uNewt>.5){float m=him*step(.001,v);vec3 c=mix(uBase,S,v)*(1.-dark)+add;o=vec4(c*m,m);return;}
 add+=(hash(gl_FragCoord.xy)-.5)/220.*step(.004,add.r);o=vec4(max(add,0.),dark);
}`;

/** A feather: a bent strip, its barbs worked out from where on it we are. aA = root, length; aB = way, width, bend, tone; aC = seed, row, seen, lag. */
export const FEATHER_VS = `${VIEW}
layout(location=0) in vec2 aT; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aC;
out vec2 vT; out vec4 vB; out vec4 vC; out vec2 vL; out vec3 vP;
void main(){float t=aT.x,l=aA.w;
 // It bends more and more towards its tip, as the air holds it back.
 float a=aB.x+aB.z*t*t,a0=aB.x+aB.z*t*t*.33;vec2 along=vec2(cos(a0),sin(a0)),side=vec2(-sin(a),cos(a));
 vec3 p=vec3(aA.xy+along*l*t+side*aT.y*aB.y,aA.z+(.5-aC.y)*2.);
 vT=aT;vB=aB;vC=aC;vP=p;vec4 q=place(p,vL);gl_Position=q;}`;
export const FEATHER_FS = `${VIEW}
in vec2 vT; in vec4 vB; in vec4 vC; in vec2 vL; in vec3 vP; out vec4 o; uniform vec4 uCalm; uniform vec4 uWords; uniform vec4 uHead; uniform vec4 uMouth;
${NOISE}
const vec3 GOLD=vec3(1.,.60,.20);
float near_(vec4 r){vec2 z=max(r.xy-vL,vL-r.xy-r.zw);return smoothstep(-4.,90.,max(z.x,z.y));}
void main(){
 // What has not come out of the case yet is in it, not under it.
 float in_=smoothstep(4.,-6.,vP.y-uMouth.y)*smoothstep(14.,-6.,abs(vP.x-uMouth.x)-uMouth.z);if(in_>.99)discard;
 float t=vT.x,s=vT.y,seed=vC.x*61.,row=vC.y,side=sign(s);
 // The vane: narrow at the quill, full, a round tip; the leading vane is the narrower one.
 float w=smoothstep(.0,.16,t)*(.72+.28*smoothstep(.1,.5,t))*sqrt(max(0.,1.-pow(max(0.,(t-.72)/.28),2.6)));w*=s>0.?.62:1.;
 float slant=t*30.-abs(s)*7.;float split=smoothstep(.80,.93,noise(vec2(floor(slant*.33)+seed,seed+side*3.)))*smoothstep(.25,.95,abs(s)/max(w,.01));
 float rag=.055*noise(vec2(slant*1.7+seed,side*9.));float e=(w-abs(s)-rag);float aa=max(fwidth(s),.01);
 float al=smoothstep(0.,aa*1.4,e)*(1.-split*.85*step(.2,t));float quill=smoothstep(.055*(1.-t)+.012+aa*.5,.0,abs(s))*step(t,.985);al=max(al,quill*smoothstep(0.,.02,t));
 if(al<.01)discard;
 float barb=noise(vec2(slant*2.1+seed,s*2.5))*.55+noise(vec2(slant*4.7,s*4.+seed))*.45;
 // Bronze at the root, gold, then nearly white, with the storm's own bars in it.
 float bars=smoothstep(.42,.60,noise(vec2(t*7.+seed*.7-abs(s)*1.6,seed+abs(s)*1.3)));
 vec3 c=mix(vec3(.12,.055,.018),vec3(.56,.31,.085),smoothstep(.02,.42,t));c=mix(c,vec3(.98,.80,.48),smoothstep(.42,1.,t)*(.85-.3*row));
 c=mix(c,c*vec3(.42,.34,.30),bars*.62*(1.-smoothstep(.82,1.,t)));c*=.62+.62*barb;c*=vB.w;
 // One lies on the next: a shadow along one side, light along the other.
 c*=mix(.30,1.,smoothstep(-1.,-.25,s))*(1.+.35*smoothstep(.15,.7,s));
 c=mix(c,vec3(1.,.86,.60)*.75*vB.w,quill*.8);
 vec3 d=uGoldAt-vP;float r=11.*uUnit,fall=1./(1.+dot(d,d)/(r*r));
 // Lit from the case below, and light comes through them.
 vec3 lit=c*GOLD*vec3(1.05,1.15,1.35)*uGold*fall*2.6+c*vec3(.95,.97,1.)*uDayK*(.50-.30*uStorm)+c*GOLD*.10*uGold;
 lit+=vec3(.75,.88,1.2)*uFlash*(c*1.4+.10*smoothstep(.55,1.,t));
 lit*=1.25;lit=lit*(1.+lit*.12)/(1.+lit);vec3 k=pow(lit,vec3(1./2.2));
 // Behind the words it goes nearly dark, so that they can be read.
 k*=min(mix(.40,1.,near_(uCalm)),mix(.40,1.,near_(uWords)));
 vec2 h=(vL-uHead.xy)/max(uHead.z,1.);k*=mix(1.,.62,exp(-dot(h,h)*1.2)*uHead.w);
 al*=vC.z*(1.-in_);o=vec4(k*al,al)*uSeen;
}`;
