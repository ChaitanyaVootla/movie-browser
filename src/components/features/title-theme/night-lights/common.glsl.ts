/** What the shaders of the lake share: the one camera, how light becomes a colour on the page, where the text wants it quiet. */
export const MOST_ROWS = 8;

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uLake;  // centre x, horizon y, height over the water, focal length (css px)
uniform vec4 uView;  // css width, height, pixel ratio, a lamp's radius on the near line
uniform float uTime;
`;

export const SPACE = `
/* Place on the water under a point of the screen; .z its scale there. */
vec3 water(vec2 q){float w=max((q.y-uLake.y)/uLake.z,.004);return vec3((q.x-uLake.x)/w,uLake.w/w,w);}
vec3 eyeTo(vec3 at){return normalize(vec3(at.x,-uLake.z,at.y));}
vec3 linear3(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 shown(vec3 c){return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec2 unpack(vec2 e){vec2 v=(e*255.-128.)/127.;return sign(v)*v*v*.7;}
vec2 pack(vec2 s){vec2 v=sqrt(min(abs(s),.7)/.7)*sign(s);return (128.+127.*v)/255.;}
/* A wave never shows its far side: seen this low, the one before it hides it. */
vec2 facing(vec2 s,float low){float least=-.40*low,k=.18*low+.002,d=s.y-least;return vec2(s.x,least+.5*(d+sqrt(d*d+k*k)));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
export const SCREEN = `${SPACE}
vec2 screen(){return vec2(gl_FragCoord.x,uView.y*uView.z-gl_FragCoord.y)/uView.z;}
`;

/** How much of the lake is there (uBoats: middle, half size; uFoot: end, softness) and how much of its light the text allows. */
export const COVER = `
uniform vec4 uBoats;
uniform vec4 uFoot;   // end, softness, softness at the horizon, 1 on a phone
uniform vec4 uRows[${MOST_ROWS}];
float boats(vec2 q){
  vec2 c=(q-uBoats.xy)/uBoats.zw;float wide=mix(.42,1.,smoothstep(-1.1,.5,c.y));
  vec2 e=vec2(c.x/wide,c.y);e*=e;return 1.-smoothstep(.62,1.5,sqrt(e.x*e.x+e.y*e.y));
}
float lake(vec2 q){return smoothstep(0.,uFoot.z,q.y-uLake.y)*(1.-boats(q));}
float foot(vec2 q){return smoothstep(0.,uFoot.y,uFoot.x-q.y);}
float quiet(vec2 q){
  float k=0.;
  for(int i=0;i<${MOST_ROWS};i++){vec2 c=abs(q-uRows[i].xy)-uRows[i].zw;k=max(k,1.-smoothstep(-2.,20.,length(max(c,0.))));}
  return 1.-k;
}`;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** One lamp's numbers, the same for its dish, its flame and what the water makes of it (`ink.ts` writes them). */
export const LAMP_IN = `
layout(location=1) in vec4 aPlace;  // screen x, scale, height over the water, radius (the last two in px of the near line)
layout(location=2) in vec4 aTurn;   // yaw, tilt to the right, tilt towards the viewer, which shape
layout(location=3) in vec4 aFlame;  // brightness, lean, length, dimmed by text
layout(location=4) in vec4 aNear;   // light of the neighbours: from x, from z, how much; ember on the wick
`;
