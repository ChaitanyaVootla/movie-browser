/** The moth on the GPU: coat and limbs, the bending wings, its shade on the letters, the dust of its scales. One output each. */
import { BONES } from "./anatomy";
import { RING } from "./wing-shape";

/** One block, sent with one call. Its order is `VIEW_AT` in stage.ts. */
export const VIEW_SIZE = 11;
const VIEW = `#version 300 es
precision highp float;precision highp int;
uniform highp vec4 uC[${VIEW_SIZE}];
#define uWin uC[0]
#define uEye uC[1].xyz
#define uPx uC[1].w
#define uKeyDir uC[2].xyz
#define uSize uC[2].w
#define uKeyC uC[3].xyz
#define uTime uC[3].w
#define uSky uC[4].xyz
#define uRimDir uC[5].xyz
#define uRimC uC[6].xyz
#define uInk uC[7]
// The raking light: a point on its middle line, its direction across, one over its half width.
#define uBeam uC[8]
#define uAir uC[9].xyz
#define uBack uC[9].w
// Text below: nothing is drawn over it. y where it starts, how soft.
#define uKeep uC[10].x
#define uBeamK uC[10].y
vec2 seen(vec3 p){return vec2(uEye.x+(p.x-uEye.x)*uEye.z/(uEye.z-p.z),-(uEye.y+(p.y-uEye.y)*uEye.z/(uEye.z-p.z)));}
vec4 onto(vec3 p,vec2 l){return vec4((l.x-uWin.x)/uWin.z*2.-1.,1.-(l.y-uWin.y)/uWin.w*2.,-p.z/2400.,1.);}
float beam(vec2 l){float d=dot(l-uBeam.xy,uBeam.zw)*uBeamK;return exp(-d*d);}
vec3 keyAt(vec2 l){return uKeyC*(.5+.85*beam(l));}
`;
const TONE = `
vec3 tone(vec3 c){c=c*(1.+c*.12)/(1.+c*.9);return pow(c,vec3(1./2.2));}
`;
/** The letters hide what is behind them, and the lines of text below stay clear. */
const HIDE = `uniform sampler2D sInk;
float ink(vec2 l){vec2 u=(l-uInk.xy)/uInk.zw;return any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))?0.:textureLod(sInk,u,0.).r;}
float shown(vec2 l,float z){float a=1.-smoothstep(uKeep-10.,uKeep,l.y);if(z<uBack)a*=1.-ink(l);return a;}
`;

/** One strand: bent, no width at the tip; or a round part (shaded as a tube). `aT` = (share along it, side). */
export const COAT_VS = `${VIEW}
layout(location=0) in vec2 aT;layout(location=1) in vec3 aP;layout(location=2) in vec3 aN;layout(location=3) in vec3 aD;layout(location=4) in vec4 aM;layout(location=5) in vec4 aC;layout(location=6) in float aBone;
uniform highp vec4 uBone[${BONES * 3}];
out vec3 vC;out vec2 vL;out vec4 vS;out vec3 vF;out vec3 vG;
vec3 at(vec3 p){int k=int(aBone+.5)*3;vec4 q=vec4(p,1.);return vec3(dot(uBone[k],q),dot(uBone[k+1],q),dot(uBone[k+2],q));}
vec3 way(vec3 v){int k=int(aBone+.5)*3;return normalize(vec3(dot(uBone[k].xyz,v),dot(uBone[k+1].xyz,v),dot(uBone[k+2].xyz,v)));}
void main(){float t=aT.x,l=aM.x*uSize;vec3 root=at(aP),D=way(aD),V=normalize(uEye-root),L=uKeyDir;bool tube=aC.a>1.5;
 if(tube){vec3 p=root+D*l*t,side=normalize(cross(D,V)),front=cross(side,D);
  // Round at both ends.
  float e=min(t,1.-t)*l,r=aM.y*uSize*.5;float w=r*(e<r?sqrt(max(0.,1.-(1.-e/r)*(1.-e/r)))*.7+.3:1.);
  p+=side*aT.y*w;vL=seen(p);gl_Position=onto(p-V*r*.4,vL);vC=aC.rgb;vS=vec4(side,aT.y);vF=front;vG=vec3(1.,aC.a-2.,p.z);return;}
 vec3 N=way(aN);float s=aM.z;
 // The air presses on the tips as it moves.
 vec3 lie=normalize(D+uAir*(1.-s)*1.1);
 vec3 p=root+l*(N*mix(t*.55-t*t*.25,t*.2,s)+lie*mix(t*t*.5+t*.42,t*.95,s));
 vec3 T=normalize(N*mix(.55-t*.5,.2,s)+lie*mix(t+.42,.95,s));
 vec3 side=normalize(cross(T,V));float w=max(aM.y*uSize,1.05/uPx)*(1.-t*t*.88)*.5;
 // Thinner than two pixels a strand cannot be told from its neighbour: then they share a shade, or the coat turns to sand.
 float fine=smoothstep(.7,2.6,aM.y*uSize*uPx);
 p+=side*aT.y*w;vL=seen(p);gl_Position=onto(p,vL);
 vec3 coat=aC.rgb*mix(1.,.7+.6*aM.w,mix(.4,1.,fine)),K=keyAt(vL);
 float nl=dot(N,L),wrap=clamp((nl+.35)/1.35,0.,1.),tl=dot(T,L),dif=sqrt(max(0.,1.-tl*tl))*wrap;vec3 H=normalize(L+V);float th=dot(T,H),sp=sqrt(max(0.,1.-th*th)),edge=1.-abs(dot(N,V)),back=max(dot(N,uRimDir)+.3,0.);
 vec3 c=coat*(K*dif*1.25+uSky*(.75+.25*N.y)+uRimC*back*.4);
 c+=K*wrap*(pow(sp,40.)*.05+pow(sp,10.)*coat*.5)*t;
 // Light comes through the tips at the edge of the body.
 c+=(uRimC*back*.7+K*clamp(nl+.5,0.,1.)*.3)*edge*edge*t*(coat*1.5+vec3(.05,.04,.028));
 c*=mix(1.-aC.a*mix(.7,1.1,fine),1.,smoothstep(0.,.7,t));vC=max(c,0.);vS=vec4(0);vF=vec3(0);vG=vec3(0.,0.,p.z);}`;
export const COAT_FS = `${VIEW}
in vec3 vC;in vec2 vL;in vec4 vS;in vec3 vF;in vec3 vG;out vec4 o;
${TONE}${HIDE}
void main(){vec3 c=vC;if(vG.x>.5){float a=vS.w;vec3 N=normalize(vS.xyz*a+vF*sqrt(max(0.,1.-a*a))),V=normalize(vF),L=uKeyDir,K=keyAt(vL);
  float nl=dot(N,L);c=vC*(K*clamp((nl+.2)/1.2,0.,1.)+uSky+uRimC*max(dot(N,uRimDir),0.)*.5);
  float s=max(dot(N,normalize(L+V)),0.);c+=K*(pow(s,18.)*.05+pow(s,70.)*1.2*vG.y)*step(0.,nl)+uRimC*pow(1.-max(dot(N,V),0.),3.)*max(dot(N,uRimDir)+.2,0.)*.25;}
 float a=shown(vL,vG.z);if(a<.01)discard;o=vec4(tone(c)*a,a);}`;

/** A wing: a flat sheet that bends along and across, twists, ripples, and before it is filled lies in folds. */
export const WING_VS = `${VIEW}
layout(location=0) in vec2 aG;layout(location=1) in vec4 iX;layout(location=2) in vec4 iY;layout(location=3) in vec4 iZ;layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;layout(location=6) in vec4 iC;
uniform vec4 uBox[2];uniform vec4 uPart[2];
out vec2 vUv;out vec2 vW;out vec2 vL;out vec3 vN;out vec3 vP;out vec4 vI;
vec3 sheet(vec2 w){float f=iA.z,c=iA.w,s0=iC.y;
 float gx=mix(.2,1.,smoothstep(0.,1.,f*1.75-w.x*.75)),gy=mix(.32,1.,smoothstep(0.,1.,f*1.85-.85*(w.x*.55+abs(w.y)*.8)));
 vec2 q=vec2(w.x*gx,w.y*gy);float b=iB.x,x=q.x*(1.-b*b*q.x*q.x/6.),behind=max(0.,.06-q.y),z=.5*b*q.x*q.x;
 z-=iB.y*q.x*(q.y-.05);z+=iB.z*behind*behind*1.5;z+=iB.w*sin(w.x*8.+w.y*9.+s0*6.)*behind*.3;
 float a=atan(w.y-.1,w.x+.12),r=length(w);z+=.006*sin(a*44.)*r;
 if(c>.001){z+=c*(.05*sin(a*21.+s0*5.)*r+.045*sin(w.x*23.+2.6*sin(w.y*15.+s0))+.03*sin(w.y*37.+w.x*11.+s0*3.));z-=c*.16*r*r;x-=c*.05*sin(w.y*19.+s0*4.)*r;}
 return vec3(x,q.y,z);}
vec3 put(vec3 p){vec4 q=vec4(p,1.);return vec3(dot(iX,q),dot(iY,q),dot(iZ,q));}
void main(){int k=int(iA.x+.5);vec2 w=uBox[k].xy+aG*uBox[k].zw;w.x=max(w.x,-.03);
 vec3 a=sheet(w),b=sheet(w+vec2(.02,0.)),c=sheet(w+vec2(0.,.02));vec3 p=put(a),n=cross(put(b)-p,put(c)-p);
 vN=normalize(n)*iA.y;vP=p;vL=seen(p);vW=w;vI=iC;if(k==1)vI.y+=10.;vUv=uPart[k].xy+vec2(aG.x,1.-aG.y)*uPart[k].zw;gl_Position=onto(p,vL);
 // The hind wing stays under the fore wing (over it, seen from below), also where both bend.
 if(k==1)gl_Position.z+=clamp(dot(normalize(n),normalize(uEye-p))*iA.y*5.,-1.,1.)*.12*uSize/2400.;}`;
export const WING_FS = `${VIEW}
in vec2 vUv;in vec2 vW;in vec2 vL;in vec3 vN;in vec3 vP;in vec4 vI;out vec4 o;
uniform sampler2D sWing;
${TONE}${HIDE}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){vec4 t=texture(sWing,vUv);float a=t.a;bool hind=vI.y>9.;
 // One wing is ragged: a tear at its margin.
 float rag=hind?vI.y-10.:vI.y;
 if(rag>.5){vec2 m=hind?vec2(.53,-.655):vec2(.885,-.165);vec2 d=(vW-m)*(hind?vec2(1.7,1.):vec2(1.,1.9));float r=length(d)-.062+.016*sin(atan(d.y,d.x)*7.);a*=smoothstep(-.004,.008,r);t.rgb*=smoothstep(-.004,.008,r);}
 float vis=shown(vL,vP.z)*vI.w;if(a*vis<.01)discard;
 vec3 alb=pow(max(t.rgb/max(t.a,.01),0.),vec3(2.2)),N=normalize(vN),V=normalize(uEye-vP),L=uKeyDir,K=keyAt(vL)*vI.x;
 float face=dot(N,V),lum=dot(alb,vec3(.3,.6,.1));
 // Its under side is paler and greyer.
 if(face<0.){N=-N;alb=mix(alb,vec3(1.05,.95,.8)*(lum*.8+.05),.5);}
 float nl=dot(N,L),lit=clamp((nl+.18)/1.18,0.,1.),through=clamp(-nl,0.,1.);
 // Scales lie like tiles, each a little askew: some catch the light.
 float cell=max(1.4/uPx,uSize*.011);vec2 g=floor(vW*uSize/cell);float tilt=h2(g);vec3 M=normalize(N+(vec3(h2(g+7.),h2(g+19.),h2(g+31.))-.5)*.75),H=normalize(L+V);
 float glint=pow(max(dot(M,H),0.),26.)*step(-.1,nl);
 vec3 c=alb*(K*lit*1.2+K*through*vec3(.5,.34,.2)+uSky*(.8+.2*N.y)+uRimC*max(dot(N,uRimDir),0.)*.45);
 c+=K*glint*(.1+alb*.8)*(.4+tilt)*.5;
 c+=(K*.28+uRimC*.4)*alb*pow(1.-abs(face),2.5);
 // Shown on purpose, the pale rings are what is seen.
 if(hind&&vI.z>0.){float d=abs(length(vW-vec2(${RING.x},${RING.y}))-${RING.r}),w=${RING.wide};c+=vI.z*(vec3(1.05,.92,.68)*smoothstep(w,w*.45,d)+vec3(.42,.27,.13)*exp(-d*d*160.)*.35);}
 float pane=t.a>.98?0.:smoothstep(.75,.45,t.a);
 c=mix(c,c*.5+K*pow(max(dot(N,H),0.),30.)*.9,pane);
 a*=vis;o=vec4(tone(c)*a,a);}`;

/** Its soft shade on the letters. */
export const SHADE_VS = `${VIEW}
layout(location=0) in vec2 aG;out vec2 vL;
void main(){vL=uInk.xy+aG*uInk.zw;gl_Position=onto(vec3(0.),vL);}`;
export const SHADE_FS = `${VIEW}
in vec2 vL;out vec4 o;uniform vec4 uBlob[5];uniform float uDark[5];
${HIDE}
void main(){float k=1.;for(int i=0;i<5;i++){vec2 d=(vL-uBlob[i].xy)/max(uBlob[i].zw,vec2(1.));k*=1.-uDark[i]*exp(-dot(d,d));}
 float a=(1.-k)*ink(vL);if(a<.004)discard;o=vec4(0.,0.,0.,a);}`;

/** Scales in the air: thrown, stopped at once, then sinking; each turns and flashes in the raking light. */
export const DUST_VS = `${VIEW}
layout(location=0) in vec4 aP;layout(location=1) in vec4 aV;layout(location=2) in vec2 aS;out float vA;out vec3 vC;out vec2 vL;
void main(){float age=uTime-aP.w,life=aV.w;if(age<0.||age>life){gl_Position=vec4(9.,9.,9.,1.);gl_PointSize=0.;vA=0.;vC=vec3(0.);vL=vec2(0.);return;}
 float s=aS.y,drag=2.6;vec3 p=aP.xyz+aV.xyz*(1.-exp(-drag*age))/drag;
 p.y-=uSize*(.13+.12*fract(s*7.))*(age-(1.-exp(-age*1.6))/1.6);p.x+=uSize*.05*sin(age*(1.1+s)+s*30.)*min(age,1.);
 vL=seen(p);gl_Position=onto(p,vL);gl_PointSize=max(1.5,aS.x*uPx);
 float flash=pow(abs(sin(age*(1.6+2.6*fract(s*13.))+s*40.)),7.),fade=smoothstep(0.,.06,age)*smoothstep(life,life*.55,age);
 float b=beam(vL);vA=fade*(.1+.9*b)*(.22+1.25*flash);vC=mix(vec3(.93,.8,.58),vec3(.95,.55,.28),step(.8,fract(s*5.)));}`;
export const DUST_FS = `${VIEW}
in float vA;in vec3 vC;in vec2 vL;out vec4 o;
${HIDE}
void main(){vec2 d=gl_PointCoord*2.-1.;float a=vA*smoothstep(1.,.25,dot(d,d))*shown(vL,1.);if(a<.01)discard;a=min(a,1.);o=vec4(vC*a,a*.75);}`;
