/** Light on the hero: the lamp over the title, and the four lamps of the corridor in the still. Only ever added to the page. */
import { NOISE } from "./gl";
export const ROOM_VS = `#version 300 es
layout(location=0) in vec2 aT;void main(){gl_Position=vec4(aT.x*2.-1.,aT.y,0.,1.);}`;

export const ROOM_FS = `#version 300 es
precision highp float; out vec4 o; uniform int uZero;
#define ZERO min(uZero,0)
uniform vec2 uSize; uniform vec2 uRes; uniform vec4 uPic; uniform vec4 uVeil; uniform float uPhone; uniform sampler2D sStill;
uniform vec3 uBulb; uniform float uGlow; uniform vec4 uAnswer; uniform vec4 uWords; uniform float uScale; uniform float uTime; uniform float uLean;
${NOISE}float veil(vec2 p){float l=smoothstep(0.,max(uVeil.x,.01),p.x-uPic.x),b=smoothstep(uVeil.z,uVeil.z+uVeil.y,uPic.y+uPic.w-p.y);return l*b;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)*uSize/uRes;
 const vec3 WARM=vec3(1.,.66,.33),HOT=vec3(1.,.88,.66);
 // What must stay easy to read: the line, the ratings, the buttons.
 vec2 w=max(uWords.xy-p,p-uWords.xy-uWords.zw);float words=mix(.30,1.,smoothstep(-4.,46.*uScale,max(w.x,w.y)));
 vec2 q=(p-uBulb.xy)/uScale;float d=length(q);
 // The bulb itself, and the dusty air it lights: a cone under the shade.
 vec3 c=HOT*exp(-d*d/90.)*.55*uGlow+WARM*(exp(-d/11.)*.42+exp(-d/38.)*.15+exp(-d/130.)*.045)*uGlow;
 vec2 r=vec2(q.x-uLean*q.y,q.y+14.);float side=abs(r.x)/max(r.y*1.25,1.);
 float cone=smoothstep(1.05,.25,side)*smoothstep(2.,26.,q.y)/(1.+pow(q.y/120.,2.));
 float dust=.72+.56*noise(q*.021+vec2(uTime*.05,-uTime*.03))*noise(q*.05+3.);
 c+=WARM*cone*dust*.115*(.55+.45*uGlow);
 // The corridor: its own lamps answer.
 float ask=dot(uAnswer,vec4(1));
 if(ask>.002&&uPic.z>1.){vec2 u=(p-uPic.xy)/uPic.zw;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){
  vec3 S=textureLod(sStill,u,0.).rgb,B=textureLod(sStill,u,2.5).rgb,M=mix(B,S,.62),lin=M*M;float lum=dot(B,vec3(.3,.59,.11));vec2 at[4];at[0]=vec2(.629,.100);at[1]=vec2(.652,.156);at[2]=vec2(.814,.103);at[3]=vec2(.800,.149);
  float far=0.;vec3 air=vec3(0);float asp=uPic.z/uPic.w;
  for(int i=ZERO;i<4;i++){vec2 e=(u-at[i])*vec2(asp,1.);float l=length(e),on=uAnswer[i],near=i==1||i==3?.7:1.;
   far+=on*(1.9*exp(-l*4.2)+.55*exp(-abs(e.x)*5.)*smoothstep(.60,.80,u.y));
   air+=on*near*(HOT*1.25*exp(-l*l/.00055)+WARM*(.50*exp(-l/.030)+.16*exp(-l/.10)));}
  // Warm light takes the green out of what it falls on; the faces keep their own light.
  vec2 f=(u-vec2(.73,.30))/vec2(.085,.075);far*=1.-.62*exp(-dot(f,f)*1.1);
  vec3 lit=mix(lin,vec3(lum*lum),.42)*far*mix(WARM,HOT,.45)*1.55;
  c+=(1.-exp(-lit*1.1))*(1.-S*.72)*veil(p)+air*smoothstep(.40,.16,u.y)*veil(p);
 }}
 c*=words;c=1.-exp(-c*1.15);c+=(hash(gl_FragCoord.xy)-.5)/200.*step(.004,c.r);
 o=vec4(max(c,0.),0.);
}`;
