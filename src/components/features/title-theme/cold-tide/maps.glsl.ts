/**
 * What is worked out before the picture is drawn, each in a small program of its own (one shader with all of it needed 5 s to
 * compile): the water's height and the stones' height as maps, one screen column by distance; the tile the smoke is made of; the smoke.
 * We stand on the stones, eyes one unit above the water: `z` away from us, `X` across; on the screen a point lies at uCam.y + uCam.z * (1 - height) / z.
 */
import { FRAG } from "../ring-mail/gl";

/** Nearest and farthest distance in the maps. */
export const NEAR = 0.62;
export const FAR = 34;
/** The bytes and half floats of the maps hold height * .4 + .3. */
export const SEA_HEAD = `${FRAG}
uniform vec4 uCam;       // middle, horizon, px a unit is high at distance 1, foot of the letters
uniform vec2 uWide;      // of the maps on the hero: left, width (css px)
uniform vec4 uEnd;       // the still begins: from x on, slope, y, how soft
uniform float uSea, uSeed;
const float NEAR=${NEAR.toFixed(3)},RANGE=${Math.log2(FAR / NEAR).toFixed(4)};
float vOf(float z){return log2(max(z/NEAR,1.))/RANGE;}
float zAt(float v){return NEAR*exp2(v*RANGE);}
vec4 rl(vec2 u,float lod){vec4 t=textureLod(uRelief,u,lod);return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
/** The shore lies farther out on the left: the texts stand on stones. */
float shoreK(float px){return 1.+.20*(1.-smoothstep(uWide.y*.12,uWide.y*.60,px))*(1.-uPhone);}
/** The gravel under stones and water; zs = z / shoreK. */
float gravel(float zs){return mix(.20,-.36,smoothstep(1.1,5.9,zs));}
`;

export const HEIGHT_FRAG = `${SEA_HEAD}
uniform vec4 uWave[3];   // distance, height, how broken, seed
uniform vec3 uEdge;      // how far the water reaches now, the last line it left, wet
uniform vec3 uFoam;
uniform vec4 uGrid; uniform vec2 uGridN, uMap;
uniform sampler2D uPool;
uniform float uCalm;
float crestAt(vec4 W,float X){return W.x*(1.+.17*(noise(vec2(X*.40+uSeed,uSeed+W.w))-.5)+.045*(noise(vec2(X*1.6,W.w))-.5))-.085*X;}
void main(){
  vec2 uv=gl_FragCoord.xy/uMap;
  float px=uWide.x+uv.x*uWide.y,z=zAt(uv.y),X=(px-uCam.x)/uCam.z*z,lod=log2(z)+.2,zs=z/shoreK(px);
  vec2 g=vec2(X,z);
  float h=0.,best=0.,B=0.,Q=9.,A=.001,trail=0.,end=1.-smoothstep(uEnd.x-150.,uEnd.x+90.,px);
  vec4 t=rl(g*vec2(.21,.27)+vec2(uSea*.012,uSea*.05),lod-2.),r=rl(g*vec2(.62,.8)+vec2(-uSea*.03,uSea*.10),lod-.6);
  for(int i=ZERO;i<3;i++){
    vec4 W=uWave[i];
    float n=noise(vec2(X*.42+W.w*7.,W.w*3.)),n2=noise(vec2(X*1.25-W.w*4.,W.w)),a=W.y*(.70+.42*n+.10*n2)*end+1e-4,d=z-crestAt(W,X),
      b=clamp(W.z*1.5+(n2-.62)*1.5*(1.-abs(W.z*2.-1.)),0.,1.),lf=.30*a+.15+.2*b*a,q=d<0.?-d/lf:d/(1.15*a+.45),
      y=a*(d<0.?mix(exp(-1.75*q)*(1.-.12*q*exp(-q)),max(0.,1.-.42*q*q),b*.8):exp(-q*q));
    if(y>best){best=y;B=b;Q=d<0.?-q:q;A=a;}
    h=max(h,y)+.25*min(h,y); trail=max(trail,step(0.,d)*exp(-d/(2.4+W.z))*W.z*smoothstep(.0,.25,W.y));
  }
  float s=clamp(best/A,0.,1.)*step(.02,A),white=B*smoothstep(.15,.8,s)*smoothstep(.05,.3,A);
  h+=(t.x*.085+r.x*.022)*uCalm*(1.-.5*white)+white*B*A*(.17*r.x+.10*t.x)*smoothstep(1.4,-.2,Q);
  // The hand's own waves (surf.ts): height and foam, lying on the ground.
  vec2 u=vec2((X-uGrid.x)/uGrid.y+.5,(z-uGrid.z)/uGrid.w+.5),on=step(vec2(0.),u)*step(u,uGridN),mk=textureLod(uPool,u/uGridN,0.).rg*on.x*on.y;
  h+=mk.x;
  // On the shore it is a thin sheet that runs in between the stones.
  float lobe=.34*(noise(vec2(X*1.05+uSeed,uSeed))-.5)+.13*(noise(vec2(X*3.1,uSeed+7.))-.5)-mk.x*.5,
    in1=zs-uEdge.x*(1.+lobe),front=exp(-max(in1,0.)*3.2),sheet=gravel(zs)+clamp(in1*.55,-.6,.05)+.05*uFoam.x*front*step(0.,in1)+.02*r.x;
  float near=smoothstep(4.9,3.9,zs); h=mix(h,max(min(h,sheet+.35),sheet),near);
  float over=smoothstep(.62,-.15,Q)*smoothstep(-.02,.6,s),fall=B*(1.15*over+.65*s)-.62+.55*smoothstep(.74,1.0,s)*smoothstep(.2,.6,A);
  fall=mix(-1.,fall,smoothstep(.10,.42,A)*smoothstep(1.45,.95,Q));
  float glass=s*s*smoothstep(.10,.55,A)*(1.-.6*B);
  float cover=near*uFoam.x*(.75*front+.30)*step(-.02,in1)+trail*.62+mk.y*1.05+smoothstep(.02,.16,abs(mk.x))*.22+.30*s*smoothstep(.2,.7,A)+uFoam.y*exp(-max(0.,z-uCam.z/(uCam.w-uCam.y))*.45)*.30;
  outColor=vec4(h*.4+.3,fall*.4+.5,glass,cover*.5);
}`;

export const STONES_FRAG = `${SEA_HEAD}
uniform vec2 uMap;
/** One layer of blunt broken stones, \`size\` units apart: height, and a number of its own. */
vec2 stones(vec2 g,float size,float seed,float often){
  vec2 q=g/size,c0=floor(q),best=vec2(-1.,0.);
  for(int j=ZERO;j<9;j++){
    vec2 c=c0+vec2(float(j%3),float(j/3))-1.; float a=hash(c+seed),b=hash(c+seed+17.3),e=hash(c+seed+31.7),w=6.28*e;
    vec2 d=q-c-.22-.56*vec2(a,b); d=vec2(cos(w)*d.x-sin(w)*d.y,sin(w)*d.x+cos(w)*d.y); d.y*=1.+.6*a; d+=.05*vec2(noise(q*3.+e*9.),noise(q*3.-e*7.))-.025;
    vec2 k=abs(d); float r=mix(length(d),max(k.x*.87+k.y*.5,k.y),.6)/(.50+.22*b);
    float y=min(sqrt(max(0.,1.-r*r*r))*(.44+.22*e),.34+.20*a+dot(d,vec2(b-.5,e-.5))*.9)-step(1.,r)*2.-step(often,hash(c-seed))*2.;
    if(y>best.x) best=vec2(y,a);
  }
  return vec2(best.x*size,best.y);
}
void main(){
  vec2 uv=gl_FragCoord.xy/uMap; float px=uWide.x+uv.x*uWide.y,z=zAt(uv.y); vec2 g=vec2((px-uCam.x)/uCam.z*z,z);
  float zs=z/shoreK(px),h=gravel(zs)-.05,id=.5;
  for(int i=ZERO;i<4;i++){
    float f=float(i),size=i==0?.86:i==1?.44:i==2?.24:.125; vec2 s=stones(g+f*3.7,size,f*13.+uSeed,i==0?.50:i==1?.75:1.);
    float y=gravel(zs)+s.x*(i==0?.80:1.)-.04*size; if(y>h){h=y;id=s.y;}
  }
  vec4 a=rl(g*.55,1.),b=rl(g*1.9,.5),c=rl(g*5.3,0.);
  // None of them stands before the letters.
  h=min(h,1.03-z*(uCam.w-uCam.y)/uCam.z*1.05);
  outColor=vec4((h+.030*a.x+.016*b.x+.006*c.x)*.4+.3,id,0.,1.);
}`;

/** Round bumps with sharp creases between them, in three sizes, on a tile that repeats. Green is the same tile moved: the next slice of a cloud. */
export const PUFF_FRAG = `${FRAG}
float bump(vec2 p,float n){
  vec2 q=p*n,c0=floor(q); float m=9.;
  for(int j=ZERO;j<9;j++){vec2 c=c0+vec2(float(j%3),float(j/3))-1.,w=mod(c,n); vec2 d=q-c-vec2(hash(w+n),hash(w+n+41.)); m=min(m,dot(d,d));}
  return 1.-min(m,1.);
}
void main(){
  vec2 p=gl_FragCoord.xy/256.,o=vec2(0.);
  for(int k=ZERO;k<6;k++){float s=float(k/2),v=bump(p+(k%2==1?vec2(.37,.71):vec2(0.)),4.*exp2(s))*(s<.5?.56:s<1.5?.29:.15); if(k%2==1) o.y+=v; else o.x+=v;}
  outColor=vec4(o,0.,1.);
}`;

/** A pillar of oil smoke, marched through at a low resolution: the billows grow with the height as they roll up, and the wind takes them. */
export const SMOKE_FRAG = `${FRAG}
uniform vec4 uCam;
uniform vec4 uSmokeAt;    // its rectangle on the hero (css px)
uniform vec2 uSmokeN;     // its size in texels
uniform vec3 uPlume;      // foot x, lean, size
uniform vec4 uStir[3];
uniform float uRise,uGlow;
uniform sampler2D uPuff;
float puff(vec3 q){float s=floor(q.z),f=q.z-s; vec2 t=textureLod(uPuff,q.xy*.25+s*vec2(.37,.71),0.).rg; return mix(t.x,t.y,f*f*(3.-2.*f));}
/** How deep inside the smoke, below 0 outside it. */
float deep(vec3 q,float loose){return (1.-length(q.xz))*.95+(puff(q*vec3(.62,.60,.8)+vec3(0.,0.,uRise*.10))+.46*puff(q*vec3(1.5,1.45,1.8)+vec3(9.,9.,uRise*.17))+.20*puff(q*vec3(3.9,3.7,4.1)+5.)-1.20)*(1.55+.5*loose);}
void main(){
  vec2 at=gl_FragCoord.xy/uSmokeN; vec2 p=uSmokeAt.xy+vec2(at.x,1.-at.y)*uSmokeAt.zw; float u=uCam.z/450.;
  for(int i=ZERO;i<3;i++){vec4 w=uStir[i]; vec2 d=(p-w.xy)/(95.*u); p-=w.zw*exp(-dot(d,d))*80.;}
  // Along the pillar and across it, so that the billows stay round however far it leans.
  float t0=max(uCam.y+10.*u-p.y,0.)/(100.*u*uPlume.z),X=(p.x-uPlume.x)/(100.*u*uPlume.z),t=t0,k=0.,dx=0.;
  for(int i=ZERO;i<3;i++){k=uPlume.y*1.55*pow(max(t,.001),.55);dx=X+uPlume.y*pow(max(t,.001),1.55)+k*(t0-t);t=max(t0-k*dx/(1.+k*k),0.);}
  float R=.12+.33*t+.10*t*t,lean=sqrt(1.+k*k); vec4 wind=textureLod(uRelief,vec2(.13,t*.09-uRise*.02),3.)*2.-1.;
  float x=(dx/lean+wind.r*.22*t)/R,up=0.,jit=hash(gl_FragCoord.xy);
  for(int i=ZERO;i<14;i++){float q=t*(float(i)+.5)/14.,kq=uPlume.y*1.55*pow(q+.001,.55);up+=sqrt(1.+kq*kq)/(.12+.33*q+.10*q*q);}
  up=up*t/14.-uRise; vec3 c=vec3(0.); float a=0.;
  for(int i=ZERO;i<26;i++){
    vec3 q=vec3(x,-up,1.55-3.1*(float(i)+jit)/26.); float d=deep(q,t);
    if(d>0.&&a<.985){
      float s=max(deep(q+vec3(.17,-.20,.12),t),0.),far=max(deep(q+vec3(.60,-.50,.22),t),0.),k=smoothstep(0.,.55+.25*t,d)*.62*(1.-a);
      c+=k*(vec3(.0016,.0028,.0036)+vec3(.050,.080,.094)*exp(-s*3.6-far*1.3)); a+=k;
    }
  }
  // Lit from below by what burns there; the air before it takes its foot.
  c+=a*uGlow*vec3(.50,.11,.05)*exp(-t*5.5)*.55;
  float air=clamp(.05+.55*exp(-t*3.),0.,1.); c=mix(c,a*vec3(.060,.098,.116),air);
  a*=smoothstep(.0,.16,t);c*=smoothstep(.0,.16,t);
  outColor=vec4(sqrt(clamp(c,0.,1.)),a);
}`;
