import { GLSL_COMMON } from "../kit";

/** Part of the still the cloud hangs over, shares of the picture: across its one light, from the top edge. */
export const CLOUD = { u: 0.17, w: 0.72, h: 0.66, light: 0.55 };

/** Ink let into water, seen as a cloud: it pours from the top edge, folds, and darkens the still's light. Thin edges let that light through. */
export const CLOUD_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uFlow; uniform float uDeep; out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y; vec2 p=vec2((uv.x-.5)*asp,1.-uv.y); float t=uFlow*.05;
  // It sinks: every fold is a mushroom head pulled down, slower at the sides.
  vec2 w=vec2(vnoise(vec3(p*1.7+vec2(0.,-t*1.6),t))-.5,vnoise(vec3(p*1.7+vec2(5.,-t*1.6),t+3.))-.5); vec2 q=p+w*.62; vec2 w2=vec2(vnoise(vec3(q*4.2+vec2(0.,-t*2.4),t*1.3+7.))-.5,vnoise(vec3(q*4.2+vec2(9.,-t*2.4),t*1.3))-.5); q+=w2*.26;
  float f=fbm(vec3(q*vec2(2.0,1.5)+vec2(0.,-t*2.),t*.8)),fold=1.-abs(2.*vnoise(vec3(q*vec2(4.4,3.2)+f*2.+vec2(0.,-t*3.),t+2.))-1.);
  float reach=1.05*p.y+.42*abs(p.x+.1)*abs(p.x+.1),d=smoothstep(.20+reach*.42,.62+reach*.42,f+.10*fold+.07*uDeep); d*=smoothstep(.5*asp,.30*asp,abs(p.x))*smoothstep(1.,.70,p.y);
  float thin=d*(1.-d)*4.; vec2 l=(uv-vec2(${((CLOUD.light - CLOUD.u) / CLOUD.w).toFixed(3)},.96))*vec2(asp,1.); float near=exp(-dot(l,l)*7.);
  vec3 c=vec3(.006,.012,.010)+vec3(.30,.33,.25)*thin*near*(.25+.75*pow(fold,3.))+vec3(.030,.044,.038)*thin; float a=d*(.62+.16*uDeep)*(.72+.28*fold);
  outColor=vec4(pow(c,vec3(1./1.5))*a,a);
}`;
