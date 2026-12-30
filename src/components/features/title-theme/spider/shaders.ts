/** The spider, hair by hair; its image in the glass; its shadow. Lit by the bright glass of the picture. */
import { BONES } from "./anatomy";

/** One block, sent with one call. Its order is `PACK_AT` in stage.ts. */
const VIEW = `#version 300 es
precision highp float;precision highp int;
uniform highp vec4 uC[12];
#define uWin uC[0]
#define uEye uC[1].xyz
#define uPx uC[1].w
#define uKeyDir uC[2].xyz
#define uKeyC uC[3].xyz
#define uSky uC[4].xyz
#define uBounce uC[5].xyz
#define uRimDir uC[6].xyz
#define uRimC uC[7].xyz
#define uInk uC[8]
#define uFloor uC[9].x
#define uSize uC[9].y
#define uMirror uC[9].z
#define uAlpha uC[9].w
#define uChest uC[10]
#define uBelly uC[11]
// A real lens in front of the pane, off to the side: what stands out from the glass moves away from the middle of the hero.
vec4 place(vec3 p,out vec2 layer){float z=uMirror>.5?-p.z:p.z,k=uEye.z/(uEye.z-z);vec2 q=uEye.xy+(p.xy-uEye.xy)*k;layer=vec2(q.x,-q.y);
 return vec4((layer.x-uWin.x)/uWin.z*2.-1.,1.-(layer.y-uWin.y)/uWin.w*2.,-z/1600.,1.);}
vec3 eyeWay(vec3 p){vec3 e=uEye;if(uMirror>.5)e.z=-e.z;return normalize(e-p);}
`;
const BONED = `
layout(location=5) in float aBone;
uniform highp vec4 uBone[${BONES * 3}];
vec3 at(vec3 p){int k=int(aBone+.5)*3;vec4 q=vec4(p,1.);return vec3(dot(uBone[k],q),dot(uBone[k+1],q),dot(uBone[k+2],q));}
vec3 way(vec3 v){int k=int(aBone+.5)*3;return normalize(vec3(dot(uBone[k].xyz,v),dot(uBone[k+1].xyz,v),dot(uBone[k+2].xyz,v)));}
`;
/** Film-like curve and the screen's gamma. */
const LIGHT = `
vec3 tone(vec3 c){c*=1.2;c=c*(1.+c*.14)/(1.+c);return pow(c,vec3(1./2.2));}
// The two halves of the body stand in the legs' light.
float ball(vec3 p,vec3 L,vec4 b){vec3 d=b.xyz-p;float t=dot(d,L);if(t<b.w*.6)return 1.;return 1.-.75*smoothstep(b.w*1.2,b.w*.5,length(d-L*t));}
float open(vec3 p){return mix(.42,1.,smoothstep(0.,.3*uSize,p.z-uFloor));}
`;
const INK = `uniform sampler2D sInk;
float ink(vec2 q){vec2 u=(q-uInk.xy)/max(uInk.zw,vec2(1));return any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?0.:textureLod(sInk,u,0.).r;}
// The letters stand before the glass: no mirror image on them.
vec4 finish(vec3 c,vec2 layer,float high){if(uMirror<.5)return vec4(c,1.);float a=uAlpha*exp(-high/(1.5*uSize))*(1.-ink(layer));if(a<.01)discard;return vec4(c*vec3(1.,.86,.7)*a,a);}
`;

export const SOLID_VS = `${VIEW}${BONED}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aKind;
out vec3 vP; out vec3 vN; out vec3 vC; out float vKind; out vec2 vL;
void main(){vP=at(aP);vN=way(aN);vC=aC;vKind=aKind;gl_Position=place(vP,vL);}`;

export const SOLID_FS = `${VIEW}
in vec3 vP; in vec3 vN; in vec3 vC; in float vKind; in vec2 vL; out vec4 o;
${LIGHT}${INK}
void main(){vec3 N=normalize(vN),V=eyeWay(vP),L=uKeyDir,H=normalize(L+V);float nl=dot(N,L),nv=max(dot(N,V),0.),ao=open(vP);
 float sh=ball(vP,L,uChest)*ball(vP,L,uBelly);
 vec3 amb=mix(uBounce,uSky,clamp(N.z*.5+.5+N.y*.12,0.,1.))*ao,c;
 if(vKind>.5&&vKind<1.5){ // a wet eye: black, with the bright glass and the room in it
  vec3 R=reflect(-V,N);float f=.04+.8*pow(1.-nv,4.),up=dot(R,L);
  vec3 room=mix(uBounce*.8,uSky*1.6,smoothstep(-.3,.5,R.z))+uKeyC*(smoothstep(.9,.965,up)*.9+pow(max(up,0.),7.)*.05);
  c=vec3(.006,.004,.003)+room*f+uKeyC*smoothstep(.955,.985,up)*1.5+uSky*4.*smoothstep(.93,.97,dot(R,normalize(vec3(-.45,.55,.7))));
 }else{
  float wrap=clamp((nl+.25)/1.25,0.,1.),gloss=vKind>1.5?.5:.12;
  c=vC*(uKeyC*wrap*sh+amb*1.1+uRimC*max(dot(N,uRimDir),0.)*.5);
  c+=(uKeyC*sh*pow(max(dot(N,H),0.),vKind>1.5?46.:18.)*step(0.,nl)+uRimC*pow(1.-nv,3.)*max(dot(N,uRimDir)+.3,0.))*gloss;
 }
 o=finish(tone(c),vL,vP.z);}`;

/** One strand: bent, no width at the tip. `aT` = (share along it, side). */
export const HAIR_VS = `${VIEW}${BONED}
layout(location=0) in vec2 aT; layout(location=1) in vec3 aP; layout(location=2) in vec3 aN; layout(location=3) in vec3 aD; layout(location=4) in vec4 aM; layout(location=6) in vec4 aC;
out vec3 vC; out vec2 vL; out float vHigh;
${LIGHT}
void main(){float t=aT.x,l=aM.x*uSize;vec3 root=at(aP),N=way(aN),D=way(aD),V=eyeWay(root);
 // It leaves the skin steeply and then lies along; a stiff one stands straight.
 float s=aM.z;vec3 p=root+l*(N*mix(t*.5-t*t*.22,t*.25,s)+D*mix(t*t*.5+t*.45,t*.92,s));
 vec3 T=normalize(N*mix(.5-t*.44,.25,s)+D*mix(t+.45,.92,s));
 vec3 S=uMirror>.5?vec3(T.xy,-T.z):T,W=uMirror>.5?vec3(V.xy,-V.z):V;
 vec3 side=normalize(cross(S,W));if(uMirror>.5)side.z=-side.z;
 float w=max(aM.y*uSize,1.1/uPx)*(1.-t*t*.9)*.5;
 // Thinner than two pixels a strand cannot be told from its neighbour: then they share a shade, or the coat turns to sand.
 float fine=smoothstep(.7,2.4,aM.y*uSize*uPx);
 gl_Position=place(p+side*aT.y*w,vL);vHigh=p.z;
 vec3 coat=aC.rgb*mix(1.,.72+.56*aM.w,mix(.45,1.,fine));vec3 L=uKeyDir;float ao=open(root);
 float sh=ball(root,L,uChest)*ball(root,L,uBelly),nl=dot(N,L),wrap=clamp((nl+.32)/1.32,0.,1.);
 float tl=dot(T,L),dif=sqrt(max(0.,1.-tl*tl))*wrap;vec3 H=normalize(L+V);float th=dot(T,H),sp=sqrt(max(0.,1.-th*th)),edge=1.-abs(dot(N,V));
 vec3 amb=mix(uBounce,uSky,clamp(N.z*.5+.5+N.y*.12,0.,1.))*ao;
 float back=max(dot(N,uRimDir)+.35,0.);
 vec3 c=coat*(uKeyC*sh*dif*1.25+amb*1.2+uRimC*back*.5);
 c+=uKeyC*sh*wrap*(pow(sp,46.)*.055+pow(sp,11.)*coat*.55)*t;
 // Light comes through the tips where they stand off against the bright glass.
 c+=(uRimC*back*.55+uKeyC*sh*clamp(nl+.5,0.,1.)*.28)*edge*edge*t*(coat*1.6+vec3(.07,.045,.022));
 c*=mix(1.-aC.a*mix(.75,1.15,fine),1.,smoothstep(0.,.65,t));vC=tone(max(c,0.));}`;
export const HAIR_FS = `${VIEW}
in vec3 vC; in vec2 vL; in float vHigh; out vec4 o;
${INK}
void main(){o=finish(vC,vL,vHigh);}`;

/** Its shadow: the whole body laid flat along the light, several times a little apart, softer the higher the part is. */
export const SHADE_VS = `${VIEW}${BONED}
layout(location=0) in vec3 aP; uniform vec4 uLay; out vec2 vL; out float vHigh;
void main(){vec3 p=at(aP);float h=max(p.z-uFloor,0.);p.xy+=(uLay.xy+uLay.zw)*h;vHigh=h;p.z=uFloor;gl_Position=place(p,vL);gl_Position.z=uChest.w;}`;
export const SHADE_FS = `${VIEW}
in vec2 vL; in float vHigh; out vec4 o;
${INK}
void main(){float a=uAlpha*exp(-vHigh/(.9*uSize))*mix(.5,1.,ink(vL));o=vec4(0,0,0,a);}`;
