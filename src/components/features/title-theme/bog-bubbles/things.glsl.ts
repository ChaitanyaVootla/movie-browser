/** The letters with the mud on them; everything round (blades, strings, drops, the dragonflies' bodies) as lit ribbons and lumps; flat cards (leaves, wings, mist). */
import { COMMON } from "./common.glsl";
import { SUNK } from "./layout";

export const MOST_SPLATS = 7;

export const LETTER_VERTEX = `#version 300 es
uniform vec4 uView,uCam,uBoxL,uRect,uPoseL; uniform vec2 uSize; out vec2 vUv,vAt;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=mix(uBoxL.xz,uBoxL.yw,c);vUv=uRect.xy+vec2(c.x,1.-c.y)*uRect.zw;
 float k=cos(uPoseL.z),s=sin(uPoseL.z);float v=vAt.y-${SUNK}.;
 vec2 q=vec2(uCam.x+uPoseL.x+vAt.x*k+v*s,uCam.y+uCam.z-(uPoseL.y+v*k-vAt.x*s));
 vec2 p=(q-uView.xy)*uView.z/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;

export const LETTER_FRAGMENT = `${COMMON}
in vec2 vUv,vAt;
uniform vec4 uPoseL;
uniform vec4 uSplat[${MOST_SPLATS}];
uniform float uWet;
uniform sampler2D uAtlas;
void main(){
 vec2 q=here();vec4 a=texture(uAtlas,vUv);
 float dark=textureLod(uAtlas,vUv-vec2(.0015,.018),3.2).a*.62;
 vec4 n=texture(uNoise,vAt/190.+uPoseL.w),n2=texture(uNoise,vAt/61.+uPoseL.w*2.);
 // The mud line: the sheet's height just in front of the letter, and a lip that climbs it.
 float x=q.x-uCam.x;float h=texture(uSheet,onGrid(vec2(x,3.))).x+1.2+1.8*(texture(uNoise,vec2(x/90.,.3)).x-.5)*2.;
 float over=(uCam.y+uCam.z-h)-q.y;
 float clear=smoothstep(-.6,.6,over);
 vec3 c=a.rgb/max(a.a,.004);c*=c;
 float low=vAt.y;
 c*=mix(.40,1.,smoothstep(0.,26.,over+4.))*mix(vec3(.80,.86,.72),vec3(1.),smoothstep(0.,60.,low));
 // Mud that clings to the foot, and what was flung on it and runs down.
 float d=(low-(${SUNK}.+2.5+uWet*(4.+13.*n.x)+5.*(n2.x-.5)))*.8;
 vec2 e=vec2(n2.y*.02,1.);
 for(int i=0;i<${MOST_SPLATS};i++){vec4 s=uSplat[i];if(s.z<=0.)continue;
  float t=max(s.w-.30,0.),run=s.z*(1.6*t+1.5*t*t),head=s.z*mix(1.,.62,smoothstep(0.,1.4,t))*smoothstep(2.6,1.7,s.w);
  float tail=s.z*.42*exp(-t*1.25)*smoothstep(2.4,1.3,s.w)-.25;
  vec2 o=vAt-s.xy;float side=1.+.34*(texture(uNoise,vec2(atan(o.x,o.y)*.1592*2.,s.z*.13)).x-.5)*(1.-smoothstep(0.,.6,t))*4.;
  vec2 g=vec2(o.x,o.y+run);float dh=length(g)-head*side;float along=clamp(-o.y/max(run,.01),0.,1.);
  vec2 b=vec2(o.x-1.1*(n.x-.5)*along,o.y+along*run);float dt=length(b)-tail;
  if(head<.4)dh=9.;
  float k=clamp(.5+.5*(dt-dh)/2.,0.,1.);float ds=mix(dt,dh,k)-k*(1.-k)*2.;if(ds<d){d=ds;e=normalize(mix(b,g,k)+1e-4);}}
 float mud=1.-smoothstep(-.45,.45,d);
 float rise=clamp(-d/3.4,0.,1.);
 vec3 N=normalize(vec3(e*(1.-rise)*1.25+n2.yz*.018,.55));N=normalize(vec3(N.x,N.y,N.z));
 vec3 V=vec3(0.,.30,.95),wet=body(MUD*1.25,N)+around(reflect(-V,N),.22)*(.09+.5*pow(1.-max(dot(N,V),0.),4.));
 c=mix(c*(1.-.45*exp(-max(d,0.)*.7)),wet,mud);
 float ink=a.a*clear;
 vec3 px=mix(sqrt(max(c,0.)),page(wet),mud);
 float under=dark*(1.-ink)*clear*(.35+.65*smoothstep(0.,30.,over));
 outColor=vec4(px*ink,ink+under*.9);
}`;

/** x, y, across, cap, normal x, y, colour, gloss, alpha. */
export const LUMP_FLOATS = 11;
export const LUMP_VERTEX = `#version 300 es
layout(location=0) in vec2 aAt;layout(location=1) in vec4 aRound;layout(location=2) in vec3 aTone;layout(location=3) in vec2 aLook;
uniform vec4 uView;uniform vec2 uSize;out vec4 vRound;out vec3 vTone;out vec2 vLook;
void main(){vRound=aRound;vTone=aTone;vLook=aLook;vec2 p=(aAt-uView.xy)*uView.z/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;
export const LUMP_FRAGMENT = `${COMMON}
in vec4 vRound;in vec3 vTone;in vec2 vLook;
void main(){
 vec2 q=here(),u=vRound.xy;float r=length(u),w=max(fwidth(r),.001);
 float a=clamp((1.-r)/w+.35,0.,1.)*vLook.y;if(a<=0.){outColor=vec4(0.);return;}
 vec2 n=normalize(vRound.zw),m=vec2(-n.y,n.x);u*=min(1.,.97/max(r,.01));
 vec3 N=normalize(vec3(n*u.x+m*u.y,sqrt(max(1.-dot(u,u),.02))));N.y=-N.y;
 vec3 V=vec3(0.,.26,.966);
 vec3 c=body(vTone,N);
 float F=.05+.95*pow(1.-max(dot(N,V),0.),5.);
 c+=around(reflect(-V,N),.16)*mix(vec3(F),vTone*5.+F,step(1.5,vLook.x)*.7)*min(vLook.x,2.);
 a*=ending(q);c*=mix(.35,1.,quiet(q));
 outColor=vec4(page(c)*a,a);
}`;

/** x, y, u, v, then four numbers of its own kind: leaf (light, alpha, sunk, -), wing (sheen, alpha, hue, light), mist (seed, alpha, -, -). */
export const CARD_FLOATS = 8;
export const CARD_VERTEX = `#version 300 es
layout(location=0) in vec4 aAt;layout(location=1) in vec4 aOwn;uniform vec4 uView;uniform vec2 uSize;out vec2 vUv;out vec4 vOwn;
void main(){vUv=aAt.zw;vOwn=aOwn;vec2 p=(aAt.xy-uView.xy)*uView.z/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;
export const CARD_FRAGMENT = `${COMMON}
in vec2 vUv;in vec4 vOwn;uniform sampler2D uPaint;uniform float uKind;
void main(){
 vec2 q=here();vec4 t=texture(uPaint,vUv);float a;vec3 c;
 if(uKind<.5){vec4 n=texture(uNoise,q/90.+vOwn.z);float up=smoothstep(vOwn.z-.05,vOwn.z+.04,mix(fract(vUv.x*2.),vUv.y,.3)*.8+(n.x*.6+n.w*.4)*.45);
  c=t.rgb/max(t.a,.01);c=c*c*.42;vec3 N=normalize(vec3((n.y)*.05,1.,n.z*.05));vec3 V=toEye(q);
  c=body(c,N)*mix(.5,1.,up)+around(reflect(-V,N),.8)*.045;a=t.a*up*vOwn.y;c*=vOwn.x*mix(.25,1.,quiet(q));c=page(c);}
 else if(uKind<1.5){float vein=smoothstep(.35,.9,t.a);vec3 sheen=mix(vec3(1.,.80,.42),.5+.5*cos(6.283*(vUv.x*1.3+vUv.y*2.2+vOwn.z+vec3(.0,.33,.60))),.42);
  c=t.rgb/max(t.a,.01);c=mix(c*c*vOwn.w*.22,vec3(.30,.19,.062)*vOwn.w,vein)+sheen*vOwn.x*(1.-.6*vein)*1.5;a=min(1.,t.a+vOwn.x*.5*step(.01,t.a))*vOwn.y;c=page(c);}
 else{vec2 p=vUv*2.-1.;vec4 n=texture(uNoise,vUv*vec2(.42,.36)+vec2(vOwn.x,vOwn.x*1.7-uTime*.0)+vec2(0.,vOwn.z*.25)),k=texture(uNoise,vUv*.9+n.xw*.12+vOwn.x*3.);
  a=smoothstep(1.,.15,length(p))*smoothstep(.30,.78,n.x*.6+k.x*.5)*vOwn.y;c=page(vec3(.34,.27,.15));}
 a=min(a,1.)*ending(q);outColor=vec4(c*a,a);
}`;
