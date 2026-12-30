/** What every pass shares: where things are, the daylight of the still, the light that falls out of the door, how it ends on screen. */
export const MAX_GUSTS = 3;
export const COMMON = `#version 300 es
precision highp float;
uniform float uZero,uDpr,uTime;
uniform vec2 uRes,uDawn,uFoot,uSun;uniform vec3 uDoor;uniform vec4 uPic;uniform vec3 uCam;
/** The door's light: right and left limit of the fan (radians, left is +), its strength, the haze it shows in. */
uniform vec4 uFan;
/** Brightness of the gap, of the fire's flicker. */
uniform vec2 uGlow;
uniform sampler2D sNoise;
#define ZERO min(int(uZero),0)
const vec3 FIRE=vec3(1.,.47,.15);
vec2 toDoor(vec2 p){return vec2(p.x-uDoor.x,uDoor.y-p.y)/uDoor.z;}
vec4 onScreen(vec2 p){return vec4(p*uDpr/uRes*vec2(2.,-2.)+vec2(-1.,1.),0,1);}
/** How much of the light from the doorway reaches a point before it (x right, y up, z towards us). */
float fan(vec3 P,float soft){vec2 d=P.xz-vec2(-.12,-.30);float a=atan(-d.x,d.y);
 float s=smoothstep(uFan.x-soft,uFan.x+soft,a)*smoothstep(uFan.y+.10,uFan.y-.10,a);float l=length(d);
 return s*uFan.z*smoothstep(1.02+l*.19,.50+l*.10,abs(P.y+.05))*2.5/(1.+l*l*.27);}
/** The gap round the shut door is not the same all round: warped planks, the hinge, a lamp somewhere low. */
float crackAt(vec2 q){float a=atan(q.y,q.x);float w=textureLod(sNoise,vec2(a*.62+.1,.37),0.).r;return clamp(.30+1.25*smoothstep(.30,.72,w)*(.62-.40*q.x/max(length(q),.01)-.25*q.y/max(length(q),.01)),.10,1.35);}
/** Open sky before the hill, the sun behind it on the right, green light from the grass below. */
vec3 day(vec3 n){return vec3(.36,.42,.37)*(.62+.38*n.y)+vec3(.98,.95,.76)*max(dot(n,normalize(vec3(.42,.62,.66))),0.)+vec3(.05,.10,.02)*max(-n.y,0.);}
/** Light on the hill: out of the page's dark on the left, down into it at the foot. */
float shown(vec2 p){return (.10+.90*smoothstep(uDawn.x,uDawn.y,p.x))*smoothstep(uFoot.y,uFoot.x,p.y);}
vec3 finish(vec3 c){float m=max(max(c.r,c.g),max(c.b,1e-4)),t=m<.68?m:.68+.32*(1.-exp((.68-m)/.32));c=mix(c*t/m,vec3(t),.10*smoothstep(1.,3.,m));return sqrt(max(c,0.));}
`;
/** The wizard stands before all of it. */
export const MASK = `uniform sampler2D sMask;
float man(vec2 p){vec2 uv=(p-uPic.xy)/uPic.zw;return uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.?textureLod(sMask,uv,0.).r:0.;}
`;
