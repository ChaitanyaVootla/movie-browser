/** The title as something to stand on: the page's own white letters, given a depth, the lamp's light and the shadows of who walks on them. */
import { NOISE } from "./gl";
import { HIDE, SHADOW, TONE, VIEW } from "./shaders";

export const LETTERS_VS = `${VIEW}
layout(location=0) in vec2 aT;out vec2 vL;
void main(){vL=vec2(aT.x>.5?uInk.x+uInk.z+2.:uInk.x-2.,aT.y>0.?uInk.y-uDeep-2.:uInk.y+uInk.w+2.);gl_Position=vec4((vL.x-uWin.x)/uWin.z*2.-1.,1.-(vL.y-uWin.y)/uWin.w*2.,0.,1.);}`;

export const LETTERS_FS = `${VIEW}
in vec2 vL; out vec4 o; uniform float uAwake;
${TONE}${SHADOW}${HIDE}
${NOISE}// How close the bodies stand: the dark where something touches.
float near(vec3 p){float s=1.;for(int i=ZERO;i<8;i++){if(float(i)>=uBalls)break;float r=uC[9+i].w;s*=1.-.42*smoothstep(r*1.55,r*.8,length(uC[9+i].xyz-p));}return s;}
void main(){
 float a=ink(vL),cov=0.,deep=uDeep,last=a;
 for(int i=ZERO+1;i<=12;i++){float d=uDeep*float(i)/12.,k=ink(vL+vec2(0,d));if(k>cov){if(last<.5&&k>=.5)deep=d-uDeep/12.*(k-.5)/max(k-last,.01);cov=k;}last=k;}
 float all=max(a,cov);if(all<.004){o=vec4(0);return;}
 // The front: painted white, never darker than you can read.
 vec3 P=vec3(vL.x,-vL.y,0.),D=uLamp-P;float power=dot(uLampC,vec3(.33));vec3 warm=uLampC/max(power,.01);
 float pool=1./(1.+pow(length(D.xy*vec2(.72,1.))/uReach,2.)*.7);
 float dark=near(P),wear=.95+.07*fbm(vL*.35);
 vec3 front=mix(vec3(.70,.71,.675),vec3(1.,.985,.94),clamp(pool*1.5-.12,0.,1.))*mix(vec3(1),warm,.09*pool)*mix(.72,1.,dark)*wear;
 front+=max(power-3.,0.)*.10*pool*warm;
 // Its upper edges are worn and catch the lamp.
 front+=a*(1.-ink(vL-vec2(0,1.2)))*warm*.30*pool*dark;
 // The top: old wood seen at a low angle, straight under the lamp.
 vec3 T=vec3(vL.x,-(vL.y+deep),-deep/uTilt.y),L=uLamp-T;float dist=length(L);L/=dist;
 float soft=shadow(T+vec3(0,.6,0),L)*mix(.22,1.,near(T)),t=deep/uDeep;
 vec3 paint=mix(vec3(.60,.47,.31),vec3(.42,.30,.18),t)*(.82+.3*fbm(vec2(vL.x*.5,deep*2.+vL.x*.05)));
 vec3 top=tone(paint*(uLampC*falls(T)*falls(T)*max(L.y,0.)*soft*1.5+uSky*.9+uBounce*.18)*mix(1.,.38,t));
 vec3 c=mix(top,min(front,vec3(1)),a);
 o=vec4(c*all,all)*uAwake;
}`;
