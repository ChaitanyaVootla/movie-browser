/**
 * The lit-object shader kit: write only the object, get a real light.
 *
 *   const frag = litFragment(`
 *     uniform float uOpen;
 *     float map(vec3 p) { return sdRoundBox(p, vec3(1.0, 0.4, 0.6), 0.2); }          // the shape (distance)
 *     Mat material(vec3 p, vec3 n) {                                                  // its surface
 *       float grime = smoothstep(0.35, 0.8, fbm(p * 5.0));
 *       return Mat(mix(vec3(0.85, 0.45, 0.5), vec3(0.3, 0.2, 0.2), grime * 0.6), 0.45, 0.0, vec3(0.0));
 *     }`);
 *
 * Space: the object lives around the origin, y up, about [-1.2, 1.2]; the camera looks down -z
 * from uCam (default 5) with a narrow lens. `p` in map/material is already turned by uRot.
 * Start every loop of your own from ZERO (`for (int i = ZERO; ...)`) and call map() in as few places as you can: it keeps the compile short on Windows.
 * Mat = (albedo LINEAR, roughness 0.05..1, metal 0..1, emission).
 * Output is premultiplied alpha with an antialiased edge and a soft contact shadow on y = uGround.
 */
export const GLSL_COMMON = `
#ifndef ZERO
#define ZERO 0
#endif
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 hash4(vec4 x,vec4 y,float z){vec4 d=x*(z+31.32)+y*(y+31.32)+z*(x+31.32);return fract((x+y+2.*d)*(z+d));}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 x=fract((i.x+vec4(0,1,0,1))*.1031),y=fract((i.y+vec4(0,0,1,1))*.1031);vec2 z=fract((i.z+vec2(0,1))*.1031);
 vec4 h=mix(hash4(x,y,z.x),hash4(x,y,z.y),f.z);vec2 q=mix(h.xz,h.yw,f.x);return mix(q.x,q.y,f.y);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=ZERO;i<5;i++){s+=a*vnoise(p);p=p*2.03+17.1;a*=.5;}return s;}
float ridged(vec3 p){float a=.5,s=0.;for(int i=ZERO;i<4;i++){s+=a*(1.-abs(2.*vnoise(p)-1.));p=p*2.1+9.7;a*=.5;}return s;}
float cells(vec3 p){vec3 i=floor(p),f=fract(p);float d=9.;for(int x=ZERO-1;x<=1;x++)for(int y=ZERO-1;y<=1;y++)for(int z=ZERO-1;z<=1;z++){vec3 g=vec3(x,y,z);
 vec3 o=vec3(hash31(i+g),hash31(i+g+7.3),hash31(i+g+13.7));d=min(d,length(g+o-f));}return d;}
float scratches(vec2 p){float s=0.;for(int i=ZERO;i<3;i++){float a=float(i)*1.9+.4;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;float r=floor(q.y*26.);float h=hash21(vec2(r,float(i)));
 float l=smoothstep(.12,0.,abs(fract(q.y*26.)-.5))*step(.72,h)*smoothstep(.0,.2,sin(q.x*(2.+h*3.)+h*40.));s=max(s,l);}return s;}
mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sdSphere(vec3 p,float r){return length(p)-r;}
float sdBox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float sdRoundBox(vec3 p,vec3 b,float r){return sdBox(p,b-r)-r;}
float sdCapsule(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}
float sdCone2(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
float sdCyl(vec3 p,float r,float h){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
float sdTorus(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;}
float sdEllipsoid(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
`;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform mat3 uRot; uniform float uCam; uniform float uZoom; uniform vec2 uShift;
uniform vec3 uKeyDir; uniform vec3 uKey; uniform vec3 uFill; uniform vec3 uRim; uniform float uGround; uniform float uShadow; uniform float uExposure; uniform float uFine;
out vec4 outColor;
// D3D (Windows) inlines map() at every call and unrolls every loop whose bounds it can work out: a 27 s compile.
// ZERO is 0, but the compiler cannot know. Start your own loops in map() / material() from it too.
#define ZERO min(int(uTime),0)
struct Mat { vec3 albedo; float rough; float metal; vec3 emit; };
`;

const LIGHT = `
// A dim room with one soft window (key side) and a cooler card behind: what metal and wet things reflect.
vec3 room(vec3 d,float rough){float w=mix(.04,.5,rough);float win=smoothstep(.72-w,.86+w*.4,dot(d,uKeyDir));
 float card=smoothstep(.55-w,.95,dot(d,normalize(vec3(-uKeyDir.x,.25,-.55))));float floorL=smoothstep(.1,-.9,d.y);
 return uKey*win*1.5+uRim*card*.9+uFill*(.35+.35*d.y)+uFill*.25*floorL;}
vec3 lit(vec3 p,vec3 rd,vec3 n,float ao,float sh){vec3 q=uRot*p;Mat m=material(q,normalize(uRot*n));vec3 v=-rd,l=uKeyDir,h=normalize(l+v);
 float nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),nh=max(dot(n,h),0.),a=max(m.rough*m.rough,.004),a2=a*a;
 float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)),k=a*.5+.001,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);vec3 f0=mix(vec3(.04),m.albedo,m.metal);
 vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);vec3 dif=m.albedo*(1.-m.metal);
 vec3 c=(dif/3.1416+min(D,60.)*G*F)*uKey*3.1*nl*sh;c+=dif*uFill*(.55+.45*n.y)*ao;
 vec3 Fr=f0+(max(vec3(1.-m.rough),f0)-f0)*pow(1.-nv,5.);c+=room(reflect(rd,n),m.rough)*Fr*mix(ao,1.,.25);
 c+=uRim*pow(1.-nv,3.)*(.35+.65*max(dot(n,normalize(vec3(-l.x,.4,-.7))),0.))*ao*mix(1.,.4,m.rough)*.6;return c+m.emit;}
`;

/**
 * Everything that has to call `map`, in ONE loop, because Windows compiles a copy of `map` for every place that calls it
 * (five places were 2 s for a rich object, one is 1 s; the picture is the same to the bit). k < 0 walks the ray, 0..3 feel
 * the surface it met, 4..7 how closed in that is, 8..25 its shadow, 26..29 the shadow on the ground. 30 calls `map` once
 * more where the last feeler stood, so that `material` finds the globals `map` left there (not needed with `keep`).
 */
const walk = (ground: boolean, keep: string, keepLast: string): string => {
  const again = !keep && !keepLast, done = again ? "{k=30;continue;}" : "break;";
  return `vec4 pixel(vec2 px){
 vec2 uv=(px-.5*uRes)/min(uRes.x,uRes.y)*2./uZoom-uShift;vec3 ro=vec3(0,0,uCam),rd=normalize(vec3(uv,-uCam));
 float t=max(uCam-3.2,.1),near=9.,pxw=2./(min(uRes.x,uRes.y)*uZoom),o=0.,s=1.,r=1.,w=.04,a=0.;
 vec3 p=vec3(0),n=p,g=p;bool hit=false;int k=-1;
 for(int i=ZERO;i<141;i++){
  int c=k==30?3:k;vec3 e=2.*vec3(float(((c+3)>>1)&1),float((c>>1)&1),float(c&1))-1.;float up=.05*float(k-3);
  float h=map(uRot*(k<0?ro+rd*t:c<4?p+e*.0012:k<8?p+n*up:k<26?p+n*.01+uKeyDir*w:p+vec3(0,.09*float(k-25),0)));
  if(k<0){
   near=min(near,h);
   if(h<.0007){hit=true;p=ro+rd*t;k=0;${keep}continue;}
   t+=h*.88;
   if(t<=uCam+3.4&&i<109)continue;
   ${ground ? "if(uShadow<=0.||rd.y>=-.0005)break;p=ro+rd*((uGround-ro.y)/rd.y);if(abs(p.x)>=2.6||abs(p.z)>=2.6)break;k=26;continue;" : "break;"}
  }
  if(k==30)break;
  if(k<4){g+=e*h;if(k==3){n=normalize(g);${keepLast}}}
  else if(k<8){o+=(up-h)*s;s*=.7;if(k==7&&dot(n,uKeyDir)<=0.){r=0.;${done}}}
  else if(k<26){r=min(r,9.*h/w);w+=clamp(h,.03,.25);if(k==25||r<.02||w>3.)${done}}
  else{a+=smoothstep(.135*float(k-25),0.,h);if(k==29)break;}
  k++;
 }
 if(hit){vec3 c=lit(p,rd,n,clamp(1.-2.2*o,0.,1.),clamp(r,0.,1.))*uExposure;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}
 return vec4(vec3(0),max(uShadow*a*.25,(1.-smoothstep(0.,pxw*1.1,near))*.35));
}
`;
};

/** The same three questions about a surface for a prop that walks its ray itself. */
const feel = (keepLast: string): string => `float fAo,fSh;
vec3 feel(vec3 p){vec3 g=vec3(0),n=g;float o=0.,s=1.,r=1.,w=.04;
 for(int k=ZERO;k<26;k++){
  vec3 e=2.*vec3(float(((k+3)>>1)&1),float((k>>1)&1),float(k&1))-1.;float up=.05*float(k-3);
  float h=map(uRot*(k<4?p+e*.0012:k<8?p+n*up:p+n*.01+uKeyDir*w));
  if(k<4){g+=e*h;if(k==3){n=normalize(g);${keepLast}}}
  else if(k<8){o+=(up-h)*s;s*=.7;if(k==7&&dot(n,uKeyDir)<=0.){r=0.;break;}}
  else{r=min(r,9.*h/w);w+=clamp(h,.03,.25);if(r<.02||w>3.)break;}
 }
 fAo=clamp(1.-2.2*o,0.,1.);fSh=clamp(r,0.,1.);return n;}
vec3 lit(vec3 p,vec3 rd){vec3 n=feel(p);return lit(p,rd,n,fAo,fSh);}
`;

const MAIN = `void main(){vec4 c=vec4(0);int n=uFine>.5?AA:1;for(int y=0;y<n;y++)for(int x=0;x<n;x++){vec4 s=pixel(gl_FragCoord.xy+(vec2(x,y)+.5)/float(n)-.5);c+=vec4(s.rgb*s.a,s.a);}outColor=c/float(n*n);}
`;

export interface LitOptions {
  /** It throws a soft shadow on `uGround` (needs `uShadow` > 0). false = nothing under it. */
  ground?: boolean;
  /** GLSL run where the ray meets the surface, right after that call of `map`: store there what `material` needs of it. */
  keep?: string;
  /** The same after the last call for the normal. */
  keepLast?: string;
}

/** A full fragment shader around your `map` and `material` (and your own uniforms). `aa` = samples per side (2 = smooth edges). */
export function litFragment(object: string, aa: 1 | 2 = 2, { ground = true, keep = "", keepLast = "" }: LitOptions = {}): string {
  return `${HEAD}#define AA ${aa}\n${GLSL_COMMON}\n${object}\n${LIGHT}${walk(ground, keep, keepLast)}${MAIN}`;
}

/** The light alone, `vec3 lit(vec3 p, vec3 rd)`, for a prop that brings its own `main` and walks its ray itself. */
export function litSurface(object: string, keepLast = ""): string {
  return `${HEAD}#define AA 2\n${GLSL_COMMON}\n${object}\n${LIGHT}${feel(keepLast)}`;
}
