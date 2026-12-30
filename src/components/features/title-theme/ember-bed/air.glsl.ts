/** What flies: snow at several depths, sparks with their traces, steam and smoke, crumbs of snow, and the light in the air. */
import { HEAD } from "./common.glsl";

/** Flakes need no list: each has its own place from its number, and the wind has moved all of them on by the same sum. */
const MOTE_VERT = `${HEAD}
uniform vec4 uDrift;   // how far the wind has carried them, how far they fell; how fast now (px a second)
uniform vec4 uHand;    // the sheltering hand: place, reach, how much
uniform vec4 uLit;     // the fire's light, where the face begins, stars: seconds since they rose (below 0: snow), how many
out vec2 vUv;flat out vec4 vTint;flat out float vSoft;
vec4 four(float n){return fract(sin(vec4(n,n+37.,n+91.,n+143.)*12.9898)*vec4(43758.545,22578.146,19642.349,31531.71));}
void snow(float i){
  vec4 a=four(i+1.),b=four(i+501.);
  float near=a.z*a.z,depth=mix(.28,1.,near);
  vec2 room=uView.xy+80.;
  vec2 p=vec2(a.x*room.x+uDrift.x*depth+sin(uTime*(.5+b.x)+b.y*40.)*9.*depth,a.y*room.y+uDrift.y*depth*(.75+.5*b.z)+sin(uTime*(.8+b.z)+b.x*30.)*4.);
  p=mod(p,room)-40.;
  vec2 v=vec2(uDrift.z,uDrift.w*(.75+.5*b.z))*depth;
  // They part round the hand.
  vec2 d=p-uHand.xy;float r=length(d)/uHand.z;
  p+=normalize(d+vec2(.01,-.4))*uHand.z*.62*exp(-r*r)*uHand.w;
  float size=mix(.55,2.1,near)*mix(.8,1.25,b.w)*mix(1.,uView.w,.4);
  // Close to the flames they shrink and are gone.
  vec2 f=(p-uFire.xy+vec2(0.,38.*uView.w))/uView.w;float heat=length(f*vec2(1.,.72));
  size*=mix(1.,smoothstep(26.,74.,heat),clamp(uLit.x*1.6,0.,1.));
  float warm=uLit.x/(1.+pow(heat/88.,2.));
  float alpha=mix(.28,.78,near)*(.7+.3*b.y);
  // Few and faint over his face.
  alpha*=mix(1.,.42,smoothstep(uLit.y-30.,uLit.y+60.,p.x)*step(p.y,uView.y*.9));
  vTint=vec4(mix(vec3(.62,.74,.88),vec3(1.,.66,.36),clamp(warm*1.7,0.,1.))*(1.+warm*.6),alpha);
  vSoft=mix(.35,1.,smoothstep(.85,1.,a.z));
  vec2 along=v*.017;float l=length(along);vec2 dir=l>.01?along/l:vec2(1.,0.);
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vUv=c;
  size*=mix(1.,1.7,smoothstep(.9,1.,a.z));
  vec2 q=p+dir*c.x*(size+l*.5)+vec2(-dir.y,dir.x)*c.y*size;
  vTint.a*=size/(size+l*.28);
  gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,0.,1.);
}
// Where a risen spark is after t seconds: thrown over the dark, hanging there like a star, then carried to him.
vec2 star(vec4 a,vec4 b,float t){
  vec2 from=uFire.xy-vec2(0.,20.*uView.w);
  vec2 hang=vec2(mix(.02,.99,a.x)*uLit.y,mix(.05,.92,pow(a.y,1.3))*(uFire.y-30.*uView.w));
  vec2 to=vec2(uLit.y-uView.x*mix(-.02,.16,b.x*b.x),uView.y*mix(.02,.62,b.y));
  float out_=1.-exp(-t*mix(1.5,2.6,b.z)),go=smoothstep(0.,1.,(t-2.1-a.x*.9-b.w*.7)/2.6);
  vec2 p=mix(from,hang,vec2(out_,1.-pow(1.-out_,1.6)));
  p+=vec2(sin(t*1.3+a.z*30.),cos(t*1.1+b.z*30.))*5.*out_;
  p.x+=t*uView.x*.012*out_;
  return mix(p,to,go*go*(3.-2.*go))+vec2(0.,-46.*sin(go*3.1416)*(b.y-.3));
}
void main(){
  float i=float(gl_InstanceID);
  if(uLit.z<0.){snow(i);return;}
  vec4 a=four(i+7.),b=four(i+907.);
  float t=max(0.,uLit.z-a.w*.75);
  vec2 p=star(a,b,t),was=star(a,b,max(0.,t-.05)),v=p-was;
  float l=length(v),life=smoothstep(0.,.12,t)*(1.-smoothstep(5.0,6.4,t+b.x*.8));
  float twinkle=.62+.38*sin(uTime*(4.+7.*b.x)+a.z*50.);
  float size=mix(.8,1.9,a.z*a.z)*mix(1.,uView.w,.5);
  vec2 dir=l>.02?v/l:vec2(1.,0.),c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vUv=c;vSoft=.6;
  float cool=smoothstep(.4,3.5,t);
  vTint=vec4(mix(vec3(1.,.70,.30),vec3(1.,.27,.12),cool)*1.25,life*twinkle);
  vec2 q=p+dir*c.x*(size*1.9+l*.9)+vec2(-dir.y,dir.x)*c.y*size*1.9;
  gl_Position=vec4(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.,0.,1.);
}`;

const MOTE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;flat in vec4 vTint;flat in float vSoft;
uniform vec4 uLit;
out vec4 o;
void main(){
  float r=dot(vUv,vUv);
  float a=uLit.z<0.?1.-smoothstep(1.-vSoft,1.,r):exp(-r*7.)+.28*exp(-r*2.2)*(1.-smoothstep(.6,1.,r));
  a*=vTint.a;
  o=vec4(vTint.rgb*a,uLit.z<0.?a:a*.25);
}`;

/** One piece of a spark's trace: from the older place to the newer. */
const TRACE_VERT = `${HEAD}
layout(location=0) in vec4 aLine;
layout(location=1) in vec4 aLook;   // half widths, brightness at both ends
uniform float uFace;   // where his face begins: they go out in his hair
out vec2 vUv;out float vHot;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 d=aLine.zw-aLine.xy;float l=max(length(d),.01);d/=l;
  float w=mix(aLook.x,aLook.y,c.x)+.9;
  vec2 p=mix(aLine.xy,aLine.zw,c.x)+vec2(-d.y,d.x)*(c.y*2.-1.)*w+d*(c.x*2.-1.)*.25;
  vUv=vec2(c.x,(c.y*2.-1.)*w);vHot=mix(aLook.z,aLook.w,c.x)*(1.-smoothstep(uFace-50.*uView.w,uFace+34.*uView.w,p.x));
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;
const TRACE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;in float vHot;
out vec4 o;
void main(){
  float w=exp(-vUv.y*vUv.y*2.3);
  // Red like the still's traces while it fades; the spark itself is nearly yellow.
  vec3 c=1.-exp(-vHot*vHot*vec3(3.4,.62,.16)*1.3);
  c=max(c,vec3(.95,.20,.13)*min(vHot,1.)*.85);
  o=vec4(c*w,w*min(vHot,1.)*.4);
}`;

const SPOT_VERT = `${HEAD}
layout(location=0) in vec4 aPlace;  // middle, radius, how much
layout(location=1) in vec4 aLook;   // 0 smoke, 1 a crumb of snow, 2 light in the air; seed; how warm; turn
out vec2 vUv;flat out vec4 vPlace;flat out vec4 vLook;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.,p=aPlace.xy+c*aPlace.z;
  vUv=c;vPlace=aPlace;vLook=aLook;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;
const SPOT_FRAG = `${HEAD}
in vec2 vUv;flat in vec4 vPlace;flat in vec4 vLook;
out vec4 o;
void main(){
  float r=length(vUv);
  if(vLook.x>1.5){
    float g=max(0.,1.-r);g=g*g*(.35+.65*g);
    float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5;
    float haze=.8+.4*texture(uNoise,vUv*.7+vec2(uTime*.02,0.)).r;
    vec3 c=vec3(1.,.40,.13)*g*haze*vPlace.w;
    o=vec4(max(c+n*1.6/255.*step(.002,g*vPlace.w),0.),g*vPlace.w*.12);
    return;
  }
  if(vLook.x>.5){
    float edge=1.-.32*texture(uNoise,vec2(atan(vUv.y,vUv.x)*.16+vLook.y,vLook.y)).r;
    float a=(1.-smoothstep(edge-1.6/max(1.,vPlace.z*uView.z),edge,r))*vPlace.w;
    float up=clamp(.55-.45*vUv.y+.2*vUv.x,0.,1.);
    vec3 c=mix(vec3(.20,.27,.36),vec3(.66,.76,.88),up);
    c=mix(c,vec3(1.,.62,.32)*(.55+.45*up),vLook.z);
    o=vec4(c*a,a);
    return;
  }
  float s=sin(vLook.w),k=cos(vLook.w);vec2 u=mat2(k,s,-s,k)*vUv;
  float n=texture(uNoise,u*.22+vLook.y).r*.65+texture(uNoise,u*.5+vLook.y*3.-vec2(0.,uTime*.04)).b*.35;
  float a=smoothstep(.30,.75,n*(1.25-r*r))*(1.-smoothstep(.55,1.,r))*vPlace.w;
  // Steam is lit by the fire below it.
  vec3 c=mix(vec3(.42,.50,.60),vec3(1.,.55,.27),vLook.z*(.45+.55*clamp(vUv.y+.4,0.,1.)));
  o=vec4(c*a,a);
}`;

export const MOTE_PROGRAM = [MOTE_VERT, MOTE_FRAG] as const;
export const TRACE_PROGRAM = [TRACE_VERT, TRACE_FRAG] as const;
export const SPOT_PROGRAM = [SPOT_VERT, SPOT_FRAG] as const;
