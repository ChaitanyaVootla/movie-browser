/** The surfaces, worked out once on the GPU: scuffed rubber (relief and tone) and the steel braid. One picture per shader. */
import { NOISE } from "./gl";

export const QUAD_VS = `#version 300 es
in vec2 aAt;out vec2 vUv;
void main(){vUv=aAt*.5+.5;gl_Position=vec4(aAt,0.,1.);}`;

/** How much of the cable one sheet of rubber covers (thicknesses). */
export const SHEET = 12.5;

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;out vec4 o;
uniform float uZero;
${NOISE}
`;

/** Marks in the rubber. p.x once round (0..1), p.y along (thicknesses). x = height, y = how deep a cut is open. */
const RUBBER = `
#define ZERO int(min(uZero,0.))
vec2 cuts(vec2 p){
  float h=0.,open=0.;
  for(int i=ZERO;i<13;i++){
    float k=float(i);
    vec2 c=vec2(hash(vec2(k,3.)),hash(vec2(k,9.))*${SHEET});
    vec2 d=p-c;d.x=(d.x-floor(d.x+.5))*3.1416;d.y-=floor(d.y/${SHEET}+.5)*${SHEET};
    float a=(hash(vec2(k,17.))-.5)*2.2,L=.18+.75*hash(vec2(k,23.)),W=.018+.034*hash(vec2(k,31.));
    d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
    d.x+=.05*(noise(vec2(d.y*7.,k*5.))-.5);
    float along=clamp(1.-pow(abs(d.y)/L,2.),0.,1.);
    float e=abs(d.x)/max(W*along,.0008);
    h-=smoothstep(1.,.25,e)*along*.5;
    h+=smoothstep(2.4,1.2,e)*smoothstep(.7,1.1,e)*along*.17;
    if(i<4)open=max(open,smoothstep(.72,.3,e)*step(.05,along));
  }
  return vec2(h,open);
}
float skin(vec2 p){
  vec2 q=vec2(p.x*3.1416,p.y);
  float h=.10*fbm(q*vec2(46.,40.))+.22*fbm(q*vec2(5.,3.));
  float a=noise(vec2(q.x*62.+q.y*1.7,q.y*1.6)),b=noise(vec2(q.x*44.-q.y*9.,q.y*4.+31.)),c=noise(vec2(q.y*30.+q.x*3.,q.x*2.4+11.));
  float where=smoothstep(.35,.75,noise(q*vec2(2.2,1.1)+40.));
  h-=where*(.30*smoothstep(.80,.97,a)+.24*smoothstep(.83,.97,b)+.16*smoothstep(.86,.98,c));
  return h;
}
/** The sheet closes on itself both ways: no seam. */
#define CLOSED(f,p) mix(mix(f(p),f(p-vec2(1.,0.)),smoothstep(.86,1.,p.x)),f(p-vec2(0.,${SHEET})),smoothstep(${SHEET - 1.2},${SHEET},p.y))
float relief(vec2 p){return CLOSED(skin,p)+cuts(p).x;}
float oily(vec2 p){return smoothstep(.50,.66,fbm(vec2(p.x*7.,p.y*1.4)+vec2(3.,60.)));}
float dusty(vec2 p){return smoothstep(.45,.85,fbm(vec2(p.x*11.,p.y*2.6)+20.));}
float grain(vec2 p){return fbm(p*vec2(18.,6.));}
`;

export const SKIN_FS = `${HEAD}${RUBBER}
void main(){
  vec2 p=vec2(vUv.x,vUv.y*${SHEET});
  const float e=.011;
  float h=relief(p),hx=relief(p+vec2(e/3.1416,0.)),hy=relief(p+vec2(0.,e));
  vec2 n=clamp(vec2(h-hx,h-hy)*3.1,-1.,1.);
  float oil=CLOSED(oily,p);
  float rough=clamp(.50+.20*(noise(p*vec2(70.,24.))-.5)-.24*oil+.2*abs(n.x)+.2*abs(n.y),.16,.95);
  o=vec4(n*.5+.5,clamp(.62+h*.8,0.,1.),rough);
}`;

export const TONE_FS = `${HEAD}${RUBBER}
uniform sampler2D sPrint;
void main(){
  vec2 p=vec2(vUv.x,vUv.y*${SHEET});
  vec2 c=cuts(p);
  float h=relief(p),oil=CLOSED(oily,p);
  vec3 col=mix(vec3(.013,.014,.016),vec3(.026,.025,.024),CLOSED(grain,p));
  // Rubbed places go grey, dust sits in the lows, oil makes it black.
  float worn=smoothstep(-.02,-.22,h-.12)*smoothstep(.0,.25,1.-c.y);
  col=mix(col,vec3(.070,.068,.066),worn*.7);
  float dust=CLOSED(dusty,p)*(1.-oil);
  col=mix(col,vec3(.085,.072,.056),dust*.32);
  col*=1.-.45*oil;
  // The maker's line, half rubbed off.
  float v=(p.x-.168)/.074;
  float ink=v>0.&&v<1.?texture(sPrint,vec2(fract(p.y/6.25),v)).r:0.;
  ink*=smoothstep(.32,.62,fbm(p*vec2(30.,9.)+9.))*(1.-worn)*(1.-.7*oil);
  col=mix(col,vec3(.46,.45,.41),ink*.72);
  o=vec4(sqrt(col),c.y);
}`;

export const BRAID_FS = `${HEAD}
float over(vec2 p){
  float a=p.x+p.y,b=p.x-p.y;
  float top=mod(floor(a)+floor(b),2.);
  float t=top>.5?fract(b):fract(a),run=top>.5?fract(a):fract(b);
  float edge=smoothstep(0.,.05,t)*smoothstep(0.,.05,1.-t);
  float w=fract(t*5.)*2.-1.;
  return edge*(.35+.45*sin(run*3.1416)+.34*sqrt(max(0.,1.-w*w)));
}
void main(){
  const float e=1./128.;
  float h=over(vUv);
  vec2 n=vec2(h-over(vUv+vec2(e,0.)),h-over(vUv+vec2(0.,e)))*3.4;
  o=vec4(clamp(n,-1.,1.)*.5+.5,h,1.);
}`;
