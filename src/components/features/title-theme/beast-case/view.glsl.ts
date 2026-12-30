/** The one lens every program of the stage looks through, the still's daylight, the case's gold, and the film's curve. */
import { NOISE } from "./gl";

/** One block, sent with one call. Its order is `pack` in stage-gl.ts. */
export const VIEW = `#version 300 es
precision highp float;precision highp int;
uniform int uZero;
#define ZERO min(uZero,0)
uniform highp vec4 uC[8];
#define uWin uC[0]
#define uCam uC[1].xyz
#define uSeen uC[1].w
#define uFoot uC[2].xyz
#define uTiltA uC[2].w
#define uTilt uC[3].xy
#define uPx uC[3].z
#define uUnit uC[3].w
#define uGoldAt uC[4].xyz
#define uGold uC[4].w
#define uStorm uC[5].x
#define uFlash uC[5].y
#define uTime uC[5].z
#define uDayK uC[5].w
#define uInk uC[6]
// How far the case stands open: what is in it is then lit from below.
#define uWell uC[6].x
vec3 seen(vec3 p){float y=p.y-uFoot.y,z=p.z-uFoot.z;return vec3(p.x,uFoot.y+y*uTilt.x-z*uTilt.y-uFoot.z*uTilt.y,z*uTilt.x+y*uTilt.y+uFoot.z);}
vec4 place(vec3 p,out vec2 layer){vec3 q=seen(p);float k=uCam.z/(uCam.z-q.z);layer=vec2(uCam.x+(q.x-uCam.x)*k,-(uCam.y+(q.y-uCam.y)*k));
 return vec4((layer.x-uWin.x)/uWin.z*2.-1.,1.-(layer.y-uWin.y)/uWin.w*2.,-q.z/1400.,1.);}
vec3 eyeWay(vec3 p){return normalize(vec3((uCam.x-p.x)/uCam.z,uTilt.y,uTilt.x));}
`;

/** Grey New York light: a strip of white sky over the far end of the street, the open street behind us, wet stone below. */
export const DAY = `
const vec3 SKYWAY=vec3(.30,.70,-.648);
vec3 skyC(){return vec3(1.0,.965,.91)*uDayK*(1.-uStorm*.72)+vec3(.75,.85,1.)*uFlash*2.4;}
vec3 fillC(){return vec3(.50,.465,.43)*uDayK*(1.-uStorm*.66)+vec3(.55,.65,.85)*uFlash*.5;}
// What a shiny thing sees round it: sky strip, house fronts, the road.
vec3 around(vec3 r,float rough){float up=smoothstep(-.25-rough*.4,.75,r.y);float strip=smoothstep(.55-rough*.5,1.,dot(r,SKYWAY));
 vec3 c=mix(vec3(.05,.045,.04)*uDayK,fillC()*.75,smoothstep(-.35,.25,r.y));return c+skyC()*(up*.55+strip*.8);}
vec3 dayOn(vec3 n){float w=clamp(dot(n,SKYWAY)*.6+.4,0.,1.);return skyC()*(w*w*1.05)+fillC()*(clamp(n.z*.75+.4,0.,1.)*.85)+vec3(.09,.08,.07)*uDayK*clamp(.5-n.y*.5,0.,1.);}
const vec3 GOLD=vec3(1.,.60,.20);
/** The light in the case, at a point: strength and way. */
vec3 goldOn(vec3 p,vec3 n,float reach,float wrap){vec3 d=uGoldAt-p;float l2=dot(d,d),r=reach*uUnit;float k=(dot(n,d)/sqrt(l2+1.)+wrap)/(1.+wrap);return GOLD*uGold*max(k,0.)/(1.+l2/(r*r));}
`;
/** Film-like curve and the screen's gamma; then a breath of the street's haze, so that nothing is blacker than the still. */
export const TONE = `vec3 tone(vec3 c){c*=1.25;c=c*(1.+c*.12)/(1.+c);c=pow(c,vec3(1./2.2));return mix(c,vec3(.36,.335,.31)*(1.-uStorm*.5),.045*uDayK);}`;
/** Bumps from a height on the surface (in px of the same space as P), no tangents needed. */
export const BUMP = `vec3 bump(vec3 P,vec3 N,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g+N*1e-6);}`;
export { NOISE };
