/** The passes of the fluid (fluid.ts). One output each, no loops: they link in a moment everywhere. */
const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uFlow,uHeat,uExtra;uniform vec2 uPx,uSize;out vec4 o;
`;

/** Cheap value noise and the swirl of it. */
export const NOISE = `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

export const FLOW_FRAG = `${HEAD}${NOISE}
uniform float uDt,uTime,uRise,uCurl,uCurlPx,uCatch;uniform vec2 uWind;
void main(){
 vec2 uv=gl_FragCoord.xy*uPx;
 vec2 v=texture(uFlow,uv).xy;
 v=texture(uFlow,uv-uDt*v/uSize).xy*exp(-1.1*uDt);
 vec4 s=texture(uHeat,uv);
 float hot=min(s.r,1.4);
 v.y-=uRise*uDt*(hot+.12*min(s.g,1.));
 // The storm takes whatever is in the air, in uneven handfuls.
 float puff=vnoise(uv*uSize/vec2(210.,90.)+vec2(uTime*1.6,uTime*.4))+.6*vnoise(uv*uSize/vec2(84.,44.)+vec2(uTime*3.1,0.))-.8;
 v+=(uWind*(1.+.75*puff)-v)*uCatch*(1.-.45*min(hot,1.));
 vec2 q=uv*uSize/uCurlPx+vec2(0,uTime*1.7);
 float e=.35;
 vec2 c=vec2(vnoise(q+vec2(0,e))-vnoise(q-vec2(0,e)),vnoise(q-vec2(e,0))-vnoise(q+vec2(e,0)));
 vec2 r=q*2.3+vec2(9.1,uTime*2.9);
 c+=.6*vec2(vnoise(r+vec2(0,e))-vnoise(r-vec2(0,e)),vnoise(r-vec2(e,0))-vnoise(r+vec2(e,0)));
 v+=uCurl*uDt*c*(hot+.35*min(s.g,1.));
 vec2 edge=smoothstep(vec2(0),uPx*3.,uv)*smoothstep(vec2(0),uPx*3.,1.-uv);
 o=vec4(v*edge.x*edge.y,0,1);
}`;

export const DIVERGE_FRAG = `${HEAD}
void main(){
 vec2 uv=gl_FragCoord.xy*uPx;
 float d=texture(uFlow,uv+vec2(uPx.x,0)).x-texture(uFlow,uv-vec2(uPx.x,0)).x+texture(uFlow,uv+vec2(0,uPx.y)).y-texture(uFlow,uv-vec2(0,uPx.y)).y;
 // Burning gas swells.
 o=vec4(.5*d-10.*min(texture(uHeat,uv).r,1.),0,0,1);
}`;

export const PRESSURE_FRAG = `${HEAD}
void main(){
 vec2 uv=gl_FragCoord.xy*uPx;
 float s=texture(uFlow,uv+vec2(uPx.x,0)).x+texture(uFlow,uv-vec2(uPx.x,0)).x+texture(uFlow,uv+vec2(0,uPx.y)).x+texture(uFlow,uv-vec2(0,uPx.y)).x;
 o=vec4((s-texture(uExtra,uv).x)*.25,0,0,1);
}`;

export const PROJECT_FRAG = `${HEAD}
void main(){
 vec2 uv=gl_FragCoord.xy*uPx;
 vec2 g=vec2(texture(uExtra,uv+vec2(uPx.x,0)).x-texture(uExtra,uv-vec2(uPx.x,0)).x,texture(uExtra,uv+vec2(0,uPx.y)).x-texture(uExtra,uv-vec2(0,uPx.y)).x);
 o=vec4(texture(uFlow,uv).xy-.5*g,0,1);
}`;

export const ADVECT_FRAG = `${HEAD}
uniform vec2 uFine;uniform float uDt,uCool,uThin;
void main(){
 vec2 uv=gl_FragCoord.xy*uFine;
 vec2 v=texture(uFlow,uv).xy;
 // Half a step back and then the whole one: flames bend instead of smearing.
 vec2 m=texture(uFlow,uv-.5*uDt*v/uSize).xy;
 vec4 s=texture(uHeat,uv-uDt*m/uSize);
 // Hot gas loses its heat slowly, the last of it all at once: that is what tears a lick off.
 float burnt=min(s.r,uDt*uCool*(.55+.9*s.r*s.r));
 float r=s.r-burnt;
 float g=(s.g+burnt*.26)*exp(-uThin*uDt);
 o=vec4(r,g<.004?0.:g,0,1);
}`;
