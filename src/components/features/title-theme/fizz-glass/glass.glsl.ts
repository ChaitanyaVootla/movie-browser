/**
 * The glass, really traced: every ray goes through the outer wall, the inner wall, the water and what lies in it, is bent
 * at each of them and ends in the still, the title or the counter. The same rays look at the glass's image in the counter.
 */
import { DISC_GLSL, SHAPE_GLSL, TABLETS } from "./shape";

export const QUAD_VERTEX = `#version 300 es
uniform vec4 uBox;uniform vec2 uView;out vec2 vAt;
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);vAt=uBox.xy+p*uBox.zw;gl_Position=vec4(vAt.x/uView.x*2.-1.,1.-vAt.y/uView.y*2.,0.,1.);}`;

export const FOAM_GLSL = `
/* The nearest bubble of a layer of them: distance and the next one's (squared), and the way from its middle. */
vec4 cells(vec2 p,float t){
  vec2 i=floor(p),f=fract(p),at=vec2(0.);float a=9.,b=9.;
  for(int k=ZERO;k<9;k++){
    vec2 g=vec2(k%3-1,k/3-1),h=hash2(i+g);
    vec2 r=f-g-.5-.38*sin(t*(.4+h.x)+6.2831*h);float d=dot(r,r)-.09*h.y;
    if(d<a){b=a;a=d;at=r;}else if(d<b)b=d;
  }
  return vec4(a,b,at);
}
/* Froth: so fine that it is a soft white, a few clear bubbles in it here and there. The light comes from behind it. */
vec3 froth(vec2 uv,vec3 n,float t,float lit,out vec2 gap){
  vec4 c=cells(uv*8.5,t),s=cells(uv*27.+4.,t*1.3);gap=c.xy;
  float some=smoothstep(.62,.78,vnoise(uv*2.7+t*.05)+.25*(vnoise(uv*9.)-.5));
  vec3 q=normalize(n+vec3(s.z,s.w,0.)*.22);
  float back=clamp(1.-n.z,0.,1.),up=clamp(.5+.5*q.y,0.,1.),left=clamp(.5-.5*q.x,0.,1.);
  float l=clamp(.27+.40*back*back+.34*up+.12*left+.24*lit,0.,1.);
  vec3 col=mix(vec3(.42,.30,.19),vec3(1.10,1.04,.95),smoothstep(.05,1.,l));
  float grain=vnoise(uv*61.);
  col*=.95+.08*grain-.05*(1.-smoothstep(.0,.22,s.y-s.x));
  float pore=smoothstep(.62,.74,vnoise(uv*12.+7.)),hole=smoothstep(.15,.06,length(s.zw));
  col*=1.-.20*pore*hole;col+=vec3(.16,.15,.13)*pore*smoothstep(.12,.03,length(s.zw-vec2(-.10,.16)));
  col*=mix(vec3(1.),vec3(1.06,.97,.82),back*.8);
  /* A clear one: thin dark skin, light gathered at its foot, a spot. */
  float r=sqrt(max(0.,c.x+.05)),skin=smoothstep(.24,.40,r);some*=smoothstep(.45,.40,r);
  vec2 v=c.zw;float foot=smoothstep(.10,.34,r)*smoothstep(.40,.30,r)*smoothstep(0.,.3,-v.y);
  vec3 clear=col*(.90-.26*skin+.22*foot)+vec3(1.,.95,.86)*smoothstep(.11,.04,length(v-vec2(-.15,.19)))*.5;
  return mix(col,clear,some);
}`;

/** Pressed chalk with a score across it and a bevelled edge. */
const CHALK_GLSL = `
vec3 chalk(vec3 p,vec3 n,vec4 c,vec4 a,float wet){
  vec3 l=p-c.xyz;vec3 u=normalize(abs(a.y)<.9?cross(a.xyz,vec3(0,1,0)):cross(a.xyz,vec3(1,0,0))),v=cross(a.xyz,u);
  vec2 q=vec2(dot(l,u),dot(l,v));float r=length(q)/c.w,flat_=abs(dot(n,a.xyz));
  float g=vnoise(q*26.)*.5+vnoise(q*61.)*.3+vnoise(q*130.)*.2;
  float score=(1.-smoothstep(.0,.035,abs(q.x)))*step(.8,flat_)*(1.-smoothstep(.75,.9,r));
  float rim=smoothstep(.80,.84,r)*(1.-smoothstep(.86,.9,r))*step(.8,flat_);
  float key=clamp(dot(n,normalize(vec3(-.35,.8,-.5)))*.75+.25,0.,1.),front=clamp(dot(n,normalize(vec3(-.3,.45,.85))),0.,1.);
  vec3 col=vec3(.94,.92,.87)*(vec3(1.,.80,.52)*key*.62+vec3(.92,.90,.90)*front*.52+vec3(.13,.10,.08));
  col*=.90+.16*g-.22*score-.10*rim;
  float pit=smoothstep(.60,.72,vnoise(q*34.+7.));col*=1.-.16*pit*(.4+wet);
  return col;
}`;

export const GLASS_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define ZERO min(0,int(uGlass.w))
in vec2 vAt;out vec4 oColor;
uniform vec4 uGlass;   /* the foot on the canvas: x, y of the counter under it, px per unit, 0 */
uniform vec4 uPose;    /* cos and sin of its lean, height over the counter, fine */
uniform vec4 uWater;   /* level, slope to the right, slope to the visitor, bend */
uniform vec4 uStir;    /* ripples, their clock, milk, clock */
uniform vec4 uFoam;    /* thickness, floating rafts, boiling over, how far it ran down */
uniform vec4 uPlume;   /* x, z, top, strength */
uniform vec4 uTabP[${TABLETS}];uniform vec4 uTabN[${TABLETS}];uniform int uTabs;
uniform vec4 uRing;uniform vec4 uRingN;
uniform vec2 uHero;uniform vec4 uCounterBox;
uniform sampler2D uBehind,uCounter;
${SHAPE_GLSL}${DISC_GLSL}${FOAM_GLSL}${CHALK_GLSL}
const float E=.0012,FAR=6.5;
vec3 toGlass(vec3 v){return vec3(uPose.x*v.x+uPose.y*v.y,-uPose.y*v.x+uPose.x*v.y,v.z);}
vec3 toWorld(vec3 v){return vec3(uPose.x*v.x-uPose.y*v.y,uPose.y*v.x+uPose.x*v.y,v.z);}
vec2 cone(vec3 o,vec3 d,float r0){
  float s=r0+RK*o.y,a=d.x*d.x+d.z*d.z-RK*RK*d.y*d.y,b=o.x*d.x+o.z*d.z-RK*d.y*s,c=o.x*o.x+o.z*o.z-s*s,q=b*b-a*c;
  if(q<0.)return vec2(-1.);q=sqrt(q);return vec2(-b-q,-b+q)/a;
}
float rise(vec2 p){return uWater.x+dot(uWater.yz,p)+uWater.w*(p.x*p.x-p.y*p.y);}
float head(vec2 p){return uFoam.x*(1.+.3*(vnoise(p*3.+uStir.w*.2)-.5));}
/* 0 air, 1 glass, 2 water, 3 froth */
int what(vec3 p){
  float r=length(p.xz);
  if(p.y<0.||p.y>H||r>ro(p.y))return 0;
  if(p.y<BED||r>ri(p.y))return 1;
  float y=p.y-rise(p.xz);
  return y<0.?2:uFoam.x>.01&&y<head(p.xz)?3:0;
}
float index(int m){return m==1?1.5:m==2?1.333:1.;}
vec3 still(vec2 s,float blur){
  vec2 at=(uGlass.xy+vec2(s.x,-s.y)*uGlass.z)/uHero;
  at.x=abs(at.x);at.y=1.-abs(1.-abs(at.y));
  vec3 c=textureLod(uBehind,at,blur).rgb;return c*c*1.18;
}
/* Where a ray goes in the end. */
vec3 away(vec3 o,vec3 d,float blur){
  vec3 c=vec3(0.);float left=1.;
  if(d.y<-.001){
    vec3 p=o-d*(o.y/d.y);
    if(p.z>-BACK&&p.z<4.){
      vec2 at=uGlass.xy+vec2(1,-1)*seen(p)*uGlass.z;
      vec4 q=textureLod(uCounter,vec2(0.,1.)+vec2(1.,-1.)*(at-uCounterBox.xy)/uCounterBox.zw,max(0.,blur-1.));
      float in4=step(uCounterBox.y,at.y)*step(at.y,uCounterBox.y+uCounterBox.w);
      c=q.rgb*q.rgb*in4;left=1.-q.a*in4;
    }
  }
  if(d.z<-.02){vec3 p=o+d*((-FAR-o.z)/d.z);c+=left*still(seen(p),blur);}
  else{
    /* The room behind the visitor: dark, one tall window on the left, a weaker one on the right. */
    float a=atan(d.x,d.z),e=d.y;
    float win=smoothstep(-1.36,-1.30,a)*(1.-smoothstep(-.98,-.92,a))*smoothstep(-.28,-.2,e)*(1.-smoothstep(.55,.62,e));
    win*=1.-.75*smoothstep(.02,.0,abs(a+1.13)-.012);
    float two=smoothstep(.95,1.02,a)*(1.-smoothstep(1.12,1.2,a))*smoothstep(-.2,-.05,e)*(1.-smoothstep(.4,.5,e));
    c+=left*(vec3(.030,.020,.013)+vec3(1.,.96,.9)*win*1.5+vec3(1.,.8,.55)*two*.5);
  }
  return c;
}
float mirror(float c,float a,float b){float r=(a-b)/(a+b);r*=r;float x=1.-c;return r+(1.-r)*x*x*x*x*x;}
bool band(vec3 o,vec3 d,inout float t,inout vec3 n){
  vec3 a=uRingN.xyz,oc=o-uRing.xyz;float ad=dot(a,d),ao=dot(a,oc),k2=1.-ad*ad,k1=dot(oc,d)-ao*ad,k=dot(oc,oc)-ao*ao;bool hit=false;
  for(int i=ZERO;i<4;i++){
    float r=uRing.w*(i<2?1.:.87),q=k1*k1-k2*(k-r*r);if(q<0.)continue;
    q=sqrt(q);float s=(-k1+((i&1)==0?-q:q))/k2,y=ao+s*ad;if(s>E&&s<t&&abs(y)<uRingN.w){t=s;n=(oc+s*d-a*y)/r;n=normalize(n+a*y/uRingN.w*.5);hit=true;}
  }
  return hit;
}
bool meets(vec3 o,vec3 d){vec2 r=cone(o,d,RO);float y=o.y+d.y*r.x,z=o.y+d.y*r.y;return r.y>0.&&((y>0.&&y<H)||(z>0.&&z<H)||(y-H)*(z-H)<0.||y*z<0.);}
vec4 ray(vec2 s){
  vec3 w=normalize(vec3(s,0.)-EYE),lift=vec3(0.,uPose.z,0.),o=toGlass(EYE-lift),d=toGlass(w);
  float part=1.;
  if(!meets(o,d)){
    if(w.y>=0.)return vec4(0.);
    vec3 p=EYE-w*(EYE.y/w.y);
    if(p.z<-BACK||p.z>min(3.,uGlass.w))return vec4(0.);
    p.x+=.004*sin(p.z*90.);
    w.y=-w.y;o=toGlass(p+vec3(0.,.002,0.)-lift);d=toGlass(w);
    if(!meets(o,d))return vec4(0.);
    part=.40*smoothstep(3.,.4,p.z)*smoothstep(-BACK,-BACK+.3,p.z);
  }
  vec3 col=vec3(0.),thr=vec3(1.);int m=0;float wet=0.;
  bool done=false;
  for(int i=ZERO;i<11;i++){
    if(done)break;
    /* What this step sees besides the way it goes on: one look at the room, at one place in the program. */
    vec3 share=vec3(0.),lo=o,ld=d;float soft=1.5;
    float t=1e4;int k=0;vec3 n=vec3(0.,1.,0.);
    for(int j=ZERO;j<2;j++){
      vec2 r=cone(o,d,j==0?RO:RO-WALL),y=o.y+d.y*r;float foot=j==0?0.:BED;
      if(r.x>E&&r.x<t&&y.x>foot&&y.x<H){t=r.x;k=j+1;}
      if(r.y>E&&r.y<t&&y.y>foot&&y.y<H){t=r.y;k=j+1;}
    }
    vec3 lie=(vec3(0.,BED,H)-o.y)/d.y;vec2 z=o.xz+d.xz*lie.x;
    if(lie.x>E&&lie.x<t&&dot(z,z)<RO*RO){t=lie.x;k=3;}
    z=o.xz+d.xz*lie.y;if(lie.y>E&&lie.y<t&&length(z)<ri(BED)){t=lie.y;k=4;}
    z=o.xz+d.xz*lie.z;if(lie.z>E&&lie.z<t&&length(z)<ro(H)&&length(z)>ri(H)){t=lie.z;k=5;}
    int tab=-1;
    if(m!=1){
      /* From above it meets the froth if there is any, from below the water: one surface per step, corrected twice.
         A ray that is still off it then never met it: without this a bent surface stood as a dome in the water. */
      float up=m==0&&uFoam.x>.01?1.:0.,fall=d.y-dot(uWater.yz,d.xz),q=(uWater.x+up*uFoam.x+dot(uWater.yz,o.xz)-o.y)/fall;
      vec3 s=o+d*q;float off=0.;
      for(int j=ZERO;j<2;j++){off=rise(s.xz)+up*head(s.xz)-s.y;q+=off/(fall+1e-4);s=o+d*q;}
      if(q>E&&q<t&&abs(off)<.12&&length(s.xz)<ri(s.y)+.002){t=q;k=6;}
      vec3 tn;
      for(int j=ZERO;j<uTabs;j++){float q=capped(o,d,uTabP[j].xyz,uTabN[j].xyz,uTabP[j].w,uTabN[j].w,tn);if(q>E&&q<t){t=q;k=7;n=tn;tab=j;}}
      if(uRing.w>0.&&m==2&&band(o,d,t,n))k=8;
    }
    vec3 p=o+d*min(t,40.);
    if(m==1)thr*=exp(-min(t,9.)*vec3(.13,.055,.075));
    if(m==2){
      wet+=t;thr*=exp(-t*vec3(.030,.012,.008));
      /* The fizz as one veil: thick over the tablet, thin everywhere. */
      vec2 a=o.xz-uPlume.xy,b=d.xz;float s2=dot(b,b),c=clamp(-dot(a,b)/max(s2,1e-4),0.,t),h=o.y+d.y*c;
      float dist=length(a+b*c),wide=.24+.17*max(0.,h-BED);
      float veil=uPlume.w*exp(-dist*dist/(wide*wide))*smoothstep(uPlume.z+.1,uPlume.z-.25,h)*min(t,wide*2.)*1.5+uStir.z*t;
      veil*=.75+.5*vnoise(vec2(p.x*4.+p.z*3.,h*3.-uStir.w*2.4));
      float ve=1.-exp(-veil);col+=thr*ve*mix(vec3(.72,.60,.46),vec3(1.,.90,.72),smoothstep(0.,3.,h));thr*=1.-ve;
    }
    if(k==0){share=thr;soft=wet>0.?1.2:.7;done=true;}
    else if(k==7){col+=thr*chalk(p,n,uTabP[tab],uTabN[tab],m==2?1.:0.);done=true;}
    else if(k==8){if(dot(n,d)>0.)n=-n;ld=reflect(d,n);lo=p;soft=3.;share=thr*vec3(1.1,.72,.28);col+=share*vec3(1.,.9,.7)*(.10+.9*pow(max(0.,dot(toWorld(ld),normalize(vec3(-.35,.8,.5)))),18.));done=true;}
    else{
      vec3 e=vec3(0.,1.,0.);float rr=length(p.xz),in_=ri(p.y);vec2 c=p.xz/max(rr,1e-4);
      float lip=smoothstep(H-.05,H,p.y);
      n=e;
      if(k==1){float heel=1.-smoothstep(0.,.16,p.y);e=normalize(vec3(c.x,-RK,c.y));
        /* Pressed glass is never quite even. */
        n=normalize(vec3(c.x,-RK-heel*heel*1.1+lip*.9,c.y)+vec3(c.y,0.,-c.x)*.012*sin(atan(p.x,p.z)*7.+p.y*1.3));}
      else if(k==2){float bed=1.-smoothstep(BED,BED+.2,p.y);e=normalize(vec3(c.x,-RK,c.y));n=normalize(vec3(c.x,-RK-lip*.9+bed*bed*1.2,c.y));}
      else if(k<6){float bow=k==3?rr*.10:k==4?-rr*rr*.45:(rr-in_-WALL*.5)*22.;n=normalize(vec3(c.x*bow,1.,c.y*bow));}
      else{
        e=normalize(vec3(-uWater.y-2.*uWater.w*p.x,1.,-uWater.z+2.*uWater.w*p.z));
        float climb=.75*exp(-(in_-rr)/.045);
        float wave=uStir.x*(sin(rr*17.-uStir.y*11.)*.6+sin(p.x*9.+p.z*5.+uStir.y*7.)*.35+sin(p.z*13.-p.x*4.-uStir.y*9.)*.35);
        n=normalize(e-vec3(c.x,0.,c.y)*(climb+wave));
      }
      float side=dot(d,e)<0.?-1.:1.;
      int b=what(p+side*e*.004),a=what(p-side*e*.004);
      float raft=0.;
      if(b==3)raft=1.;
      else if(k==6&&a!=1){
        /* Rafts of bubbles that float on the water. */
        float v=vnoise(p.xz*3.2+uStir.w*.10)*.6+vnoise(p.xz*7.-uStir.w*.13)*.4;raft=smoothstep(1.-uFoam.y*.62,1.03-uFoam.y*.55,v+.42*smoothstep(in_-.34,in_,rr)*uFoam.y);
      }
      if(raft>.01){
        vec2 uv=k==6?p.xz*1.2:vec2(atan(p.x,p.z)*1.05,p.y-rise(p.xz)),gap;
        vec3 f=froth(uv,k==6?vec3(0.,1.,0.):e,uStir.w,k==6?.65:.30,gap);
        if(b!=3)raft*=.45+.55*(1.-smoothstep(.02,.20,gap.y-gap.x));
        col+=thr*f*raft;thr*=1.-raft;if(b==3)done=true;
      }
      if(a==b)o=p+d*E;
      else if(!done){
        /* The dark line where the water ends at the wall. */
        if(k==2&&b!=1){float y2=p.y-rise(p.xz)-uFoam.x;thr*=1.-.55*exp(-y2*y2*2600.);}
        vec3 N=-side*n;float dn=dot(N,d);if(dn>-.02)N=normalize(N-d*(dn+.02));
        vec3 g=refract(d,N,index(a)/index(b)),back=reflect(d,N);
        if(dot(g,g)<.5){d=back;o=p-side*e*E*2.;}
        else{
          float f=mirror(max(0.,-dot(d,N)),index(a),index(b));
          if(i<4){share=thr*min(f,.9);lo=p;ld=back;}
          thr*=1.-f;d=normalize(g);o=p+side*e*E*2.;m=b;
        }
      }
    }
    if(share.x>.002)col+=share*away(toWorld(lo)+lift,toWorld(ld),soft);
  }
  return vec4(col*part,part);
}
void main(){
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-vAt.y)/uGlass.z;
  vec2 px=vec2(dFdx(s.x),dFdy(s.y));
  vec4 c=vec4(0.);int many=int(uPose.w);
  for(int i=ZERO;i<many;i++)c+=ray(s+(many>1?px*(vec2(float(i&1),float(i>>1))*.5-.25+vec2(.11,-.11)*(float(i>>1)*2.-1.)):vec2(0.)));
  c/=float(many);
  if(c.a<.002)discard;
  vec3 u=c.rgb/c.a;
  u=u*(1.+u*.12)/(1.+u*.32);
  oColor=vec4(sqrt(u)*c.a,c.a);
}`;

/** The tablets on the counter and in the air, and their image in the lacquer. */
export const LOOSE_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define ZERO min(0,int(uGlass.w))
in vec2 vAt;out vec4 oColor;
uniform vec4 uGlass;uniform vec4 uTabP[${TABLETS}];uniform vec4 uTabN[${TABLETS}];uniform int uTabs;
${SHAPE_GLSL}${DISC_GLSL}${CHALK_GLSL}
vec4 ray(vec2 s){
  vec3 o=EYE,d=normalize(vec3(s,0.)-EYE),n,q;
  for(int pass=ZERO;pass<2;pass++){
    float t=1e4;int k=-1;
    for(int i=ZERO;i<uTabs;i++){float h=capped(o,d,uTabP[i].xyz,uTabN[i].xyz,uTabP[i].w,uTabN[i].w,q);if(h>.001&&h<t){t=h;n=q;k=i;}}
    if(k>=0){vec3 p=o+d*t;vec3 c=chalk(p,n,uTabP[k],uTabN[k],0.);
      /* In the shade of its neighbours. */
      float dark=1.;for(int i=ZERO;i<uTabs;i++)if(i!=k){vec3 v=uTabP[i].xyz-p;float a=length(v);dark*=1.-.42*smoothstep(.62,.12,a)*clamp(.25+dot(v/a,n),0.,1.);}
      dark*=mix(.62,1.,smoothstep(-.02,.10,p.y));
      float part=pass==0?1.:.34*smoothstep(1.3,0.,p.y);return vec4(c*dark*part,part);}
    if(pass==1||d.y>=0.)return vec4(0.);
    o=EYE-d*(EYE.y/d.y);if(o.z<-BACK||o.z>uGlass.w)return vec4(0.);d.y=-d.y;
  }
  return vec4(0.);
}
void main(){
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-vAt.y)/uGlass.z,px=vec2(dFdx(s.x),dFdy(s.y));vec4 c=vec4(0.);
  for(int i=ZERO;i<4;i++)c+=ray(s+px*(vec2(float(i&1),float(i>>1))*.5-.25+vec2(.11,-.11)*(float(i>>1)*2.-1.)));
  c*=.25;if(c.a<.002)discard;
  vec3 u=c.rgb/c.a;u=u*(1.+u*.12)/(1.+u*.32);oColor=vec4(sqrt(u)*c.a,c.a);
}`;

/** Only while it boils over. */
export const BOIL_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define ZERO min(0,int(uGlass.w))
in vec2 vAt;out vec4 oColor;
uniform vec4 uGlass;uniform vec4 uPose;uniform vec4 uStir;uniform vec4 uFoam;uniform float uGone;
${SHAPE_GLSL}${FOAM_GLSL}
vec3 toGlass(vec3 v){return vec3(uPose.x*v.x+uPose.y*v.y,-uPose.y*v.x+uPose.x*v.y,v.z);}
/* What boils over: a head above the rim, tongues that run down outside, a puddle. */
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float lumps(vec3 p){vec3 q=p+vec3(0.,uFoam.w*.7,0.);return .060*sin(q.x*4.1+q.y*2.3+uStir.w*.6)*sin(q.z*3.7-q.y*2.9+1.)+.075*(vnoise(vec2(q.x*4.6+q.z*3.7,q.y*4.8-q.z*3.1))-.5)+.030*(vnoise(vec2(q.x*12.-q.z*9.,q.y*13.+q.z*8.))-.5);}
float over(vec3 p){
  float r=length(p.xz),a=atan(p.x,p.z),b=uFoam.z,run=uFoam.w,live=smoothstep(0.,.25,b);
  float tongue=clamp(.40+.34*sin(p.x*4.3+.5)+.30*sin(p.x*7.6-1.3)+.14*sin(p.z*3.),0.,1.);
  float end=H-run*(1.0+3.7*tongue),tip=(p.y-end-.20)/.17;
  float th=b*(.075+.10*smoothstep(H-1.1,H,p.y)+.055*exp(-tip*tip));
  float side=smax(abs(r-ro(clamp(p.y,0.,H))-th*.4)-th,smax(end-p.y,p.y-H-.06,.10),.14)+.3*(1.-live);
  float top=.20+1.05*b;
  float dome=(length(vec3(p.x,(p.y-H+.16)/top,p.z))-1.04)*min(1.,top)+.4*(1.-live);
  float pool=max(run-.66,0.)*2.*live,pr=RO+pool*(.5+.35*sin(a*2.+.8)+.2*sin(a*5.));
  float puddle=length(vec2(max(r-pr,0.),p.y*1.3))-.10*smoothstep(0.,.3,pool)+.12*(1.-smoothstep(0.,.1,pool));
  puddle=smax(puddle,p.z-uGlass.w,.12);
  return smin(smin(dome,side,.22),puddle,.20)-lumps(p)*min(1.,b*1.6);
}
void main(){
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-vAt.y)/uGlass.z;
  vec3 w=normalize(vec3(s,0.)-EYE),lift=vec3(0.,uPose.z,0.),o=toGlass(EYE-lift),d=toGlass(w);
  /* Start where the ray comes near it. */
  float side=dot(d.xz,d.xz),mid=-dot(o.xz,d.xz)/side,wide=length(o.xz+d.xz*mid);
  float part=1.,t=wide<1.5&&w.y>-.36?mid-sqrt(max(0.,2.25-wide*wide)/side)-.02:15.2,q=1.,close=1.,at=0.;vec3 p;bool hit=false;
  for(int i=ZERO;i<120;i++){
    p=o+d*t;q=over(p);if(q<.004+.0002*float(i)){hit=true;break;}
    if(q<close){close=q;at=t;}
    t+=max(.008,q*(p.y>H-.1?.7:.42));
    if(part>.9&&p.y+lift.y<0.){vec3 g=EYE-w*(EYE.y/w.y);if(g.z<-BACK||g.z>uGlass.w||close<.02)break;w.y=-w.y;o=toGlass(g-lift);d=toGlass(w);t=.03;part=.30;}
    if(t>23.)break;
  }
  /* A soft edge: rays that only just pass it. */
  float width=1.6/uGlass.z;
  if(!hit){if(close>width)discard;part*=1.-close/width;p=o+d*at;q=close;}
  if(p.z<-.2&&p.y<H&&length(p.xz)<1.35&&p.y>.05&&w.y<0.)discard;
  vec3 n=vec3(0.);
  for(int i=ZERO;i<3;i++){vec3 a=vec3(i==0,i==1,i==2)*.03;n+=a*(over(p+a)-q);}
  n=normalize(n+1e-6);
  float hollow=clamp(over(p+n*.16)/.16,0.,1.);
  vec2 uv=n.y>.72?p.xz*1.15:vec2(atan(p.x,p.z)*1.05,p.y+uFoam.w*.7);
  vec2 gap;vec3 u=froth(uv,n,uStir.w,.45,gap)*(.62+.38*hollow);
  /* It breaks open bubble by bubble. */
  float hole=vnoise(uv*2.3+3.)*.45+vnoise(uv*13.)*.55;if(hole>.20+.72*uGone)discard;
  u=u*(1.+u*.12)/(1.+u*.32);
  oColor=vec4(sqrt(u)*part,part);
}`;
