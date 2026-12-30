/** The field's shaders. One output each, nothing iterates over textures; the wind is a small float picture both canvases read. */
import { STEM } from "./stand";
import { OUTLINE_GLSL } from "./outline";

/** Segments of a stalk's ribbon. */
export const SEGMENTS = 10;
export const MAX_BOXES = 6;

/** What the photograph and our field have in common: where they are, how they sway, what light does to them. */
const COMMON = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform vec4 uView;
uniform vec4 uField;
uniform vec4 uSun;
uniform vec4 uLogo;
uniform float uTime;
uniform sampler2D uWind;
uniform sampler2D uNoise;
${OUTLINE_GLSL}
vec4 wind(float x,float y){
  float r=ridge(x);vec2 u=clamp(vec2((x-uField.x)/(uField.y-uField.x),(y-r)/(uField.z-r)),0.,1.);
  vec2 n=vec2(textureSize(uWind,0));return textureLod(uWind,(u*(n-1.)+.5)/n,0.);
}
float strands(vec2 p,float d){
  float far=textureLod(uNoise,p*vec2(.0078,.0011),0.).r,near=textureLod(uNoise,p*vec2(.0033,.0007)+.37,0.).g;
  return mix(far,near,smoothstep(20.,150.,d));
}
vec4 gust(vec2 p,float d,float strand){return wind(p.x+(strand-.5)*2.4*earAt(d),p.y);}
vec2 sway(vec2 p,float d,vec4 w,float strand){
  float s=earAt(d),a=w.r*(.66+.68*strand)+w.g*(.8+.3*strand);
  a+=sin(uTime*7.+strand*31.+p.x*.05)*abs(w.r)*.14;
  return s*vec2(a*.46,abs(a)*.14);
}
vec3 breeze(vec3 c,vec4 w,float strand){
  float up=w.a*(.35+1.1*strand)-.5*w.b*(1.-.5*strand);
  return c*(1.+.5*up)+vec3(.01)*w.a;
}
float sunAt(vec2 p){
  if(uSun.z<=0.)return 0.;
  float n=textureLod(uNoise,p*vec2(.00042,.0011)+vec2(uTime*.006,.2),0.).b-.5;
  float q=p.x*.00078+(p.y-420.)*.0011+n*.5;
  vec2 near=max(abs(p-uLogo.xy)-uLogo.zw,0.);
  return uSun.z*(1.-uSun.w*(1.-smoothstep(0.,60.,length(near))))*smoothstep(uSun.x-.2,uSun.x+.3,q)*(1.-smoothstep(uSun.y-.34,uSun.y+.24,q));
}
vec3 sunlit(vec3 c,float on){
  float l=dot(c,vec3(.3,.59,.11));
  vec3 w=c*vec3(1.72,1.3,.76)+l*vec3(.3,.16,.02);
  return mix(c,w/(1.+.3*w*w),on*smoothstep(.02,.24,l));
}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;

/** The photograph under the page's own fades: its wheat sways, the man and everything above the ridge are left alone. */
export const PICTURE_FRAG = `${COMMON}
uniform sampler2D uPhoto;
uniform sampler2D uMask;
uniform vec4 uCrop;
uniform vec2 uRes;
out vec4 o;
void main(){
  vec2 uv=mix(uCrop.xy,uCrop.zw,vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes),p=uv*vec2(1280.,720.);
  vec2 man=textureLod(uMask,uv,0.).rg;
  float d=p.y-ridge(p.x),sun=sunAt(p)*(1.-smoothstep(.35,1.,man.g));
  float cover=smoothstep(-2.,18.,d)*(1.-man.r)*(1.-smoothstep(1240.,1272.,p.x));
  if(cover<=0.&&sun<=0.){o=vec4(0);return;}
  float strand=strands(p,d);vec4 w=gust(p,d,strand);vec2 off=sway(p,d,w,strand)*cover;
  vec3 c=texture(uPhoto,(p-off)/vec2(1280.,720.)).rgb;
  c=mix(c,breeze(c,w,strand),cover);
  float a=max(cover,smoothstep(0.,.02,sun));
  o=vec4(sunlit(c,sun)*a,a);
}`;

/** Lays patches of the photograph's wheat into the long strip. */
export const PATCH_VERT = `#version 300 es
uniform vec4 uBox;
uniform vec4 uStrip;
out vec2 vAt;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=q*uBox.zw;
  gl_Position=vec4((uBox.xy+vAt-uStrip.xy)/(uStrip.zw-uStrip.xy)*2.-1.,0,1);
}`;
export const PATCH_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uPhoto;
uniform sampler2D uNoise;
uniform vec4 uBox;
uniform vec4 uFrom;
in vec2 vAt;
out vec4 o;
void main(){
  vec2 size=vec2(1280.,720.),src=uFrom.xy+vAt/uFrom.z;
  vec3 c=texture(uPhoto,src/size).rgb;
  if(uFrom.w<.5){o=vec4(c,1);return;}
  // As light as the picture's own edge at this depth, so no patch shows as a patch.
  vec3 here=textureLod(uPhoto,src/size,6.).rgb,want=textureLod(uPhoto,vec2(uFrom.z>1.01?src.x*.4:90.,src.y+(uFrom.z>1.01?0.:9.))/size,6.).rgb;
  c*=pow(clamp(want/max(here,.02),.4,1.6),vec3(.8));
  float rag=texture(uNoise,(uBox.xy+vAt)*vec2(.011,.0021)).r-.5;
  vec2 e=min(vAt,uBox.zw-vAt);
  float in1=e.x/64.+rag*.9,in2=uFrom.z>1.01?e.y/46.+rag*.9:1.;
  o=vec4(c,smoothstep(.32,.62,in1)*smoothstep(.32,.62,in2));
}`;

/** How bright the field may be: the page's own fades, and the way ours dies away in the night. */
const LIGHT = `
uniform vec4 uLight;
uniform vec4 uFade;
uniform vec4 uFoot;
uniform vec4 uBoxes[${MAX_BOXES}];
uniform float uDim;
float page(vec2 q){return (1.-uFade.z*(1.-smoothstep(uFade.x,uFade.x+uFade.y,q.x)))*smoothstep(0.,uFoot.y,uFoot.x-q.y);}
float quiet(vec2 q){
  float k=0.;
  for(int i=0;i<${MAX_BOXES};i++){vec2 c=abs(q-uBoxes[i].xy)-uBoxes[i].zw;k=max(k,1.-smoothstep(-4.,24.,length(max(c,0.))));}
  return mix(1.,uDim,k);
}
/* The far wheat sinks into the night with the hills behind it; the near wheat goes on. */
float light(vec2 q,float d){
  float l=pow(smoothstep(uLight.x,uLight.y,q.x),1.1)*(1.-smoothstep(uLight.z,uLight.w,q.y));
  float p=page(q);
  return mix(mix(max(p,l*.3),l,smoothstep(0.,uFade.w,d)),p,uFoot.z);
}`;

/** Our part of the ground: the strip, swaying with the photograph, and only as much of it as the page's fades took away. */
export const GROUND_FRAG = `${COMMON}${LIGHT}
uniform sampler2D uStripMap;
uniform sampler2D uMask;
uniform vec4 uStrip;
uniform vec2 uRes;
out vec4 o;
void main(){
  vec2 q=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uView.w,p=(q-uView.xy)/uView.z;
  float d=p.y-ridge(p.x);
  if(d<-8.||p.y>uField.z+2.){o=vec4(0);return;}
  float l=light(q,d)*quiet(q),m=clamp(1.-(1.-l)/max(1.-page(q),.004),0.,1.);
  if(m<.004){o=vec4(0);return;}
  float strand=strands(p,d);vec4 w=gust(p,d,strand);
  float free=p.x>0.&&p.y<720.?1.-textureLod(uMask,p/vec2(1280.,720.),0.).r:1.;
  vec2 off=sway(p,d,w,strand)*smoothstep(-2.,18.,d)*free;
  vec3 c=texture(uStripMap,(p-off-uStrip.xy)/(uStrip.zw-uStrip.xy)).rgb;
  c=mix(c,breeze(c,w,strand),free);
  c+=(hash(gl_FragCoord.xy)-.5)*.012;
  // Its upper edge is made of ears, not of a line.
  float edge=mix(smoothstep(-2.,18.,d),smoothstep(2.,26.,d-strand*18.),1.-smoothstep(-30.,90.,p.x));
  m*=edge;
  o=vec4(sunlit(c,sunAt(p))*m,m);
}`;

/** A stalk is a ribbon bent by the same wind as the ground under it. */
export const STALK_VERT = `${COMMON}${LIGHT}
uniform sampler2D uStripMap;
uniform vec4 uStrip;
uniform vec2 uHero;
in vec4 aA;
in vec4 aB;
in vec4 aC;
out vec2 vUv;
out float vLight;
flat out vec3 vMean;
flat out vec4 vLook;
flat out vec2 vAir;
void main(){
  int at=gl_VertexID>>1;float side=float(gl_VertexID&1)*2.-1.,len=aA.z,seed=aA.w,s=len/${STEM.toFixed(1)};
  vec2 tip=vec2(aA.x+aB.x*len*.95,aA.y-len*.94);
  vec4 w=wind(tip.x+(seed-.5)*2.*s,tip.y+.35*s);
  float bend=w.r*aC.y+w.g*.95;
  bend+=sin(uTime*(4.5+4.*fract(seed*7.3))+seed*40.)*abs(w.r)*.17;
  bend+=w.b*.3*(seed<.5?-1.:1.)*fract(seed*13.7);
  vec2 p=aA.xy;float th=aB.x,seg=len/${SEGMENTS}.;
  for(int i=0;i<=${SEGMENTS};i++){
    float t=(float(i)+.5)/${SEGMENTS}.;
    th=aB.x+bend*(.28+1.02*t)+(aB.y+.55*bend)*smoothstep(.5,1.,t);
    if(aB.z>0.&&t>aB.z)th+=(aB.y<0.?-1.:1.)*2.35;
    if(i>=at)break;
    p+=seg*vec2(sin(th),-cos(th));
  }
  p+=side*len/12.*vec2(cos(th),sin(th));
  vec2 q=uView.xy+p*uView.z;
  vUv=vec2(side*.5+.5,1.-float(at)/${SEGMENTS}.);
  vLight=light(q,p.y-ridge(p.x)+.4*s)*mix(quiet(q),1.,.12);
  vec2 on=vec2(tip.x,tip.y+.5*s);
  vMean=textureLod(uStripMap,(on-uStrip.xy)/(uStrip.zw-uStrip.xy),4.5).rgb;
  vLook=vec4(aB.w,aC.x,aC.z,aC.w);
  vAir=vec2(w.a-.7*w.b,sunAt(on));
  gl_Position=vec4(q/uHero*vec2(2.,-2.)+vec2(-1.,1.),0,1);
}`;
/** Shadow, straw and light as shares of the still's mean at that spot: measured, its 5%, 50% and 97% values against its mean. */
export const STALK_FRAG = `${COMMON}
uniform sampler2DArray uEars;
in vec2 vUv;
in float vLight;
flat in vec3 vMean;
flat in vec4 vLook;
flat in vec2 vAir;
out vec4 o;
void main(){
  // Never sharper than the photograph: its own strokes are about 1.7 of its pixels soft.
  vec4 t=texture(uEars,vec3(vUv,vLook.x),vLook.z+max(0.,log2(1.7*uView.z*uView.w)));
  if(t.a<.006)discard;
  float lit=clamp((t.r/t.a-.5)*1.7+.52,0.,1.3)*mix(.5,1.12,vLook.y)*(1.+.4*vAir.x),beard=t.g/t.a;
  vec3 k=mix(vec3(.36,.46,.55),vec3(1.),smoothstep(.04,.4,lit));
  k=mix(k,vec3(1.97,1.82,1.73),smoothstep(.4,.92,lit));
  k*=1.+.3*smoothstep(.85,1.1,lit)*smoothstep(.6,1.,vLook.y);
  if(vLook.x>6.5)k*=vec3(.95,1.08,1.16);
  vec3 c=vMean*k;
  c=sunlit(c,vAir.y*(.75+.45*beard));
  c+=(hash(gl_FragCoord.xy)-.5)*.014;
  float a=(1.-pow(1.-t.a,1.9))*vLight*vLook.w;
  o=vec4(max(c,0.)*a,a);
}`;

/** Chaff, grains and dust. */
export const SPECK_VERT = `${COMMON}${LIGHT}
uniform vec2 uHero;
in vec4 aA;
in vec4 aB;
out vec2 vAt;
out vec4 vInk;
flat out float vKind;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 r=vec2(cos(aB.x),sin(aB.x)),k=c*aA.z*vec2(1.,aB.w>.5?1.:aB.z);
  vec2 p=aA.xy+vec2(k.x*r.x-k.y*r.y,k.x*r.y+k.y*r.x),q=uView.xy+p*uView.z;
  vAt=c;vKind=aB.w;
  float on=sunAt(aA.xy);
  vInk=vec4(sunlit(aB.w>.5?vec3(.33,.33,.31):vec3(.62,.6,.53)*(.5+.5*aB.y),on),aA.w*max(light(uView.xy+aA.xy*uView.z,90.),.12));
  gl_Position=vec4(q/uHero*vec2(2.,-2.)+vec2(-1.,1.),0,1);
}`;
export const SPECK_FRAG = `${COMMON}
in vec2 vAt;
in vec4 vInk;
flat in float vKind;
out vec4 o;
void main(){
  float r=length(vAt),a=1.-smoothstep(.35,1.,r);
  if(vKind>.5){float n=textureLod(uNoise,vAt*.11+vKind*.37,0.).b*.6+textureLod(uNoise,vAt*.29+vKind*.71,0.).a*.4;a=pow(max(0.,1.-r),1.6)*smoothstep(.25,.85,n+.25*(1.-r));}
  a*=vInk.a;o=vec4(vInk.rgb*a,a);
}`;

/** A small bird from a little behind: body, tail and two jointed wings, as distances, so it stays smooth at ten pixels. */
export const BIRD_VERT = `${COMMON}
uniform vec2 uHero;
in vec4 aA;
in vec4 aB;
out vec2 vAt;
flat out vec4 vWing;
flat out vec4 vBody;
flat out vec3 vInk;
flat out float vA;
void main(){
  vec2 c=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.25;
  // aB: flap angle, fold (1 = wings closed), heading (0 away, +-1 across), bank
  float flap=aB.x,open=1.-.82*aB.y,yaw=aB.z,cy=sqrt(max(0.,1.-yaw*yaw*.75));
  vec2 b=vec2(cos(aB.w),sin(aB.w));
  vec2 inner=vec2(.36*cos(flap)*open,.36*sin(flap)*open),outer=inner+vec2(.46*cos(flap*1.25-.1)*open,.46*sin(flap*1.25-.1)*open);
  vWing=vec4(inner*vec2(cy,1.)+vec2(yaw*.1,0.),outer*vec2(cy,1.)-vec2(yaw*.22,.05));
  vBody=vec4(yaw,cy,aB.y,0.);
  vAt=vec2(c.x*b.x+c.y*b.y,-c.x*b.y+c.y*b.x);
  vec2 q=uView.xy+aA.xy*uView.z;
  float on=sunAt(aA.xy);
  vInk=mix(vec3(.045,.058,.075),vec3(.28,.17,.08),on);vA=aA.w*.88;
  gl_Position=vec4((q+c*vec2(1.,-1.)*aA.z)/uHero*vec2(2.,-2.)+vec2(-1.,1.),0,1);
}`;
export const BIRD_FRAG = `${COMMON}
in vec2 vAt;
flat in vec4 vWing;
flat in vec4 vBody;
flat in vec3 vInk;
flat in float vA;
out vec4 o;
float limb(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 e=b-a;float t=clamp(dot(p-a,e)/max(dot(e,e),1e-4),0.,1.);return length(p-a-e*t)-mix(r0,r1,t);}
void main(){
  float yaw=vBody.x;
  float d=limb(vAt,vec2(yaw*.3,.03),vec2(-yaw*.34,-.07),.19,.12);
  d=min(d,limb(vAt,vec2(-yaw*.3,-.06),vec2(-yaw*.66,-.14-.14*vBody.y),.09,.07));
  d=min(d,limb(vAt,vec2(yaw*.3,.07),vec2(yaw*.46,.12),.13,.06));
  vec2 i=vWing.xy,t=vWing.zw,j=vec2(-i.x+yaw*.2,i.y),u=vec2(-t.x-yaw*.44,t.y);
  d=min(d,min(limb(vAt,vec2(.05,.02),i,.12,.13),limb(vAt,i,t,.13,.03)));
  d=min(d,min(limb(vAt,vec2(-.05,.02),j,.12,.13),limb(vAt,j,u,.13,.03)));
  float w=fwidth(vAt.x)*.9,a=(1.-smoothstep(-w,w,d))*vA;
  if(a<.004)discard;
  o=vec4(vInk*(1.+.9*smoothstep(-.02,.1,vAt.y-vAt.x*.2))*a,a);
}`;
