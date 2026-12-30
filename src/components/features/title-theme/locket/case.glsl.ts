import { litSurface } from "../kit";
import { HANG, HINGE_X, snake, VIEW } from "./space";

const STONES = snake();
const N = STONES.length;
const f = (n: number) => n.toFixed(4);

/** Our own frame: the canvas is not square and its middle is not the origin. */
const OUT = `
vec4 view(vec2 px){
  vec2 uv=(px-.5*uRes)/uRes.y*${f(VIEW.h)}+vec2(0.,${f(VIEW.y)}); vec3 ro=vec3(0,0,uCam),rd=normalize(vec3(uv,-uCam)); float t=uCam-1.3,d=0.,near=9.,pxw=${f(VIEW.h)}/uRes.y; bool hit=false;
  for(int i=ZERO;i<100;i++){ d=map(uRot*(ro+rd*t)); near=min(near,d); if(d<.0007){hit=true;break;} t+=d*.85; if(t>uCam+1.2)break; }
  if(!hit) return vec4(vec3(0),(1.-smoothstep(0.,pxw,near))*.3);
  vec3 c=lit(ro+rd*t,rd)*uExposure; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}
void main(){ vec4 c=vec4(0); int n=uFine>.5?2:1; for(int y=0;y<n;y++)for(int x=0;x<n;x++){ vec4 s=view(gl_FragCoord.xy+(vec2(x,y)+.5)/float(n)-.5); c+=vec4(s.rgb*s.a,s.a); } outColor=c/float(n*n); }`;

/** Tarnished gold, eight-sided, heavy: a hinged lid over a case, a snake of green stones on its face, and the end of its chain. */
export const CASE_FRAGMENT =
  litSurface(`
uniform float uOpen; uniform float uBeat;
const vec3 ST[${N}]=vec3[${N}](${STONES.map((s) => `vec3(${f(s.x)},${f(s.y)},${f(s.r)})`).join(",")});
/** Eight-sided outline, a little taller than wide; e = distance along its side from that side's middle. */
float octa(vec2 p,float r,out float e){ p.y*=.90; vec3 k=vec3(-.92388,.38268,.41421); p=abs(p); p-=2.*min(dot(vec2(k.x,k.y),p),0.)*vec2(k.x,k.y); p-=2.*min(dot(vec2(-k.x,k.y),p),0.)*vec2(-k.x,k.y); e=p.x; p-=vec2(clamp(p.x,-k.z*r,k.z*r),r); return length(p)*sign(p.y); }
float slab(float o,float z,float h,float r){ vec2 w=vec2(o+r,abs(z)-h+r); return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }
/** Into the lid's own space: it turns on the hinge. */
vec3 onLid(vec3 p){ p.x-=(${f(HINGE_X)}); p.xz=rot2(uOpen)*p.xz; p.x+=(${f(HINGE_X)}); return p; }
float stones(vec2 p,out vec3 s){ float d=9.; s=ST[0]; for(int i=ZERO;i<${N};i++){ float l=length(p-ST[i].xy)-ST[i].z; if(l<d){d=l;s=ST[i];} } return d; }
/** Our own marks in the band round the face: a bar, a hook or a dot in every cell. */
float marks(vec2 p){ float r=length(p*vec2(1.,.93)),a=atan(p.y,p.x),n=30.,k=floor(a/6.2832*n),x=(fract(a/6.2832*n)-.5)*.098,y=r-.468,h=hash21(vec2(k,5.)),d=length(vec2(x+(h-.5)*.02,max(abs(y)-.022,0.)));
  if(h>.35) d=min(d,length(vec2(max(abs(x-.012)-.014,0.),y-.022+.044*step(.7,h)))); if(h<.25) d=length(vec2(x,y))-.008; return smoothstep(.0085,.002,d)*step(abs(y),.034); }
float lid(vec3 p){
  float e,o=octa(p.xy,.595,e),d=slab(o,p.z-.066,.062,.030); if(d>.09) return d-.03;
  d=smin(d,length(vec2(o+.052,p.z-.120))-.034,.020);                                                                          // the heavy outer moulding
  float bx=(fract(e/.0517+.5)-.5)*.0517; d=min(d,length(vec3(bx,o+.108,p.z-.128))-.0195);                                     // a row of beads inside it
  float r=length(p.xy*vec2(1.,.93)),z=p.z-.128; d=smin(d,length(vec2(r-.412,z-.012))-.020,.016);                              // the ring that holds the field
  if(p.z>.06){ vec3 s; float field=smoothstep(.405,.36,r),dome=.022*(1.-r*r*5.)*field; d=max(d,-(slab(r-.392,z-.034-dome,.034,.012)));                        // sunk field, gently domed
    float g=stones(p.xy,s),w=length(p.xy-s.xy)/s.z; d=smin(d,length(vec2(g+.002,z-.004-dome))-.0105,.008); d=min(d,length(vec3((p.xy-s.xy)/s.z,(z-.002-dome)/(s.z*.78)))*s.z*.78-s.z*.76);   // each stone and the collar it sits in
    d+=.006*marks(p.xy)*(1.-field)+.0028*(vnoise(p*13.)-.5)+.0032*smoothstep(.74,.86,vnoise(p*23.+4.))*(1.-field)+.0030*cos(atan(p.y,p.x)*44.)*field*smoothstep(.05,.16,r)*step(.004,g); }
  return d;
}
float shell(vec3 p){
  float e,o=octa(p.xy,.590,e),d=slab(o,p.z+.066,.062,.034); if(uOpen>.004) d=smax(d,-slab(o+.085,p.z+.004,.050,.02),.012);     // hollow, once you can see in
  vec3 h=vec3(p.x-(${f(HINGE_X)})+.022,abs(p.y)-.13,p.z); d=min(d,max(length(h.xz)-.034,abs(h.y)-.085)-.004);                                                  // hinge knuckles
  d=min(d,sdRoundBox(p-vec3(.612,.0,-.012),vec3(.022,.075,.040),.014)); return d;                                                                             // the catch
}
/** The chain: links alternately flat and on edge along a line from a to b. */
float chain(vec3 p,vec3 a,vec3 b,float turn){
  vec3 u=b-a; float L=length(u); u/=L; float s=dot(p-a,u),step_=.074,k=clamp(floor(s/step_+.5),0.,floor(L/step_+.2)); vec3 q=p-a-u*k*step_; float y=dot(q,u); vec3 side=normalize(cross(u,vec3(0,0,1))),up=cross(side,u); vec2 c=vec2(dot(q,side),dot(q,up)); c=rot2(turn+1.35*mod(k,2.))*c;
  float ly=max(abs(y)-.020,0.); return length(vec2(length(vec2(c.x,ly))-.0275,c.y))-.0112;
}
float map(vec3 p){
  float d=min(shell(p),lid(onLid(p)));
  if(p.y>.55){ d=min(d,sdCapsule(p,vec3(-.055,.665,-.01),vec3(.055,.665,-.01),.036)); vec3 q=p-vec3(0.,.755,-.01); d=min(d,length(vec2(length(q.yz)-.060,q.x))-.0165);                    // the loop on top
    vec3 j=p-vec3(0.,.800,-.01); j.xz=rot2(1.3)*j.xz; d=min(d,length(vec2(length(j.yz)-.046,j.x))-.0135);
    d=min(d,min(chain(p,vec3(-.018,.845,.014),vec3(-.115,${f(HANG + 0.045)},.055),.3),chain(p,vec3(.016,.842,-.02),vec3(-.030,${f(HANG + 0.02)},-.06),1.)));  }
  return d;
}
Mat material(vec3 p,vec3 n){
  vec3 q=onLid(p); float big=fbm(p*3.1),fine=fbm(p*21.),r=length(q.xy*vec2(1.,.93)),e,o=octa(q.xy,.595,e),onlid=step(lid(q),shell(p)),front=onlid*step(.06,q.z)*step(p.y,.66);
  vec3 s; float g=stones(q.xy,s),field=smoothstep(.40,.385,r)*front;
  // Gold that has been handled for a thousand years: bright where fingers reach, brown-black where they do not.
  float hid=max(max(smoothstep(.030,.0,abs(o+.083)),smoothstep(.026,.0,abs(o+.136)))*front,max(marks(q.xy)*front*(1.-field),field*smoothstep(.0,.030,g)));
  hid=max(hid,smoothstep(.52,.74,big+.25*fine-.12)*.85); hid=max(hid,smoothstep(.03,.0,abs(p.z))*step(p.y,.62)*.9); float wear=smoothstep(.40,.72,fine)*(1.-hid);
  vec3 gold=mix(vec3(.46,.285,.095),vec3(.72,.50,.22),wear); vec3 c=mix(gold,vec3(.060,.042,.024),clamp(hid,0.,1.)*.93); float rough=mix(mix(.40,.26,wear),.68,hid),metal=mix(1.,.55,hid); vec3 em=vec3(0.);
  float verd=smoothstep(.60,.74,fbm(p*6.+3.))*hid; c=mix(c,vec3(.070,.120,.092),verd*.55); metal*=1.-.7*verd;
  c*=1.-.35*scratches(q.xy*1.7)*front; rough=clamp(rough+.12*scratches(q.xy*1.3+3.),.05,1.);
  if(field>.5&&g<.001){                                                                                                    // a stone: dark green glass lit through from behind the light
    vec2 w=(q.xy-s.xy)/s.z; float deep=dot(w,normalize(-uKeyDir.xy)); float rim=length(w),flaw=vnoise(vec3(q.xy*38.,s.x*40.)); c=vec3(.006,.030,.016); metal=0.; rough=.10+.12*smoothstep(.6,.8,flaw);
    em=vec3(.004,.078,.034)*(.06+1.1*pow(smoothstep(-.35,.85,deep),1.6)*smoothstep(1.02,.70,rim))*(.35+1.1*flaw)*(1.+3.4*uBeat+2.*uOpen); }
  float rime=smoothstep(.40,.80,n.y)*smoothstep(.40,.62,vnoise(p*19.)+.3*fine-.05)*step(.05,p.y); c=mix(c,vec3(.56,.64,.68),rime*.62); metal*=1.-rime*.8; rough=mix(rough,.9,rime);               // frost where it lies open to the sky
  float in_=step(.03,uOpen)*max((1.-onlid)*step(-.075,p.z)*step(p.y,.60)*smoothstep(-.02,-.05,o),onlid*step(q.z,.012)); c=mix(c,vec3(.010,.012,.011),in_*.94); metal*=1.-in_; rough=mix(rough,.34,in_); em+=vec3(.004,.040,.024)*in_*uOpen*smoothstep(-.5,.5,p.x)*(.4+fine);
  return Mat(c,rough,metal,em);
}`) + OUT;
