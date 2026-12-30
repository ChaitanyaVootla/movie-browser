/**
 * The flames: a small sheet of air in which burning gas rises. One field says how much gas is left in it (1 where it
 * leaves the wood, 0 burnt out), and that alone gives the look of a flame: clear at the root, yellow-white within, orange to
 * red where it ends. Wind and the visitor's hand push the same air, so it lies flat, tears off and stands up by itself.
 * Units in here are cells of the sheet, y up.
 */
import { HEAD, HOLLOW_GLSL, SMOOTH_GLSL } from "./common.glsl";

export const SOURCES = 12;

const FIELD = `#version 300 es
precision highp float;
uniform sampler2D uAir;    // speed, not yet free of pressure
uniform sampler2D uPress;  // on half the cells
uniform sampler2D uGas;    // gas in front, warmth, gas behind
uniform sampler2D uNoise;
uniform vec4 uGrid;        // cells across and up, the ground's height, seconds of this step
uniform float uTime;
vec2 press(vec2 p){
  vec2 h=2./uGrid.xy,u=p/uGrid.xy;
  return vec2(texture(uPress,u+vec2(h.x,0.)).r-texture(uPress,u-vec2(h.x,0.)).r,texture(uPress,u+vec2(0.,h.y)).r-texture(uPress,u-vec2(0.,h.y)).r)*.25;
}
vec2 speed(vec2 p){return texture(uAir,p/uGrid.xy).xy-press(p);}
`;

export const AIR_FRAG = `${FIELD}
uniform vec4 uWind;   // where the wind wants the air (across, up), how firmly, how restless the flames are
uniform vec4 uHand;   // the hand: place, speed
uniform vec2 uReach;  // how far it reaches, how much it counts
uniform float uLift;
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy;float dt=uGrid.w;
  vec2 back=p-dt*speed(p);
  vec2 v=speed(back);
  vec3 g=texture(uGas,p/uGrid.xy).rgb;
  float warm=g.g,high=max(0.,p.y-uGrid.z);
  // The burning gas itself pulls hardest: thin sheets stay thin.
  v.y+=(.4*warm+.85*max(g.r,g.b))*uLift*dt;
  // Wind is weaker close to the ground, in the hollow.
  vec2 want=vec2(uWind.x*mix(.45,1.,smoothstep(2.,40.,high)),uWind.y);
  float firm=uWind.z*(1.-.45*warm);
  v.x+=(want.x-v.x)*(1.-exp(-dt*firm));
  v.y+=(want.y-v.y)*(1.-exp(-dt*(.5+.7*(1.-warm))));
  vec2 n=texture(uNoise,p/vec2(150.,190.)+vec2(uTime*.07,-uTime*.62)).rg-.5;
  vec2 m=texture(uNoise,p/vec2(61.,74.)+vec2(-uTime*.11,-uTime*.95)).gr-.5;
  v+=(n*vec2(1.,.5)+m*vec2(.75,.35))*uWind.w*warm*dt*smoothstep(4.,30.,high);
  vec2 d=(p-uHand.xy)/uReach.x;
  v+=(uHand.zw-v)*exp(-dot(d,d)*2.2)*uReach.y*(1.-exp(-dt*14.));
  if(p.y<uGrid.z)v.y=max(v.y,0.);
  o=vec4(clamp(v,-900.,900.),0.,1.);
}`;

export const SPREAD_FRAG = `${FIELD}
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy*2.,u=p/uGrid.xy,h=2./uGrid.xy;
  o=vec4(texture(uAir,u+vec2(h.x,0.)).x-texture(uAir,u-vec2(h.x,0.)).x+texture(uAir,u+vec2(0.,h.y)).y-texture(uAir,u-vec2(0.,h.y)).y,0.,0.,1.);
}`;

export const PRESS_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uPress;
uniform sampler2D uSpread;
out vec4 o;
ivec2 most;
float at(sampler2D t,ivec2 p){return texelFetch(t,clamp(p,ivec2(0),most),0).r;}
// Two rounds of evening out at once: half the passes.
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),x=ivec2(1,0),y=ivec2(0,1);most=textureSize(uPress,0)-1;
  float far=at(uPress,p+2*x)+at(uPress,p-2*x)+at(uPress,p+2*y)+at(uPress,p-2*y);
  float near=at(uPress,p+x+y)+at(uPress,p+x-y)+at(uPress,p-x+y)+at(uPress,p-x-y);
  float d=at(uSpread,p+x)+at(uSpread,p-x)+at(uSpread,p+y)+at(uSpread,p-y);
  o=vec4((far+2.*near+4.*at(uPress,p)-d)/16.-at(uSpread,p)*.25,0.,0.,1.);
}`;

export const GAS_FRAG = `${FIELD}
uniform vec4 uSources[${SOURCES}];  // place, half width, how much; the last three burn behind
uniform vec4 uBurn;   // how fast the gas is used up; the wind along the ground
out vec4 o;
void main(){
  vec2 p=gl_FragCoord.xy;float dt=uGrid.w;
  vec4 g=texture(uGas,(p-dt*speed(p))/uGrid.xy);
  float n=texture(uNoise,p/vec2(120.,150.)+vec2(uTime*.05,-uTime*.4)).b;
  float high=max(0.,p.y-uGrid.z);
  vec2 gas=max(g.rb-dt*uBurn.x*(.55+.9*n)*(1.+high*.0035),0.);
  float a=0.,b=0.;
  for(int i=0;i<${SOURCES};i++){
    vec4 s=uSources[i];if(s.w<=.01)continue;
    vec2 d=(p-s.xy)/vec2(s.z,2.6);
    float lick=.25+.95*smoothstep(.22,.62,texture(uNoise,vec2(p.x/130.+float(i)*.37,uTime*.34+float(i)*.21)).b);
    float k=s.w*lick*(1.-smoothstep(.45,1.,dot(d,d)));
    if(i<${SOURCES - 3})a=max(a,k);else b=max(b,k);
  }
  gas=min(max(gas,vec2(a,b)),1.);
  vec2 rim=smoothstep(vec2(0.),vec2(14.),p)*smoothstep(vec2(0.),vec2(14.),uGrid.xy-p);
  gas*=mix(vec2(1.),vec2(rim.x*rim.y),step(p.y,uGrid.y)*step(uGrid.z+6.,p.y));
  float burning=max(smoothstep(0.,.35,gas.x),.8*smoothstep(0.,.35,gas.y));
  o=vec4(gas.x,max(g.g*exp(-dt*3.4),burning),gas.y,1.);
}`;

/** The sheet on the page. */
export const FLAME_FRAG = `${HEAD}
uniform sampler2D uGas;
uniform vec4 uRect;
uniform vec4 uGrid;
uniform float uBright;
in vec2 vAt;
out vec4 o;
${HOLLOW_GLSL}
${SMOOTH_GLSL}
vec3 gas(vec2 p){return smoothly(uGas,uGrid.xy,p/uGrid.xy).rgb;}
vec2 sheet(float g,vec2 d,float root){
  float l=length(d),edge=smoothstep(.012,.17,l)*(1.-smoothstep(.1,.75,d.y/max(l,.001)));  // no light along its lower rim
  float clear=(1.-.85*smoothstep(.62,.98,g))*root;
  float body=smoothstep(.015,.34,g)*clear;
  return vec2(body*(.13+.42*g*g)+edge*clear*smoothstep(.02,.2,g)*.8,g);
}
void main(){
  vec2 u=(vAt-uRect.xy)/uRect.zw,p=vec2(u.x,1.-u.y)*uGrid.xy;
  vec3 c=gas(p),e=gas(p+vec2(1.1,0.)),n=gas(p+vec2(0.,1.1));
  vec2 da=vec2(e.r,n.r)-c.r,db=vec2(e.b,n.b)-c.b;
  float root=smoothstep(uGrid.z+1.,uGrid.z+17.,p.y);
  vec2 a=sheet(c.r,da,root),b=sheet(c.b,db,root)*vec2(.62,1.);
  // Little gas left: cooler, redder.
  float hot=max(smoothstep(.02,.42,a.y),smoothstep(.02,.5,b.y)*.8);
  float light=(a.x+b.x)*uBright;
  vec3 k=mix(vec3(1.9,.34,.03),vec3(3.6,1.5,.34),hot);
  vec3 col=1.-exp(-light*k);
  col+=vec3(.02,.07,.28)*smoothstep(.6,.95,c.r)*.35*uBright;
  float open=1.-lip(vAt);
  col*=open;
  float cover=clamp(max(col.r,col.g)*.62,0.,1.);
  o=vec4(col,cover);
}`;
