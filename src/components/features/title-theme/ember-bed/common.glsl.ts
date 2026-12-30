/** What the shaders of the fire share. Positions are css px of the layer, y down. */
export const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uView;   // css width, height, pixel ratio, scale of the fire
uniform vec4 uFire;   // the fire's middle (x, y), 1 beside the title, 1 on a phone
uniform float uTime;
uniform sampler2D uNoise;  // broad, broad (another), fine, grain
`;

/** A quad over uRect (left, top, width, height). */
export const RECT_VERT = `${HEAD}
uniform vec4 uRect;
out vec2 vAt;
void main(){
  vAt=uRect.xy+vec2(gl_VertexID&1,gl_VertexID>>1)*uRect.zw;
  gl_Position=vec4(vAt.x/uView.x*2.-1.,1.-vAt.y/uView.y*2.,0.,1.);
}`;

/** One triangle over the whole target. */
export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** A smooth reading between the cells of a picture (a cubic spline in four reads): straight blending shows as facets in the light. */
export const SMOOTH_GLSL = `
vec4 smoothly(sampler2D t,vec2 size,vec2 u){
  vec2 p=u*size-.5,f=fract(p),i=p-f;
  vec2 g=1.-f,w0=g*g*g/6.,w1=2./3.-.5*f*f*(2.-f),w2=2./3.-.5*g*g*(2.-g),w3=f*f*f/6.;
  vec2 a=w0+w1,b=w2+w3,x=(i-.5+w1/a)/size,y=(i+1.5+w3/b)/size;
  return (texture(t,x)*a.x+texture(t,vec2(y.x,x.y))*b.x)*a.y+(texture(t,vec2(x.x,y.y))*a.x+texture(t,y)*b.x)*b.y;
}`;

/** The hollow the fire lies in: 0 in its middle, 1 on its rim (it wavers), and the lip of snow in front of the coals. */
export const HOLLOW_GLSL = `
float hollow(vec2 q){
  vec2 d=(q-uFire.xy)/uView.w/vec2(88.,26.);
  float n=texture(uNoise,vec2(atan(d.y,d.x)*.08,.31)).r-.5+(texture(uNoise,q/uView.w/520.).r-.5)*.5;
  return length(d)*(1.+.40*n);
}
float lip(vec2 q){return smoothstep(.60,.80,hollow(q))*smoothstep(4.,11.,(q.y-uFire.y)/uView.w);}
vec3 glow(float t){return 1.-exp(-t*t*vec3(4.4,.72,.10));}`;
