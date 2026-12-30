/** Leather with years on it, waxed thread, rubbed brass, the padded lining; and the light inside, too bright to see into. */
import { CAMERA, GAP, HEAD, MEN, NOISE, PHOTO } from "./glsl";
import { CORNER, FOOT, HX, HZ, INSET, LID, RIM } from "./shape";

const f = (n: number) => n.toFixed(5);

export const CASE_VERTEX = `${HEAD}
layout(location=0) in vec3 aAt;layout(location=1) in vec3 aOut;layout(location=2) in vec3 aAlong;layout(location=3) in vec2 aOwn;layout(location=4) in vec2 aIs;
uniform vec4 uView[4];uniform vec4 uPart[15];uniform float uFlip;
out vec3 vAt;out vec3 vOut;out vec3 vAlong;out vec3 vLocal;out vec2 vOwn;flat out float vIs;
void main(){
  int i=int(aIs.y)*3;
  vec4 a=uPart[i],b=uPart[i+1],c=uPart[i+2];
  vec4 p=vec4(aAt,1.);
  vAt=vec3(dot(a,p),dot(b,p),dot(c,p));
  vOut=vec3(dot(a.xyz,aOut),dot(b.xyz,aOut),dot(c.xyz,aOut));
  vAlong=vec3(dot(a.xyz,aAlong),dot(b.xyz,aAlong),dot(c.xyz,aAlong));
  vLocal=aAt;vOwn=aOwn;vIs=aIs.x;
  gl_Position=mat4(uView[0],uView[1],uView[2],uView[3])*vec4(vAt.x,vAt.y*uFlip,vAt.z,1.);
}`;

export const CASE_FRAGMENT = `${HEAD}
in vec3 vAt;in vec3 vOut;in vec3 vAlong;in vec3 vLocal;in vec2 vOwn;flat in float vIs;
uniform sampler2D uHide,uMarks;
/** The eye in the case's own space, and the lid's angle. */
uniform vec4 uEye;uniform float uTime,uSeams,uDim,uFlip,uLinear;
out vec4 o;
${NOISE}${CAMERA}${PHOTO}${GAP}
#define IS(k) (abs(vIs-k)<.5)
const vec3 KEY=normalize(vec3(-.62,.62,.52));
const vec3 KEYLIGHT=vec3(1.,.95,.87)*1.9;

/** The room as something shiny sees it: the still in front of it, a tall window behind us on the left, else dark. */
vec3 around(vec3 p,vec3 r,float rough,float spill){
  vec3 c=vec3(.016,.015,.012)*(1.+r.y);
  if(r.z<-.03){
    vec3 h=p+r*((${f(MEN)}-p.z)/r.z);vec2 u=inStill(onPage(h));
    float in_=S(-.05,.12,u.x)*S(1.05,.95,u.x)*S(-.25,.05,u.y)*S(1.1,.96,u.y);
    c+=lin(textureLod(uPhoto,clamp(u,0.,.99),2.5+rough*6.).rgb)*in_*S(-.03,-.3,r.z);
  }
  // Two tall panes with a bar between.
  vec3 x=normalize(cross(vec3(0.,1.,0.),KEY)),y=cross(KEY,x);
  float z=dot(r,KEY);
  if(z>.1){vec2 w=vec2(dot(r,x),dot(r,y))/z;float b=.03+rough*.55;
    float pane=S(.34+b,.34-b,abs(w.x))*S(.62+b,.62-b,abs(w.y))*(1.-.8*S(.03+b*.4,.0,abs(w.x))*step(rough,.4))*(1.-.7*S(.03+b*.4,.0,abs(w.y+.1))*step(rough,.4));
    c+=KEYLIGHT*pane*1.15/(1.+rough*3.);}
  c=mix(c,vec3(.02,.010,.006)+GOLD*spill*.10,S(.02,-.25-rough*.3,r.y));
  return c*uDim*1.5;
}
/** Way in from the outline (x) and along it (y), on the flat top. */
vec2 border(vec2 p){
  vec2 h=vec2(${f(HX)},${f(HZ)}),q=abs(p)-(h-${f(CORNER)});vec2 s=sign(p);
  if(q.x>0.&&q.y>0.)return vec2(${f(CORNER)}-length(q),atan(q.y,q.x)*${f(CORNER)}*.8+3.);
  return q.x>q.y?vec2(${f(CORNER)}-q.x,p.y):vec2(${f(CORNER)}-q.y,p.x);
}
const float PITCH=.0146;
/** One row of waxed thread: its height, and how near its needle holes are. */
vec2 sewn(float off,float along){
  float i=floor(along/PITCH),x=along-(i+.5)*PITCH;
  float jitter=(hash(vec2(i,floor(off*3.)))-.5)*.0007;
  vec2 q=vec2(max(0.,abs(x)-.0042),off+jitter+x*.06);
  float thread=sqrt(max(0.,1.-dot(q,q)/(.0021*.0021)));
  float hole=S(.0030,.0008,length(vec2(abs(x)-.0068,off+jitter)));
  return vec2(thread,hole);
}
struct Hide {float high;float thread;float hole;float edge;};
/** The worked surface of a leather panel: a sewn-down border, thread in its groove. e: way in from the edges, a: along them. */
Hide worked(float e0,float e1,float along){
  float e=min(e0,e1);
  vec2 s=sewn(e-.0165,along);
  float groove=S(.0052,.0,abs(e-.0165));
  float step_=S(.0265,.0235,e);
  float seam=S(.0022,.0,abs(e-.0262));
  return Hide(step_*.0013-groove*.0011-seam*.0011+s.x*.0021-s.y*.0014,s.x,s.y,e);
}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d);}
vec3 finish(vec3 c){return uLinear>.5?c:srgb(1.-exp(-c*1.45));}

void main(){
  if(uFlip<0.&&vAt.y<.0005)discard;
  vec3 N=normalize(vOut),T=normalize(vAlong-N*dot(N,vAlong)),B=cross(N,T);
  vec3 V=normalize(EYE-vAt);
  if(uFlip<0.)V=normalize(vec3(EYE.x,-EYE.y,EYE.z)-vAt);

  if(IS(7.)||IS(6.)){
    // Into the light: how far the eye looks through what fills the case before it meets something.
    vec3 v=normalize(uEye.xyz-vLocal);
    float a=uEye.w;vec3 P=vLocal;
    if(IS(6.)){vec2 r=vec2(P.y-${f(RIM)},P.z+${f(HZ)});P.yz=vec2(${f(RIM)}-r.x*0.+r.y*sin(a)+r.x*cos(a),-${f(HZ)}+r.y*cos(a)-r.x*sin(a));v=normalize(uEye.xyz-P);}
    vec3 nf=vec3(0.,cos(a*.5),sin(a*.5));nf=normalize(vec3(0.,1.-cos(a),sin(a)));
    float tf=dot(vec3(0.,${f(RIM)},${f(HZ - INSET)})-P,nf)/max(dot(v,nf),1e-3);
    float ts=((v.x>0.?1.:-1.)*${f(HX - INSET)}-P.x)/(abs(v.x)<1e-3?1e-3:v.x);
    float way=max(0.,min(tf,ts));
    float high=max(0.,P.y-${f(RIM)}),low=high+v.y*way;
    vec2 drift=vec2(P.x*5.+uTime*.05,P.z*6.-uTime*.09+high*8.);
    float smoke=noise(drift)*.6+noise(drift*2.3+4.)*.4;
    float thick=way*(6.+7.*smoke)*exp(-(high+low)*.5/.062)+(IS(7.)?4.:0.);
    if(IS(7.)){
      // How far the look goes on, down into it, before it meets the lining: short at the back, long in front.
      float tb=(P.z+${f(HZ - INSET)})/max(v.z,.05);
      float tl=(v.x>0.?P.x+${f(HX - INSET)}:${f(HX - INSET)}-P.x)/max(abs(v.x),1e-3);
      thick=min(tb,tl)*(2.2+2.6*smoke)+max(0.,way)*2.;
    }
    float veil=1.-exp(-thick);
    // Amber at the rims, gold further in, and one place too bright to look at.
    vec2 deep=(P.xz-vec2(-.05,.10))*vec2(1.7,3.);float heart=exp(-dot(deep,deep)*2.2)*(.45+.9*smoke);
    vec3 hot=mix(vec3(.62,.10,.006),vec3(2.1,.66,.085),S(.05,.9,veil*(.55+.65*smoke)))+vec3(1.9,1.05,.36)*heart;
    vec3 c=hot;
    if(IS(6.)){
      vec2 u=vOwn*mat2(.707,-.707,.707,.707)*17.;vec2 g=abs(fract(u)-.5);
      float pad=1.-pow(max(g.x,g.y)*2.,5.);
      vec2 s=sign(fract(u)-.5)*pow(g*2.,vec2(4.));
      vec3 n=normalize(N+(T*(s.x+s.y)-B*(s.x-s.y))*.4);
      float button=S(.09,.05,length(fract(u+.5)-.5));
      float lamp=four(vAt+N*.002,n,uGap[0].xyz,uGap[1].xyz,uGap[4].xyz,uGap[5].xyz)*3.4;
      vec3 satin=mix(vec3(.36,.050,.016),vec3(.70,.24,.055),.35*pad);
      c=satin*(lamp*uCore.w*vec3(1.,.66,.28)*(.35+.65*pad)+.02)+vec3(1.,.55,.2)*pow(max(0.,dot(reflect(-V,n),normalize(uCore.xyz-vAt))),14.)*1.2*uCore.w;
      c*=1.-.6*button;
      c=mix(c,hot,veil);
    }
    o=vec4(finish(c*min(1.25,.55+uCore.w*.5)),1.);
    return;
  }

  vec3 albedo;float rough,metal=0.,hollow=1.;vec3 shine=vec3(0.);
  vec3 L=vLocal;
  if(IS(0.)||IS(1.)||IS(2.)){
    bool flatTop=IS(2.);
    vec2 u=flatTop?vOwn:vOwn;
    float e0,e1,along;
    if(flatTop){vec2 b=border(vOwn);e0=b.x+.004;e1=9.;along=b.y;}
    else {along=vOwn.x;e0=IS(0.)?${f(RIM - 0.007)}-L.y:L.y-${f(RIM + 0.007)};e1=IS(0.)?L.y-${f(FOOT)}+.004:9.;if(IS(1.))e0-=.003;}
    Hide h=worked(e0,e1,along);
    const float E=.0004;
    vec2 g;
    if(flatTop){
      vec2 bx=border(vOwn+vec2(E,0.)),by=border(vOwn+vec2(0.,E));
      g=vec2(worked(bx.x+.004,9.,bx.y).high-h.high,worked(by.x+.004,9.,by.y).high-h.high);
      if(abs(bx.y-along)>.01||abs(by.y-along)>.01)g=vec2(0.);
    } else {
      float s=IS(0.)?-1.:1.;
      g=vec2(worked(e0,e1,along+E).high-h.high,worked(e0+s*E,e1-s*E,along).high-h.high);
    }
    g/=E;
    vec2 tile=(flatTop?u:vec2(u.x,u.y+.31*vIs))*2.1;
    vec4 hide=texture(uHide,tile),marks=texture(uMarks,u*1.45+vec2(.2,.13*vIs)),broad=texture(uMarks,u*.62+.31*vIs);
    float smoothOut=S(.46,.74,broad.g);
    vec2 pebbles=(hide.xy-.5)*2.;
    // Brass caps on the corners, under the leather's level of wear.
    float dx=${f(HX)}-abs(L.x),dz=${f(HZ)}-abs(L.z),dy=IS(0.)?L.y-${f(FOOT)}:${f(RIM + LID)}-L.y;
    float cap=.082-(pow(pow(max(dx,0.),1.6)+pow(max(dz,0.),1.6)+pow(max(dy,0.),1.6),1./1.6));
    vec3 nT=flatTop?vec3(1.,0.,0.):T;
    vec3 nB=flatTop?vec3(0.,0.,1.):vec3(0.,1.,0.);
    if(flatTop){nT=normalize(vAlong);nB=cross(nT,N);}else nB=normalize(cross(T,N)*sign(dot(cross(T,N),vec3(0.,1.,0.))));
    if(cap>0.){
      metal=1.;
      float bead=S(.010,.004,abs(cap-.008));
      float slope=(S(0.,.003,cap)-1.)*.9;
      float dent=noise(u*52.)*.6+noise(u*120.)*.25;
      vec2 dg=vec2(noise(u*52.+vec2(.1,0.))-noise(u*52.-vec2(.1,0.)),noise(u*52.+vec2(0.,.1))-noise(u*52.-vec2(0.,.1)));
      N=normalize(N+(nT*dg.x+nB*dg.y)*.55+slope*N*.0);
      float rivet=length(vec2(cap-.047,0.));
      float tar=S(.35,.75,marks.g+.3*S(.012,.0,cap)+.25*marks.b-.1);
      albedo=mix(vec3(.80,.53,.21),vec3(.23,.12,.045),tar);
      rough=.24+.3*tar+.25*marks.r+.12*dent;
      hollow=mix(.45,1.,S(0.,.004,cap));
      shine=vec3(0.);
    } else {
      float edgeWear=0.;
      // Round edges rub through first.
      float turnY=flatTop?S(.016,.0,e0-.004):(IS(0.)?S(.013,.0,L.y-${f(FOOT)}):S(.016,.0,${f(RIM + LID)}-L.y));
      float turnC=S(.055,.0,dx)*S(.055,.0,dz);
      float rubbed=max(turnY,.8*turnC)*1.05+.55*S(.10,.02,length(vec2(dx,dz)))+.32*S(.02,.0,abs(-cap-.004));
      edgeWear=S(.52,1.05,rubbed*.78+marks.g*.62+(hide.b-.5)*.4);
      float rubs=S(.55,.72,broad.g*.62+marks.b*.45+(hide.b-.5)*.12)*.75;
      float raw=clamp(edgeWear+marks.r*.9+rubs*.5,0.,1.);
      vec3 dye=mix(vec3(.034,.0095,.0032),vec3(.118,.040,.0125),hide.a*.6+.5*broad.b-.05);
      vec3 under=mix(vec3(.22,.098,.038),vec3(.36,.195,.088),marks.b);
      albedo=mix(dye*(.45+.75*hide.b),under*(.55+.6*hide.b),raw*.85);
      vec3 yarn=mix(vec3(.42,.29,.145),vec3(.20,.125,.06),marks.g*.8);
      float inThread=S(.05,.35,h.thread);
      albedo=mix(albedo,yarn*(.55+.45*h.thread),inThread);
      hollow=(1.-.85*h.hole)*mix(1.,.55,S(.0055,.0,abs(h.edge-.0165))*(1.-inThread))*mix(.62,1.,hide.b);
      vec2 bump=pebbles*mix(.62,.16,smoothOut)*S(.02,.55,dot(N,V))*(1.-.8*inThread)*(1.-.5*raw);
      vec2 dust=vec2(marks.a);
      N=normalize(N-(nT*(g.x)+nB*(g.y))*.9+(nT*bump.x+nB*bump.y));
      rough=mix(mix(.52,.38,smoothOut),.86,raw);rough=mix(rough,.7,inThread);rough+=.12*marks.a;
      albedo+=vec3(.055,.05,.042)*marks.a*(flatTop?1.:.35);
      // Third go: the light gets out by the needle holes.
      float hole=h.hole*uSeams;
      float seep=S(.0125,.0,abs(h.edge-.0165))*uSeams*.16;
      shine=vec3(1.,.70,.32)*(hole*9.*(.6+.8*hash(vec2(floor(along/PITCH),2.)))+seep*(.4+S(.0,.006,.006-abs(abs(fract(along/PITCH)-.5)-.5)*PITCH)));
    }
  } else if(IS(5.)){
    vec2 u=vec2(vOwn.x,vOwn.y*.085);
    vec4 hide=texture(uHide,u*2.3+.5),marks=texture(uMarks,u*2.+.2);
    float a=abs(fract(vOwn.y+.25)-.5);
    vec2 s=sewn((a-.05)*.16,vOwn.x*1.5);
    float raw=S(.55,.95,marks.g+.35*S(.09,.13,vOwn.x)*S(.22,.17,vOwn.x));
    albedo=mix(vec3(.016,.010,.007),vec3(.12,.062,.028),raw*.7);
    albedo=mix(albedo,vec3(.22,.14,.065),S(.05,.35,s.x));
    vec2 b=(hide.xy-.5)*1.5;
    N=normalize(N+T*b.x+B*b.y);
    rough=mix(.40,.30,raw);hollow=(1.-.7*s.y)*mix(.7,1.,hide.b);
  } else if(IS(8.)){albedo=vec3(.01);rough=.8;}
  else {
    // Brass, worn where thumbs were.
    metal=1.;
    vec4 marks=texture(uMarks,(IS(4.)?vOwn:vOwn+L.xy*.7)*2.6+L.x);
    vec2 u=L.xy*70.;
    float tar=S(.36,.74,marks.g+.18*marks.b);
    albedo=mix(vec3(.84,.57,.235),vec3(.25,.135,.05),tar*.85);
    rough=.2+.26*tar+.3*marks.r;
    vec2 dg=vec2(noise(u+vec2(.12,0.))-noise(u-vec2(.12,0.)),noise(u+vec2(0.,.12))-noise(u-vec2(0.,.12)));
    N=normalize(N+(T*dg.x+B*dg.y)*.16+T*(marks.r*.25));
    if(IS(4.)){
      vec2 k=vOwn;
      float frame=max(abs(k.x)-.044,abs(k.y)-.023);
      hollow*=1.-.7*S(.0011,.0,abs(frame+.0015));
      float bow=length(k-vec2(0.,.0045))-.0050;
      float slot=max(abs(k.x)-.0019-.05*max(0.,-k.y+.001),abs(k.y+.0055)-.0085);
      float key=min(bow,slot);
      float collar=S(.0011,.0,abs(min(bow,slot)-.0028));
      hollow*=1.-.55*collar;
      if(key<.0004){float in_=S(.0004,-.0006,key);albedo=mix(albedo,vec3(.004),in_);metal*=1.-in_;rough=mix(rough,.9,in_);
        shine+=in_*vec3(1.,.70,.30)*(uCore.w*1.7+uSeams*5.)*S(-.018,.006,k.y);}
    }
  }

  float hideOnly=(1.-metal)*(vIs<2.5||IS(5.)?1.:0.);
  vec3 v=V;float nv=max(dot(N,v),.03);
  vec3 h=normalize(KEY+v);
  float nl=max(dot(N,KEY),0.),a=rough*rough;
  vec3 f0=mix(mix(vec3(.045),vec3(.036,.025,.017),hideOnly),albedo,metal);
  vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
  vec3 dif=albedo*(1.-metal);
  float low=S(-.03,.10,vAt.y);
  float pool=mix(.34,1.,S(.75,-.55,vAt.x+.35*vAt.z));
  float spill=glow(vec3(vAt.x,0.,vAt.z)+vec3(vOut.x,0.,vOut.z)*.09,vec3(0.,1.,0.))*uCore.w;
  vec3 c=(dif*.318+min(ggx(max(dot(N,h),0.),a),12.)*F*.25/max(nv*.5+.5,.3))*KEYLIGHT*pool*nl*uDim*1.5*hollow;
  c+=dif*mix(vec3(.05,.042,.034),vec3(.11,.115,.12),N.y*.5+.5)*uDim*hollow*mix(.35,1.,low);
  vec3 Fr=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
  c+=around(vAt,reflect(-v,N),rough,spill)*Fr*mix(.5,1.,pool)*hollow*mix(.45,1.,low);
  // The light out of the gap, on all that stands out; and what the table throws back.
  float g=glow(vAt+N*.001,N);
  c+=(dif*2.6+f0*2.2*(.4+.6*pow(max(0.,dot(reflect(-v,N),normalize(uCore.xyz-vAt))),2.)))*GOLD*g*uCore.w*2.2*hollow;
  c+=(dif*2.+f0*.8)*vec3(1.,.5,.16)*spill*max(0.,.75-N.y*.6)*S(.24,.0,vAt.y)*1.6*hollow;
  c+=shine;
  o=vec4(finish(c),1.);
}`;
