/**
 * The fire as moving gas: burning heads feed it; it rises, drags air in, rolls up, tears and cools. Where many burn close together it
 * is one body, because there is only one gas. One output per pass. Heat texture: how much of it there is (r), from how near
 * (g, times r), how much of it is still too young to glow (b), white from a head's hiss (a). Rows from the top of the page.
 */
import { COMMON, STAND } from "./common.glsl";

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uFlow,uHeat,uExtra;
uniform vec2 uPx,uSize;  // one cell as a share of the area, the area in px
out vec4 o;
`;

export const FLOW_FRAG = `${HEAD}
uniform sampler2D uNoise;
uniform vec4 uLook;  // seconds, lift, curl (px/s2), size of a curl (px)
uniform vec4 uAir;   // wind (px/s), how firmly it takes hold, time, 0
uniform vec4 uHand;  // place of the pointer's draught, its reach (px), how strong
uniform vec4 uPush;  // px/s
void main(){
  vec2 uv=gl_FragCoord.xy*uPx,p=uv*uSize;
  vec2 v=texture(uFlow,uv).xy;
  v=texture(uFlow,uv-uLook.x*v/uSize).xy*exp(-1.3*uLook.x);
  float hot=min(texture(uHeat,uv).r,1.7);
  v.y-=uLook.y*uLook.x*hot;
  // Curls, wide and narrow, that travel up with the gas.
  vec2 q=p/(uLook.w*8.)+vec2(.3*sin(uAir.z*.31),uAir.z*.23);
  const float e=.05;
  vec2 c=vec2(texture(uNoise,q+vec2(0.,e)).r-texture(uNoise,q-vec2(0.,e)).r,texture(uNoise,q-vec2(e,0.)).r-texture(uNoise,q+vec2(e,0.)).r);
  c+=.55*vec2(texture(uNoise,q+vec2(0.,e)).g-texture(uNoise,q-vec2(0.,e)).g,texture(uNoise,q-vec2(e,0.)).g-texture(uNoise,q+vec2(e,0.)).g);
  v+=uLook.z*uLook.x*c*(min(hot,1.2)+.02);
  v.x+=(uAir.x-v.x)*(1.-exp(-uAir.y*uLook.x))*smoothstep(0.,.25,hot+.08);
  v+=(uPush.xy-v)*uHand.w*smoothstep(1.,.1,length(p-uHand.xy)/uHand.z)*(1.-exp(-9.*uLook.x));
  vec2 edge=smoothstep(vec2(0.),uPx*3.,uv)*smoothstep(vec2(0.),uPx*3.,1.-uv);
  o=vec4(v*edge.x*edge.y,0.,1.);
}`;

export const DIVERGE_FRAG = `${HEAD}
void main(){
  vec2 uv=gl_FragCoord.xy*uPx;
  float d=texture(uFlow,uv+vec2(uPx.x,0.)).x-texture(uFlow,uv-vec2(uPx.x,0.)).x+texture(uFlow,uv+vec2(0.,uPx.y)).y-texture(uFlow,uv-vec2(0.,uPx.y)).y;
  // Burning gas swells.
  o=vec4(.5*d-2.2*min(texture(uHeat,uv).r,1.),0.,0.,1.);
}`;

export const PRESSURE_FRAG = `${HEAD}
void main(){
  vec2 uv=gl_FragCoord.xy*uPx;
  float s=texture(uFlow,uv+vec2(uPx.x,0.)).x+texture(uFlow,uv-vec2(uPx.x,0.)).x+texture(uFlow,uv+vec2(0.,uPx.y)).x+texture(uFlow,uv-vec2(0.,uPx.y)).x;
  o=vec4((s-texture(uExtra,uv).x)*.25,0.,0.,1.);
}`;

export const PROJECT_FRAG = `${HEAD}
void main(){
  vec2 uv=gl_FragCoord.xy*uPx;
  vec2 g=vec2(texture(uExtra,uv+vec2(uPx.x,0.)).x-texture(uExtra,uv-vec2(uPx.x,0.)).x,texture(uExtra,uv+vec2(0.,uPx.y)).x-texture(uExtra,uv-vec2(0.,uPx.y)).x);
  o=vec4(texture(uFlow,uv).xy-.5*g,0.,1.);
}`;

export const ADVECT_FRAG = `${HEAD}
uniform sampler2D uNoise;
uniform vec4 uCool;  // seconds, how fast it cools, how quiet the fire is, time
void main(){
  vec2 uv=gl_FragCoord.xy*uPx;
  // Half a step back and then the whole one: flames bend instead of smearing.
  vec2 v=texture(uFlow,uv).xy;
  v=texture(uFlow,uv-.5*uCool.x*v/uSize).xy;
  vec4 s=texture(uHeat,uv-uCool.x*v/uSize);
  // Uneven: cold air gets in here and there, so no plume keeps a round head.
  vec2 g=uv*uSize/vec2(620.,760.)+vec2(0.,uCool.w*.2);
  float cold=mix(.45+1.15*smoothstep(.25,.75,texture(uNoise,g).g*.6+texture(uNoise,g*2.3).g*.4),1.,uCool.z);
  // Hot gas loses its heat slowly, the last of it all at once: that is what tears a lick off.
  float left=max(0.,s.r-uCool.x*uCool.y*cold*(.5+.75*s.r*s.r));
  float keep=s.r>.0005?left/s.r:0.;
  o=left<.002?vec4(0.):vec4(left,s.g*keep,s.b*keep*exp(-(9.5+16.*uCool.z)*uCool.x),s.a*exp(-13.*uCool.x));
}`;

/** One soft source over every head that burns, straight from the state the matches are drawn from. */
export const POUR_VERT = `#version 300 es
${COMMON}
${STAND}
uniform vec4 uArea;  // px
uniform vec4 uGive;  // seconds, how much a head gives in a second, how quiet the fire is, 0
out vec2 vP;
flat out vec4 vC;
void main(){
  int i=int(aMore.x+.5)/4;
  vec4 a=state(i,0),b=state(i,1),c=state(i,2);
  gl_Position=vec4(2.,2.,2.,1.);vP=vec2(0.);vC=vec4(0.);
  float size=c.y,hiss=a.z>0.?c.z:0.;
  if((a.y<.01&&hiss<.01)||size<.01)return;
  float s=aSpot.z,seed=aMore.y,time=uView.w,tall=aBody.x,line=charLine(a.x);
  vec2 dir;
  // It burns round the black part just over the line, at first round the head.
  float at=mix(tall-.04,mix(line,tall,.72),smoothstep(.1,.5,a.x));
  vec2 p=along((1.-b.z)*tall,at,line,b,c.w,dir);
  vec2 h=aSpot.xy+vec2(p.x*s,-p.y*aSpot.w);
  // Fuel comes in puffs, and whole patches of the fire breathe: gaps open and close.
  float puff=.45+1.1*texture(uNoise,vec2(seed*7.3,time*.21+seed)).g;
  float patch_=smoothstep(.22,.62,texture(uNoise,h/vec2(1150.,800.)+vec2(time*.035,time*.05)).r);
  float give=a.y*size*puff*mix(.28,1.25,mix(1.,patch_,smoothstep(.12,.5,net(aSpot.xy))));
  give=mix(give,a.y*size*(2.7+1.1*puff),uGive.z*uGive.z);
  vec2 r=vec2(.062+.048*size,.115+.05*size)*s*(1.-.3*uGive.z);
  float way=(seed-.5)*2.;
  vec2 off=vec2(c.x*.05,-.045)*s;
  if(hiss>.01){
    // The hiss throws its gas to one side.
    off=mix(off,vec2(sign(way)*(.03+.12*hiss*a.z),-.03-.09*hiss*fract(seed*9.))*s,1.-a.y);
    r*=1.+.35*hiss;give+=hiss*1.5;
  }
  vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  vP=q;
  float k=give*uGive.y*uGive.x,near=(float(i)+.5)/uFire.z;
  vC=vec4(k,k*near,k,smoothstep(.2,.6,hiss)*uGive.x*16.*(1.-a.z));
  vec2 to=(h+off+q*r-uArea.xy)/uArea.zw;
  gl_Position=vec4(to*2.-1.,0.,1.);
}`;
export const POUR_FRAG = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 vC;
out vec4 o;
void main(){float f=max(0.,1.-dot(vP,vP));o=vC*f*f;}`;
