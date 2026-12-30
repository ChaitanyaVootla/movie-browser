/** What hangs and falls in front of the wall: cables as one strip each, drops and the valve's wheel as small squares. */
import { BREATH } from "./breath.glsl";
import { HEAD, TORCH } from "./space.glsl";

/** x, y, side -1..1, way along it (css px); direction x, y, radius, kind. */
export const TUBE_VERT = `${HEAD.replace("precision highp sampler2D;", "")}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aGo;
out vec4 vAt; out vec4 vGo;
void main(){vec2 n=vec2(-aGo.y,aGo.x);float r=aGo.z+1.;vec2 p=aAt.xy+n*aAt.z*r;vAt=vec4(p,aAt.z*r/aGo.z,aAt.w);vGo=aGo;gl_Position=vec4(p.x/uHero.x*2.-1.,1.-p.y/uHero.y*2.,0,1);}`;

const NEAR = "const float NEAR=.50;";

export const TUBE_FRAG = `${HEAD}${TORCH}${BREATH}${NEAR}
uniform sampler2D uHaze; uniform float uFlat;
in vec4 vAt; in vec4 vGo; out vec4 o;
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
void main(){float px=1./(vGo.z*uView.w),cover=1.-smoothstep(1.-px,1.+px,abs(vAt.z));if(uFlat>.5){o=vec4(cover);return;}
 vec2 p=vAt.xy,g=normalize(vGo.xy),s=vec2(-g.y,g.x);float x=clamp(vAt.z,-.995,.995),kind=vGo.w,step1=kind<.5?vGo.z*.52:vGo.z*3.1;
 float f=fract(vAt.w/step1),ring=kind<.5?(f-.5)*2.:0.;
 vec3 n=vec3(s*x+g*ring*.62*sqrt(1.-x*x),-sqrt(1.-x*x));n=normalize(vec3(n.x,-n.y,n.z));
 float dirt=vn(vec2(vAt.w*.09,x*2.+kind*7.)),fine=vn(vec2(vAt.w*.9,x*9.));
 // Water hangs on the lower side in beads.
 vec2 c=vec2(vAt.w/5.,x*1.6);vec2 h=hash22(floor(c)),b=fract(c)-.5-(h-.5)*.5;float bead=step(.62,h.x)*(1.-smoothstep(.10,.34,length(b)));if(bead>0.)n=normalize(n+vec3(b.x,-b.y,0.)*2.6*bead);
 vec3 P=rayOf(p)*NEAR,v=-normalize(rayOf(p)),to=normalize(uFrom-P),m=normalize(v+to);float t=torch(P);
 vec3 a=kind<.5?vec3(.030,.032,.034):mix(vec3(.018,.018,.019),vec3(.085,.030,.016),step(1.5,kind));a*=.55+.9*dirt;a=mix(a,vec3(.12,.06,.03),smoothstep(.62,.8,dirt)*.5);
 float groove=kind<.5?smoothstep(1.,.55,abs(ring)):1.;float polish=mix(.55,.85,bead);float al=(1.-polish)*(1.-polish)+.03;
 vec3 e=WARM*t*max(dot(n,to),0.)*(a*3.4+(.05+.95*pow(1.-max(dot(m,v),0.),5.))*min(ggx(max(dot(n,m),0.),al),24.)*2.2)*mix(.3,1.,groove);
 vec3 k=normalize(vec3(.66,.52,.54)),mk=normalize(v+k);float far=mix(.12,1.,smoothstep(-1.02,-.1,(p.x-uView.x)/uView.z*.646));
 e+=COLD*uBeam.w*far*mix(.3,1.,groove)*(a*max(dot(n,k),0.)*.7+.05*min(ggx(max(dot(n,mk),0.),al*1.4),20.)*max(dot(n,k),0.)*1.7+pow(1.-abs(n.z),3.)*max(n.x,0.)*.045);
 vec4 haze=texture(uHaze,vec2(p.x/uHero.x,1.-p.y/uHero.y));e=e*(1.-haze.a*.8)+haze.rgb*.75;e*=.93+.14*fine;
 vec3 hi=max(e-.55,0.);e=min(e,vec3(.55))+.45*(1.-exp(-hi/.45));e=mix(e*12.92,1.055*pow(max(e,1e-5),vec3(1./2.4))-.055,step(.0031308,e));
 o=vec4(e,1.)*cover*(1.-film(p));}`;

/** centre x, y, half width, half height; kind, turn, amount, seed. */
export const BIT_VERT = `${HEAD.replace("precision highp sampler2D;", "")}
layout(location=0) in vec4 aBox; layout(location=1) in vec4 aBit;
out vec2 vIn; out vec4 vBit; out vec4 vBox;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec2 pad=aBox.zw+1.5;vIn=q*pad/aBox.zw;vBit=aBit;vBox=aBox;vec2 p=aBox.xy+q*pad;gl_Position=vec4(p.x/uHero.x*2.-1.,1.-p.y/uHero.y*2.,0,1);}`;

export const BIT_FRAG = `${HEAD}${TORCH}${BREATH}${NEAR}
uniform sampler2D uHaze;
in vec2 vIn; in vec4 vBit; in vec4 vBox; out vec4 o;
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
vec3 screen(vec3 e){vec3 hi=max(e-.55,0.);e=min(e,vec3(.55))+.45*(1.-exp(-hi/.45));return mix(e*12.92,1.055*pow(max(e,1e-5),vec3(1./2.4))-.055,step(.0031308,e));}
// The wheel's height over its own plane: a cast rim, five bent spokes, a hub with a nut. Returns what is there (1) and how high.
float wheel(vec2 q,out float there){float r=length(q),a=atan(q.y,q.x);float rim=.105,k=(r-.86)/rim;float h=0.;there=0.;
 if(abs(k)<1.){h=sqrt(1.-k*k)*rim*(1.+.10*sin(a*20.));there=1.;}
 float s=6.2832/5.,b=mod(a+.55*(r-.3)+.5*s,s)-.5*s,w=.075+.05*smoothstep(.55,.85,r),x=b*r/w;if(abs(x)<1.&&r<.86){h=max(h,sqrt(1.-x*x)*w*.75-.02);there=1.;}
 float c=r/.23;if(c<1.){h=max(h,.11+.05*sqrt(1.-c*c));there=1.;}
 vec2 n=abs(q);float hex=max(n.x*.866+n.y*.5,n.y)/.105;if(hex<1.){h=.23-.02*smoothstep(.75,1.,hex);there=1.;}
 return h;}
void main(){float px=1./(vBox.z*uView.w);vec2 p=vBox.xy+vIn*vBox.zw;vec3 v=-normalize(rayOf(p));
 if(vBit.x<.5){
  float c=cos(vBit.y),s=sin(vBit.y);mat2 M=mat2(c,-s,s,c);vec3 sum=vec3(0);float cover=0.;
  for(int i=ZERO;i<4;i++){vec2 q=(vIn+(vec2(i&1,i>>1)-.5)*px)*1.;vec2 g=M*q;float on,no;float h=wheel(g,on);if(on<.5)continue;float e=.012;
   vec2 gr=vec2(wheel(g+vec2(e,0),no)-h,wheel(g+vec2(0,e),no)-h)/e;gr=clamp(gr,-3.,3.)*M;vec3 n=normalize(vec3(-gr.x,gr.y,-1.));
   float big=fbm(g*3.1+5.),fine=fbm(g*17.);float chip=smoothstep(.55,.62,fine*.55+big*.4+.10*smoothstep(.8,.95,length(g)));
   float grime=smoothstep(.35,.7,fbm(g*5.3+2.))*.75;vec3 a=mix(vec3(.095,.014,.010)*(.45+.8*big),mix(vec3(.045,.024,.016),vec3(.15,.145,.14),smoothstep(.62,.72,fine)),chip);a*=1.-grime*.7;
   // Darker where the spokes run into rim and hub.
   float rr=length(g);a*=mix(.45,1.,smoothstep(.0,.10,abs(rr-.24)))*mix(.5,1.,smoothstep(0.,.07,abs(rr-.75)));float polish=mix(.56,.36,chip);
   n=normalize(n+vec3(fbm(g*30.)-.5,fbm(g*30.+9.)-.5,0.)*.35);
   vec3 P=rayOf(p)*.66,to=normalize(uFrom-P),m=normalize(v+to),k=normalize(vec3(.66,.6,.3)),mk=normalize(v+k);float t=torch(P),al=(1.-polish)*(1.-polish)+.02;
   vec3 e2=WARM*t*max(dot(n,to),0.)*(a*3.2+.07*min(ggx(max(dot(n,m),0.),al),20.)*2.);e2+=COLD*uBeam.w*.62*(a*max(dot(n,k),0.)*.9+.05*min(ggx(max(dot(n,mk),0.),al),20.)*max(dot(n,k),0.));
   sum+=e2;cover+=1.;}
  if(cover<=0.)discard;sum/=cover;cover*=.25;vec4 haze=texture(uHaze,vec2(p.x/uHero.x,1.-p.y/uHero.y));o=vec4(screen(sum*(1.-haze.a)+haze.rgb),1.)*cover*(1.-film(p));return;}
 // Water: round, dark in the middle, one spark of the torch and one of the corridor.
 vec2 q=vIn;q.x*=1.+.55*vBit.y*smoothstep(.2,-1.,q.y);float r=length(q);float cover=1.-smoothstep(1.-px,1.+px,r);if(cover<=0.)discard;
 vec3 P=rayOf(p)*NEAR;float t=torch(P);vec2 l=vec2(-.34,-.36);float spark=smoothstep(.42,.12,length(q-l)),rim=smoothstep(.45,1.,r);
 vec3 e=WARM*t*(spark*2.6+rim*.55*smoothstep(-.4,.9,q.y)+.05)+COLD*uBeam.w*(smoothstep(.40,.1,length(q-vec2(.42,-.2)))*.42+rim*.10);
 cover*=1.-film(p);float body=clamp(.30+.5*rim+spark,0.,1.)*vBit.z;o=vec4(screen(e)*cover*vBit.z,cover*body);}`;
