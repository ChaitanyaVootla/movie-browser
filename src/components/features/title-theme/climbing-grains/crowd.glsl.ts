/** The poses, the sky that goes on to the left, the title in it, and the crowd. */
import { BONES } from "./figures";

export const SCREEN = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** One pose into its tile. Red, green = which way the surface looks; blue = how near; alpha = the body. */
export const BAKE = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uA[${BONES}],uB[${BONES}]; uniform vec3 uTile; uniform int uZero; out vec4 o;
float hash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec2 p=(gl_FragCoord.xy-uTile.xy)/uTile.z*2.-1.;
  // Worn cloth: no edge is quite straight.
  vec2 q=p+(vec2(noise(p*11.+uTile.xy),noise(p*11.+uTile.yx+40.))-.5)*.035;
  float near=9.,top=-9.; vec2 n=vec2(0.);
  for(int i=uZero;i<${BONES};i++){
    vec4 a=uA[i],b=uB[i];
    if(a.w<0.)continue;
    vec2 at=a.w<.02?p:q,e=b.xy-a.xy,f=at-a.xy;
    float t=clamp(dot(f,e)/max(dot(e,e),1e-5),0.,1.),r=mix(a.w,b.w,t);
    vec2 d=f-e*t; float l=length(d),s=l-r;
    float h=max(.022-abs(near-s),0.)/.022;
    near=min(near,s)-h*h*.0055;
    float z=mix(a.z,b.z,t)+sqrt(max(0.,r*r-l*l));
    if(s<0.&&z>top){top=z;n=d/r;}
  }
  // Folds.
  n+=(vec2(noise(p*17.+uTile.xy),noise(p*17.+uTile.yx+9.))-.5)*.5;
  o=vec4(clamp(n*.5+.5,0.,1.),clamp(top*.9+.5,0.,1.),clamp(.5-near*uTile.z*.5,0.,1.));
}`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uSize; uniform float uDot, uTime, uPhone, uK; uniform vec4 uInk, uStillAt, uEnd;
vec3 show(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
// The page's own soft lower edge: everything ends in the colour that is under the hero.
vec3 finish(vec3 c,float y){return mix(uEnd.rgb,show(c),smoothstep(0.,uEnd.w,uSize.y-y));}
const vec3 DARK=vec3(.0075,.0052,.0046);
`;

/** Drawn small: it is all soft. The still's sky goes on to the left with the same colours at the same height. */
export const SKY = `${HEAD}
uniform sampler2D uStill; out vec4 o;
float hash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float cloud(vec2 p){return .5*noise(p)+.26*noise(p*2.1+7.)+.15*noise(p*4.3+3.)+.09*noise(p*8.7+1.);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y/uDot-gl_FragCoord.y)*uDot;
  vec2 m=(p-uStillAt.xy)/uStillAt.zw;
  float off=mix(max(0.,.03-m.x),0.,uPhone),far=smoothstep(0.,.3,off);
  vec2 q=vec2(p.x*.8+p.y*.5,p.y*1.5-p.x*.35)/(210.*uK),drift=vec2(uTime*.012,0.);
  vec2 bend=vec2(cloud(q*.8+drift),cloud(q*.8+9.));
  float s=cloud(q+bend*1.5-drift);
  vec2 at=vec2(max(m.x,.006+.02*far*bend.x),clamp(m.y+(s-.5)*.42*far+.1*far*(bend.y-.5),.01,.99));
  vec3 c=textureLod(uStill,at,mix(1.5,5.,smoothstep(.0,.05,off))).rgb;
  c*=mix(1.,.42+1.2*smoothstep(.28,.74,s),far);
  o=vec4(sqrt(c),1.);
}`;

/** The whole left of the hero at full size, or the letters. */
export const COVER = `${HEAD}
uniform sampler2D uSoft, uLogo, uStill, uRidge; uniform float uLetters, uFoot; uniform vec4 uReach; out vec4 o;
vec2 ridge(float x){float i=clamp(x/uSize.x,0.,1.)*255.;vec2 a=texelFetch(uRidge,ivec2(int(i),0),0).rg,b=texelFetch(uRidge,ivec2(min(255,int(i)+1),0),0).rg;return mix(a,b,fract(i));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)*uDot+vec2(0.,uSize.y);
  vec2 l=(p-uInk.xy)/uInk.zw;
  if(uLetters<.5){
    vec2 m=(p-uStillAt.xy)/uStillAt.zw;
    vec3 c=texture(uSoft,vec2(p.x,uSize.y-p.y)/uSize).rgb; c*=c;
    vec3 sharp=texture(uStill,clamp(m,.002,.998)).rgb;
    c=mix(c,sharp,mix(smoothstep(.0,.035,m.x),1.,uPhone));
    // The title stands on a calmer, darker sky.
    vec2 b=(p-uInk.xy-uInk.zw*.5)/(uInk.zw*vec2(.75,1.5));
    c*=1.-(.5*exp(-dot(b,b))+.18*(1.-smoothstep(uInk.x,uInk.x+uInk.z*1.6,p.x)))*(1.-.4*uPhone);
    vec2 r=ridge(p.x);
    // Far away more of them pass: their ground is dark haze.
    float back=smoothstep(r.y-3.*uK,r.y+16.*uK,p.y)*step(1.,r.y);
    c=mix(c,mix(c*.36,DARK*3.,smoothstep(0.,120.*uK,p.y-r.y)),back*.93);
    c=mix(c,DARK*.8,smoothstep(r.x+12.*uK,r.x+42.*uK,p.y));
    // From here on the page's own picture.
    float a=1.-smoothstep(uReach.x,uReach.y,p.x);
    a=max(a,smoothstep(uReach.z-50.*uK,uReach.z,p.y)*(1.-smoothstep(uReach.w-90.*uK,uReach.w,p.x)));
    // On a phone the picture is on top: the page's own there, ours from below it on.
    a=mix(a,smoothstep(50.,120.,p.y),uPhone);
    o=vec4(finish(c,p.y)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.,1.)*a;
    return;
  }
  if(any(lessThan(l,vec2(0.)))||any(greaterThan(l,vec2(1.))))discard;
  o=texture(uLogo,l);
  // Their feet stand in the shade of the crowd.
  o.rgb*=mix(1.,.45,smoothstep(uFoot-20.*uK,uFoot+14.*uK,p.y));
}`;

export const FIGURE_VERTEX = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aIs;
uniform sampler2D uSoft; uniform float uTall;
out vec2 vAt; flat out vec4 vIs; flat out vec2 vTurn; flat out vec3 vSky; out float vY;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float r=abs(aAt.w)*uTall,way=sign(aAt.w); vec2 t=vec2(cos(aAt.z),sin(aAt.z));
  vec2 p=aAt.xy+mat2(t,vec2(-t.y,t.x))*vec2(c.x*way,-c.y)*r;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
  vY=p.y; vAt=c*.5+.5; vIs=aIs; vTurn=t*vec2(1.,1.);
  vIs.z=way*(aIs.z+.001);
  // The light of the sky behind them, there where it is open.
  vec3 s=textureLod(uSoft,vec2(clamp(aAt.x/uSize.x+.03,0.,1.),1.-clamp((aAt.y-50.*uK)/uSize.y,.05,.95)),0.).rgb;
  s*=s; vSky=s/(1.+1.6*max(s.r,max(s.g,s.b)));
}`;

export const FIGURE = `${HEAD}
uniform sampler2D uFigures;
in vec2 vAt; flat in vec4 vIs; flat in vec2 vTurn; flat in vec3 vSky; in float vY; out vec4 o;
void main(){
  float tile=floor(vIs.w),far=abs(vIs.z),way=sign(vIs.z),light=vIs.x,s=vIs.y;
  vec4 f=texture(uFigures,(vec2(mod(tile,8.),floor(tile/8.))+clamp(vAt,.01,.99))/vec2(8.,6.));
  if(f.a<.01)discard;
  vec2 n=(f.xy*2.-1.)*vec2(way,-1.); n=mat2(vTurn,vec2(-vTurn.y,vTurn.x))*n;
  float flat_=sqrt(max(0.,1.-dot(n,n))),near=smoothstep(.2,.75,f.z);
  // Against the light: nearly black, clothes only to be guessed.
  vec3 cloth=s<.35?vec3(.9,.9,1.):s<.6?vec3(1.15,.95,.8):s<.85?vec3(.85,.95,.9):vec3(1.3,1.1,.95);
  vec3 c=DARK*cloth*(.55+.5*near);
  float open=light*light;
  // The sky runs round their edges, most on the side where it is brightest.
  float rim=pow(max(0.,1.-flat_),1.6);
  c+=vSky*cloth*(open*(.016*max(0.,.5-n.y*.7+n.x*.4)*near+.75*rim*max(0.,dot(n,vec2(.8,-.6)))*near)+light*.003);
  c=mix(c,vSky*.34,far*(1.-uPhone*.3));
  o=vec4(finish(c,vY)*f.a,f.a);
}`;
