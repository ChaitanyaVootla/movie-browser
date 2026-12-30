/** How the gas is seen (one see-through body of light), and the one tall flame of the quiet fire, as close as a macro lens. */
import { DRIFT } from "./common.glsl";

/** Glowing soot: red where one looks through little of it, orange, and nearly white only where it is thick. */
const SOOT = `
vec3 soot(float m){
  vec3 c=vec3(.92,.15,.017)*smoothstep(.0,.55,m)+vec3(1.05,.43,.075)*smoothstep(.18,.9,m)+vec3(1.4,1.05,.40)*smoothstep(.55,1.55,m)+vec3(1.,1.5,1.35)*smoothstep(1.1,2.7,m);
  return 1.-exp(-c*1.35);
}
`;

export const FIRE_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uNoise,uNet;
uniform vec4 uView;
uniform vec4 uRect;
uniform vec4 uFace;  // nothing burns over it; and px per length / 105
in vec2 vAt;
out vec4 o;
${SOOT}
${DRIFT}
void main(){
  vec2 uv=(vAt-uRect.xy)/uRect.zw,g=vAt/uFace.w;
  float t=uView.w;
  // The grid is coarse: a finer ripple travels up with the gas. A small flame on its own burns smoothly, a crowd of them boils.
  float crowd=smoothstep(.07,.34,texture(uNet,(vAt+vec2(0.,45.*uFace.w))/uView.xz).r);
  vec2 w=(texture(uNoise,g/vec2(300.,420.)+vec2(0.,t*.42)).rg-.5)*11.+(texture(uNoise,g/vec2(190.,300.)+vec2(.37,t*.8)).gb-.5)*6.;
  w*=mix(.16,1.,crowd);
  vec4 h=heatAt(uv,w*uFace.w/uRect.zw);
  if(h.r+h.a<.003)discard;
  // Folds of it, drawn out along the way it goes.
  float fold=texture(uNoise,(g+w*2.4)/vec2(230.,760.)+vec2(0.,t*.5)).g*.62+texture(uNoise,(g+w*3.2)/vec2(170.,620.)+vec2(.3,t*.86)).b*.38;
  float m=max(0.,h.r*mix(1.,.42+1.2*fold,.12+.88*crowd)-.06*(1.-fold)*crowd);
  float young=clamp(h.b/(h.r+.03),0.,1.);
  // Fresh gas does not glow yet: a clear zone over every head, blue at its foot where the flame is small.
  float dim=1.-.9*smoothstep(mix(.5,.2,crowd),mix(1.05,.85,crowd),young);
  // One flame alone is thin but burns clean and bright.
  float lum=m*dim*mix(2.3,1.,crowd);
  vec3 c=soot(lum);
  float a=.66*(1.-exp(-1.35*lum));
  c+=vec3(.008,.035,.15)*smoothstep(.55,.98,young)*smoothstep(.02,.2,h.r)*(1.-smoothstep(.25,.8,h.r))*(1.-crowd);
  float white=smoothstep(.12,.8,h.a);
  c=mix(c,vec3(1.,.95,.82),white);a=max(a,white*.9);
  float clear=smoothstep(.92,1.2,distance(vAt,uFace.xy)/uFace.z);
  o=vec4(c,a)*clear;
}`;

export const CANDLE_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uNoise;
uniform vec4 uView;
uniform vec4 uRect;
uniform vec4 uFlame;  // foot (px), height, half its width
uniform vec4 uBreath; // lean, how bright, 0, 0
in vec2 vAt;
out vec4 o;
${SOOT}
void main(){
  float t=uView.w,q=(uFlame.y-vAt.y)/uFlame.z,u=clamp(q,0.,1.);
  // It stands almost still; a slow sway runs up it and the tip flickers.
  float sway=(texture(uNoise,vec2(.21,u*.055-t*.075)).r-.5)*.34*u+(texture(uNoise,vec2(.63,u*.09-t*.3)).g-.5)*.16*u*u;
  float x=vAt.x-uFlame.x-(uBreath.x*u*u+sway)*uFlame.z*.42;
  float w=uFlame.w;
  float body=w*1.92*pow(max(0.,q+.045),.46)*pow(max(0.,1.-q),.80);
  // What the eye gathers looking through a round, glowing thing: most in the middle, soft at the side.
  float r=abs(x)/max(body,.001);
  float soft=1.6/max(body,1.6);
  float thick=sqrt(max(0.,1.-r*r))*(1.-smoothstep(1.-soft*2.,1.,r))*step(-.045,q)*step(q,1.);
  // The dark cone of unburnt gas over the head.
  float inner=w*.62*smoothstep(-.05,.05,q)*sqrt(max(0.,1.-q/.36));
  float cone=inner>.5?sqrt(max(0.,1.-pow(x/inner,2.))):0.;
  float glow=smoothstep(.0,.30,q)*(1.-.62*smoothstep(.55,1.,q));
  float m=thick*(glow*1.85+.10)*(1.-.66*cone*(1.-smoothstep(.12,.36,q)));
  vec3 c=soot(m*uBreath.y);
  float a=.8*(1.-exp(-1.5*m))*uBreath.y;
  float cup=thick*(1.-smoothstep(.0,.2,q))*smoothstep(-.045,.0,q);
  c+=vec3(.03,.10,.42)*cup*(.2+.8*smoothstep(.4,.95,r))*uBreath.y;
  // Light spilt in the lens.
  vec2 d=vec2(x/(w*3.4),(q-.46)/.72);
  float halo=exp(-dot(d,d)*2.3)*max(0.,1.-dot(d,d)*.32);
  c+=vec3(1.,.40,.10)*halo*.26*uBreath.y*(1.-a);
  o=vec4(c,a);
}`;
