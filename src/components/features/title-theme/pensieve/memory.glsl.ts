import { GLSL_COMMON } from "../kit";
import { CAM, PITCH, POOL, VIEW } from "./space";

/**
 * What the basin holds: neither water nor smoke. The pattern is carried by a real flow: every pixel is followed back
 * along it, so strands fold and stretch like something poured. The ink is a drop followed back the same way.
 * uStir = where it is stirred (pool space) and how hard it turns; uPush = which way it is dragged.
 * uInk = seconds since the drop fell in (< 0: none) · uVeil = how much of the ink is left · uScene = how much of a scene it has found.
 */
export const MEMORY_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uFlow; uniform vec3 uStir; uniform vec2 uPush; uniform float uInk; uniform float uVeil; uniform float uScene; uniform float uGlow; uniform vec3 uRing;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float SP=${Math.sin(PITCH).toFixed(5)},CP=${Math.cos(PITCH).toFixed(5)};
float psi(vec2 q,float t){ return .27*vnoise(vec3(q*1.7+3.,t*.30))+.075*vnoise(vec3(q*3.9+9.,t*.45+4.)); }
/** How the memory moves at q: slow curls that die at the wall, one lazy turn round the middle, and whatever stirs it. */
vec2 flow(vec2 q,float t,float rough){
  float e=.03,a=psi(q,t),b=psi(q+vec2(e,0.),t),c=psi(q+vec2(0.,e),t); float wall=1.-smoothstep(.72,1.,length(q));
  vec2 v=vec2(c-a,a-b)/e*wall*rough+.13*vec2(-q.y,q.x)*wall; vec2 d=q-uStir.xy; float near=exp(-dot(d,d)*7.); return v+near*(uStir.z*vec2(-d.y,d.x)*5.+uPush);
}
/** Strands of silver at rest. */
vec2 strands(vec2 q){
  float s=.65*vnoise(vec3(q*2.1,1.7))+.35*vnoise(vec3(q*4.7,3.1)),r=1.-abs(2.*vnoise(vec3(q*2.6+s*.9,4.))-1.),f=1.-abs(2.*vnoise(vec3(q*5.6+s*1.2,8.))-1.); return vec2(smoothstep(.28,.78,s),pow(r,9.)*.8+pow(f,10.)*.4);
}
vec2 sheet(vec2 q,float ph){ float k=floor(ph),h=(ph-k)*2.3/6.; vec2 p=q; for(int i=ZERO;i<6;i++) p-=flow(p,uFlow,1.)*h; vec2 s=strands(p+k); float w=length(fwidth(p)); s.y*=smoothstep(.10,.03,w); return s; }
vec2 silver(vec2 q){
  float a=fract(uFlow*.17),b=fract(uFlow*.17+.5); return (1.-abs(2.*a-1.))*sheet(q,a)+(1.-abs(2.*b-1.))*sheet(q+vec2(.0),b+7.);
}
/** x = how much ink is here, y = its thin bright edge. */
vec2 ink(vec2 q){
  if(uInk<0.) return vec2(0.);
  float age=uInk,R=.10+1.06*(1.-exp(-age*.98)),h=min(age,2.6)*.8/11.; vec2 p=q-uRing.xy*.4; for(int i=ZERO;i<11;i++) p-=flow(p,uFlow-float(i)*h*.5,1.35)*h;
  vec2 u=p/max(length(p),.001); float finger=.30*(vnoise(vec3(u*2.6+20.,3.))-.5)+.22*(vnoise(vec3(u*6.+20.,age*.2))-.5);
  float s=length(p)/R+finger+.30*(vnoise(vec3(p*3.6,age*.12))-.5),body=smoothstep(1.06,.48,s),edge=smoothstep(1.16,.96,s)*smoothstep(.70,.94,s);
  float thin=.66+.34*smoothstep(.30,.62,vnoise(vec3(p*2.9+2.,age*.1))); return vec2(body*thin,edge)*uVeil;
}
float box2(vec2 p,vec2 b,float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
/** A room somebody once stood in: one tall window, a man in a long coat, a boy small before him. s = upright on the screen. Light only. */
float room(vec2 s){
  s+=.040*(vec2(vnoise(vec3(s*5.,uFlow*.5)),vnoise(vec3(s*5.+7.,uFlow*.5)))-.5);
  float k=clamp(floor(s.x/.215+.5),-1.,1.); vec2 w=s-vec2(k*.215,.055); float tall=k==0.?.115:.080,arch=w.y>tall?length((w-vec2(0.,tall))*vec2(1.,.62))-.070:abs(w.x)-.070; arch=max(arch,-w.y-.125);
  float lead=max(smoothstep(.010,.003,abs(w.x)),smoothstep(.009,.003,abs(fract(w.y/.062+.5)-.5)*.062)),pane=smoothstep(.014,-.010,arch); float l=pane*(1.-.55*lead)*(.45+.55*smoothstep(-.16,.12,w.y))*(k==0.?1.:.62);
  l+=.16*exp(-max(arch,0.)*13.)*(1.-pane); float fl=-.105-s.y; if(fl>0.){ float g=1.+fl*3.2,x=abs(s.x/g-.215*clamp(floor(s.x/g/.215+.5),-1.,1.)); l=.05+.42*smoothstep(.078,.050,x)*exp(-fl*7.); }
  vec2 m=(s-vec2(-.030,-.052))/.84; float man=box2(m,vec2(.044+.050*smoothstep(.10,-.17,m.y),.165),.03); man=smin(man,length((m-vec2(.006,.196))*vec2(1.22,1.))-.035,.034); man=smin(man,length((m-vec2(.0,.130))*vec2(.52,1.))-.030,.04);
  vec2 b=(s-vec2(.200,-.092))/.88; float boy=box2(b,vec2(.032+.018*smoothstep(.03,-.09,b.y),.100),.022); boy=smin(boy,length((b-vec2(-.006,.126))*vec2(1.12,1.))-.027,.030); boy=smin(boy,length((b-vec2(0.,.074))*vec2(.55,1.))-.021,.03);
  return l*smoothstep(-.010,.012,min(man,boy))*smoothstep(.50,.22,length(s*vec2(.9,1.3)));
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y*${VIEW.h.toFixed(3)}+vec2(0.,${VIEW.y.toFixed(3)}); vec4 o=vec4(0.);
  vec3 ro=vec3(0.,${CAM.toFixed(1)}*SP,${CAM.toFixed(1)}*CP),rd=normalize(vec3(uv.x,uv.y*CP-${CAM.toFixed(1)}*SP,-uv.y*SP-${CAM.toFixed(1)}*CP));       // the eye, in the basin's own space
  float px=${VIEW.h.toFixed(3)}/uRes.y; vec2 hole=(ro+rd*((.0-ro.y)/rd.y)).xz,hit=(ro+rd*((${POOL.y.toFixed(2)}-ro.y)/rd.y)).xz; vec2 q=hit/${POOL.r.toFixed(3)}; float rq=length(q);
  float seen=smoothstep(1.012,.985,rq+.012*(vnoise(vec3(q*7.,2.))-.5))*smoothstep(${POOL.hole.toFixed(3)}+px*1.5,${POOL.hole.toFixed(3)}-px*1.5,length(hole));
  if(seen>.001){
    // Rings from where the drop fell: they bend what lies under them and catch the light.
    vec2 rv=q-uRing.xy+.0003; float dr=length(rv),rt=uRing.z,wave=0.; if(rt>=0.&&rt<3.){ float x=dr-rt*.62; wave=sin(x*46.)*exp(-x*x*70.)*exp(-rt*1.7)+.6*sin(dr*60.-rt*30.)*exp(-dr*7.)*exp(-rt*4.); }
    vec2 qq=q+rv/max(dr,.02)*wave*.030; vec2 s=silver(qq),k=ink(qq);
    float deep=smoothstep(1.,.25,rq),heart=exp(-rq*rq*2.4);
    vec3 c=mix(vec3(.010,.026,.026),vec3(.115,.190,.185),s.x*(.45+.55*heart))+vec3(.62,.80,.78)*s.y*(.18+.62*heart)*(.35+.9*s.x)+vec3(.30,.46,.44)*heart*.22; c*=uGlow;
    vec3 dark=vec3(.0035,.0070,.0062)+vec3(.030,.048,.044)*s.y*.35*(1.-k.x*.6); c=mix(c,dark,clamp(k.x*1.06,0.,1.)); c+=vec3(.42,.60,.56)*k.y*(.16+.5*s.y)*uGlow;
    if(uScene>.002){ vec2 up=vec2(q.x,-q.y*SP)*1.0; float l=room(up*.60+vec2(0.,.01))*uScene*smoothstep(-.10,.55,k.x)*(.45+.55*smoothstep(.25,.65,vnoise(vec3(q*3.+vec2(0.,uFlow*.2),6.)))); c*=1.-.6*uScene*smoothstep(.95,.5,rq); c+=vec3(.56,.74,.66)*l*.70; }
    c+=vec3(.75,.88,.80)*max(0.,wave)*.42*(.4+.6*deep); 
    float sky=smoothstep(.30,.0,length((q-vec2(.42,-.46))*vec2(1.,2.1))+.25*(vnoise(vec3(q*vec2(6.,16.),uFlow*.6))-.5)); c+=vec3(.60,.62,.44)*sky*.16;                          // the light of the cave, lying on it
    c*=.55+.45*smoothstep(1.,.88,rq); c+=vec3(.50,.68,.65)*smoothstep(.955,.99,rq)*.16*uGlow*(.3+.9*vnoise(vec3(q*5.,uFlow*.3)));
    c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.)*seen;
  }
  // Breath rising off it: thin, slow, silver, and dark while the ink is in.
  float base=${(POOL.y * Math.cos(PITCH)).toFixed(3)},h=uv.y-base+.22,wide=.62-.16*h; if(h>0.&&h<1.3&&abs(uv.x)<wide+.25){
    vec2 v=vec2(uv.x*2.3+.35*sin(h*3.2-uFlow*.5),h*1.35-uFlow*.20); float w=vnoise(vec3(v*1.6,uFlow*.12)),f=fbm(vec3(v*vec2(2.1,1.05)+w*1.5,uFlow*.10)),thread=pow(1.-abs(2.*vnoise(vec3(v*vec2(3.4,1.2)+f*2.4,uFlow*.1))-1.),5.);
    float d=(smoothstep(.42,.78,f)*.55+thread*.50*smoothstep(.34,.6,f))*smoothstep(0.,.26,h)*smoothstep(1.25,.25,h)*smoothstep(wide+.2,wide*.35,abs(uv.x));
    float inky=uInk>=0.?uVeil*smoothstep(.2,1.6,uInk):0.; vec3 col=mix(vec3(.62,.76,.74)*(.45+.55*uGlow),vec3(.020,.032,.028),inky*.9); d*=mix(.62,.50,inky); o=vec4(col*d,d)+o*(1.-d);
  }
  outColor=o;
}`;
