/** The photograph: cold and dark until it burns. Everything is in shares of the picture, y down. */
import { FIRE } from "./overlay-shaders";
import { DEPTH, OUT, RUN } from "./field";

const COMMON = `
uniform sampler2D uPhoto,uMask,uField,uNoise,uHeat;uniform float uTime,uEdge,uFill,uBurn,uGone;
const float RUN=${RUN}.,DEPTH=${DEPTH}.,OUT=${OUT}.;
const vec2 PIC=vec2(1280,720);
/** How far the inside has caught: the edges burn first, then it closes. */
float caught(vec3 f,float n){return smoothstep(0.,130.,uFill-f.r*RUN-(f.g*DEPTH)*1.5+(n-.5)*150.);}
/** What still burns while it starves: thick places last. */
float left_(vec3 f,float n){return uBurn>=1.?1.:smoothstep(-.2,.24,uBurn*1.44-.2-(n*.75+.3*(1.-min(1.,f.g*1.6))));}
`;

/** Where the photograph feeds its flames. */
export const KINDLE_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;uniform vec2 uFine;out vec4 o;
${COMMON}
void main(){
 vec2 uv=gl_FragCoord.xy*uFine;
 vec3 f=texture(uField,uv).rgb;
 vec2 p=uv*PIC;
 float in_=texture(uMask,uv).g;
 if(in_<.02||uEdge<=0.){o=vec4(0,0,0,1);return;}
 vec2 n=texture(uNoise,p/150.+vec2(.07,-.11)*uTime).rg;
 float quick=texture(uNoise,p/52.+vec2(.3,-.5)*uTime).b;
 float run=uEdge-f.r*RUN+(n.r-.5)*60.;
 float on=smoothstep(0.,24.,run);
 float rim=1.-smoothstep(5.,17.,f.g*DEPTH);
 float head=exp(-max(run,0.)/110.);
 float gust=texture(uNoise,p/420.+vec2(-.16,.13)*uTime).a;
 float keep=left_(f,n.g);
 // The running line: a hot head, then uneven flames; inside only patches throw some up.
 float h=on*keep*rim*mix(smoothstep(.34,.66,quick*.7+.5*(gust-.2))*(.62+1.5*gust*gust),1.3,head);
 h=max(h,caught(f,n.g)*keep*smoothstep(.56,.78,quick)*.8*(1.-rim));
 o=vec4(h*in_,h*.05,0,1);
}`;

export const PICTURE_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform vec4 uView,uHand,uCalm;uniform vec2 uRes,uShake;uniform vec3 uHandTint;uniform float uEmber,uFlash,uScale;out vec4 o;
${COMMON}${FIRE}
vec2 gx,gy;
/** With the slopes of the plain picture, so that a jump in the coordinates leaves no seam. */
vec3 photo(vec2 p){return textureGrad(uPhoto,p/PIC,gx,gy).rgb;}
vec2 fireBehind(vec2 p){return vec2(430.+(p.x-560.)*.34,372.+(p.y-300.)*.3);}
/** His place without him: fire inside the bat, the tower above his ears, and below it smoke over what stands beside him. */
vec3 without(vec2 p,vec4 n,float bat){
 vec3 low=mix(photo(vec2(1012.-p.x,p.y)),photo(vec2(1786.-p.x,p.y)),smoothstep(620.,760.,p.x+(n.r-.5)*140.));
 float puff=texture(uNoise,p/vec2(230.,170.)+vec2(.012,.05)*uTime).r*.6+texture(uNoise,p/vec2(90.,70.)+vec2(-.02,.11)*uTime).g*.4;
 // Turned over at his edges the city goes on without a seam; the smoke hides that it does so twice.
 float mid=smoothstep(10.,120.,p.x-506.)*smoothstep(10.,150.,895.-p.x);
 low=mix(low,vec3(.95,.42,.15)*(.12+1.9*puff*puff),mid*smoothstep(.2,.5,puff)*.86);
 low=mix(photo(vec2(p.x,228.-(p.y-228.)*.7)),low,smoothstep(290.,350.,p.y));
 return mix(low,photo(fireBehind(p)),smoothstep(.3,.7,bat));
}
void main(){
 vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;
 vec2 uv=mix(uView.xy,uView.zw,s)+uShake/PIC,p=uv*PIC;gx=dFdx(uv);gy=dFdy(uv);
 vec4 m=texture(uMask,uv);
 vec3 f=texture(uField,uv).rgb;
 vec4 n=texture(uNoise,p/210.);
 float man=m.r*(1.-uGone),hole=m.g,void_=m.b*uGone;
 vec3 P=photo(p);
 vec3 plate=P;
 if(void_>.002)plate=mix(P,without(p,n,hole),smoothstep(.0,.6,void_));
 float lum=dot(plate,vec3(.3,.55,.15));

 // Night over Gotham: what was lit by the fire is dark, what was grey stays, cold.
 float grey=min(plate.r,min(plate.g,plate.b));
 float close=exp(-f.b*OUT/120.);
 float still=(grey*.62+lum*.13)*mix(1.,.42,close*(1.-man));
 vec3 cold=vec3(.62,.8,1.12)*still*1.05;
 cold=mix(cold,vec3(.8,.92,1.08)*grey*.9,man);
 float sky=hole*(1.-man)*smoothstep(.3,.78,lum+void_*.6);
 vec4 cl=texture(uNoise,p/vec2(420.,300.)+vec2(.004,-.003)*uTime);
 float haze=.5+.9*(cl.r-.5)+.5*(cl.g-.5)+.35*(lum-.8);
 vec3 night=vec3(.058,.082,.135)*(.75+1.1*haze)*(1.+.5*min(1.,f.g*1.3));
 cold=mix(cold,night,sky);
 // Embers in the broken edges: the photograph's own red, where it still smoulders.
 float slow=texture(uNoise,p/130.+vec2(.006,.009)*uTime).b,beat=texture(uNoise,p/320.+vec2(-.021,.017)*uTime).g;
 float rim=exp(-abs(f.b*OUT)/9.)*exp(-f.g*DEPTH/11.);
 float coal=texture(uNoise,p/47.).a;
 float glow=rim*smoothstep(.44,.8,slow+.5*(beat-.5)+.3*(coal-.5)+.07*(uEmber-.35))*(1.-man);
 vec3 warm=max(plate-grey*.75,0.);
 cold+=glow*uEmber*(warm*vec3(1.5,.55,.2)*1.5+vec3(.5,.07,.01)*smoothstep(.45,.75,texture(uNoise,p/17.).r)*1.2);

 vec3 col=cold;
 float in_=hole*(1.-man);
 float go=mix(smoothstep(0.,420.,uFill-f.r*RUN*.8-f.b*OUT*.8)*pow(uBurn,1.4),caught(f,n.g)*left_(f,n.g),in_);
 // The first line of fire already lights what is next to it.
 float first=smoothstep(0.,90.,uEdge-f.r*RUN)*exp(-f.b*OUT/70.)*.42*uBurn*(1.-.7*man);
 go=clamp(max(go,first*(1.-in_)),0.,1.);
 if(go>.002){
  float pulse=.94+.12*texture(uNoise,vec2(uTime*.23,p.x/2600.)).r+.1*(texture(uNoise,vec2(uTime*.71,p.y/1900.+.4)).g-.5);
  vec3 hot=plate*pulse;
  if(in_>.01){
   // The fire of the still, rolling: two copies of it drift and take turns.
   vec2 c=p-vec2(650.,350.);
   vec2 way=normalize(c+vec2(0,-90.))*(26.+30.*n.b)+vec2(0,-24.)+(texture(uNoise,p/260.+vec2(0,uTime*.05)).rg-.5)*95.;
   way*=smoothstep(.04,.5,f.g);
   float t=uTime*.46+n.a*.6,a=fract(t),b=fract(t+.5);
   vec2 base=void_>.3?fireBehind(p):p;
   vec3 A=photo(base-way*(a-.5)),B=photo(base-way*(b-.5));
   vec3 roll=mix(B,A,1.-abs(2.*a-1.));
   vec4 r1=texture(uNoise,p/vec2(190.,250.)+vec2(.03,.21)*uTime),r2=texture(uNoise,p/vec2(74.,110.)+vec2(-.05,.47)*uTime);
   float body=.55*r1.r+.45*r2.g;
   float deep=smoothstep(.58,.3,body);
   roll=mix(roll,roll*vec3(.98,.5,.16)+vec3(.05,0,0),deep*.72)*(1.1+.35*smoothstep(.56,.74,body));
   hot=mix(hot,roll,in_);
  }
  // Starved, it goes orange, then red, before it goes out.
  hot*=mix(vec3(1),mix(vec3(.75,.12,.02),vec3(1.05,.62,.3),smoothstep(.15,.75,go)),in_*(1.-smoothstep(.55,1.,left_(f,n.g))));
  hot*=1.+.75*uFlash*(1.-.55*man);
  col=mix(cold,hot,go);
  // Where it is just catching it is hottest.
  float seam=go*(1.-go)*4.*in_;
  col+=seam*vec3(.65,.3,.06);
 }
 // The flare in the visitor's hand, or on its way: a red lamp in the dark.
 if(uHand.z>.001){
  float d=distance(p,uHand.xy)/uHand.w;
  float l=uHand.z/(1.+d*d*1.6);
  vec3 alb=mix(vec3(lum),plate,.35)*(1.-sky*.75)+.012;
  col+=uHandTint*alb*l*(1.-go*.85);
 }
 // Flames off the edges, behind him.
 vec2 w=(texture(uNoise,p/96.+vec2(0,uTime*.8)).rg-.5)*vec2(13.,18.)+(texture(uNoise,p/34.+vec2(.4,uTime*1.8)).ba-.5)*vec2(6.,11.);
 vec4 h=texture(uHeat,uv+w/PIC);
 float own=h.r*(.62+.8*texture(uNoise,p/vec2(26.,60.)+vec2(.2,uTime*1.5)).r);
 float front=1.-man;
 float fog=(1.-exp(-1.1*h.g))*.5*front;
 col=mix(col,vec3(.03,.026,.03)+vec3(.5,.17,.05)*min(1.,textureLod(uHeat,uv,4.).r*2.5),fog*(1.-.7*go*in_));
 float cover=smoothstep(.1,.6,own)*.8*front;
 col=col*(1.-cover*(1.-.65*go*in_))+film(fuel(own)*1.15)*front*(1.-.62*go*in_);
 vec3 air=textureLod(uHeat,uv,5.).r*vec3(1.,.4,.1)*.55;
 col+=air*(1.-.6*man)*(1.-go*.9)*(.12+lum);
 vec2 c=max(uCalm.xy-p,p-uCalm.zw);
 float calm=1.-smoothstep(-6.,95.,length(max(c,0.)));
 col=mix(col,col*.4/(1.+dot(col,vec3(.25))),calm*step(0.,uCalm.z));
 o=vec4(clamp(col,0.,1.),1);
}`;
