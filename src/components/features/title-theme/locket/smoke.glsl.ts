import { GLSL_COMMON } from "../kit";
import { SMOKE } from "./space";

/**
 * What lives in it. Black smoke that boils out of the open edge and is dragged back. uOut = how far it has got,
 * uPull = how hard it is being pulled in: the whole cloud shrinks into the crack and draws out into strands.
 * Lit only by the beam in the still, from the right.
 */
export const SMOKE_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uFlow; uniform float uOut; uniform float uPull; out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
float cloud(vec2 p){
  float R=.04+1.42*uOut,r=length(p); vec2 c=rot2(uPull*1.3*exp(-r*1.1))*p-vec2(.24,.24)*R,u=c/R; float k=.62+.62*R;                              // the pattern shrinks with it: it is dragged back whole
  vec2 q=u*k*1.25; vec2 w=vec2(vnoise(vec3(q*1.6,uFlow*.55))-.5,vnoise(vec3(q*1.6+9.,uFlow*.55))-.5); w+=.45*vec2(vnoise(vec3(q*4.1+w*2.,uFlow*.8+3.))-.5,vnoise(vec3(q*4.1+w*2.+5.,uFlow*.8+6.))-.5);
  vec2 dir=p/max(r,.001),go=dir*uFlow*.55; float n=fbm(vec3(q*2.1+w*1.5-go,uFlow*.35)),m=1.-abs(2.*vnoise(vec3(q*5.2+w*2.2-go*1.6,uFlow*.6))-1.);
  float s=vnoise(vec3(dir*4.6+w,r*.9+uFlow*2.2)); n=mix(n+.12*(m-.5),.42*n+.62*s,uPull*.72);
  float env=1.-length(u*vec2(.92,u.y<0.?1.32:1.)+w*.62); return smoothstep(.10,.66,env*1.15+(n-.47)*2.2)*(.22+.78*smoothstep(-.95,.30,p.x+1.5*w.x+.25*abs(p.y)))*smoothstep(${(SMOKE.size / 2).toFixed(2)},${(SMOKE.size / 2 - 0.6).toFixed(2)},r);
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y*${SMOKE.size.toFixed(2)}; float d=cloud(p); if(d<.004){ outColor=vec4(0.); return; }
  float d1=cloud(p+vec2(.085,.040)),d2=cloud(p+vec2(.24,.10)),lit=clamp((d-d1)*1.1+(d-d2)*.55,0.,1.); vec3 c=vec3(.0035,.0060,.0075)+vec3(.040,.074,.086)*lit+vec3(.012,.022,.025)*(1.-d);
  c+=vec3(.008,.040,.026)*exp(-dot(p*p,vec2(150.,7.)))*uOut; float a=pow(d,.8)*.95; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); outColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*a,a);
}`;
