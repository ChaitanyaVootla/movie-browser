/** The water: a height field over the flat, the title's strip of it, and the picture's own mirror. */
import { FLAT_GLSL } from "./flat";

const HEAD = `#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;`;

/** Waves: r = height, g = speed. Fixed steps, soft shores. */
export const WAVE_FRAG = `${HEAD}
uniform sampler2D uSim;uniform float uDamp;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),m=textureSize(uSim,0)-1;
  vec2 h=texelFetch(uSim,c,0).rg;
  float n=texelFetch(uSim,min(c+ivec2(1,0),m),0).r+texelFetch(uSim,max(c-ivec2(1,0),ivec2(0)),0).r+texelFetch(uSim,min(c+ivec2(0,1),m),0).r+texelFetch(uSim,max(c-ivec2(0,1),ivec2(0)),0).r;
  float v=(h.g+(n-4.*h.r)*.36)*uDamp,y=(h.r+v)*.9985;
  vec2 e=min(vec2(c),vec2(m-c))/vec2(26.,9.);
  float shore=.90+.10*clamp(min(e.x,e.y),0.,1.);
  o=vec4(y*shore,v*shore,0,1);
}`;

/** Pokes: aPoke = x (0..1), depth (0..1), radius (cells), push. */
export const POKE_VERT = `#version 300 es
in vec4 aPoke;uniform vec2 uGrid;out vec2 vQ;flat out float vF;
void main(){vec2 q=vec2(ivec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5))*2.-1.;
vQ=q*2.4;vF=aPoke.w;gl_Position=vec4(aPoke.xy*2.-1.+vQ*aPoke.z/uGrid*2.,0,1);}`;
export const POKE_FRAG = `${HEAD}
in vec2 vQ;flat in float vF;
void main(){float q=dot(vQ,vQ);o=vec4(0,vF*(1.-q)*exp(-q),0,0);}`;

const NOISE = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;

const SHARED = `
uniform sampler2D uSim,uMirrorTex;uniform vec4 uBand;uniform vec2 uHero;uniform float uUnit,uAlive;
${FLAT_GLSL}${NOISE}
in vec2 vP;
vec2 slope(vec2 p){vec2 u=vec2(p.x/uFlat2.w,depthOf(p)),e=1./vec2(textureSize(uSim,0));
  return vec2(texture(uSim,u+vec2(e.x,0)).r-texture(uSim,u-vec2(e.x,0)).r,texture(uSim,u+vec2(0,e.y)).r-texture(uSim,u-vec2(0,e.y)).r)*uAlive;}
vec4 mirror(vec2 p){vec2 q=(p-uBand.xy)/uBand.zw;return texture(uMirrorTex,q);}
/* What a tilted bit of water shows: towards the sun gold, away from it the dusk overhead. */
vec3 glance(vec2 g){float s=g.x*.8+g.y*1.1;return vec3(1.,.74,.56)*pow(clamp(s,0.,1.2),1.25)+vec3(.26,.33,.62)*pow(clamp(-s,0.,1.2),1.25)*.8;}`;

export const QUAD_VERT = `#version 300 es
uniform vec4 uQuad,uView;uniform float uFlip;out vec2 vP;
void main(){vec2 q=vec2(ivec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5));
vP=uQuad.xy+q*uQuad.zw;vec2 c=(vP-uView.xy)/uView.zw*2.-1.;gl_Position=vec4(c.x,c.y*uFlip,0,1);}`;

/** The strip the title stands in: thin water on dark ground, its mirror broken where the crust is dry. */
export const TITLE_WATER_FRAG = `${HEAD}${SHARED}
uniform float uRoom;uniform vec4 uText;
void main(){
  vec2 p=vP;float d=p.y-uFlat2.z,k=uUnit;
  vec2 g=slope(p);
  float here=1.-seam(p.x);
  float ends=smoothstep(uText.z,uText.w,p.x)*here;
  float calm=smoothstep(uRoom,uRoom*.55,d);
  float lit=0.;vec4 r=vec4(0);
  if(d>-1.){
    float m=noise(vec2(p.x*.075,p.y*.62)/k)-.5,m2=noise(vec2(p.x*.021+9.,p.y*.23)/k)-.5;
    vec2 q=p+vec2(g.x*30.+(m*1.4+m2*2.2)*min(1.,d*.12/k)*k,g.y*20.+m*(1.+d*.14)*2.*k);
    float spread=(.5+d*.10);
    for(int i=0;i<5;i++)r+=mirror(vec2(q.x,max(q.y+float(i-2)*spread,uFlat2.z+.4)));
    r*=.2;
    float wet=smoothstep(.30,.62,.62*noise(p*vec2(.017,.10)/k+3.)+.38*noise(p*vec2(.055,.33)/k));
    wet=mix(wet,1.,exp(-d*d/(30.*k*k)));
    r*=.56*wet*exp(-d/(20.*k))*calm;
    // The dusk in the film of water: blue on the left, warmer towards the picture's sun.
    float film=wet*exp(-max(d,0.)/(9.*k))*calm;
    film*=1.-smoothstep(uFlat2.x-26.*k,uFlat2.x+34.*k,p.x);
    r.rgb+=mix(vec3(.050,.066,.125),vec3(.17,.115,.145),smoothstep(.0,1.,p.x/uFlat2.x))*film*.85*(1.-r.a);
    r.a+=film*.30*(1.-r.a);
    lit=wet;
  }else lit=smoothstep(-13.*k,-3.*k,d)*.75;
  vec3 c=glance(g*2.1)*max(lit,.35)*mix(calm,1.,.18)*(1.-smoothstep(0.,.3,seam(p.x)));
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.35);
  if(p.x>uText.x-6.&&p.x<uText.x+uText.y&&d>uRoom)c*=.4;
  r.rgb+=c;r.a=min(1.,r.a+max(c.r,c.b)*.55);
  o=r*ends;
}`;

/** The picture's mirror, moved by the same waves. Alpha 0 where nothing happens: there the photograph itself shows. */
export const MIRROR_FRAG = `${HEAD}${SHARED}
uniform sampler2D uPhoto,uMask;uniform vec4 uPic;uniform vec4 uStrip;uniform float uDry,uFrom,uTime;
vec3 photo(vec2 q){return texture(uPhoto,vec2(q.x,(clamp(q.y,uStrip.x+.004,.999)-uStrip.x)/(1.-uStrip.x))).rgb;}
void main(){
  vec2 p=vP,q=(p-uPic.xy)*uPic.zw;
  float s=seam(p.x),near=clamp((q.y-uStrip.y)/(1.-uStrip.y),0.,1.);
  vec2 g=slope(p)*s;
  vec2 b=vec2(g.x*.030,g.y*.075)*(.35+near);
  vec3 still=photo(q),c=photo(q+b);
  float who=texture(uMask,q).r,there=texture(uMask,q+b).r;
  c=mix(c,still,smoothstep(.2,.6,there));
  // Things over the water, in the water.
  vec4 r=vec4(0);
  for(int i=0;i<5;i++)r+=mirror(p+vec2(g.x*36.+(noise(vec2(p.x*.05,p.y*.5+uTime*.3))-.5)*3.*uUnit,g.y*30.+float(i-2)*(1.+near*3.5)*uUnit));
  r*=.2;
  c=c*(1.-r.a*.62)+r.rgb*.62*mix(vec3(.72,.78,1.),vec3(1.),.4);
  c+=glance(g*3.4)*(.30+.45*near)*smoothstep(.6,1.,s);
  // The water is in the air: what is left is the bare, dark, cracked bed, without a mirror.
  float dry=uDry*smoothstep(0.,.12,uDry*1.5-abs(p.x-uFrom)/1700.);
  if(dry>.001){
    float per=1./max(near+.10,.02);
    vec2 w=vec2((p.x-uFrom)*.0062*per+40.,per*3.1);
    vec2 i=floor(w),f=fract(w);float a=9.,e=9.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 v=vec2(x,y),h=v+.5+.38*sin(6.283*vec2(hash(i+v),hash(i+v+7.7)))-f;float l=length(h);if(l<a){e=a;a=l;}else e=min(e,l);}
    float crack=smoothstep(.10,.02,e-a)*smoothstep(.02,.22,near);
    vec3 row=texture(uPhoto,vec2(.12,clamp((q.y-uStrip.x)/(1.-uStrip.x),0.,1.))).rgb*.5+vec3(.05,.045,.055);
    vec3 bed=row*(.40+.20*noise(w*3.)+.10*noise(w*11.))*(1.-.55*crack)*mix(1.25,.8,near);
    c=mix(c,bed,dry*smoothstep(.0,.10,q.y-uStrip.y));
  }
  c=mix(c,still,smoothstep(.35,.65,who));
  float a=s*smoothstep(uStrip.y,uStrip.y+.012,q.y);
  o=vec4(c*a,a);
}`;
