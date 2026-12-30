/** Painted once: the ring of field stones, laid dry, mossy where the rain stays. */
import { NOISE } from "./noise.glsl";

/** Half the side of the painted square, in door radii. */
export const RING_BOX = 1.4;
export const RING_BAKE = `#version 300 es
precision highp float;
uniform vec2 uSize;uniform float uZero;uniform int uPart;
out vec4 outColor;
${NOISE}
const float COUNT=21.;
float joint(float i){i=mod(i,COUNT);return (h1(vec2(i,3.))-.5)*.62;}
void main(){
 vec2 q=(gl_FragCoord.xy/uSize*2.-1.)*${RING_BOX.toFixed(2)};vec2 w=q+(vec2(fb(q*5.),fb(q*5.+40.))-.5)*.050;float r=length(w),a=atan(w.y,w.x);
 float f=(a/6.2831853+.5)*COUNT,i=floor(f);if(f<i+joint(i))i-=1.;else if(f>i+1.+joint(i+1.))i+=1.;
 float id=mod(i,COUNT),k=h1(vec2(id,9.)),l=h1(vec2(id,21.)),arc=r*6.2831853/COUNT;
 float e=min(f-i-joint(i),i+1.+joint(i+1.)-f)*arc,lo=.985+.020*l,hi=1.18+.075*k;
 // Rounded by two hundred winters: distance to the stone's edge with soft corners.
 float x=.040-e,y=.040-min(r-lo,hi-r);float d=.040-(length(max(vec2(x,y),0.))+min(max(x,y),0.));
 d+=(fb(w*26.+id*3.)-.5)*.014;
 float rough=fb(w*vec2(17.)+id*11.),fine=fb(w*61.),pit=smoothstep(.62,.80,fb(w*38.+9.));
 float on=smoothstep(-.002,.006,d),h=.050*sqrt(clamp(d/.055,0.,1.))+.020*(rough-.5)+.008*(fine-.5)-.010*pit;
 vec3 c=mix(vec3(.150,.132,.100),vec3(.285,.262,.215),k);c=mix(c,vec3(.235,.165,.100),.65*step(.72,l));c*=.62+.75*rough;c*=.86+.3*fine;c*=1.-.45*pit;
 // Lichen in rounds, pale and a few in rust.
 float li=smoothstep(.60,.66,fb(w*9.+70.))*smoothstep(.35,.6,fine);c=mix(c,vec3(.40,.41,.32),li*.55);c=mix(c,vec3(.42,.22,.040),smoothstep(.70,.74,fb(w*13.+31.))*.6);
 // Moss in the joints and on what looks up.
 float moss=smoothstep(.50,.72,fb(w*7.+17.)+.30*smoothstep(.030,.0,d)+.13*w.y/max(r,.01)-.04);float tuft=fb(w*120.);
 c=mix(c,mix(vec3(.022,.050,.008),vec3(.115,.180,.028),tuft),moss*.88);h+=moss*(.012+.016*tuft);
 vec3 gap=mix(vec3(.018,.015,.010),vec3(.030,.055,.012),smoothstep(.45,.7,fb(w*30.)));c=mix(gap,c,on);h*=on;
 float ao=mix(.30,1.,smoothstep(-.010,.040,d))*(.80+.2*rough);
 float alpha=smoothstep(1.255,1.215,r+(fine-.5)*.05);
 vec2 g=vec2(dFdx(h),dFdy(h))*uSize/(2.*${RING_BOX.toFixed(2)});vec3 n=normalize(vec3(-g*.95,1.));
 outColor=uPart==0?vec4(sqrt(clamp(c,0.,1.)),alpha):vec4(n.xy*.5+.5,ao,moss);
}`;
