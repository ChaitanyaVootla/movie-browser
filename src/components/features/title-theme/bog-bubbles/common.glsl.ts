/** What the bog's shaders share: the one camera, the light of the still (a warm lamp from behind and above, dim green round it), how light becomes a colour on the page, and where the text wants it quiet. */
import { MOST_ROWS } from "./layout";

export const MOST_LETTERS = 6;

/** Fills a rectangle given in units. */
export const BOX_VERTEX = `#version 300 es
uniform vec4 uBox; uniform vec4 uView; uniform vec2 uSize;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 q=uBox.xy+c*uBox.zw;vec2 p=(q-uView.xy)*uView.z/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;

export const COMMON = `#version 300 es
precision highp float;
uniform vec4 uCam,uView,uGrid,uPhoto;
uniform vec4 uRows[${MOST_ROWS}];
uniform vec4 uArea;
uniform vec2 uEnd;
uniform float uSoft;
uniform float uTime;
uniform sampler2D uSheet,uShift,uNoise,uWeed,uShore,uStill;
out vec4 outColor;
const vec3 LAMP=vec3(-.34,.67,-.66);
const vec3 KEY=vec3(-.52,.70,.49);
const vec3 WARM=vec3(1.,.69,.30);
const vec3 MUD=vec3(.0255,.0232,.0085);
vec2 here(){return vec2(gl_FragCoord.x,uView.w-gl_FragCoord.y)/uView.z+uView.xy;}
float quiet(vec2 q){float k=1.;for(int i=0;i<${MOST_ROWS};i++){vec2 c=abs(q-uRows[i].xy)-uRows[i].zw;k*=smoothstep(-6.,uSoft,length(max(c,0.)));}return k;}
/** The page goes dark towards the end of the hero. */
float ending(vec2 q){return 1.-smoothstep(uEnd.x-uEnd.y,uEnd.x,q.y);}
vec3 toEye(vec2 q){return normalize(vec3(uCam.x-q.x,q.y-uCam.y,uCam.w));}
vec3 still(vec2 uv,float lod){vec3 c=textureLod(uStill,uv,lod).rgb;return c*c;}
/** What wet mud mirrors: the still itself, blurred, a warm lamp in the trees, and the mud again below. */
vec3 around(vec3 r,float rough){
 float up=max(r.y,0.);
 vec3 c=still(vec2(.5+r.x*.55/(.5+abs(r.z)),.80-up*.72),mix(2.2,5.5,rough))*vec3(1.35,1.12,.62);
 c+=vec3(.006,.009,.004)+vec3(.022,.030,.013)*smoothstep(.2,.95,up);
 float d=dot(r,LAMP);
 c+=WARM*(exp((d-1.)/mix(.008,.060,rough))*mix(7.,2.6,rough)+.030*smoothstep(.3,1.,d));
 // And the light from his door, over the right bank.
 float e=dot(r,vec3(.60,.60,-.53));
 c+=vec3(1.,.80,.40)*exp((e-1.)/mix(.010,.07,rough))*mix(1.5,.95,rough);
 return mix(MUD*.35,c,smoothstep(-.12,.10,r.y));
}
/** The lantern itself, low over the bog to the right: in flat mud a long soft light that runs towards the eye. */
float glow(vec3 r){vec3 d=r-vec3(.235,.42,-.876);return 1.15*exp(-(d.x*d.x*60.+d.y*d.y*26.));}
vec3 body(vec3 alb,vec3 n){float k=clamp(dot(n,KEY)*.62+.38,0.,1.);return alb*(WARM*.62*k*k+vec3(.045,.065,.03)*(.6+.4*n.y));}
vec3 page(vec3 c){c=max(c,0.);c=1.-exp(-c*1.55);return pow(c,vec3(1./2.2));}
/** The lamp's light falls on the middle of the bog; it goes dark to the sides. */
float pool(vec2 g){vec2 d=(g-vec2(uArea.z*.10,40.))/vec2(max(430.,uArea.z*.62),330.);return .30+.85*exp(-dot(d,d)*1.1);}
vec2 onGrid(vec2 g){return (g-uGrid.xy)*uGrid.zw;}
`;
