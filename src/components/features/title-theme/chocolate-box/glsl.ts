/** What the shaders here share: noise, the park they all stand in, the light through the trees and its shadow. */
import { EYE } from "./camera";
import { BOX, MANY } from "./sorts";

/** Towards the light: high, from the left and a little from our side, as it falls on his suit in the still. */
export const LAMP: readonly [number, number, number] = (() => {
  const [x, y, z] = [-0.52, 0.8, 0.27];
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
})();

const v3 = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(5)).join(",")})`;

export const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
#define S smoothstep
`;

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
/** Cells: distance to the nearest middle, to the next one, and the cell's own number. */
vec3 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=hash2(i+g);vec2 d=g+.15+.7*h-f;float l=dot(d,d);if(l<a){b=a;a=l;id=h.x;}else b=min(b,l);}
  return vec3(sqrt(a),sqrt(b),id);}
`;

/** Out of linear light, bright things rolled off softly. */
export const SHOW = `
vec3 show(vec3 c){c=max(c,0.);c=c*(1.+c*.10)/(1.+c*.55);return pow(c,vec3(.4545));}
`;

/**
 * The park as anything shiny sees it: old trees behind the bench (-z) with bright holes in the leaves, a wide one high on
 * the left; the open street behind us; bench and path below. \`r\` blurs it.
 */
export const PARK = `
const vec3 LAMP=${v3(LAMP)};
const vec3 SUN=vec3(1.,.93,.82);
const vec3 EYE=${v3(EYE)};
float blob(vec3 d,vec3 to,float r,float size){float w=size+r*r*1.1;return exp((dot(d,to)-1.)/(w*w))*size*size/(w*w);}
vec3 park(vec3 d,float r){
  float up=d.y,back=S(.35,-.35,d.z);
  vec2 q=vec2(atan(d.x,-d.z)*2.1,up*3.4);
  float leaves=fbm(q*1.9+3.),fine=noise(q*9.);
  float hole=S(.50-.16*S(.1,.9,up),.62+r*.5,leaves+.10*fine*(1.-r)+.10*S(.25,.95,up));
  vec3 tree=mix(vec3(.030,.052,.026),vec3(.075,.125,.045),leaves);
  vec3 sky=vec3(1.55,1.72,1.85);
  vec3 c=mix(tree,sky,hole*mix(.5,1.,back)*.30);
  c=mix(c,vec3(.50,.52,.50)+.35*S(0.,.8,up),(1.-back)*.55);
  // The opening in the crowns that all that shines shows: bright, with leaves in its edge.
  float gap=blob(d,normalize(vec3(-.42,.74,-.50)),r,.21);
  c+=vec3(12.5,12.9,13.)*gap*mix(S(.34,.50,leaves+.12*fine),.66,min(1.,r*2.2));
  c+=vec3(2.6,2.7,2.7)*blob(d,normalize(vec3(.62,.62,-.48)),r,.11);
  vec3 low=mix(vec3(.20,.105,.06),vec3(.07,.05,.035),S(-.1,-.9,up));
  return mix(low,c,S(-.12-r*.5,.06+r*.5,up));
}
/** What reaches a dull surface from everywhere. */
vec3 around(vec3 n){
  vec3 c=mix(vec3(.17,.125,.09),vec3(.50,.56,.58),n.y*.5+.5);
  return c+vec3(.12,.14,.15)*max(0.,dot(n,vec3(-.5,.4,.77)));
}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
`;

/** The light's shadow, and what lies near and takes the light away. \`uDisc\`: middle and size of every chocolate. \`uYaw\`: the box, turned by it. */
export const SHADE = `
uniform sampler2DShadow uShade;uniform vec4 uSun[4];uniform float uTexel;
uniform vec4 uDisc[${MANY}];uniform vec4 uYaw;
float lit(vec3 p,vec3 n,float soft){
  vec4 q=mat4(uSun[0],uSun[1],uSun[2],uSun[3])*vec4(p+n*.02,1.);
  vec3 c=q.xyz*.5+.5;
  if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;
  c.z-=.0016;
  float s=0.,w=uTexel*soft;
  float a=6.283*hash(gl_FragCoord.xy);
  mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<9;i++){float f=float(i);vec2 o=vec2(cos(f*2.4),sin(f*2.4))*sqrt((f+.5)/9.);s+=texture(uShade,vec3(c.xy+m*o*w,c.z));}
  // Leaves high above: soft patches of shade, wide as a hand.
  vec2 l=q.xy*4.3;float leaf=.62*noise(l*.95+4.2)+.38*noise(l*2.7+9.);
  return s/9.*mix(.42,1.,S(.30,.56,leaf));
}
float covered(vec3 p,vec3 n,int own){
  float o=1.;
  for(int i=0;i<${MANY};i++){
    if(i==own)continue;
    vec3 d=uDisc[i].xyz-p;float l2=dot(d,d),r2=uDisc[i].w*uDisc[i].w;
    o*=1.-min(.8,max(0.,dot(d,n)/sqrt(l2+1e-4)+.18)*r2/(r2*.7+l2*1.5));
  }
  return o;
}
/** Down in the box little of the sky is seen. */
float deep(vec3 p){
  vec2 q=vec2(p.x*uYaw.x-p.z*uYaw.y,p.x*uYaw.y+p.z*uYaw.x);
  vec2 e=vec2(${(BOX.x + 0.02).toFixed(3)},${(BOX.z + 0.02).toFixed(3)})-abs(q);
  float in1=S(-.01,.02,min(e.x,e.y));
  return mix(1.,.30+.70*S(0.,${(BOX.wall + 0.1).toFixed(3)},p.y),in1);
}
`;

/**
 * Every solid thing is moved by the same few lines. \`uWhat\`: 0 a thing of its own (its pose is the first), 1 the
 * chocolates (two poses each), 2 the paper cups in the box. \`uPose\`: place, and turn as a quaternion.
 */
export const SOLID_VERTEX = `${HEAD}
layout(location=0) in vec3 aAt;layout(location=1) in vec3 aOut;layout(location=2) in vec2 aOwn;layout(location=3) in float aStuff;
uniform vec4 uView[4];uniform vec4 uPose[${MANY * 4}];uniform vec4 uCup[${MANY}];uniform float uWhat;
out vec3 vAt;out vec3 vOut;out vec2 vOwn;out vec3 vLocal;out vec3 vTx;out vec3 vTy;flat out float vStuff;
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int i=uWhat>.5&&uWhat<1.5?int(aStuff+.01):0;
  vec3 at=aAt;
  if(uWhat>1.5){
    // Thin paper: it gives way, flares and shivers, most at its upper edge.
    vec4 c=uCup[int(aStuff+.01)];float v=aOwn.y*aOwn.y;vec2 w=normalize(aOut.xz+1e-4);
    float a=aOwn.x*6.2832;
    at.xz+=v*(c.xy+w*(c.z*(.75+.5*sin(a*3.+c.w))));at.y-=v*abs(c.z)*.35-v*.05*dot(w,c.xy);
  }
  vec4 q=uPose[i*2+1];
  vAt=uPose[i*2].xyz+spin(q,at);vOut=spin(q,aOut);vTx=spin(q,vec3(1,0,0));vTy=spin(q,vec3(0,1,0));
  vOwn=aOwn;vLocal=aAt;vStuff=aStuff;
  gl_Position=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(vAt,1.);
}`;

/** For the shadow's picture: only depth. */
export const DEPTH_FRAGMENT = `${HEAD}out vec4 o;void main(){o=vec4(1.);}`;
