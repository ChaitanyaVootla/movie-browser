/** Photon fire: space and still, the threads of light, the letters in it. Colours of light are screen colours. */
import { BURSTS, TRAIL } from "./photon";
import { GOLD_RIBBONS } from "./strands";

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/** Pieces of a thread. */
export const PIECES = 60;

export const STRAND_VERT = `${HEAD}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB;
uniform vec2 uGold[4],uBlue[4],uTrail[${TRAIL}],uSize,uFrom;
uniform vec4 uBurst[${BURSTS}],uStar; // star: x, y, radius, glow
uniform vec3 uPull;
uniform float uFlow,uWide,uGather,uRing,uGrown,uTailOn,uThin,uPower;
out float vAcross; flat out float vHalf; out vec3 vLight; out vec2 vP;
float hash(float n){return fract(sin(n*127.1+3.7)*43758.55);}
vec2 bend(vec2 a,vec2 b,vec2 c,vec2 d,float t){float s=1.-t;return a*s*s*s+3.*b*s*s*t+3.*c*s*t*t+d*t*t*t;}
vec2 onWay(bool gold,float t){return gold?bend(uGold[0],uGold[1],uGold[2],uGold[3],t):bend(uBlue[0],uBlue[1],uBlue[2],uBlue[3],t);}
vec2 across(vec2 d){float l=max(1e-4,length(d));return vec2(-d.y,d.x)/l;}
vec2 stream(float t){
  bool gold=aA.x<${GOLD_RIBBONS}.; float k=aA.x,u=aA.y,h=aA.z;
  vec2 p=onWay(gold,t),n=across(onWay(gold,t+.01)-onWay(gold,t-.01));
  float spread=uWide*(.05+.55*t)*(gold?1.:.62);
  float middle=(hash(k*3.1)-.5)*spread*1.15+uWide*t*(.05*sin(t*5.+k*2.3-uFlow*1.1)+.022*sin(t*11.+k*5.1-uFlow*2.1));
  // A twisted ribbon: where it stands on edge its threads run together and burn.
  float turn=t*(4.2+3.4*hash(k+.5))+k*1.7-uFlow*.75;
  float half_=uWide*(.035+.2*t)*(.45+hash(k*7.7));
  float off=u*half_*cos(turn+u*.55)+half_*.3*sin(turn*.6+u*2.);
  off+=uWide*t*(.007*sin(t*24.+h*41.-uFlow*3.1)+.016*sin(t*9.+h*97.-uFlow*1.7));
  p+=n*(middle+off);
  // It goes to the hand.
  vec2 d=p-uPull.xy; float w=exp(-dot(d,d)/(uWide*uWide*.06));
  p-=d*w*uPull.z*.8; p+=vec2(-d.y,d.x)*w*uPull.z*.35*sin(h*30.+uFlow*2.);
  if(uGather>0.){
    float g=smoothstep(0.,1.,uGather*1.7-.7*hash(h*9.)),long_=.16+.55*hash(h*5.)+1.25*pow(hash(h*3.),4.);
    float w2=h*6.2832*7.+t*(.5+.5*sin(h*50.))*.7+uFlow*.16+2.6*(1.-g)*(1.-t);
    float r=uStar.z*(.05+t*long_*(1.+.12*sin(uFlow*4.+h*60.)))+uRing*uSize.x*.62*(.72+.28*hash(h*11.))*(.35+.65*(1.-t*.4));
    p=mix(p,uStar.xy+r*vec2(cos(w2),sin(w2)),g);
  }
  return p;
}
vec2 tail(float t){
  float s=t*${TRAIL - 1}.; int i=int(min(s,${TRAIL - 2}.)); float f=s-float(i);
  vec2 a=uTrail[i],b=uTrail[i+1],q=uTrail[max(i-1,0)],r=uTrail[min(i+2,${TRAIL - 1})];
  vec2 p=.5*((2.*a)+(b-q)*f+(2.*q-5.*a+4.*b-r)*f*f+(3.*a-q-3.*b+r)*f*f*f);
  vec2 n=across(b-q+(r-a)*.01+vec2(1e-3,0.));
  return p+n*(aA.y*(5.+34.*sqrt(t))*cos(t*7.+aA.y*.8-uFlow*3.)+7.*t*sin(t*19.+aA.z*50.-uFlow*4.));
}
vec2 burst(float t){
  vec4 b=uBurst[int(aA.x)]; float age=max(b.z,0.),h=aA.z; vec2 way=b.xy-uFrom;
  if(aA.y<-.6){
    float q=clamp(smoothstep(0.,.34,age)*1.45-t*.45,0.,1.);
    return uFrom+way*q+across(way)*(sin(q*3.1416)*(length(way)*.09+(aA.y+.8)*70.)+(aA.y+.8)*30.*sin(q*14.+h*20.));
  }
  float a=max(0.,age-.3),w=h*6.2832*5.+b.w*6.+t*.5*sin(h*70.);
  float far=uWide*(.13+.27*hash(h*13.))*(1.-exp(-a*3.4)),near=far*smoothstep(0.,1.1,a)*.9;
  return b.xy+mix(far,near,t)*vec2(cos(w),sin(w))+vec2(0.,14.*a*a);
}
vec2 at(float t){return aA.w<1.5?stream(t):aA.w<2.5?tail(t):burst(t);}
void main(){
  float s=float(gl_VertexID>>1)/${PIECES}.,side=float(gl_VertexID&1)*2.-1.,t=aB.x+s*aB.y,h=aA.z;
  if(aA.w>.5&&aA.w<1.5)t=fract(aB.x+uFlow*(.05+.09*h))*(1.-aB.y)+s*aB.y;
  float near=aA.w>1.5&&aA.w<2.5?.035:.004; vec2 p=at(t),d=at(min(t+near,1.))-at(max(t-near,0.));
  float half_=max(aB.w,uThin),light=aB.z*pow(.6/half_,.86);
  vec3 c;
  if(aA.w<1.5){
    bool gold=aA.x<${GOLD_RIBBONS}.; float cool=t+.16*sin(h*40.+aA.x);
    c=gold?mix(mix(vec3(1.,.66,.27),vec3(1.,.46,.14),smoothstep(.02,.45,cool)),mix(vec3(1.,.36,.42),vec3(.52,.34,1.),smoothstep(.55,.95,cool)),smoothstep(.35,.7,cool))
      :mix(mix(vec3(.74,.55,1.),vec3(.56,.34,1.),smoothstep(0.,.35,cool)),vec3(.22,.55,1.),smoothstep(.3,.7,cool));
    float end=.72+.28*hash(h*17.);
    light*=smoothstep(0.,.03,t)*(1.-smoothstep(end*.55,end,t))*(.95+.6*exp(-t*3.2))*min(1.,(.05+.55*t)/.34);
    // Pulses run outwards.
    // sin may come out a hair below -1 on Windows, and pow of that is no number: a white block.
    float beat=max(0.,.5+.5*sin(t*15.-uFlow*4.4+h*30.+aA.x*2.)); beat*=beat; light*=.6+1.1*beat*beat;
    if(aA.w>.5)light*=sin(s*3.1416)*1.8*(1.-.7*t);
    float come=uGrown*1.6-.48*hash(h*23.)-t; light*=smoothstep(0.,.14,come)*(1.+1.2*exp(-come*come*81.)*step(uGrown,.999));
    light=mix(light,aB.z*pow(.6/half_,.86)*(1.-t)*1.3*pow(max(1e-4,1.-uRing),.8),smoothstep(.5,1.,uGather));
    c=mix(c,mix(vec3(1.,.72,.34),vec3(.4,.5,1.),smoothstep(.3,.95,t+uRing*.5)),smoothstep(.5,1.,uGather));
  }else if(aA.w<2.5){
    light*=uTailOn*pow(max(0.,1.-s),1.3)*1.05*smoothstep(0.,.05,s);
    c=mix(vec3(1.,.74,.38),mix(vec3(1.,.5,.17),vec3(.5,.5,1.),smoothstep(.3,.85,t+.2*sin(h*30.))),smoothstep(0.,.4,t));
  }else{
    vec4 b=uBurst[int(aA.x)]; float a=b.z-.3; bool bolt=aA.y<-.6;
    light*=step(0.,b.z)*(bolt?(1.-s)*2.2*(1.-smoothstep(.34,.62,b.z)):step(0.,a)*exp(-max(a,0.)*2.3)*(1.-s)*1.9*smoothstep(0.,.18,a)*smoothstep(0.,.35,s+a*.6));
    c=mix(vec3(1.,.76,.42),h>.62?vec3(.45,.6,1.):vec3(1.,.55,.22),smoothstep(.1,.9,max(a,0.)+s*.5));
  }
  light*=uPower;
  float reach=half_*2.6;
  p+=across(d)*side*reach;
  vAcross=side*reach; vHalf=half_; vLight=c*light; vP=p;
  // Whole threads only: hiding single corners pulls a strip across the picture.
  if((aA.w>1.5&&aA.w<2.5&&uTailOn<.004)||(aA.w>2.5&&uBurst[int(aA.x)].z<0.))p=vec2(-9999.);
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
}`;

export const STRAND_FRAG = `${HEAD}
in float vAcross; flat in float vHalf; in vec3 vLight; in vec2 vP;
uniform sampler2D uRoom; uniform vec2 uSize; uniform vec4 uInk; uniform float uGather;
out vec4 outColor;
void main(){
  vec3 c=vLight*exp(-vAcross*vAcross/(vHalf*vHalf*2.));
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  c*=smoothstep(-34.,16.,room.y)*mix(.12,1.,smoothstep(0.,64.,room.x));
  vec2 o=max(uInk.xy-vP,vP-uInk.xy-uInk.zw);
  c*=mix(mix(.55,.7,uGather),1.,smoothstep(-34.,26.,max(o.x,o.y)));
  // The hottest go white.
  float hot=max(max(c.r,c.g),c.b); c+=max(0.,hot-.72)*vec3(.7,.75,.8);
  outColor=vec4(min(c,vec3(1.3)),0.);
}`;

export const SPACE_FRAG = `${HEAD}
uniform sampler2D uRoom,uStill,uRelief,uNear,uWideGlow;
uniform vec2 uSize,uSeam; uniform vec4 uStillAt,uInk,uStar,uBurst[${BURSTS}]; uniform float uFlow,uPx,uHigh,uPhone,uFlare,uRing,uWide;
out vec4 outColor;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx,u=p/uSize,q=(p-uStillAt.xy)/uStillAt.zw;
  vec2 room=textureLod(uRoom,u,0.).rg;
  vec3 near=textureLod(uNear,vec2(u.x,1.-u.y),0.).rgb,wide=textureLod(uWideGlow,vec2(u.x,1.-u.y),0.).rgb;
  float cloud=texture(uRelief,p/900.+vec2(uFlow*.004,0.)).r,wisp=texture(uRelief,p/330.+vec2(uFlow*.012,cloud*.3)).r,fine=texture(uRelief,p/140.+cloud*.4).r;
  // The same deep blue as in the picture goes on to the left.
  vec3 deep=mix(vec3(.002,.006,.028),vec3(.006,.026,.105),smoothstep(.3,.72,cloud*.65+wisp*.35));
  deep+=vec3(.012,.05,.16)*smoothstep(.55,.9,wisp)*smoothstep(.4,.75,cloud);
  vec2 cell=floor(p/9.),in_=fract(p/9.)-.5; float star=hash(cell);
  deep+=vec3(.5,.7,1.)*step(.985,star)*exp(-dot(in_,in_)*mix(60.,18.,hash(cell+7.)))*hash(cell+3.)*.8;
  vec3 still=textureLod(uStill,q,0.).rgb,soft=textureLod(uStill,vec2(max(q.x,.03),min(q.y,.9)),6.).rgb;
  float into=uPhone>.5?smoothstep(.72,.98,q.y):1.-smoothstep(.015,.27,q.x+.05*(wisp-.5));
  vec3 c=mix(still,mix(deep,soft*.55+deep*.5,uPhone>.5?.0:.45*smoothstep(-.35,.1,q.x)),into);
  float ours=into;
  // Its light in the air.
  c+=(wide*wide*.5+wide*.2)*(.45+1.*cloud)*mix(.5,1.,ours)+near*near*.3;
  float away=length(p-uStar.xy)/uStar.z;
  c+=uStar.w*(vec3(1.,.8,.46)*exp(-away*away*8.)*1.9+vec3(1.,.42,.1)*exp(-away*2.9)*.8+vec3(.05,.16,.75)*smoothstep(.5,1.5,away)*exp(-away*1.1)*.3);
  // The ring that runs out: a thin bright front, dust of light behind it.
  float r=length((p-uStar.xy)*vec2(1.,1.12)),front=uRing*uSize.x*.62,behind=(front-r)/uWide;
  float ring=step(.001,uRing)*pow(max(1e-4,1.-uRing),.7)*(exp(-behind*behind*520.)*1.1+step(0.,behind)*exp(-behind*6.)*(.06+.42*wisp*fine));
  c+=ring*mix(vec3(1.,.62,.24),vec3(.24,.42,1.),smoothstep(.15,.9,uRing));
  for(int i=0;i<${BURSTS};i++){vec4 b=uBurst[i];float a=max(0.,b.z-.28);vec2 d=(p-b.xy)/uWide;c+=step(.28,b.z)*smoothstep(0.,.16,a)*exp(-a*2.6)*vec3(1.,.72,.42)*exp(-dot(d,d)*mix(150.,30.,min(1.,a)))*1.15;}
  c*=mix(.4,1.,smoothstep(-6.,95.,room.x));
  // Her light on everything when it flares.
  c*=1.+uFlare*.25;
  c=mix(c,1.-exp(-c*1.1),.6);
  float a=1.-smoothstep(uSeam.x,uSeam.y,p.x);
  vec3 v=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  v+=(hash(gl_FragCoord.xy)-.5)/200.;
  outColor=vec4(clamp(v,0.,1.)*a+still*uFlare*.12*(1.-a),a);
}`;

export const LOGO_FRAG = `${HEAD}
in vec2 vU; in vec2 vP;
uniform sampler2D uLogo,uNear; uniform vec2 uSize,uLamp; uniform vec4 uInk,uStar;
out vec4 outColor;
void main(){
  vec4 l=texture(uLogo,vU); float a=l.a; if(a<.004)discard;
  vec2 to=uLamp-vP,d=to/max(1.,length(to)),px=d*2./uInk.zw;
  float edge=clamp(a-textureLod(uLogo,vU+px,0.).a,0.,1.),back=clamp(a-textureLod(uLogo,vU-px,0.).a,0.,1.);
  vec3 c=l.rgb/a,glow=textureLod(uNear,vec2(vP.x/uSize.x,1.-vP.y/uSize.y),0.).rgb;
  float lit=dot(glow,vec3(.4));
  c*=mix(.8,1.12,clamp(1.2-length(to)/uSize.x*1.6,0.,1.));
  c+=glow*c*1.3+edge*(vec3(1.,.78,.44)*.8+glow*1.2)-back*.25;
  // Before the star the letters are dark bodies with burning edges.
  float r=length(vP-uStar.xy)/uStar.z,before=uStar.w*exp(-r*r*1.4);
  vec2 q=1.6/uInk.zw; float rim=1.-min(min(textureLod(uLogo,vU+vec2(q.x,0.),0.).a,textureLod(uLogo,vU-vec2(q.x,0.),0.).a),min(textureLod(uLogo,vU+vec2(0.,q.y),0.).a,textureLod(uLogo,vU-vec2(0.,q.y),0.).a));
  c=mix(c,c*.62+vec3(1.,.86,.6)*rim,before);
  outColor=vec4(clamp(c,0.,1.)*a,a);
}`;
