/** What the shaders here share: noise, the evening they all stand in, the lamp and its shadow. */
import { FAR, SIN, COS } from "./camera";
import { SLICES } from "./shape";

export const MANY = SLICES.length;

/** Towards the lamp over the window: behind and to the left, high. Its shadows fall towards us. */
export const LAMP: readonly [number, number, number] = (() => {
  const [x, y, z] = [-0.52, 0.84, -0.34];
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
})();

const v3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(5)).join(",")})`;

export const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
`;

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;

/** Out of linear light, bright things rolled off softly. */
export const SHOW = `
vec3 show(vec3 c){c=max(c,0.);c=c*(1.+c*.12)/(1.+c*.62);return pow(c,vec3(.4545));}
`;

/**
 * The evening as anything shiny sees it: the window in front of it (-z) with the last light over the roofs, violet above;
 * the kitchen behind us (+z), dark, with two lamps; the worktop below. \`r\` blurs it.
 */
export const EVENING = `
const vec3 LAMP=${v3(LAMP)};
const vec3 LAMPLIGHT=vec3(1.,.72,.46);
const vec3 EYE=${v3([0, FAR * SIN, FAR * COS])};
float S01(float x){return clamp(x,0.,1.);}
float blob(vec3 d,vec3 to,float r,float size){float w=size+r*r*1.1;return exp((dot(d,to)-1.)/(w*w))*size*size/(w*w);}
vec3 evening(vec3 d,float r){
  float up=d.y;
  vec3 dusk=mix(vec3(1.5,.66,.34),vec3(.62,.36,.52),smoothstep(.0,.22+r*.4,up));
  dusk=mix(dusk,vec3(.2,.2,.52),smoothstep(.16,.62+r*.3,up));
  dusk=mix(dusk,vec3(.07,.08,.26),smoothstep(.5,1.,up));
  vec3 room=mix(vec3(.20,.115,.075),vec3(.07,.045,.045),S01(up*1.6));
  room+=vec3(5.2,3.,1.5)*blob(d,normalize(vec3(-.66,.22,.7)),r,.24);
  room+=vec3(3.4,1.8,.85)*blob(d,normalize(vec3(.7,.12,.66)),r,.17);
  vec3 c=mix(dusk,room,smoothstep(-.42-r*.5,.3+r*.5,d.z));
  vec3 wood=mix(vec3(.24,.11,.05),vec3(.07,.032,.018),smoothstep(-.15,-.9,up));
  c=mix(wood,c,smoothstep(-.1-r*.5,.05+r*.5,up));
  // Tall lit things in the kitchen: they stand in anything round as upright streaks.
  vec2 a=d.xz/(length(d.xz)+1e-3);float low=smoothstep(-1.,-.45,up)*smoothstep(.5,.1,up),k=1./(.05+r*.5);
  c+=low*(vec3(2.6,1.45,.72)*exp((dot(a,vec2(-.80,.60))-1.)*k*k*2.)+vec3(1.5,.75,.36)*exp((dot(a,vec2(.30,.954))-1.)*k*k*5.)+vec3(1.1,.62,.62)*exp((dot(a,vec2(.97,.24))-1.)*k*k*3.));
  return c+vec3(5.,3.5,2.1)*blob(d,LAMP,r,.16);
}
/** What reaches a dull surface from everywhere. */
vec3 around(vec3 n){
  vec3 c=mix(vec3(.13,.07,.045),vec3(.27,.25,.42),n.y*.5+.5);
  return c+vec3(.5,.24,.14)*pow(max(0.,-n.z*.85+.25),2.)+vec3(.3,.185,.1)*max(0.,dot(n,vec3(-.42,.45,.78)));
}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
`;

/** The lamp's shadow, and what lies near and takes the light away. `uDisc`: middle and radius, `uAxis`: way out and half thickness. */
export const SHADE = `
uniform sampler2DShadow uShade;uniform vec4 uSun[4];uniform float uTexel;
uniform vec4 uDisc[${MANY}];uniform vec4 uAxis[${MANY}];
float lit(vec3 p,vec3 n,float soft){
  vec4 q=mat4(uSun[0],uSun[1],uSun[2],uSun[3])*vec4(p+n*.012,1.);
  vec3 c=q.xyz*.5+.5;
  if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;
  c.z-=.0012;
  float s=0.,w=uTexel*soft;
  float a=6.283*hash(gl_FragCoord.xy);
  mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<7;i++){float f=float(i);vec2 o=vec2(cos(f*2.4),sin(f*2.4))*sqrt((f+.5)/7.);s+=texture(uShade,vec3(c.xy+m*o*w,c.z));}
  return s/7.;
}
float covered(vec3 p,vec3 n,int own){
  float o=1.;
  for(int i=0;i<${MANY};i++){
    if(i==own)continue;
    vec3 d=uDisc[i].xyz-p;
    float l2=dot(d,d),r2=uDisc[i].w*uDisc[i].w;
    float l=sqrt(l2)+1e-4;
    float f=max(0.,dot(d,n)/l+.12)*r2/(r2+l2*1.6)*(.35+.65*abs(dot(uAxis[i].xyz,d)/l));
    o*=1.-min(.92,f*1.15);
  }
  return o;
}
`;

/** Every solid thing is moved by the same few lines. `uPose`: place, and turn as a quaternion. */
export const SOLID_VERTEX = `${HEAD}
layout(location=0) in vec3 aAt;layout(location=1) in vec3 aOut;layout(location=2) in vec2 aOwn;layout(location=3) in float aStuff;
uniform vec4 uView[4];uniform vec4 uPose[${MANY * 2}];uniform vec4 uFace[${MANY}];uniform float uFood;
out vec3 vAt;out vec3 vOut;out vec2 vOwn;out vec3 vLocal;out vec3 vTx;out vec3 vTy;flat out float vStuff;flat out vec2 vTile;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int i=uFood>.5?int(aStuff):0;
  vec4 q=uPose[i*2+1];
  vAt=uPose[i*2].xyz+spin(q,aAt);vOut=spin(q,aOut);vTx=spin(q,vec3(1,0,0));vTy=spin(q,vec3(0,1,0));
  vOwn=aOwn;vLocal=aAt;vStuff=aStuff;
  vTile=fract(aStuff)>.25?uFace[i].zw:uFace[i].xy;
  gl_Position=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(vAt,1.);
}`;

/** For the shadow's picture: only depth. */
export const DEPTH_FRAGMENT = `${HEAD}out vec4 o;void main(){o=vec4(1.);}`;

export const SHEET_VERTEX = `${HEAD}
out vec2 vUv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
