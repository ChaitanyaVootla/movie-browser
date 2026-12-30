/** The open figure: 24 square panes of glass, back to front; near its middle they are full of light, at their corners of frost. */
import { EYE } from "./four";
import { COMMON, SHARED } from "./scene.glsl";

export const PANE_VERT = `#version 300 es
${SHARED}
layout(location=0) in vec3 aAt; layout(location=1) in vec2 aUv; layout(location=2) in vec3 aP; layout(location=3) in vec3 aN;
out vec2 vUv; out vec3 vP; out vec3 vN; flat out float vId;
void main(){
  vUv=aUv; vP=aP; vN=aN; vId=float(gl_VertexID/4);
  vec2 at=(uBlock.xy-uView.xy)*aAt.z+vec2(aAt.x,-aAt.y)*uBlock.z;
  vec2 p=at/uView.zw*2.-aAt.z;
  gl_Position=vec4(p.x,-p.y,0.,aAt.z);
}`;
export const PANE_FRAG = `#version 300 es
${COMMON}
in vec2 vUv; in vec3 vP; in vec3 vN; flat in float vId;
uniform float uShare;
out vec4 o;
vec2 here(){ return uView.xy+vec2(gl_FragCoord.x/uDpr, uView.w-gl_FragCoord.y/uDpr); }
void main(){
  vec2 fw=max(fwidth(vUv),1e-5), e=min(vUv,1.-vUv);
  float cover=sat(e.x/fw.x)*sat(e.y/fw.y);
  vec3 px=dFdx(vP), py=dFdy(vP); vec2 ux=dFdx(vUv), uy=dFdy(vUv);
  float det=ux.x*uy.y-ux.y*uy.x; det=abs(det)<1e-9?1e-9:det;
  vec3 T=normalize((px*uy.y-py*ux.y)/det+1e-6), B=normalize((py*ux.x-px*uy.x)/det+1e-6);
  vec3 V=normalize(vec3(0.,0.,${EYE.toFixed(1)})-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float big=length(vP);
  vec3 sd=vec3(vUv*.35+vec2(vId*.137,vId*.071),vId*.19);
  vec4 n=n3s(sd);
  // The bevel: cut as true as the block's.
  float wd=.042;
  float bx=soft(wd,wd*.25,e.x), by=soft(wd,wd*.25,e.y), bev=max(bx,by);
  vec3 N2=normalize(N+T*bx*sign(vUv.x-.5)*.8+B*by*sign(vUv.y-.5)*.8+(n.xyz-.5)*.06);
  float nv=sat(dot(N2,V)), F=.045+.955*pow(1.-nv,5.);
  vec3 c=around(reflect(-V,N2),.06)*vec3(.35,.8,1.)*F*1.1;
  // Some lengths of an edge are lit, others stay dark.
  float lively=soft(.36,.68,n3s(vP*.33+vId*.09).x);
  // Through the bevel the page stands displaced.
  vec3 far=lin(page(here()+N2.xy*vec2(1.,-1.)*uBlock.z*1.3,0.))*1.8;
  float near=1./(.22+dot(vP,vP)*1.5);
  float core=exp(-pow((min(e.x,e.y)-wd*.45)/(wd*.30),2.));       // the light that runs along the middle of the cut
  c+=bev*(far*vec3(.12,.30,.48)+vec3(.02,.30,1.)*(.25+.75*lively)*near*.8*uGlow)+core*vec3(.45,.92,1.)*(.12+1.5*lively)*near*.75*uGlow;
  // Light in the glass: thin threads that run on from pane to pane.
  float line=exp(-pow((n.x-.5)/.011,2.))*soft(.44,.6,n.y)+.7*exp(-pow((n.z-.5)/.008,2.))*soft(.46,.62,n.w);
  vec4 h=n3(vP*.21+vec3(uClock*.012,0.,.4)), k=n3(vP*.47+h.xyz*.2);
  float cloud=soft(.45,.75,h.w*.6+k.w*.4);
  c+=mix(vec3(.02,.34,1.),vec3(.50,.92,1.),sat(near*.30))*near*uGlow*(line*.60+cloud*.06)+vec3(.0,.035,.22)*uGlow*(.25+near*.4);
  float a=sat(.19+bev*(.46-.2*lively)+F*.4)*cover*uShare;
  c=1.-exp(-c*1.35);
  o=vec4(sqrt(c)*cover*uShare,a);
  o.rgb*=mix(sat(a*1.25+.22),1.,sat(max(line,bev)));
}`;
