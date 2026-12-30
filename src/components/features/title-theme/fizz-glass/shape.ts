/**
 * The glass, its water and the eye that looks at it, once for the shaders and once for the physics. One unit is the outer
 * radius of the rim; the foot stands at y = 0, z points at the visitor.
 */
export const HEIGHT = 3.7;
/** Outer radius at the foot; 1 at the rim. */
export const FOOT = 0.84;
export const WALL = 0.07;
/** Top of the heavy bottom. */
export const FLOOR = 0.34;
export const LEVEL = 2.72;
/** The eye: how high and how far. Uprights stay upright (a shifted lens). */
export const EYE = { y: 6.4, z: 18 } as const;
/** The counter's back edge. */
export const BACK = 1.7;

const RISE = (1 - FOOT) / HEIGHT;
export const outer = (y: number): number => FOOT + RISE * y;
export const inner = (y: number): number => outer(y) - WALL;

/** Where a point is seen, in units from the middle of the foot, y up. */
export function seen(x: number, y: number, z: number): [number, number] {
  const k = EYE.z / (EYE.z - z);
  return [x * k, EYE.y + (y - EYE.y) * k];
}

export const TABLETS = 14;

const f = (v: number) => (Number.isInteger(v) ? `${v}.` : String(v));

export const SHAPE_GLSL = `
const float H=${f(HEIGHT)},RO=${f(FOOT)},RK=${RISE.toFixed(6)},WALL=${f(WALL)},BED=${f(FLOOR)},YC=${f(EYE.y)},DC=${f(EYE.z)},BACK=${f(BACK)};
const vec3 EYE=vec3(0.,YC,DC);
float ro(float y){return RO+RK*y;}
float ri(float y){return RO-WALL+RK*y;}
vec2 seen(vec3 p){return EYE.xy+(p.xy-EYE.xy)*DC/(DC-p.z);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

/** Rounded discs: tablets and chips. `capped` gives the distance along the ray, the normal and where on the disc it met. */
export const DISC_GLSL = `
float capped(vec3 o,vec3 d,vec3 c,vec3 a,float r,float h,out vec3 n){
  vec3 oc=o-c;float ad=dot(a,d),ao=dot(a,oc);
  float k2=1.-ad*ad,k1=dot(oc,d)-ao*ad,k0=dot(oc,oc)-ao*ao-r*r,q=k1*k1-k2*k0;
  n=a;
  if(q<0.)return -1.;
  q=sqrt(q);
  float t=(-k1-q)/k2,y=ao+t*ad;
  if(abs(y)<h){n=(oc+t*d-a*y)/r;float e=smoothstep(h*.35,h,abs(y));n=normalize(mix(n,a*sign(y),e*.55));return t;}
  t=((y<0.?-h:h)-ao)/ad;
  if(abs(k1+k2*t)<q){vec3 p=oc+t*d;vec3 g=p-a*dot(p,a);float e=smoothstep(r*.86,r,length(g));n=normalize(mix(a*sign(y),g/r,e*.55));return t;}
  return -1.;
}`;
