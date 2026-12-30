/** What every shader here shares: the camera, noise, the light out of the gap, the still as something that shines. */
import { COS, EYE, FAR, SIN } from "./view";

const f = (n: number) => n.toFixed(5);
/** Where the two men and the wall behind them stand, and the title in front of them (z). */
export const MEN = -0.95;
export const WALL = -1.7;
export const TITLE = -0.3;

export const HEAD = `#version 300 es
precision highp float;
#define S smoothstep
`;

export const SHEET_VERTEX = `${HEAD}
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(p*2.-1.,0.,1.);}`;

export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

/** Pixel to sight line, and back. `uCam`: cx, cy, px per case width, device px per css px. */
export const CAMERA = `
uniform vec4 uCam;uniform vec2 uSize;
const vec3 EYE=vec3(${EYE.map(f).join(",")});
const float SN=${f(SIN)},CS=${f(COS)},FAR=${f(FAR)};
vec2 here(){return vec2(gl_FragCoord.x,uSize.y*uCam.w-gl_FragCoord.y)/uCam.w;}
vec3 sight(vec2 p){vec2 a=vec2(p.x-uCam.x,uCam.y-p.y)/uCam.z;return vec3(a.x,a.y*CS,-a.y*SN)-EYE;}
vec3 upright(vec3 d,float z){return EYE+d*((z-EYE.z)/d.z);}
vec2 onPage(vec3 q){float k=uCam.z*FAR/(FAR-(q.y*SN+q.z*CS));return vec2(uCam.x+q.x*k,uCam.y-(q.y*CS-q.z*SN)*k);}
`;

/** `uStill`: left, top, width, height of the photograph on the canvas. */
export const PHOTO = `
uniform sampler2D uPhoto;uniform vec4 uStill;
vec3 lin(vec3 c){return c*c*(.305306*c+.682171)+c*.012523;}
vec3 srgb(vec3 c){return pow(clamp(c,0.,1.),vec3(.4545));}
vec2 inStill(vec2 p){return (p-uStill.xy)/uStill.zw;}
`;

/**
 * The opening as a lamp: six corners (\`uGap\`), the glow that fills it, and one bright spot deep inside, which the front
 * rim hides from below and the lid from above. So the light climbs as the lid goes up.
 */
export const GAP = `
uniform vec4 uGap[6];uniform vec4 uCore;uniform vec4 uBeam;
const vec3 GOLD=vec3(1.,.60,.19);
vec3 side(vec3 a,vec3 b){float c=clamp(dot(a,b),-.9999,.9999);return cross(a,b)*(acos(c)/sqrt(1.-c*c));}
float toward(vec3 s,vec3 to,vec3 n){return max(0.,dot(s,n)*sign(dot(s,to)))*.159;}
float three(vec3 p,vec3 n,vec3 a,vec3 b,vec3 c){a-=p;b-=p;c-=p;vec3 m=a+b+c;a=normalize(a);b=normalize(b);c=normalize(c);return toward(side(a,b)+side(b,c)+side(c,a),m,n);}
float four(vec3 p,vec3 n,vec3 a,vec3 b,vec3 c,vec3 d){a-=p;b-=p;c-=p;d-=p;vec3 m=a+b+c+d;a=normalize(a);b=normalize(b);c=normalize(c);d=normalize(d);return toward(side(a,b)+side(b,c)+side(c,d)+side(d,a),m,n);}
/** The share of all that a spot sees which is the opening. */
float glow(vec3 p,vec3 n){
  float g=0.;
  vec3 across=uGap[1].xyz-uGap[0].xyz;
  vec3 out_=normalize(cross(uGap[3].xyz-uGap[0].xyz,across)+vec3(0.,1e-6,0.));
  out_*=sign(dot(out_,uGap[0].xyz-uGap[5].xyz));
  if(dot(p-uGap[0].xyz,out_)>0.)g+=four(p,n,uGap[0].xyz,uGap[1].xyz,uGap[2].xyz,uGap[3].xyz);
  if(dot(p-uGap[1].xyz,across)>0.)g+=three(p,n,uGap[1].xyz,uGap[4].xyz,uGap[2].xyz);
  if(dot(p-uGap[0].xyz,across)<0.)g+=three(p,n,uGap[5].xyz,uGap[0].xyz,uGap[3].xyz);
  return g;
}
/** Whether the bright spot is seen from here. \`uBeam\`: flattest and steepest sight of it, how soft, how strong. */
float beam(vec3 q){
  vec3 d=q-uCore.xyz;float e=d.y/(length(d.xz)+1e-4);
  float soft=uBeam.z*(1.+.25*e);
  return S(uBeam.x-soft,uBeam.x+soft,e)*(1.-S(uBeam.y-soft,uBeam.y+soft*1.6,e));
}
float core(vec3 q,vec3 n){vec3 d=uCore.xyz-q;float l2=dot(d,d);return uBeam.w*beam(q)*max(0.,dot(n,d)/sqrt(l2))/(l2+.12);}
`;

/** Needle holes all round the case, seen from its middle: hundreds of small spots of light that turn with it. `uBall`: how strong, how far round. */
export const BALL = `
uniform vec2 uBall;
const float ROWS=23.;
float dots(vec3 q,float soft){
  if(uBall.x<.004)return 0.;
  vec3 d=normalize(q-uCore.xyz);
  float el=asin(clamp(d.y,-1.,1.)),az=atan(d.x,-d.z)+uBall.y;
  float row=el*ROWS*2./3.14159,r0=floor(row),n=floor(cos((r0+.5)*3.14159/(ROWS*2.))*ROWS*4.);
  float col=az*n/6.28318+hash(vec2(r0,3.))*.9,c0=floor(col);
  vec2 cell=vec2(mod(c0,n),r0),jit=hash2(cell+7.)-.5;
  vec2 at=vec2(col-c0-.5,row-r0-.5)-jit*.42;
  float s=hash(cell+31.);
  float r=.085+.075*s;
  return uBall.x*S(r+soft,r-soft*.6,length(at))*step(.24,hash(cell+91.))*(.55+.9*s);
}
`;
