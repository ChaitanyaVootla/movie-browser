/** What the storm and the guitar throw in front of the page: flame, smoke, rolling things, loose grains, and their light on the letters. (The sand on the ground: sand-shaders.ts.) */

/** One soft source: a quad per instance, written into the motion or into the heat. */
export const POUR_VERT = `#version 300 es
precision highp float;
in vec4 aBlob,aHeat,aPush;uniform vec2 uSize;uniform float uWhat;out vec2 vP;out vec4 vC;
void main(){
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c;
 vec2 p=(aBlob.xy+c*aBlob.zw)/uSize;
 vC=uWhat<.5?vec4(aPush.xy,0,aPush.z):vec4(aHeat.xyz,1);
 gl_Position=vec4(p*2.-1.,0,1);
}`;
export const POUR_FRAG = `#version 300 es
precision highp float;in vec2 vP;in vec4 vC;uniform float uWhat;out vec4 o;
void main(){float f=1.-dot(vP,vP);if(f<=0.)discard;f*=f*(3.-2.*f);o=uWhat<.5?vec4(vC.xy,0,vC.w*f):vec4(vC.rgb*f,1);}`;

const LIGHT = `
const vec3 WARM=vec3(1.,.45,.12),COLD=vec3(.62,.9,1.);
vec3 film(vec3 c){return 1.-exp(-c);}
`;

export const SHOW_FRAG = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uHeat,uNoise,uInk,uMask;
uniform vec2 uRes,uSize;
uniform vec4 uInkBox,uPic;                          // letters; picture x, y, scale
uniform vec4 uFire;                                // hero px, strength, reach
uniform vec4 uBolt;                                // hero px, flash, 0
uniform vec4 uChrome;                              // sprayed up to x, scoured up to x, amount, 0
uniform float uTime,uBlown,uHot,uPile;out vec4 o;
${LIGHT}
// Petrol: orange body, yellow where it is thick, hardly any white.
vec3 fuel(float h){return vec3(.95,.115,.008)*smoothstep(.03,.52,h)+vec3(1.25,.42,.03)*smoothstep(.22,.8,h)+vec3(1.2,.95,.18)*smoothstep(.55,1.15,h)+vec3(.7,1.,.75)*smoothstep(.95,1.7,h);}
vec4 ink(vec2 p,float l){vec2 q=(p-uInkBox.xy)/uInkBox.zw;return uInkBox.z<1.||q.x<0.||q.y<0.||q.x>1.||q.y>1.?vec4(0):textureLod(uInk,q,l);}
float man(vec2 p){vec2 q=(p-uPic.xy)/(uPic.z*vec2(1280.,720.));return uPic.z<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.?0.:textureLod(uMask,q,.4).r;}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes,p=uv*uSize;
 vec3 col=vec3(0);float a=0.;
 vec4 far=uHot>.5?textureLod(uHeat,uv,4.6)+.55*textureLod(uHeat,uv,6.):vec4(0);
 float lamp=uFire.z/(1.+pow(distance(p,uFire.xy)/uFire.w,2.));
 vec3 light=WARM*(far.r*3.2+lamp*1.7);
 float bolt=uBolt.z*(.35+.65/(1.+pow(distance(p,uBolt.xy)/(uSize.x*.3),2.)));
 // --- the letters
 vec4 k=ink(p,0.);
 if(k.r>.01){
  // Where the light comes from is the edge that catches it.
  vec2 to=normalize(uFire.xy-p+.01);
  float rim=clamp((k.r-ink(p+to*2.2,0.).r),0.,1.);
  vec2 tb=normalize(uBolt.xy-p+.01);
  float rimB=clamp((k.r-ink(p+tb*1.8,0.).r),0.,1.);
  float s=1.-exp(-1.45*light.r);
  vec3 lit=vec3(1.,.72,.30)*(.8+.3*s)+rim*vec3(.4,.35,.2);
  float keep=k.r*s*.74;
  col=mix(col,lit,keep);a=mix(a,1.,keep);
  col+=(rim*light*.8+rimB*COLD*bolt*.95+COLD*bolt*.07)*k.r;
  if(uChrome.z>.001){
   // Sprayed silver: a mist of specks at the front, a desert in it once it covers.
   vec4 n=texture(uNoise,p/vec2(150.,120.)),m=texture(uNoise,p/vec2(37.,41.)+.3);
   float ragged=(n.r-.5)*64.+(m.g-.5)*30.;
   float on=smoothstep(26.,-26.,uChrome.x-p.x+ragged),off=smoothstep(-20.,20.,p.x-uChrome.y+ragged*1.3);
   float speck=smoothstep(.0,.35,on-m.a*.9+.18*on);
   float cov=k.r*clamp(speck,0.,1.)*(1.-off*smoothstep(.1,.5,off+m.b-.5))*uChrome.z;
   vec2 e=vec2(1.6,0);
   vec2 g=vec2(ink(p+e.xy,1.4).r-ink(p-e.xy,1.4).r,ink(p+e.yx,1.4).r-ink(p-e.yx,1.4).r)*1.25+vec2(ink(p+e.xy*2.4,2.8).r-ink(p-e.xy*2.4,2.8).r,ink(p+e.yx*2.4,2.8).r-ink(p-e.yx*2.4,2.8).r)*1.1;
   g+=(textureLod(uNoise,p/vec2(420.,150.)+.1,1.).rg-.5)*.24;
   vec3 N=normalize(vec3(-g,.62));
   vec3 R=reflect(vec3(0,0,-1),N);
   float h=(p.y-uInkBox.y)/uInkBox.w;
   // The desert it stands in: teal storm above, a burning line, dark ground, sand near by.
   float y=-R.y*.62+(.60-h)*.8+.05*sin(p.x*.021+R.x*2.);
   vec3 above=mix(vec3(1.5,1.4,1.2),mix(vec3(.42,.64,.68),vec3(.03,.12,.15),smoothstep(.22,.8,y)),smoothstep(.0,.26,y));
   vec3 below=mix(vec3(.07,.045,.03),vec3(.95,.76,.48),smoothstep(-.05,-.62,y));
   vec3 env=mix(below,above,smoothstep(-.035,.035,y));
   env+=light*(.35+1.5*pow(clamp(dot(normalize(vec3(to,.5)),R),0.,1.),6.));
   env+=COLD*bolt*(.2+1.6*pow(clamp(dot(normalize(vec3(tb,.6)),R),0.,1.),8.));
   env*=.86+.28*m.r;
   env=mix(env,vec3(.66,.72,.74)*(.7+.5*n.g),.16);
   col=mix(col,film(env*env*1.5+env*.55),cov);a=mix(a,1.,cov);
  }
  // Sand lies on their upper edges.
  float grain=texture(uNoise,p/34.).a;
  float lies=smoothstep(.45,.62,k.b*uPile+.22*(grain-.5))*k.r*.85;
  vec3 sand=vec3(.60,.43,.20)*(.55+.55*grain);
  col=mix(col,sand+sand*light*.8+sand*COLD*bolt*.5,lies);a=mix(a,1.,lies);
 }
 // --- what the burner puts into the air
 if(uHot>.5){
  float bare=1.-man(p);
  vec2 n=texture(uNoise,p/vec2(230.,190.)+vec2(uTime*.11,uTime*.05)).rg-.5;
  vec4 soft=texture(uHeat,uv+n*18./uSize);
  float puff=texture(uNoise,p/88.+vec2(uTime*.22,uTime*.09)).b;
  float fog=(1.-exp(-1.5*soft.g*(.55+1.2*(puff-.2))))*.5*bare;
  col=mix(col,vec3(.045,.038,.034)+film(light*1.1)*.5+COLD*bolt*.12,fog);a=mix(a,1.,fog*.85);
  // Flames: the coarse gas, frayed by a finer one that runs with the wind.
  vec2 w=(texture(uNoise,p/86.+vec2(uTime*.7,uTime*.9)).rg-.5)*vec2(14.,13.)+(texture(uNoise,p/29.+vec2(uTime*1.6,uTime*1.9)).ba-.5)*vec2(8.,7.);
  // The last scraps are read softer, or the small buffer's steps would show in them.
  vec2 at=uv+w*min(1.,soft.r*4.+.25)/uSize;vec4 h=textureLod(uHeat,at,1.6);
  h=mix(h,texture(uHeat,at),smoothstep(.10,.42,h.r));
  vec2 fl=p+w*2.4;
  float grain=texture(uNoise,fl/vec2(240.,170.)+vec2(uTime*.75,uTime*.5)).r*.62+texture(uNoise,fl/vec2(120.,74.)+vec2(uTime*1.3,uTime*.9)).g*.38;
  float hot=max(0.,h.r*(.5+1.15*grain)-.30*(1.-grain)*(1.-smoothstep(.3,1.1,h.r)));
  // Where it is thin it is torn, and the soot in it shows.
  float torn=smoothstep(.18,.62,grain+hot*.55);
  vec3 f=fuel(hot)*(.45+.85*torn)*1.15;
  f*=smoothstep(.02,.20,hot);
  float cover=smoothstep(.06,.62,hot)*(.35+.55*torn)*bare;
  col=col*(1.-cover)+film(f)*bare;a=a*(1.-cover)+cover;
 }
 // The dusty air itself glows round it.
 float dusty=.6+.8*texture(uNoise,p/vec2(520.,300.)+vec2(uBlown/900.,0)).r;
 col+=film(WARM*(far.r*.52+lamp*.085)*dusty*(1.-.72*man(p)))*(1.-a*.6);
 col+=(texture(uNoise,p/61.).a-.5)*.014*step(.004,col.r);
 o=vec4(max(col,0.),clamp(a,0.,1.));
}`;

/** The rolling thing: pieces of wire turned in space, one quad each; the far half first. */
export const WIRE_VERT = `#version 300 es
precision highp float;
in vec4 aFrom,aTo;uniform vec2 uSize;uniform vec4 uAt;uniform mat3 uTurn;uniform float uHalf,uSquash,uAa;
out vec2 vP;out float vTone,vDeep,vThin,vHigh;out vec3 vN;out vec2 vPx;
void main(){
 vec3 a=uTurn*vec3(aFrom.xyz),b=uTurn*vec3(aFrom.w,aTo.xy);float w=aTo.z;
 vec3 mid=(a+b)*.5;
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 float R=uAt.z;
 float pa=1./(1.-a.z*.16),pb=1./(1.-b.z*.16);
 vec2 fa=vec2(a.x,-a.y)*pa,fb=vec2(b.x,-b.y)*pb;
 fa*=vec2(1.+uSquash*.35,1.-uSquash);fb*=vec2(1.+uSquash*.35,1.-uSquash);
 vec2 A=fa*R,B=fb*R,d=B-A;float len=length(d);d=len>.01?d/len:vec2(1,0);
 float r=w*R*pa,shown=max(r,.62/uAa);
 vThin=min(1.,r/shown);
 float grow=shown+.6/uAa;
 vP=vec2(c.y*grow/shown,shown*uAa);
 vec2 n=vec2(-d.y,d.x);
 vec2 at=mix(A,B,c.x*.5+.5)+d*c.x*shown*.6+n*c.y*grow;
 vTone=aTo.w;vDeep=mid.z;vHigh=mid.y;vN=vec3(n.x,-n.y,0);
 vPx=uAt.xy+at;
 vec2 q=vPx/uSize;
 bool skip=uHalf*mid.z<0.;
 gl_Position=skip?vec4(2,2,0,1):vec4(q.x*2.-1.,1.-q.y*2.,0,1);
}`;
export const WIRE_FRAG = `#version 300 es
precision highp float;
in vec2 vP;in float vTone,vDeep,vThin,vHigh;in vec3 vN;in vec2 vPx;
uniform vec4 uFire,uBolt;uniform vec2 uSize;uniform vec4 uAt;uniform float uDim,uTime;out vec4 o;
${LIGHT}
void main(){
 float v=vP.x,cov=clamp((1.-abs(v))*vP.y+.5,0.,1.)*vThin;
 if(cov<.01)discard;
 float side=sqrt(max(0.,1.-min(1.,v*v)));
 vec3 n=normalize(vN*v+vec3(0,0,side+.05));
 // Straw, rubber, rust.
 float rub=step(1.5,vTone)*step(vTone,2.5),met=step(2.5,vTone);
 vec3 alb=mix(vec3(.17,.10,.045),vec3(.60,.44,.21),clamp(vTone,0.,1.));
 alb=mix(alb,vec3(.055,.048,.042),rub);alb=mix(alb,vec3(.21,.15,.11),met);
 // The burning haze behind it on the right, teal sky from above, its own inside in shadow.
 float key=clamp(dot(n,normalize(vec3(.74,.30,.42)))*.7+.3,0.,1.),sky=clamp(n.y*.5+.5,0.,1.);
 float inside=mix(.30,1.,smoothstep(-.95,.75,vDeep))*mix(.45,1.,smoothstep(-.9,.55,vHigh));
 vec3 c=alb*(vec3(2.3,1.55,.80)*key*key+vec3(.22,.38,.40)*sky)*inside;
 // Sand on what looks up.
 c=mix(c,vec3(.46,.32,.15)*(.5+.7*key)*inside,.35*sky*(1.-met*.4));
 float lamp=uFire.z/(1.+pow(distance(vPx,uFire.xy)/uFire.w,2.));
 vec3 to=normalize(vec3((uFire.xy-uAt.xy)*vec2(1,-1)/uAt.z,1.));
 c+=alb*WARM*lamp*(.4+2.2*max(0.,dot(n,to)))*inside;
 c+=(alb*.7+.03)*COLD*uBolt.z*(.25+max(0.,n.y))*inside;
 c+=met*vec3(.6,.5,.4)*pow(max(0.,dot(n,normalize(vec3(.5,.45,.75)))),18.)*.5;
 float al=cov*mix(1.,.86,step(vTone,1.));
 o=vec4(c*uDim*al,al)*uAt.w;
}`;

/** Its shadow on the sand, lying to the left of the light. */
export const SHADE_VERT = `#version 300 es
precision highp float;uniform vec2 uSize;uniform vec4 uAt;out vec2 vP;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c;vec2 p=(uAt.xy+c*uAt.zw)/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`;
export const SHADE_FRAG = `#version 300 es
precision highp float;in vec2 vP;uniform float uDark;out vec4 o;
void main(){float f=max(0.,1.-dot(vP,vP));o=vec4(vec3(.035,.022,.010),1.)*f*f*uDark;}`;

/** Embers, grains of sand, specks of paint: short streaks along their way. A negative radius covers instead of shining, with a sharp edge. */
export const DOT_VERT = `#version 300 es
precision highp float;in vec4 aAt,aTint;uniform vec2 uSize;uniform float uAa;out vec2 vP;out vec4 vC;out float vL,vR;
void main(){
 vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 float len=length(aAt.zw);vec2 d=len>.01?aAt.zw/len:vec2(1,0);
 float r=abs(aTint.w)+(aTint.w<0.?1./uAa:0.);vL=len*.5/r;vR=r*uAa;
 vP=vec2(c.x*(1.+vL),c.y);vC=vec4(aTint.rgb,aTint.w<0.?1.:0.);
 vec2 p=(aAt.xy+d*vP.x*r+vec2(-d.y,d.x)*c.y*r)/uSize;
 gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);
}`;
export const DOT_FRAG = `#version 300 es
precision highp float;in vec2 vP;in vec4 vC;in float vL,vR;out vec4 o;
void main(){vec2 q=vec2(max(abs(vP.x)-vL,0.),vP.y);float f=max(0.,1.-dot(q,q));f=vC.a>.5?clamp((1.-length(q))*vR-.5,0.,1.):f*f;o=vec4(vC.rgb*f,vC.a*f*min(1.,vC.r*2.2));}`;
