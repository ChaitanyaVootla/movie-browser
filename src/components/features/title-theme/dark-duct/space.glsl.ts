/**
 * The room both halves share. The still is seen from the origin, down +z, x to the right, y up; its corridor
 * runs to one vanishing point and its left wall is the plane x = -1. Our ducts stand in the same room, so the
 * same torch, the same mist and the same shadows cross from one to the other.
 */
export const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec4 uView; // vanishing point (css px), focal length (css px), device px per css px
uniform vec4 uHero; // css width, css height, seconds, 0
#define ZERO min(int(uHero.w),0)
vec3 rayOf(vec2 p){return vec3((p.x-uView.x)/uView.z,(uView.y-p.y)/uView.z,1.);}
vec2 seen(vec3 P){return vec2(uView.x+uView.z*P.x/P.z,uView.y-uView.z*P.y/P.z);}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=ZERO;i<5;i++){s+=a*vn(p);p=mat2(1.62,1.18,-1.18,1.62)*p+17.3;a*=.5;}return s;}
`;

/** The still's corridor as eight flat sides: how deep it is where one looks, and which way that side faces. */
export const HALL = `
float side(vec3 d,vec3 n,float far,inout float z,inout vec3 face){float k=dot(d,n);if(k>1e-4&&far/k<z){z=far/k;face=-n;}return z;}
float hall(vec3 d,out vec3 face){float z=7.;face=vec3(0,0,-1);
 side(d,vec3(-1,0,0),1.,z,face);side(d,vec3(1,0,0),.17,z,face);side(d,vec3(0,1,0),.62,z,face);side(d,vec3(0,-1,0),1.45,z,face);
 side(d,vec3(-.7071,.7071,0),.85,z,face);side(d,vec3(-.7071,-.7071,0),1.27,z,face);return z;}
`;

/** The visitor's torch: a tight disc with a hot middle, a faint spill, and the fall of light with distance. */
export const TORCH = `
uniform vec3 uFrom; uniform vec3 uAim; uniform vec4 uBeam; // strength, 1 - cos of the half angle, haze, how cold it all is
const vec3 WARM=vec3(1.,.925,.80);
const vec3 COLD=vec3(.36,.56,.74);
const vec3 AMBER=vec3(1.,.56,.16);
float cone(float a){float w=uBeam.y;float e=(a/w-.93)/.13;return smoothstep(w*1.32,w*.84,a)*(.34+.74*exp(-a/(w*.27))+.10*exp(-e*e))+.045*exp(-a/(w*4.5));}
float torch(vec3 P){vec3 v=P-uFrom;float r=length(v);return uBeam.x*cone(max(0.,1.-dot(v,uAim)/r))/(r*r+.1);}
`;
