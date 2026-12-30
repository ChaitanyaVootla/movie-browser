/** What is lighter than the food: gas flames, the tall flame of the brandy, steam, drops of oil. */
import { HEAD, NOISE } from "./glsl";

/** A tongue of fire from a foot to a tip. a: foot and half width, b: tip and phase, c: how blue (1) or golden (0), strength, wildness, height share where it bends. */
export const TONGUE_VERTEX = `${HEAD}
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;
uniform vec4 uView[4];uniform vec2 uSize;
out vec2 vP;flat out vec4 vC;flat out float vPhase;
void main(){
  mat4 m=mat4(uView[0],uView[1],uView[2],uView[3]);
  vec4 f=m*vec4(a.xyz,1.),t=m*vec4(b.xyz,1.);
  vec2 p0=f.xy/f.w*uSize*.5,p1=t.xy/t.w*uSize*.5,d=p1-p0;
  float l=max(1.,length(d));d/=l;vec2 n=vec2(-d.y,d.x);
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  float wide=a.w*uView[0].x*uSize.x*.5/f.w;
  vec2 at=mix(p0-d*wide*.5,p1+d*wide*.35,q.y)+n*(q.x*2.-1.)*wide;
  vP=vec2(q.x*2.-1.,q.y);vC=c;vPhase=b.w;
  vec4 z=mix(f,t,q.y);
  gl_Position=vec4(at/(uSize*.5)*z.w,z.z,z.w);
}`;

export const TONGUE_FRAGMENT = `${HEAD}
in vec2 vP;flat in vec4 vC;flat in float vPhase;uniform float uTime;out vec4 o;${NOISE}
#define S smoothstep
void main(){
  float y=vP.y,t=uTime;
  float lick=(noise(vec2(vPhase*9.,y*2.2-t*3.4*(.6+vC.z)))-.5)*vC.z*1.3*y;
  float fray=(noise(vec2(vP.x*2.4+vPhase*5.,y*4.6-t*5.2))-.5)*vC.z;
  float x=vP.x+lick;
  float wide=(.86*pow(max(0.,1.-y),.62)*S(-.02,.16,y)+.02)*(1.+fray*.7);
  float d=abs(x)/max(wide,.02);
  float body=S(1.,.05,d)*S(1.02,.55,y+fray*.5);
  // Gas: nearly hollow, a bright skin, a paler cone near its foot.
  float skin=S(1.,.6,d)*S(.1,.8,d);
  float cone=S(1.,.0,abs(x)/(max(.03,.6*(1.-y*1.9))))*S(.5,.1,y)*S(-.05,.1,y);
  vec3 blue=vec3(.03,.11,.62)*(.30*body+.5*skin*(1.-y*.7))+vec3(.16,.42,.85)*cone*.75+vec3(.28,.10,.42)*body*S(.45,.9,y)*.35;
  vec3 gold=mix(vec3(.07,.13,.62),vec3(1.,.44,.09),S(.08,.42,y+fray*.3));
  gold=mix(gold,vec3(1.,.74,.32),S(.5,.0,d)*S(.15,.5,y)*(1.-y*.4));
  vec3 c=mix(gold*body*(.62+.5*S(.9,.2,d)),blue,vC.x)*vC.y;
  o=vec4(c,0.);
}`;

/** Soft things on a square towards us. a: middle and half size, b: kind (0 steam, 1 a drop), strength, age, seed; c: which way it is drawn out (px share) and how far. */
export const PUFF_VERTEX = `${HEAD}
layout(location=0) in vec4 a;layout(location=1) in vec4 b;layout(location=2) in vec4 c;
uniform vec4 uView[4];uniform vec2 uSize;
out vec2 vP;flat out vec4 vB;out float vHigh;flat out float vLong;
void main(){
  vec4 p=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(a.xyz,1.);
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 u=normalize(c.xy+vec2(1e-5,0.)),n=vec2(-u.y,u.x);
  vec2 off=(u*q.y*c.z+n*q.x)*a.w*uView[0].x*uSize.x*.5;
  vP=q;vB=b;vHigh=a.y+q.y*a.w*c.z;vLong=c.z;
  gl_Position=vec4(p.xy+off/(uSize*.5),p.z,p.w);
}`;

export const PUFF_FRAGMENT = `${HEAD}
in vec2 vP;flat in vec4 vB;in float vHigh;flat in float vLong;uniform vec4 uBlaze;out vec4 o;${NOISE}
#define S smoothstep
void main(){
  float r=dot(vP,vP);
  if(r>1.)discard;
  if(vB.x>.5){
    // A drop of hot oil: dark rim, the lamp in it.
    float l=length(vP*vec2(1.,1.));
    vec3 c=mix(vec3(.62,.33,.07),vec3(.24,.10,.02),S(.3,1.,l))+vec3(1.,.86,.6)*S(.42,.1,length(vP-vec2(-.25,.35)));
    float a=S(1.,.7,l)*vB.y;
    o=vec4(c*a,a);
    return;
  }
  vec2 p=vec2(vP.x*1.25,vP.y*vLong*.62)+vB.w*13.;
  float t=vB.z;
  vec2 warp=vec2(fbm(p*1.1+vec2(0.,-t*.55)),fbm(p*1.1+vec2(5.2,-t*.5)))-.5;
  float n=fbm(p*vec2(1.7,.75)+warp*2.6+vec2(0.,-t*.7));
  // Veils: thin where it folds.
  float v=.06+S(.16,.0,abs(n-.5))*.5+S(.35,.85,n)*.5;
  float a=v*pow(1.-r,1.2)*vB.y;
  vec3 c=mix(vec3(.98,.76,.58),vec3(.62,.60,.86),S(.9,3.,vHigh))+uBlaze.w*vec3(.5,.22,.05);
  o=vec4(c*a,a);
}`;
