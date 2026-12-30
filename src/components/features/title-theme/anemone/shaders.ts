/** GLSL ES 3 for the scene. World space = layer px, y down, z towards the glass. */
const COMMON = `#version 300 es
precision highp float;
uniform vec4 uWin;   // the canvas on the layer: left, top, width, height
uniform vec3 uEye;   // vanishing point and focal length
uniform vec3 uC;     // middle of the crown
uniform float uR;
uniform float uTime;
uniform vec3 uShA, uShB, uL; // light basis: across, across, towards the light
uniform float uShR;
`;
const VERTEX = `${COMMON}
uniform float uPass; // 1 = the shadow map
vec3 toShadow(vec3 w){vec3 q=w-uC;return vec3(dot(q,uShA),dot(q,uShB),-dot(q,uL))/uShR;}
vec4 place(vec3 w){
  if(uPass>.5)return vec4(toShadow(w),1.);
  float k=uEye.z/max(60.,uEye.z-w.z);vec2 p=uEye.xy+(w.xy-uEye.xy)*k;vec2 n=(p-uWin.xy)/uWin.zw*2.-1.;
  return vec4(n.x,-n.y,-w.z/1400.,1.);}
`;

/** Light every part shares: a soft sun from above with ripples in it, bright water behind, dark reef below. */
const LIGHT = `
uniform highp sampler2DShadow uShadow;
uniform sampler2D uLogo,uReef; uniform vec4 uInk,uPic; uniform vec2 uMask; // letters, and what stands in the picture
uniform vec3 uKey; uniform float uCaus; uniform vec2 uFade; uniform vec3 uDeep; uniform float uSun; uniform float uPx;
out vec4 outColor;
float ripple(vec2 p,float t){
  // Three slanted lattices of drifting lenses; between them the light gathers in thin bright lines.
  p+=.10*vec2(sin(p.y*5.+t*1.3),cos(p.x*4.+t));
  mat3 m=mat3(-2,-1,2,3,-2,1,1,2,2);vec3 a=m*vec3(p,t*.16),b=m*a*.4,c=m*b*.3;
  float d=min(min(length(.5-fract(a)),length(.5-fract(b))),length(.5-fract(c)));
  return clamp(pow(d,6.)*22.,0.,1.6);}
float caustic(vec3 w){vec3 q=(w-uC)/uR;return ripple(vec2(q.x*.95+q.y*.22,q.z*.95-q.y*.16)+7.,uTime);}
float shadow(vec3 w,vec3 n){
  vec3 q=w+n*uR*.012-uC;vec3 c=vec3(dot(q,uShA),dot(q,uShB),-dot(q,uL))/uShR*.5+.5;
  if(any(lessThan(c,vec3(.01)))||any(greaterThan(c,vec3(.99))))return 1.;
  c.z-=.0035;float s=0.;vec2 r=vec2(.0106,.0076);
  for(int i=0;i<4;i++){vec2 o=r*(.35+.22*float(i));s+=texture(uShadow,vec3(c.xy+o,c.z))+texture(uShadow,vec3(c.xy-o,c.z));r=vec2(-r.y,r.x)*.98+r*.2;}
  return s*.125;}
vec3 water(vec3 n){return mix(vec3(.018,.03,.075),vec3(.075,.30,.33),smoothstep(.55,-.9,n.y))+vec3(.012,.085,.10)*max(n.x,0.);}
vec3 flesh(vec3 alb,vec3 glow,vec3 n,vec3 v,vec3 w,float gloss,float ao){
  float nl=dot(n,uL),nv=max(dot(n,v),0.),sh=shadow(w,n);
  vec3 key=uKey*(1.+uSun*.28)*(1.+uCaus*(caustic(w)*1.15-.28));
  float wrap=clamp((nl+.55)/1.55,0.,1.);
  vec3 c=alb*key*wrap*mix(vec3(.10,.13,.20),vec3(1.),sh);
  c+=alb*water(n)*ao*(1.+uSun*.35);
  c+=glow*key*(.18+.82*sh)*pow(1.-nv,1.6)*.55*ao;
  vec3 h=normalize(uL+v);float nh=max(dot(n,h),0.);
  c+=key*sh*(pow(nh,mix(18.,90.,gloss))*mix(.05,.42,gloss));
  c+=vec3(.05,.24,.27)*pow(1.-nv,3.)*(.35+.65*clamp(-n.y*.6+n.x*.5+.4,0.,1.))*ao;
  return mix(c,vec3(.022,.115,.135),.10);}
vec3 film(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec2 layerXY(){return uWin.xy+vec2(gl_FragCoord.x,uWin.w*uPx-gl_FragCoord.y)/uPx;}
float within(vec2 q){vec2 e=step(vec2(0),q)*step(q,vec2(1));return e.x*e.y;}
// x = how much of him shows at depth z behind letters, corals and the other fish; y = the dark close to their edge.
vec2 hiddenBy(float z){
  float back=smoothstep(4.,-12.,z);if(back<=0.)return vec2(1,0);
  vec2 p=layerXY(),a=(p-uInk.xy)/uInk.zw,b=(p-uPic.xy)/uPic.zw;
  float l=uMask.x>.5?texture(uLogo,a).r*within(a):0.;vec2 r=uMask.y>.5?texture(uReef,b).rg*within(b):vec2(0);
  return vec2(1.-back*max(l,r.r),back*r.g);}
// The still sinks into the page's dark at its foot, and so does all that stands in it.
vec3 sink(vec3 c,vec3 w){return mix(c,uDeep,smoothstep(uFade.x,uFade.y,w.y)*.94);}
`;

export const TENTACLE_VS = `${VERTEX}
layout(location=0) in vec2 aSeg;
layout(location=1) in vec3 iRoot;
layout(location=2) in vec3 iDir;
layout(location=3) in vec4 iForm; // length, thickness, phase, tone
uniform mat3 uTilt;
uniform vec4 uSwell;  // surge direction and strength (x, y, z), its clock
uniform vec4 uFish;   // where the fish is and the room it needs
uniform vec3 uFwd;
uniform vec4 uPtr;    // pointer, strength
uniform vec4 uKick;   // where he went through, strength
uniform float uKickT;
uniform float uShut;  // the crown closes over him
uniform vec2 uLean;   // where the sea and the hand comb it
out vec3 vW,vN;out vec4 vA;out float vLow;
float PH;vec3 P0,D;float LEN;
vec3 bend(float s){
  float a=PH*6.2832,lag=dot(P0-uC,vec3(.9,.25,.4))/uR;
  float wave=uSwell.w-lag*1.1-s*.9;
  vec3 b=vec3(cos(a),sin(a*1.7)*.6,sin(a))*.20+vec3(.34+uLean.x,-.10+uLean.y,.12);                                  // each grew its own way
  b.y+=.62*smoothstep(-.35,.7,D.y)+.16;                                          // the skirt hangs
  b+=uSwell.xyz*(sin(wave)+.35*sin(wave*2.3+a));                                 // the swell runs through the crown
  b+=vec3(cos(wave*1.7+a),sin(wave*1.3+a*2.),sin(wave*1.5+a*3.))*length(uSwell.xyz)*.22;
  vec3 in_=normalize(vec3(uFish.xy,uFish.z+uR*.35)-P0);b+=uShut*(in_*.75-D*.35)*smoothstep(1.35,.25,length(P0-uFish.xyz)/uR);
  vec3 p=P0+LEN*(1.-.16*uShut)*(D*s+b*s*s*.62+cross(D,b)*.10*sin(s*4.5+a))/(1.+.22*dot(b,b));
  float soft=smoothstep(.06,.62,s);
  vec3 q=p-uFish.xyz;q-=uFwd*dot(q,uFwd)*.52;q.z*=.55;float l=length(q);p+=vec3(q.xy,q.z*.6)/max(l,.5)*max(0.,uFish.w-l)*soft;
  vec3 g=p-uPtr.xyz;l=length(g);float m=uR*.62;p+=vec3(g.xy,-abs(g.z)*.4)/max(l,1.)*m*.62*uPtr.w*exp(-l*l/(m*m))*smoothstep(.1,.95,s);
  if(uKick.w>0.){vec3 k=p-uKick.xyz;l=length(k)/uR;float t=uKickT-l*.16;if(t>0.)p+=k/max(length(k),1.)*uR*uKick.w*.34*exp(-t*2.6-l*1.4)*sin(t*8.5)*s*s;}
  return p;}
void main(){
  float s=aSeg.x;PH=iForm.z;P0=uC+uTilt*iRoot*uR;D=normalize(uTilt*iDir);LEN=iForm.x*uR;
  vec3 p=bend(s),t=normalize(bend(min(1.,s+.03))-bend(max(0.,s-.03)));
  vec3 a=normalize(cross(t,abs(t.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(t,a);
  float r=iForm.y*uR,sc=1.-r*1.15/LEN,cap=max(0.,(s-sc)/(1.-sc));
  float w=r*(mix(1.10,.94,smoothstep(0.,.8,s))+.07*smoothstep(.80,.94,s))*sqrt(max(0.,1.-cap*cap));
  vec3 n=a*cos(aSeg.y)+b*sin(aSeg.y);
  vW=p+n*w;vN=normalize(n*sqrt(max(0.,1.-cap*cap))+t*cap);
  vA=vec4(s,iForm.w,iForm.z,aSeg.y);vLow=(uC.y-P0.y)/uR;
  gl_Position=place(vW);}`;

export const TENTACLE_FS = `${COMMON}${LIGHT}
in vec3 vW,vN;in vec4 vA;in float vLow;
void main(){
  vec3 n=normalize(vN),v=vec3(0,0,1);float s=vA.x,tone=vA.y;
  vec3 root=vec3(.050,.016,.090),mid=mix(vec3(.130,.042,.235),vec3(.235,.050,.200),tone);
  vec3 alb=mix(root,mid,smoothstep(.02,.72,s));
  float tip=smoothstep(.74+.10*vA.z,.98,s);alb=mix(alb,mix(vec3(.30,.115,.36),vec3(.40,.13,.29),tone),smoothstep(.45,.85,s)*.7);
  alb=mix(alb,mix(vec3(.74,.50,.56),vec3(.66,.42,.62),smoothstep(.35,.9,tone)),tip);
  alb*=.90+.10*sin(vA.w*5.+s*9.+vA.z*20.);
  float ao=mix(.10,1.,smoothstep(.0,.85,s))*(.55+.45*smoothstep(-.5,.6,vLow));
  vec3 c=flesh(alb,mix(vec3(.60,.10,.42),vec3(.95,.42,.42),tip),n,v,vW,.62,ao);
  // Down between the tentacles it is dim; the side towards the open water is brighter.
  c*=mix(.30,1.,smoothstep(.08,.80,s))*(.86+.20*smoothstep(-1.,1.,(vW.x-uC.x)/uR));
  outColor=vec4(film(sink(c,vW)),1.);}`;

export const SOLID_VS = `${VERTEX}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat3 uTilt;
out vec3 vW,vN,vO;
void main(){vO=aPos;vW=uC+uTilt*aPos*uR;vN=uTilt*aNor;gl_Position=place(vW);}`;

/** Disc and column. */
export const SOLID_FS = `${COMMON}${LIGHT}
in vec3 vW,vN,vO;uniform float uColumn;
void main(){
  vec3 n=normalize(vN);if(n.z<0.)n=-n;vec3 v=vec3(0,0,1);
  vec3 alb=vec3(.060,.018,.10),glow=vec3(.10,.03,.16);float ao=.35,gloss=.2;
  if(uColumn>.5){float az=atan(vO.z,vO.x),h=vO.y;float line=.5+.5*sin(az*31.+sin(h*7.+az*2.)*1.1),spot=sin(az*13.+h*21.)*sin(az*7.-h*33.);
    alb=mix(vec3(.36,.080,.27),vec3(.125,.032,.150),smoothstep(.22,.85,h))*(.84+.16*line+.10*spot);
    glow=vec3(.22,.045,.15);ao=smoothstep(.10,.75,h)*.85+.08;gloss=.12;}
  vec3 c=flesh(alb,glow,n,v,vW,gloss,ao);
  float hold=uColumn>.5?smoothstep(.93,.60,vO.y):1.;
  outColor=vec4(film(sink(c,vW))*hold,hold);}`;

/** A flat patch: the dark under the anemone, the light on the letters. */
export const PATCH_VS = `${VERTEX}
layout(location=0) in vec2 aAt;uniform vec4 uBox;uniform float uZ;out vec2 vQ;
void main(){vQ=aAt;vec4 p=place(vec3(uBox.xy+aAt*uBox.zw,0.));gl_Position=vec4(p.xy,uZ,1.);}`;
export const CONTACT_FS = `${COMMON}${LIGHT}
in vec2 vQ;
void main(){float a=smoothstep(1.,.15,length(vQ))*.78;outColor=vec4(uDeep*.18*a,a);}`;

/** Sunlight on the letters: they shade to sea green and thin bright lines wander over them; the fish throws its shadow on them. */
export const LETTERS_FS = `${COMMON}${LIGHT}
in vec2 vQ;uniform vec4 uCast; // the shadow of the fish: x, y, half length, strength
uniform vec2 uCastDir;uniform float uLit;
void main(){
  vec2 q=vQ*.5+.5,at=uInk.xy+q*uInk.zw;float ink=texture(uLogo,q).r;
  vec2 p=at/uInk.w*1.15;
  float light=clamp(ripple(p,uTime*1.5)*1.5+ripple(p*1.7+3.,uTime*1.9)*.55,0.,1.);
  float shade=uLit*(1.-light)*(.36+.26*q.y);
  vec2 d=at-uCast.xy;d=vec2(dot(d,uCastDir),dot(d,vec2(-uCastDir.y,uCastDir.x))*2.);
  float shade2=uCast.w*smoothstep(1.15,.35,length(d)/uCast.z);
  float a=1.-(1.-shade)*(1.-shade2);
  vec3 col=mix(vec3(.02,.34,.40),vec3(.0,.10,.16),shade2/max(a+.001,shade2));
  outColor=vec4(col*a*ink,a*ink);}`;

export const BUBBLE_VS = `${VERTEX}
layout(location=0) in vec2 aAt;layout(location=1) in vec4 iB; // x, y, z, radius
out vec2 vQ;out float vZ;
void main(){vQ=aAt;vZ=iB.z;gl_Position=place(vec3(iB.xy+aAt*iB.w,iB.z));}`;
export const BUBBLE_FS = `${COMMON}${LIGHT}
in vec2 vQ;in float vZ;
void main(){
  float d=length(vQ);if(d>1.)discard;
  float edge=smoothstep(1.,.9,d),ring=smoothstep(.62,.97,d)*edge;
  float lit=ring*(.30+.70*smoothstep(.5,-.9,vQ.y))+smoothstep(.26,.0,length(vQ-vec2(-.34,-.42)))*.95+smoothstep(.5,.0,length(vQ-vec2(.3,.5)))*.18*edge;
  float a=clamp(lit*.8+.05*edge,0.,1.)*hiddenBy(vZ).x;
  outColor=vec4(vec3(.74,.97,.98)*a,a);}`;

/** What every part of the fish shares: how the body bends. f = sideways place of the spine, f1 = its slope. */
const FISH_VERTEX = `${VERTEX}
uniform mat3 uPose;uniform vec3 uAt;uniform float uSize; // orientation, middle, length px
uniform vec3 uBeat;  // tail beat clock, its reach, the bend of a turn
vec3 swim(vec3 p,inout vec3 n){
  float a=max(0.,.32-p.x),ph=uBeat.x-a*4.6,k=p.x<0.?1.:.45,reach=uBeat.y*(.012+a*a*.34);
  float f=reach*sin(ph)+uBeat.z*k*p.x*p.x;
  float f1=-uBeat.y*.68*a*sin(ph)+reach*4.6*cos(ph)+uBeat.z*k*2.*p.x;
  n=normalize(vec3(n.x-f1*n.z,n.y,n.z+f1*n.x));
  return vec3(p.x-f1*p.z,p.y,p.z+f);}
vec3 toWorld(vec3 p){return uAt+uPose*p*uSize;}
`;
export const BODY_VS = `${FISH_VERTEX}
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;
out vec3 vW,vN,vO;
void main(){vO=aPos;vec3 n=aNor,p=swim(aPos,n);vW=toWorld(p);vN=uPose*n;gl_Position=place(vW);}`;

/** The coat of a young Clark's anemonefish, linear light. */
const COAT = `
uniform float uHaze; // how far off he is behind the letters
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
const vec3 GOLD=vec3(.96,.172,.006),AMBER=vec3(.80,.075,.003),COCOA=vec3(.055,.013,.006),PEARL=vec3(.76,.85,.95);
vec4 finish(vec3 c,vec3 w,float a){vec2 h=hiddenBy(w.z);c=mix(c*(1.-.62*smoothstep(.12,.75,h.y)),vec3(.035,.20,.24),uHaze);a*=h.x;return vec4(film(sink(c,w))*a,a);}
`;
export const BODY_FS = `${COMMON}${LIGHT}${COAT}
in vec3 vW,vN,vO;
float bar(float x,float mid,float half_,float f){return smoothstep(half_+f,half_-f,abs(x-mid));}
void main(){
  vec3 n=normalize(vN),v=vec3(0,0,1);float x=vO.x,y=vO.y,wob=(noise(vec2(y*30.,3.))-.5)*.010;
  float back=smoothstep(.00,.20,y+(noise(vO.xy*9.)-.5)*.06-.09*smoothstep(.16,.42,x))*smoothstep(.43,.28,x)*smoothstep(-.30,-.17,x);
  vec3 alb=mix(GOLD,AMBER,smoothstep(.30,.48,x)*.55+smoothstep(-.02,-.2,y)*.25);
  alb=mix(alb,COCOA,back*.62);
  // Three pearl bars with thin dark edges: head, middle, root of the tail.
  float b1=.262-.020*cos(y*9.)-.055*y,b2=-.030+.10*y*y-.035*y,f=max(.0042,fwidth(x)*.9);
  float w1=.036*(1.-.30*smoothstep(.02,.18,abs(y))),w2=.042*(1.-.35*smoothstep(-.06,-.19,y));
  alb=mix(alb,vec3(.012,.010,.016),max(max(bar(x+wob,b1,w1+.012,f),bar(x+wob,b2,w2+.012,f)),bar(x+wob,-.246,.036,f))*.94);
  float p1=bar(x+wob,b1,w1,f),p2=bar(x+wob,b2,w2,f)*smoothstep(-.185,-.165,y),p3=bar(x+wob,-.246,.024,f);
  alb=mix(alb,PEARL,max(max(p1,p2),p3));
  // Scales in rows on the flank; the face is smooth skin.
  vec2 g=fract(vec2(x*46.+floor(y*42.)*.5,y*42.))-.5;float scale=smoothstep(.62,.30,length(g+vec2(.18,0.)));
  alb*=mix(.95+.08*scale,1.,smoothstep(.20,.30,x));
  float gill=smoothstep(.012,.0,abs(length(vec2(x-.345,(y+.02)*.86))-.128))*step(x,.33)*smoothstep(.15,.05,abs(y+.01));
  float mouth=smoothstep(.006,.001,abs(y+.016+.18*(.495-x)))*smoothstep(.438,.452,x);
  float socket=smoothstep(.062,.044,length(vec2(x-.372,y-.038)));
  alb*=(1.-.45*gill*(1.-p1))*(1.-.75*mouth)*(1.-.45*socket);
  float ao=.55+.45*smoothstep(.4,-.3,n.y);
  outColor=finish(flesh(alb,alb*.7,n,v,vW,.72,ao)*mix(.50,1.08,smoothstep(.95,-.55,n.y)),vW,1.);}`;

export const EYE_FS = `${COMMON}${LIGHT}${COAT}
in vec3 vW,vN,vO;
void main(){
  vec3 n=normalize(vN),v=vec3(0,0,1);vec2 e=(vO.xy-vec2(.372,.038))/.043;float d=length(e),px=fwidth(d);
  vec3 iris=mix(vec3(.55,.22,.02),vec3(.95,.55,.10),smoothstep(.62,.80,d))*(.75+.35*noise(vec2(atan(e.y,e.x)*7.,2.)));
  vec3 alb=mix(vec3(.004,.005,.008),iris,smoothstep(.64-px,.70+px,d));alb=mix(alb,vec3(.02,.012,.01),smoothstep(.86-px,.96,d));
  vec3 c=alb*(uKey*(.35+.65*max(dot(n,uL),0.))+water(n)*1.4);
  vec3 h=normalize(uL+v);c+=uKey*pow(max(dot(n,h),0.),90.)*2.6+vec3(.10,.42,.46)*pow(1.-max(dot(n,v),0.),2.)*.35;
  outColor=finish(c,vW,1.);}`;

export const FIN_VS = `${FISH_VERTEX}
layout(location=0) in vec3 aPos;layout(location=1) in vec2 aUV;layout(location=2) in vec3 aKind; // kind, side, rays
uniform vec2 uRow;      // pectoral stroke, his left and right (radians off the flank)
uniform vec3 uShoulder; // x, y, half thickness there
uniform float uSpread;  // 0 folded .. 1 raised
out vec3 vW,vN;out vec2 vUV,vL;out vec3 vK;
void main(){
  vec3 p=aPos,n=vec3(0,0,1);float k=aKind.x,v=aUV.y;
  if(k>2.5){
    float a=(aKind.y>0.?uRow.x:uRow.y)-.35*v*sin(uBeat.x*.8+aUV.x*2.),c=cos(a),s=sin(a);
    p=vec3(p.x*c,p.y,-aKind.y*p.x*s)+vec3(uShoulder.xy,aKind.y*uShoulder.z);n=vec3(s,0,aKind.y*c);
  }else if(k>1.5){p.z+=aKind.y*.03*v*sin(uBeat.x*.6+aUV.x);n=normalize(vec3(.1,.2,aKind.y));}
  else if(k<.5){p.xy+=vec2(-.035,-sign(p.y)*.030)*v*(1.-uSpread);p.z+=.020*v*v*sin(uBeat.x*.9+aUV.x*5.);}
  else p.z+=.018*v*sin(uBeat.x-1.7+aUV.x*2.4);
  vL=p.xy;p=swim(p,n);vW=toWorld(p);vN=uPose*n;vUV=aUV;vK=aKind;gl_Position=place(vW);}`;

export const FIN_FS = `${COMMON}${LIGHT}${COAT}
in vec3 vW,vN;in vec2 vUV,vL;in vec3 vK;
void main(){
  float u=vUV.x,v=vUV.y,r=u*vK.z,ray=1.-abs(fract(r)-.5)*2.;                               // 1 on a ray
  float fork=1.-abs(fract(r*2.)-.5)*2.;ray=mix(ray,max(ray*.6,fork),smoothstep(.45,.8,v)); // rays fork
  float fine=smoothstep(.9,.35,fwidth(r)*(1.+smoothstep(.45,.8,v))),rib=mix(.55,smoothstep(.35,.9,ray),fine),px=max(fwidth(v),.01);ray=mix(.5,ray,fine);
  float edge=.985-.045*(1.-ray)-.02*noise(vec2(u*40.,vK.x)),a=smoothstep(edge+px,edge-px,v);if(a<.02)discard;
  vec3 n=normalize(vN);n=normalize(n+vec3(dFdx(ray),-dFdy(ray),0.)*.35);if(n.z<0.)n=-n;
  vec3 alb=mix(AMBER,GOLD*1.05,smoothstep(.1,.8,v));
  if(vK.x<.5)alb=mix(alb,COCOA*2.2,(vL.y>0.?.55:.25)*smoothstep(.98,.35,v)*smoothstep(.33,.10,vL.x));
  alb*=.56+.56*rib;alb=mix(alb,COCOA,smoothstep(.80,.93,v)*.88);
  float sh=shadow(vW,n),nl=dot(n,uL);
  vec3 key=uKey*(1.+uSun*.28)*(1.+uCaus*(caustic(vW)*1.1-.27));
  vec3 c=alb*key*mix(.16,1.,sh)*(.34+.50*abs(nl))+alb*water(n)*.95;
  c+=alb*vec3(.10,.30,.30)*(1.-rib)*1.1;                                 // the water shines through the skin between the rays
  c+=key*sh*pow(max(dot(n,normalize(uL+vec3(0,0,1))),0.),40.)*.16;
  outColor=finish(c,vW,a*mix(.86,1.,rib));}`;
