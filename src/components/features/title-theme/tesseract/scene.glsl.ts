/**
 * What the shaders share: the page's coordinates, the finished picture behind the glass and the noise. `p` is always in css px of the layer, y down; `v` in the block's room, y up, half an edge = 1.
 */
export const SHARED = `
precision highp float;
layout(std140) uniform Scene {
  vec4 uView;      // left, top, width, height
  vec4 uPhoto;     // the whole still on the page
  vec4 uShown;     // what of it is seen
  vec4 uBlock;     // middle x, y (page), px per half edge, reach
  vec4 uPage;      // height of the page's lower fade, 1 = phone, 0, pixel ratio
  mat3 uTurn;      // block to room
  vec4 uTime;      // the time inside (it can stand still), glow
};
#define uDpr uPage.w
#define uClock uTime.x
#define uGlow uTime.y
`;
export const SHARED_FLOATS = 36;
export const COMMON = `${SHARED}
precision highp sampler3D;
uniform sampler2D uScene;
uniform sampler3D uNoise;
#define ZERO min(int(uClock),0)
const vec3 ICE = vec3(.62,.86,1.);
const vec3 COLD = vec3(.045,.27,1.);

float sat(float x){ return clamp(x,0.,1.); }
float soft(float a, float b, float x){ return smoothstep(a,b,x); }
vec4 n3(vec3 p){ return textureLod(uNoise,p,0.); }
// The same noise without the creases of its grid, for lines.
vec4 n3s(vec3 p){ p=p*32.+.5; vec3 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return textureLod(uNoise,(i+f-.5)/32.,0.); }

vec3 lin(vec3 c){ return c*c; }
// The picture as it stands on the page, space and title and all (display values): what the glass sees behind it.
vec3 page(vec2 p, float lod){ return textureLod(uScene,vec2((p.x-uView.x)/uView.z,1.-(p.y-uView.y)/uView.w),lod).rgb; }
// What stands round it: the haze of the picture (upper right), a little of the armour's red under it, the dark of space.
vec3 around(vec3 d, float blur){
  vec2 at = uBlock.xy+vec2(d.x,-d.y)*uBlock.w*2.6;
  vec3 c = mix(vec3(.003,.009,.02), lin(page(at,3.+blur*2.))*1.6, soft(.25,-.35,d.z));
  float w = blur*.35;
  c += vec3(.62,.86,.98)*1.15*soft(.80-w,.93+w*.3,dot(d,normalize(vec3(.62,.62,.48))));
  c += vec3(.40,.62,.78)*.35*soft(.55,.95,dot(d,normalize(vec3(-.75,.45,.5))));
  c += vec3(1.1,.30,.16)*.34*soft(.66-w,.95,dot(d,normalize(vec3(.42,-.78,.42))));
  return c;
}
`;
export const HEAD = `#version 300 es
${COMMON}
out vec4 o;
vec2 here(){ return uView.xy+vec2(gl_FragCoord.x/uDpr, uView.w-gl_FragCoord.y/uDpr); }
`;
/** All of the canvas. */
export const FULL_VERT = `#version 300 es
void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(k*2.-1.,0.,1.); }`;
/** A rectangle of the page (`uRect`: left, top, width, height). */
export const QUAD_VERT = `#version 300 es
${SHARED}
uniform vec4 uRect;
void main(){ vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 p=(uRect.xy+k*uRect.zw-uView.xy)/uView.zw*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); }`;
