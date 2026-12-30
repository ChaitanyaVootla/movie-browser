/**
 * The whole still again, lit by a sun that moves: sky, disc, plain, river, rock and the two lions. Everything is worked
 * out from the sun's height; only drawing, colours and outlines come from the picture.
 */
export const DAWN_FRAGMENT = `#version 300 es
precision highp float;
out vec4 outColor;
#define ZERO min(0,int(gl_FragCoord.x))
uniform vec2 uRes; uniform float uDpr; uniform float uTime;
uniform vec4 uPic;     // the picture on the canvas, px
uniform vec3 uSun;     // centre and radius, px
uniform float uC;      // height in radii
uniform float uJolt;   // how much longer it is than round
uniform float uHy;     // horizon, px
uniform float uFold;   // where the mirage folds the disc, px over the horizon
uniform vec3 uRamp[6]; // sky from the sun outwards, squared light
uniform float uFront; uniform float uLevel; uniform float uDay; uniform float uFlash; uniform float uNight;
uniform float uHeat;   // hot air, px
uniform vec3 uBase; uniform float uPhone; uniform vec3 uEdge; uniform float uOpen; uniform vec3 uText;
uniform float uEar; uniform float uBreath;
uniform sampler2D sLions; uniform sampler2D sLand; uniform sampler2D sMap; uniform sampler2D sNoise;
const float HV=.508; const float RV=.795;
float h11(float x){return fract(sin(x*127.1)*43758.5453);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 ramp(float r){float k=clamp(r,0.,.9999)*5.;int i=int(k);float f=k-float(i);f=f*f*(3.-2.*f)*.5+f*.5;return mix(uRamp[i],uRamp[min(i+1,5)],f);}
float sminf(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}

// Distance to the disc as hot air shows it, px: flattened, cut into steps by the haze, folded over just above the horizon.
float sunAt(vec2 p){
 float R=uSun.z;float e=(uHy-p.y)/R;
 float near=exp(-max(e,0.)*1.5);
 float b=(e+.12)*11./(1.+e*.55);float id=floor(b),f=fract(b);
 float off=mix(h11(id-1.),h11(id),smoothstep(0.,.22,f))-.5;
 float slow=texture(sNoise,vec2(.13,e*.42-uTime*.021)).g-.5;
 float quick=texture(sNoise,vec2(p.x/R*.13+uTime*.05,e*1.5-uTime*.13)).r-.5;
 vec2 q=p;q.y+=R*near*(off*mix(.13,.07,uDay)+slow*.16);q.x+=uHeat*near*quick*2.4;
 float ry=mix(.90,1.,smoothstep(-.4,1.2,uC))+uJolt;
 vec2 o=vec2(q.x-uSun.x,(q.y-uSun.y)/ry);float d=length(o)-R;
 float fold=uHy-uFold;
 if(uSun.y<fold){float my=2.*fold-uSun.y;vec2 m=vec2(q.x-uSun.x,(q.y-my)/ry);float dm=length(m)-R;
  d=sminf(d,mix(dm,max(dm,fold-q.y),smoothstep(0.,.2,(fold-uSun.y)/R)),R*.10*smoothstep(1.3,.9,uC)+.5);}
 return d;
}
// Haze in long thin streaks, darker than the sky, lit from under when the sun is low.
vec2 streaks(vec2 q){
 vec2 a=texture(sNoise,vec2(q.x*.20+uTime*.0016,q.y*1.35+.1)).rg;
 float b=texture(sNoise,vec2(q.x*.47-uTime*.0011,q.y*3.1+.4)).b;
 float n=a.r*.62+b*.38;float s=smoothstep(.50,.72,n+.08*(a.g-.5));
 return vec2(s,smoothstep(.44,.56,n)*(1.-s));
}
vec3 skyAt(vec2 p,float d,out float cloud){
 float H=uPic.w;vec2 q=(p-uSun.xy)/H;float up=(uHy-p.y)/H;
 // Bands more than rings: the colour follows the height, and only then the way to the sun.
 float r=length(vec2(q.x*.52,min(q.y,0.)*1.35+max(q.y,0.)*.9))*mix(1.45,1.02,uDay);
 r+=(texture(sNoise,vec2(q.x*.25,up*.9)).a-.5)*.05;
 vec3 c=ramp(r+.02);
 vec2 s=streaks(vec2(q.x*1.6,up*2.));
 float where=smoothstep(.03,.16,up)*smoothstep(.62,.30,up);
 cloud=s.x*where;
 vec3 dark=c*mix(vec3(.42,.34,.42),vec3(.62,.50,.52),uDay);
 c=mix(c,dark,cloud*.78);
 c+=mix(uRamp[1],uRamp[0],uDay)*s.y*where*mix(.16,.12,uDay)*exp(-abs(q.x)*1.1)*(1.-uNight);
 return c;
}
float river(vec2 uv){return uv.x>0.&&uv.x<1.?texture(sMap,uv).b:0.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 uv=(p-uPic.xy)/uPic.zw;float H=uPic.w;float px=H/540.;
 float inPic=smoothstep(-.002,.002,uv.x)*step(uv.x,1.001);
 vec3 S0=uRamp[0];vec3 hot=S0/max(max(S0.r,S0.g),.001);

 // --- Hot air over the plain: everything far away swims.
 float deep=(uv.y-HV)/(RV-HV);
 float swim=uHeat*exp(-abs(deep)*7.)*1.1;
 vec2 sw=(texture(sNoise,vec2(uv.x*1.9+uTime*.03,uv.y*13.-uTime*.21)).rg-.5)*vec2(3.2,1.1)*swim;
 vec2 far=(p+sw-uPic.xy)/uPic.zw;vec2 fu=vec2(abs(far.x),far.y);

 // --- Sky and sun.
 float cloud;float d=sunAt(p);float R=uSun.z;
 vec3 sky=skyAt(p,d,cloud);
 float e=(uHy-p.y)/R;
 float bare=1.-uNight;
 float body=smoothstep(.9,-.9,d*uDpr*.8);
 vec3 low=mix(vec3(1.,.33,.02),vec3(1.,.60,.13),uDay),high=mix(vec3(1.,.70,.10),vec3(1.,.91,.50),smoothstep(.3,1.,uLevel));
 vec3 disc=mix(low,high,smoothstep(-.1,mix(.75,1.5,uDay),e))*mix(1.02,1.3,uDay);
 // Thin lines of haze lie across it, close together near the ground.
 float line=texture(sNoise,vec2(p.x/R*.035+uTime*.003,e*mix(1.9,1.3,clamp(e,0.,1.))+.3)).b;
 float veil=smoothstep(.52,.70,line)*exp(-max(e,0.)*1.7)*.62;
 disc=mix(disc,sky*1.3+vec3(.10,.02,.0),veil);
 disc=mix(disc,sky,cloud*.16);
 float out1=max(d,0.)/R;
 vec3 halo=hot*(.42*exp(-out1*6.5)+.20*exp(-out1*1.9))*mix(.55,1.,uDay)*bare*(1.+uFlash);
 sky+=halo*mix(vec3(1.,.62,.34),vec3(.95,1.25,2.6),uDay)*(1.-cloud*.45);
 // Stars: the great kings of the past.
 if(uNight>.01){vec2 g=p/(px*15.);vec2 id=floor(g);float n=h21(id);vec2 at=vec2(h21(id+7.1),h21(id+3.7))*.7+.15;float big=step(.985,h21(id+1.9));
  float t=.7+.3*sin(uTime*(1.5+n*3.)+n*40.);float s=smoothstep(mix(.09,.17,big),.0,length(g-id-at))*step(.72,n)*t*mix(.45,1.2,big);
  s*=smoothstep(.0,.35,(uHy-p.y)/H)+.15;sky+=vec3(.80,.88,1.)*s*uNight*smoothstep(.0,.03,(uHy-p.y)/H)*(1.-cloud*.8);}
 sky=mix(sky,disc,body*bare);

 // --- The plain. The light front runs over it towards us, ragged where trees and rises stand in its way.
 vec4 map=texture(sMap,vec2(fu.x,fu.y));float land=1.-map.r;float rock=map.g;
 vec3 T=texture(sLand,fu).rgb;T*=T;T=mix(T,vec3(dot(T,vec3(.4,.5,.1))),uNight*.8);
 float z=max(deep,0.);
 vec2 nz=texture(sNoise,vec2(uv.x*1.35,z*.55+.2)).rg-.5;
 float rag=(nz.x*.30+(texture(sNoise,vec2(uv.x*4.,z*2.3)).b-.5)*.12)*(.25+min(z,1.2));
 float reach=uFront-z-rag;float lit=smoothstep(0.,.16,reach);
 float crest=smoothstep(0.,.05,reach)*exp(-max(reach,0.)*8.)*(1.-smoothstep(1.,1.4,uFront));
 // Long shadows: what is dark on the plain reaches towards us, and shortens while the sun climbs.
 float len=.055*(1.-smoothstep(.0,1.15,uC))*(.3+z);vec2 away=vec2((uv.x-uSun.x/uPic.z+uPic.x/uPic.z)*.35,1.);
 float dk=1.;for(int i=ZERO+1;i<=4;i++){vec3 s=texture(sLand,fu-away*len*float(i)*.25).rgb;dk=min(dk,s.r+.02*float(i));}
 float shade=smoothstep(.16,.34,dk)*.7+.3;
 float column=exp(-pow((p.x-uSun.x)/(H*.30),2.));
 vec3 night=T*mix(vec3(.10,.050,.085),vec3(.05,.07,.16),uNight)+uRamp[3]*.035;
 vec3 sunlit=T*mix(vec3(1.7,.95,.55),vec3(1.62,1.52,1.10),uDay)*mix(shade,1.,uDay*.6);
 sunlit+=T*hot*column*exp(-z*1.8)*1.5*bare;
 vec3 ground=mix(night,sunlit,lit*mix(.75,1.,uDay));
 ground+=(T*4.+.02)*hot*vec3(1.,.70,.30)*crest*.8*bare;
 // Haze in the distance takes the colour of the sky; low mist lies in the hollows until the sun burns it off.
 float air=exp(-z*mix(6.5,5.,uDay));
 ground=mix(ground,mix(uRamp[2],uRamp[1],.35+.4*column),air*mix(.52,.44,uDay));
 float mist=smoothstep(.42,.75,texture(sNoise,vec2(uv.x*.7+uTime*.006,z*2.1-.1)).r)*smoothstep(.0,.12,z)*smoothstep(1.,.35,z);
 ground=mix(ground,mix(uRamp[3],uRamp[1],.25+.5*column)*mix(.55,.9,uDay),mist*mix(.40,.10,uDay)*(1.-uNight*.5));
 // The river is the sky lying on the ground.
 float wet=map.b;
 if(wet>.01){vec3 m=ramp(length(vec2((p.x-uSun.x)/H*.7,.10+z*.55))*1.1);float g=texture(sNoise,vec2(uv.x*9.+uTime*.05,uv.y*46.-uTime*.09)).r;
  float glint=smoothstep(.62,.80,g+column*.10)*lit;
  ground=mix(ground,m*mix(.34,1.05,lit)+hot*glint*.75*bare,wet*mix(.72,.95,lit));}

 // --- The rock, and the lions' shadows on it.
 float onRock=uFront-1.02-(uv.y-RV)*1.1-nz.y*.10;float rl=smoothstep(0.,.20,onRock);
 float yb=.872;float k=mix(2.6,1.1,smoothstep(.5,1.2,uC));vec2 su=vec2(uv.x-(uv.y-yb)*(uv.x-(uSun.x-uPic.x)/uPic.z)*1.2,yb-(uv.y-yb)*k);
 float thrown=uv.y>yb-.01?textureLod(sLions,su,1.5+(uv.y-yb)*18.).a*smoothstep(yb-.01,yb+.012,uv.y):0.;
 vec3 stone=T*mix(mix(vec3(.12,.07,.12),vec3(.055,.075,.17),uNight),vec3(1.5,1.22,1.0),rl*(1.-thrown*.72))+T*hot*smoothstep(.05,.0,uv.y-RV-.03)*rl*.7*bare;
 ground=mix(ground,stone,rock);
 vec3 c=mix(sky,ground,land);

 // --- Father and son, dark against it. The light takes their edges first, from the top down.
 vec2 lu=uv;lu.y+=uBreath*smoothstep(.86,.30,uv.y)*.0032;
 vec2 er=lu-vec2(.5612,.6795);float ew=smoothstep(.034,.012,length(er*vec2(1.,.5625)-vec2(.004,-.006)));lu-=ew*uEar*vec2(er.y*.5625,-er.x*1.78);
 vec4 L=lu.x>.29&&lu.x<.63?texture(sLions,lu):vec4(0.);float A=L.a;
 if(A>.002){
  vec3 F=L.rgb*L.rgb;F=mix(F,vec3(dot(F,vec3(.4,.5,.1))),uNight*.8);
  vec2 to=uSun.xy-p;float td=length(to);vec2 dir=to/max(td,1.);vec2 st=1./uPic.zw*px;
  float top=smoothstep(0.,.35,uFront*1.02-.22-(uv.y-.23)*.92);
  float a1=textureLod(sLions,lu+dir*st*2.2,0.).a,a2=textureLod(sLions,lu+dir*st*7.,2.2).a,a3=textureLod(sLions,lu,4.2).a;
  float cub=smoothstep(.485,.505,uv.x);
  float rim=clamp(1.-a1,0.,1.),wide=clamp(1.-a2,0.,1.),in3=clamp(1.-a3,0.,1.);
  float gap=max(sunAt(p),0.)/R;float close=exp(-gap*1.5);
  vec3 gold=mix(vec3(1.,.20,.03),mix(vec3(1.,.70,.26),vec3(1.,.86,.50),uDay),smoothstep(.25,.95,uLevel));
  gold*=mix(vec3(1.),vec3(1.,.74,.36),cub);
  vec3 dim=F*mix(vec3(.085,.034,.050),vec3(.05,.06,.13),uNight)+uRamp[3]*.012;
  vec3 full=F*vec3(1.62,1.44,1.16)*mix(1.,.62,cub)+F*hot*wide*mix(.8,.18,cub);
  vec3 body2=mix(dim,full,smoothstep(1.,1.5,uFront-(uv.y-.5)*.12)*.92+.30*top*smoothstep(.1,.75,uLevel)*(1.-uNight));
  float power=(.30+.95*close)*mix(.35,1.,top)*bare*(1.+uFlash*.8);
  // Thin things (his tail) would be all edge.
  power*=mix(1.,smoothstep(.12,.52,a3)*.8+.2,cub);
  // He is small: before the day he needs more of it to be seen.
  float low=1.-smoothstep(.45,.95,uLevel);
  body2+=gold*(rim*mix(1.15,.60+1.5*low,cub)+wide*wide*mix(.42,.16+.75*low,cub))*power*mix(.6,1.25,max(uLevel,0.));
  body2+=vec3(.05,.075,.17)*rim*uNight;
  // The sun behind him eats into his mane.
  body2+=disc*in3*in3*close*close*.55*bare*(1.-cub);
  // Light comes through the cub's thin ears.
  vec2 ea=(lu-vec2(.5221,.6673))*vec2(1.7785,1.),eb=(lu-vec2(.5612,.6673))*vec2(1.7785,1.);
  float ear=smoothstep(.026,.008,length(ea))+smoothstep(.026,.008,length(eb));
  body2+=vec3(.95,.23,.05)*ear*smoothstep(.55,1.15,uFront)*mix(.34,.10,uDay)*bare;
  c=mix(c,body2,A);
 }
 c*=1.+uFlash*.22;

 // --- Where the page keeps its title the picture runs out into the dark; by day the light reaches further in.
 float l=smoothstep(0.,.35,uv.x);float left=mix(l,1.,uPhone);
 float beyond=uOpen*exp(-max(uPic.x+uPic.z*.2-p.x,0.)/(H*.62));
 float text=smoothstep(uText.x-H*.09,uText.x+H*.04,p.y)*smoothstep(uText.y+H*.16,uText.y-H*.05,p.x);
 left=clamp(left+(1.-left)*beyond*.62,0.,1.)*mix(1.,mix(.52,1.,left)*mix(1.,.36,uText.z*smoothstep(.0,.9,uLevel)),text*(1.-uPhone));
 c=mix(uBase*uBase,c,left*smoothstep(0.,uEdge.x,p.y)*smoothstep(uEdge.z,uEdge.y,p.y));
 // A soft shoulder that keeps the hue (gold must not turn to lemon), then screen values, with a grain against bands.
 float m=max(max(c.r,c.g),max(c.b,1e-4)),t=m<.72?m:.72+.28*(1.-exp((.72-m)/.28));c=mix(c*t/m,vec3(t),.05*smoothstep(1.2,2.6,m));
 vec3 o=sqrt(max(c,0.));o+=(h21(gl_FragCoord.xy+fract(uTime)*37.)+h21(gl_FragCoord.yx+11.)-1.)/255.*1.4;
 outColor=vec4(clamp(o,0.,1.),1.);
}`;
