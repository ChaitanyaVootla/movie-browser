/** Everything that flies, and the snow on the letters. */
import { AIR, HEAD } from "./snow.glsl";

/**
 * One program for the blizzard and for what is thrown up. uMode 0: a0 = place in the storm (x, y, size, rank), moved here
 * by the wind's own way; uMode 1: a0 = position and velocity, a1 = size, strength, kind (0 grain, 1 clod, 2 billow of powder), seed.
 */
export const FLY_VERT = `${HEAD}${AIR}
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 a0;
layout(location=2) in vec4 a1;
uniform float uMode;
/* way of the wind x, y; its speed x, y */
uniform vec4 uStorm;
/* density, time, sharpness of standing flakes, scale */
uniform vec4 uMore;
/* hand: x, y, radius, strength */
uniform vec4 uHand;
/* how far the hanging storm is turned, px at the nearest flake */
uniform vec2 uTurn;
/* title: centre, half size */
uniform vec4 uTitle;
uniform vec4 uRows[7];
/* where the picture ends below */
uniform vec2 uFade;
out vec2 vQ;
out vec4 vC;
out vec4 vK;
void main(){
  vec2 p,v;float size,strong=1.,lump=0.,seed;
  if(uMode<.5){
    seed=a0.w;
    float z=a0.z,go=.3+.95*z*z;
    vec2 span=uSize+160.;
    p=mod(a0.xy*span+uStorm.xy*vec2(go,.45+.6*z),span)-80.;
    float ph=seed*41.+uMore.y*(1.2+z);
    p+=vec2(sin(ph*1.3+a0.x*9.),cos(ph))*5.*z*uMore.z;
    p+=uTurn*(z*z-.25);
    v=uStorm.zw*vec2(go,.45+.6*z);
    size=(.5+.75*z*z+1.05*pow(z,12.))*uMore.w*(.8+.5*fract(seed*7.3));
    strong=smoothstep(seed*.96,seed*.96+.04,uMore.x)*(.45+.55*z);
    vec2 away=max(abs(p-uTitle.xy)-uTitle.zw,0.);
    strong*=smoothstep(4.,70.,length(away));
    for(int i=0;i<7;i++)strong*=mix(.12,1.,smoothstep(2.,34.,length(max(abs(p-uRows[i].xy)-uRows[i].zw,0.))));
    vec2 to=p-uHand.xy;float d=length(to)+.01;
    p+=to/d*uHand.w*uHand.z*exp(-d*d/(uHand.z*uHand.z));
  }else{p=a0.xy;v=a0.zw;size=a1.x;strong=a1.y;lump=a1.z;seed=a1.w;
    // Thrown snow is thinner behind the words too (the last box is the title itself: it throws its own).
    for(int i=0;i<6;i++)strong*=mix(.42,1.,smoothstep(0.,26.,length(max(abs(p-uRows[i].xy)-uRows[i].zw,0.))));
  }
  strong*=1.-smoothstep(uFade.x,uFade.y,p.y);
  float speed=length(v),len=mix(min(speed*(.012+.012*fract(seed*5.7)),44.*uMore.w),0.,min(lump,1.));
  vec2 dir=speed>1.&&abs(lump-1.)>.5?v/speed:vec2(1,0),side=vec2(-dir.y,dir.x);
  float pad=1./uDpr,r=max(size,.55/uDpr)+pad;
  vec2 at=p+dir*(aCorner.x*(r+len*.5))+side*aCorner.y*r;
  vQ=vec2(aCorner.x*(r+len*.5),aCorner.y*r);
  vK=vec4(len*.5,max(size,.55/uDpr),lump,seed);
  vec3 c=airLight(p)*mix(1.15,1.5,uMode)+vec3(.07,.09,.12)*(1.+1.6*uMode);
  // A flake smeared by its speed is paler; a crystal that hangs still turns and flashes.
  float glint=1.+1.6*uMore.z*(1.-uMode)*pow(.5+.5*sin(uMore.y*(1.5+3.*fract(seed*13.7))+seed*60.),14.);
  vC=vec4(c*glint,strong*mix(1.,size*4./(size*4.+len*.3),1.-min(lump,1.)));
  gl_Position=vec4(at/uSize*vec2(2,-2)+vec2(-1,1),0,1);
}`;

export const FLY_FRAG = `${HEAD}
uniform sampler2D uMen;
uniform sampler2D uGrain;
uniform float uMode;
in vec2 vQ;
in vec4 vC;
in vec4 vK;
out vec4 o;
vec3 hash3(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
/* one grain per cell, in as many cells as keep says */
float dots(vec2 q,float keep){
  vec2 i=floor(q);
  vec3 h=hash3(i+vK.w*91.);
  float big=fract(h.x*7.3+h.z*3.1);
  return step(h.z,keep)*(.22+.78*big*big)*smoothstep(.2+.38*big,.05+.15*big,length(q-i-.3-.4*h.xy));
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,0.)/uDpr;px.y=uSize.y-gl_FragCoord.y/uDpr;
  // The storm goes on behind the two men; what is thrown up here never hides their heads.
  vec2 m=(px-uPhoto.xy)/uPhoto.zw;
  float clear=m.x>0.&&m.y<1.?1.-texture(uMen,m).r*(uMode<.5?1.:mix(.3,1.,1.-smoothstep(.5,.68,m.y))):1.;
  float d=length(vec2(max(abs(vQ.x)-vK.x,0.),vQ.y))-vK.y;
  vec3 c=vC.rgb;
  if(vK.z>1.5){
    // A billow is thousands of single grains; only its heart is dense enough to be a cloud.
    float r=length(vQ)/vK.y;
    if(r>1.)discard;
    vec2 u=vQ/256.+vK.w*vec2(17.3,9.1);
    float body=texture(uGrain,u*.55+vK.w).b+(texture(uGrain,u*.21+.7).b-.5)*1.3;
    float full=clamp((1.-r*r)*vC.a*(1.15*body+.15),0.,1.);
    float grains=max(dots(vQ/1.5,full*.95),dots(vQ/2.3+7.,full*.5));
    float veil=smoothstep(.12,.85,full)*.62*(.86+.5*(texture(uGrain,u*2.3).r-.5));
    float b=grains+veil*(1.-grains);
    // Light from behind and above: thin parts glow, the belly is blue shade.
    float lit=clamp(.62-.5*vQ.y/vK.y+.8*(body-.5),0.,1.);
    c=mix(c*vec3(.2,.29,.42),c*1.05,lit*lit*(3.-2.*lit))*(.82+.36*grains);
    c=pow(1.-exp(-c*1.4),vec3(.66));
    o=vec4(c*b,b)*.9*clear;
    return;
  }
  if(vK.z>.5){
    float a=atan(vQ.y,vQ.x);
    d+=vK.y*(.09*sin(a*3.+vK.w*30.)+.05*sin(a*5.+vK.w*70.));
    vec3 n=vec3(vQ/vK.y,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
    c*=.32+1.1*max(0.,dot(n,normalize(vec3(.45,-.75,.1))));
  }
  // Drawn out by its speed a flake has no ends.
  float t=abs(vQ.x)/(vK.x+vK.y),run=smoothstep(2.,8.,vK.x/vK.y);
  float a=smoothstep(.55/uDpr,-.55/uDpr,d)*vC.a*mix(1.,pow(max(0.,1.-t*t),1.5)*1.45,run);
  a*=clear;
  c=pow(1.-exp(-c*1.9),vec3(.62));
  a=min(a,1.);
  o=vec4(c*a,a);
}`;

/** The snow on the ledges of the letters: `uCap` = how high above its ledge a pixel is and how much the ledge can carry. */
export const CAP_VERT = `${HEAD}
layout(location=0) in vec2 aCorner;
uniform vec4 uBox;
out vec2 vU;
void main(){
  vU=aCorner*.5+.5;
  vec2 p=uBox.xy+vU*uBox.zw;
  gl_Position=vec4(p/uSize*vec2(2,-2)+vec2(-1,1),0,1);
}`;

export const CAP_FRAG = `${HEAD}${AIR}
uniform sampler2D uCap;
uniform sampler2D uLoad;
uniform sampler2D uGrain;
uniform vec4 uBox;
uniform float uMost;
uniform vec2 uCells;
in vec2 vU;
out vec4 o;
float top(vec2 u,float up){
  vec4 c=texture(uCap,u);
  return c.g*uMost*texture(uLoad,((u*uBox.zw+vec2(0.,up))/4.+.5)/uCells).r;
}
void main(){
  vec2 px=uBox.xy+vU*uBox.zw;
  vec4 c=texture(uCap,vU);
  float up=c.r*uMost,full=top(vU,up);
  if(c.a<.5||full<.6)discard;
  vec2 dx=vec2(1.5/uBox.z,0.);
  float slope=(top(vU+dx,up)-top(vU-dx,up))/3.;
  float inside=full-up,q=clamp(up/full,0.,1.);
  vec4 g=texture(uGrain,px/vec2(150.,130.))-.5;
  // A soft roll of snow: its belly hangs towards us, its back is up to the sky.
  float ny=q*1.5-.42;
  vec3 n=normalize(vec3(-slope*1.2+g.x*.22,ny+g.y*.2,.62));
  vec3 light=airLight(vec2(px.x+uPhoto.z*.3,px.y+40.));
  float key=smoothstep(-.35,1.,dot(n,normalize(vec3(.5,.85,.15))));
  vec3 col=mix(vec3(.05,.115,.29),vec3(.66,.82,1.)+light*.25,key*key);
  col*=1.+.16*g.b;
  col=pow(1.-exp(-col*2.1),vec3(.6));
  float a=smoothstep(-.1,.9,inside*max(1.,uDpr));
  o=vec4(col*a,a);
}`;
