/** The raven's GLSL: one light rig for all of him, and three ways to place vertices (small feathers on the body's rings, long feathers, horn). */

const FRAME = `#version 300 es
precision highp float;
uniform mat4 uView; uniform mat4 uModel;
`;

/** The body as a bent, tapering tube through 13 rings; `s` runs from the tail's root (0) to the bill (12), `a` round it from the back. */
const TUBE = `
uniform vec4 uRing[39];
void ring(float s,out vec4 c,out vec4 u,out vec4 r){float i=min(floor(s),11.),f=s-i;int k=int(i);ivec4 n=clamp(ivec4(k-1,k,k+1,k+2),0,12)*3;
 float g=f*f,h=g*f;vec4 w=.5*vec4(-h+2.*g-f,3.*h-5.*g+2.,-3.*h+4.*g+f,h-g);
 c=uRing[n.x]*w.x+uRing[n.y]*w.y+uRing[n.z]*w.z+uRing[n.w]*w.w;
 u=uRing[n.x+1]*w.x+uRing[n.y+1]*w.y+uRing[n.z+1]*w.z+uRing[n.w+1]*w.w;
 r=uRing[n.x+2]*w.x+uRing[n.y+2]*w.y+uRing[n.z+2]*w.z+uRing[n.w+2]*w.w;}
vec3 surf(float s,float a){vec4 c,u,r;ring(clamp(s,0.,12.),c,u,r);float y=cos(a),x=sin(a);
 vec3 p=c.xyz+u.xyz*(y*(y>0.?c.w:u.w))+r.xyz*(x*r.w);
 // Past the root: straight on.
 if(s<0.)p+=(uRing[0].xyz-uRing[3].xyz)*(-s);
 return p;}
`;

const FEATHER_OUT = `
out vec3 vN; out vec3 vD; out vec3 vP; out vec2 vUv; out vec4 vInk;
`;

/** Small feathers. aCell = across, along. */
export const TUFT_VERT = `${FRAME}${TUBE}
uniform float uRuffle; uniform float uHackle; uniform float uSkin;
layout(location=0) in vec2 aCell; layout(location=1) in vec4 aA; layout(location=2) in vec4 aB;
${FEATHER_OUT}
void main(){
 vec3 P,N,D;
 if(uSkin>.5){
  P=surf(aCell.y,aCell.x);D=normalize(surf(aCell.y-.2,aCell.x)-P);vec3 B=normalize(surf(aCell.y,aCell.x+.08)-P);N=cross(D,B);P-=N*.006;
  vUv=vec2(0.,.0);vInk=vec4(.12,.5,1.,0.);
 }else{
  float s0=aA.x,a0=aA.y,u=aCell.x,v=aCell.y;
  vec3 P0=surf(s0,a0),Pb=surf(s0-.35,a0);
  float belly=.5-.5*cos(a0);
  float throat=smoothstep(5.2,6.4,s0)*(1.-smoothstep(8.9,9.7,s0))*belly;
  float L=aA.z*(1.+.12*uRuffle),k=.35/max(length(P0-Pb),.012);
  float s1=s0-v*L*k,a1=a0+aB.x*v*L*3.;
  vec3 Pc=surf(s1,a1);D=normalize(surf(s1-.15,a1)-Pc);vec3 B=normalize(surf(s1,a1+.07)-Pc);N=cross(D,B);
  float soft=aB.w;
  float w=mix(sqrt(max(0.,1.-pow(v,4.)))*mix(.7,1.,smoothstep(0.,.45,v)),pow(1.-v,.62)*mix(.8,1.,smoothstep(0.,.25,v)),soft);
  float raise=aB.y*(.05+.08*soft)+uRuffle*(.42+.35*aB.z)+throat*uHackle*(.5+.4*aB.z);
  float up=.002+.009*v+aB.z*.004+L*v*sin(raise);
  float h=aA.w;
  P=Pc+B*(u*w*h)+N*(up-u*u*w*h*.3)-D*(L*v*(1.-cos(raise)));
  N=normalize(N+B*u*(.5-.25*soft)+D*(-sin(raise)*.6+.12*v));
  D=normalize(D+N*sin(raise)*.5);
  // Shade: the under side, and the root under its neighbour's tip.
  float under=mix(1.,.42,smoothstep(.45,1.,belly)*(1.-smoothstep(5.,7.5,s0)));
  vUv=vec2(u,v);vInk=vec4(under,aB.z,soft,0.);
 }
 vec4 q=uModel*vec4(P,1.);vP=q.xyz;mat3 m=mat3(uModel);vN=m*N;vD=m*D;gl_Position=uView*q;}
`;

/** Long feathers, already placed one by one. */
export const QUILL_VERT = `${FRAME}
layout(location=0) in vec2 aCell; layout(location=1) in vec4 aRoot; layout(location=2) in vec4 aDir; layout(location=3) in vec4 aUp; layout(location=4) in vec4 aMore;
${FEATHER_OUT}
void main(){
 float u=aCell.x,v=aCell.y,L=aRoot.w,h=abs(aDir.w),kind=aMore.y,seed=fract(sin(aMore.w*12.9898)*43758.5453);
 vec3 d=aDir.xyz,n=normalize(aUp.xyz-d*dot(aUp.xyz,d)),s=cross(n,d)*sign(aDir.w);
 float w=1.,soft=0.;
 if(kind<1.5){ // flight feathers: a narrow leading vane, a wide one behind it; the outer ones are cut in to fingers
  w=mix(.45,1.,smoothstep(0.,.3,v))*sqrt(max(0.,1.-pow(v,kind>.5?6.:9.)));
  w*=u>0.?.62:1.12;
  if(kind>.5)w*=u>0.?mix(1.,.62,smoothstep(.38,.56,v)):mix(1.,.5,smoothstep(.46,.68,v));
 }else if(kind<2.5)w=mix(.6,1.,smoothstep(0.,.4,v))*sqrt(max(0.,1.-pow(v,3.6)));
 else if(kind<3.5)w=mix(.5,1.,smoothstep(0.,.75,v))*sqrt(max(0.,1.-pow(v,8.)));
 else if(kind<4.5){w=pow(1.-v,.7);soft=.7;}
 else{w=pow(1.-v,.55)*mix(.6,1.,smoothstep(0.,.3,v));soft=.7;}
 float bend=aUp.w,curve=aMore.x;
 vec3 P=aRoot.xyz+d*(L*v*(1.-.35*bend*bend*v))+s*(curve*L*v*v)+n*(bend*L*v*v);
 vec3 D=normalize(d+s*(2.*curve*v)+n*(2.*bend*v));
 vec3 N=normalize(cross(D,s)*sign(dot(cross(D,s),n)));
 P+=s*(u*w*h)-N*(u*u*w*h*.28);
 N=normalize(N+s*u*.75);
 vUv=vec2(u,v);vInk=vec4(aMore.z,seed,soft,1.);
 vec4 q=uModel*vec4(P,1.);vP=q.xyz;mat3 m=mat3(uModel);vN=m*N;vD=m*D;gl_Position=uView*q;}
`;

/** Bill, mouth, eyes (uCaps 0, one matrix) and the legs' capsules (uCaps 1). */
export const HORN_VERT = `${FRAME}
uniform mat4 uPart; uniform float uCaps;
layout(location=0) in vec4 aPoint; layout(location=5) in float aPart; layout(location=1) in vec3 aNormal; layout(location=2) in vec4 aFrom; layout(location=3) in vec4 aTo; layout(location=4) in float aHorn;
out vec3 vN; out vec3 vP; out vec3 vO; flat out float vPart;
void main(){vec3 P,N;
 if(uCaps>.5){vec3 a=aFrom.xyz,b=aTo.xyz,d=normalize(b-a+1e-5),x=normalize(abs(d.y)<.9?cross(d,vec3(0,1,0)):cross(d,vec3(1,0,0))),z=cross(x,d);
  float r=mix(aFrom.w,aTo.w,aPoint.y);vec3 e=x*cos(aPoint.x)+z*sin(aPoint.x);
  P=mix(a,b,aPoint.y)+e*(r*aPoint.z)+d*(r*aPoint.w);N=normalize(e*max(aPoint.z,.05)+d*aPoint.w);vPart=4.+aHorn;vO=vec3(aPoint.y,aPoint.x,length(b-a));
 }else{P=(uPart*vec4(aPoint.xyz,1.)).xyz;N=mat3(uPart)*aNormal;vPart=aPart;vO=aPoint.xyz;}
 vec4 q=uModel*vec4(P,1.);vP=q.xyz;vN=mat3(uModel)*N;gl_Position=uView*q;}
`;

/** Cold snow light from the upper left, a blue rim from behind, a breath of red from the dragon's eyes; and the blades that can stand in front of him. */
const LIGHT = `#version 300 es
precision highp float;
uniform vec3 uEye; uniform vec4 uRed; uniform vec4 uBehind; uniform vec4 uPic; uniform sampler2D uMask; uniform float uDim; uniform float uUnit;
out vec4 outColor;
const vec3 KEY=vec3(-.5,.66,.52), KEYC=vec3(1.2,1.36,1.56);
const vec3 RIMA=vec3(.62,.42,-.66), RIMB=vec3(-.72,.35,-.6);
const vec3 RIMC=vec3(.46,.64,.95);
vec3 sky(vec3 d){return mix(vec3(.010,.013,.020),vec3(.20,.25,.34),smoothstep(-.35,1.,d.y))+vec3(.55,.66,.85)*pow(max(dot(d,normalize(KEY)),0.),6.);}
/** Red from the photo's eyes: strength falls with distance (in bird heights). */
vec3 red(vec3 P,vec3 N,float wrap){vec3 l=uRed.xyz-P;float d=length(l)/uUnit;return vec3(1.,.13,.035)*uRed.w*max(0.,(dot(N,normalize(l))+wrap)/(1.+wrap))/(2.4+.09*d*d);}
void done(vec3 c,vec3 P){c*=uDim;c=1.-exp(-c*1.9);c=pow(max(c,0.),vec3(1./2.2));float a=1.;
 if(P.z<uBehind.x)a-=uBehind.y*texture(uMask,gl_FragCoord.xy*uPic.xy+uPic.zw).r;
 outColor=vec4(c*a,a);}
`;

export const FEATHER_FRAG = `${LIGHT}
in vec3 vN; in vec3 vD; in vec3 vP; in vec2 vUv; in vec4 vInk;
/** Light on barbs lies across them, like on hair: a soft streak that slides as he turns. */
float strand(vec3 b,vec3 L,vec3 V,float p){float t=dot(b,normalize(L+V));return pow(max(1.-t*t,0.),p);}
void main(){
 vec3 V=normalize(uEye-vP),N=normalize(vN),D=normalize(vD);if(dot(N,V)<0.)N=-N;
 vec3 S=normalize(cross(N,D));float u=vUv.x,v=vUv.y,soft=vInk.z,quill=vInk.w;
 float px=fwidth(u);                       // under about 5 px across a feather loses its detail first
 float near=1.-smoothstep(.18,.6,px);
 vec3 barb=normalize(D*mix(.75,1.,soft)+S*sign(u)*.66*(1.-soft)*near);
 vec3 L=normalize(KEY),A=normalize(RIMA),B=normalize(RIMB);
 float kd=max(dot(N,L)*.75+.25,0.),fres=pow(1.-max(dot(N,V),0.),3.);
 // Black, but blue-violet where the light grazes it; no two feathers quite the same.
 float hue=clamp(.5+.55*(vInk.y-.5)*mix(1.,.35,soft)+.35*N.y-.25*u*near,0.,1.);
 vec3 sheen=mix(vec3(.13,.24,.62),vec3(.36,.24,.66),hue);
 float ao=vInk.x*mix(.22,1.,smoothstep(.0,.7,v+quill*.22))*mix(1.,smoothstep(-1.15,-.25,u),.6*near*(1.-soft));
 // The rounded tip catches a pale line; the shaft is a hair of light on the long ones.
 float edge=smoothstep(.6,1.,abs(u))*near*(1.-soft)*.5+smoothstep(.82,1.,v)*(1.-soft)*.7*smoothstep(.6,.25,px);
 float shaft=quill*(1.-soft)*smoothstep(.1+px,.0,abs(u))*near*smoothstep(1.,.7,v);
 float gloss=1.+(vInk.y-.5)*mix(.8,.3,soft);
 float lit=smoothstep(-.1,.8,dot(N,L));
 float sk=strand(barb,L,V,26.)*lit,wide=strand(barb,L,V,5.)*lit;
 vec3 c=vec3(.0032,.0034,.0045)*(sky(N)*2.4+KEYC*kd*1.6);
 c+=sheen*KEYC*(sk*.15+wide*.009)*gloss;
 c+=vec3(.8,.9,1.)*pow(sk,3.)*.24*gloss*(1.-.5*soft);
 float ra=strand(barb,A,V,9.)*smoothstep(.05,.8,dot(N,A)),rb=strand(barb,B,V,9.)*smoothstep(.05,.8,dot(N,B));
 c+=RIMC*(ra*.30+rb*.42)*(.12+.88*fres)*gloss;
 c+=sky(reflect(-V,N))*mix(sheen,vec3(1.),.35)*(.007+.2*fres)*gloss;
 c*=ao;c+=c*edge*1.7+vec3(.006,.0075,.010)*(shaft*1.3+edge*.9)*ao*(.3+lit);
 c+=red(vP,N,0.)*(vec3(.004)+.07*strand(barb,normalize(uRed.xyz-vP),V,8.))*(.10+1.9*fres)*ao+red(vP,N,.35)*.03*fres*ao;
 done(c,vP);}
`;

export const HORN_FRAG = `${LIGHT}
uniform vec4 uLook; // blink, white, gape
in vec3 vN; in vec3 vP; in vec3 vO; flat in float vPart;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float ggx(vec3 N,vec3 V,vec3 L,float a){vec3 H=normalize(L+V);float h=max(dot(N,H),0.),d=h*h*(a*a-1.)+1.;return a*a/(3.14*d*d)*max(dot(N,L),0.);}
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);
 vec3 L=normalize(KEY),A=normalize(RIMA),B=normalize(RIMB);float fres=pow(1.-max(dot(N,V),0.),4.);
 if(vPart>2.5&&vPart<3.5){ // the eye: dark brown, wet, one window in it
  vec3 o=normalize(vO-vec3(.056,.026,sign(vO.z)*.069)),ax=normalize(vec3(.34,.06,sign(vO.z)));float r=length(o-ax*dot(o,ax))/max(dot(o,ax),.05);
  vec3 iris=mix(vec3(.05,.026,.014),vec3(.012,.007,.005),smoothstep(.5,.95,r))*(.8+.5*noise(o.yx*30.));iris*=smoothstep(.40,.52,r);
  vec3 c=iris*(sky(N)*3.+max(dot(N,L),0.)*1.6);
  float lid=smoothstep(.72,.98,r);c=mix(c,vec3(.006,.0065,.008),lid);
  vec3 film=vec3(.30,.36,.42)*(.25+.8*max(dot(N,L)*.6+.4,0.));c=mix(c,film,smoothstep(1.-uLook.x*2.1-.15,1.-uLook.x*2.1+.15,-o.x*.9+.1)*step(.01,uLook.x));
  vec3 milk=vec3(.62,.72,.80)*(.45+.6*max(dot(N,L),0.))*(1.-.35*smoothstep(.2,.8,r));c=mix(c,milk,uLook.y*(1.-lid*.6));
  vec3 H=normalize(normalize(vec3(-.42,.62,.75))+V);float w=1.-smoothstep(.13,.21,acos(clamp(dot(N,H),-1.,1.)));
  c*=1.-.75*smoothstep(.15,.75,o.y);
  c+=vec3(.95,1.02,1.1)*w*2.2*(1.-uLook.x*.8)+sky(reflect(-V,N))*(.04+.3*fres)*(1.-lid);
  c+=vec3(1.,.12,.03)*uRed.w*pow(max(dot(reflect(-V,N),normalize(uRed.xyz-vP)),0.),90.)*.3;
  done(c,vP);return;}
 vec3 base;float a;float ao=1.;
 if(vPart<2.5){ // horn: charcoal, a dull polish, fine lines along it, paler worn edge
  float g=noise(vec2(vO.x*26.,vO.y*170.))*.6+noise(vec2(vO.x*70.,vO.z*220.))*.4;
  base=vec3(.010,.0105,.0125)*(.7+.6*g);a=.34+.16*g;
  ao=mix(.35,1.,smoothstep(.075,.13,vO.x));
  if(vPart<.5)base=mix(base,vec3(.035,.008,.008),smoothstep(-.006,-.0095,vO.y)*smoothstep(.27,.2,vO.x)*min(1.,uLook.z*3.));
 }else{float h=vPart-4.;base=vec3(.0052,.0054,.0064)*(.75+.5*noise(vec2(vO.x*vO.z*170.,vO.y*1.5)));a=.42;
  // scutes
  float s=fract(vO.x*vO.z*62.);if(h>.3&&h<.95){base*=.55+.6*smoothstep(0.,.3,s);N=normalize(N+normalize(vec3(0.,.4,0.))*(.5-s)*.35);}}
 vec3 c=base*(sky(N)*2.2+KEYC*max(dot(N,L)*.8+.2,0.)*1.9);
 c+=KEYC*.05*ggx(N,V,L,a)+RIMC*(ggx(N,V,A,a*1.2)*.07+ggx(N,V,B,a*1.2)*.09);
 c+=sky(reflect(-V,N))*(.02+.35*fres);c+=red(vP,N,0.)*(.004+.10*fres);
 done(c*ao,vP);}
`;

/** Snow, the soft shadow on the letters, breath: round points in the same space. */
export const POINT_VERT = `#version 300 es
precision highp float;
uniform mat4 uView; uniform float uScale; uniform float uFar;
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aLook; out float vA; flat out float vK;
void main(){gl_Position=uView*vec4(aAt.x,-aAt.y,aAt.z,1.);float s=aAt.w*uScale/max(.1,1.-aAt.z/uFar);gl_PointSize=clamp(s,1.,512.);vA=aLook.x*min(1.,s);vK=aLook.y;}
`;
export const POINT_FRAG = `#version 300 es
precision mediump float;
in float vA; flat in float vK; out vec4 outColor;
void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);
 if(vK<.5){float a=smoothstep(1.,.15,d)*vA;outColor=vec4(vec3(.82,.88,.97)*a,a);}
 else if(vK<1.5){float a=exp(-d*3.2)*smoothstep(1.,.6,d)*vA;outColor=vec4(0.,0.,0.,a);}
 else{float a=exp(-d*2.6)*smoothstep(1.,.5,d)*vA;outColor=vec4(vec3(.62,.70,.82)*a,a*.6);}}
`;
