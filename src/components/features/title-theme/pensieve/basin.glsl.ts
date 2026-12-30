import { litSurface } from "../kit";
import { POOL, VIEW } from "./space";

/** Our own frame: a wide canvas whose middle is not the origin. No ground: it hangs in the air. */
const OUT = `
vec4 basin(vec2 px){
  vec2 uv=(px-.5*uRes)/uRes.y*${VIEW.h.toFixed(3)}+vec2(0.,${VIEW.y.toFixed(3)}); vec3 ro=vec3(0,0,uCam),rd=normalize(vec3(uv,-uCam));
  float t=uCam-1.5,d=0.,near=9.,pxw=${VIEW.h.toFixed(3)}/uRes.y; bool hit=false;
  for(int i=ZERO;i<90;i++){ d=map(uRot*(ro+rd*t)); near=min(near,d); if(d<.0008){hit=true;break;} t+=d*.8; if(t>uCam+1.7)break; }
  if(!hit) return vec4(vec3(0),(1.-smoothstep(0.,pxw,near))*.35);
  vec3 c=lit(ro+rd*t,rd)*uExposure; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}
void main(){ vec4 c=vec4(0); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec4 s=basin(gl_FragCoord.xy+(vec2(x,y)-.5)*.5); c+=vec4(s.rgb*s.a,s.a); } outColor=c*.25; }`;

/** A shallow basin cut from one dark stone: a flat lip with worn signs, a carved belly, chips, one old crack. What it holds lights it from inside. */
export const BASIN_FRAGMENT =
  litSurface(`
uniform float uGlow;
/** The old crack: how near, along a line that wanders from the lip down the belly. */
float split(vec3 p,float a){ float w=abs(a-1.02-.16*(vnoise(vec3(p.y*5.,length(p.xz)*6.,2.))-.5)-.05*(vnoise(vec3(p.y*21.,length(p.xz)*25.,7.))-.5))*length(p.xz); return smoothstep(.013,.0,w)*step(.55,length(p.xz)+.7*step(p.y,-.06)); }
/** Our own signs, cut into the lip: a stem and two strokes, different in every cell. */
float signs(float r,float a){
  float n=24.,k=floor(a/6.2832*n),x=(fract(a/6.2832*n)-.5)*.252,y=r-1.006; vec2 q=vec2(x,y); float h=hash21(vec2(k,3.)),g=hash21(vec2(k,8.)),d=9.;
  if(h>.12) d=length(vec2(q.x+.018,max(abs(q.y)-.062,0.)));
  vec2 A=vec2(-.018,.058-.05*g),B=vec2(.044*(g>.5?1.:-1.),.010+.045*h),C=vec2(-.018,-.02-.03*h),D=vec2(.042,.055*(h-.6)); vec2 u=q-A,v=B-A; d=min(d,length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.)));
  u=q-C; v=D-C; d=min(d,length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))); if(fract(h*7.)>.7) d=min(d,abs(length(q-vec2(.004,.012))-.022));
  return smoothstep(.0155,.003,d)*step(abs(y),.080);
}
float map(vec3 p){
  float r=length(p.xz),a=atan(p.z,p.x),y=p.y+.010*sin(a*2.+.6);                          // hand-cut: the lip is not quite level
  float lobes=abs(sin(a*9.)),low=smoothstep(-.04,-.14,y)*smoothstep(-.70,-.44,y);
  float bowl=sdEllipsoid(vec3(r,y-.06,0.),vec3(1.035+.034*lobes*low,.740,1.)),hollow=sdEllipsoid(vec3(r,y-.12,0.),vec3(.905,.460,1.));
  float d=smax(max(bowl,y+.01),-hollow,.03);
  float chip=smoothstep(.73,.78,vnoise(vec3(p.xz*4.3,y*3.+4.)))*.040+smoothstep(.66,.70,vnoise(vec3(p.xz*13.,y*9.)))*.012;
  d=smin(d,length(max(abs(vec2(r-1.022,y+.030))-vec2(.128-chip,.026),0.))-.014,.035);           // the lip
  d=smin(d,length(vec2(r-1.128+chip,y+.018))-.026,.02);                                          // its raised edge
  d=smin(d,length(vec2((r-.845)*.8,y+.400))-.030,.03);                                             // a band round the belly
  d=smin(d,length(max(abs(vec2(r-.20,y+.700))-vec2(.12,.030),0.))-.02,.05);                       // the stub it was cut from
  if(d<.03){ d+=.007*split(p,a)+.006*(vnoise(p*13.)-.5)+.0024*(vnoise(p*47.)-.5)+.0045*smoothstep(.74,.86,vnoise(p*23.)); if(y>-.03) d+=.012*signs(r,a)*(.35+.65*smoothstep(.28,.50,vnoise(vec3(p.xz*2.3,8.)))); } return d;
}
Mat material(vec3 p,vec3 n){
  float r=length(p.xz),a=atan(p.z,p.x),y=p.y,big=fbm(p*2.7),fine=fbm(p*19.),lip=smoothstep(.45,.85,n.y)*smoothstep(.88,.91,r),in_=smoothstep(.93,.88,r)*step(-.55,y)*step(dot(n.xz,p.xz),.0);
  vec3 c=mix(vec3(.052,.060,.058),vec3(.112,.122,.115),smoothstep(.25,.75,big)*.6+fine*.5);
  c=mix(c,vec3(.190,.195,.178),smoothstep(.70,.78,vnoise(p*52.))*.5); c*=1.-.45*smoothstep(.74,.86,vnoise(p*23.));                                 // pale grains in the stone
  float streak=smoothstep(.45,.75,fbm(vec3(a*7.,y*1.6,3.)))*smoothstep(.02,-.25,y)*(1.-in_); c=mix(c,vec3(.030,.040,.032),streak*.75);     // where it ran over, long ago
  float moss=smoothstep(.56,.72,fbm(p*5.+9.))*smoothstep(-.5,.2,n.y+.3*fine)*(1.-in_); c=mix(c,vec3(.044,.056,.034),moss*.55);
  float edge=smoothstep(1.095,1.135,r)*smoothstep(.2,.8,n.y+.4); c=mix(c,vec3(.180,.190,.178),edge*(.25+.45*fine));                                                             // handled smooth and pale
  float s=signs(r,a)*lip*(.55+.45*smoothstep(.3,.6,big)),cut=split(p,a); c*=1.-.80*max(s,cut);
  float wet=in_*smoothstep(.02,-.07,y),rough=mix(.78,.42,max(edge*.8,wet)); vec3 e=vec3(0.);
  vec3 mem=vec3(.62,.80,.78)*uGlow; vec3 L=vec3(0.,${POOL.y.toFixed(2)},0.)-p; float dl=length(L); L/=dl;
  float from=max(dot(n,L),0.)*in_/(.25+dl*dl*1.3); e+=c*mem*from*2.3;
  e+=mem*in_*.22*smoothstep(.035,.0,abs(y-(${(POOL.y + 0.02).toFixed(2)})-.018*(vnoise(vec3(a*6.,1.,1.))-.5)))*(.4+.8*vnoise(vec3(a*15.,y*30.,2.)));       // the silver line it leaves on the wall
  e+=mem*s*.055*(.3+.7*vnoise(vec3(a*3.,2.,uGlow)));                                                    // a breath of it in the signs
  e+=c*mem*lip*.16*smoothstep(1.13,.90,r);
  e+=c*vec3(.30,.40,.36)*max(0.,dot(n,normalize(vec3(-.55,-.55,.62))))*(.55+.45*big)*(1.-in_)*step(r,1.2)*.9;                    // what the wet cave floor sends back up at its belly
  return Mat(c,rough,0.,e);
}`) + OUT;
