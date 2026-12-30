/**
 * Sand on the ground, drawn at the screen's own resolution: streamers of hair-fine streaks that snake over it, low waves that
 * lift off its far edge behind everybody, puffs that roll in the lee of things, and thousands of single grains that run and hop
 * in all of them (the clouds that pass in front: cloud-shaders.ts). Coordinates are css px of the sand canvas (sand.ts `Band`), y down. The page's own fades lie over it.
 */
export const SHARED = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uNoise,uMask;
uniform vec2 uBand;                 // size
uniform vec4 uGround;               // sand line, depth of the sand, size of things
uniform vec4 uNow[3];               // the wind from the right edge to the left (8 places) | blown, time, speed
uniform vec4 uPic;                  // band px to shares of the picture: offset, scale
uniform vec2 uFade;
uniform float uRatio;
#define uBlown uNow[2].x
#define uTime uNow[2].y
#define uSpeed uNow[2].z
float air(float x){
 float s=clamp(1.-x/uBand.x,0.,1.)*7.;int i=int(s);int j=min(i+1,7);
 float a=uNow[i>>2][i&3],b=uNow[j>>2][j&3];
 return mix(a,b,s-float(i));
}
float man(vec2 p){return textureLod(uMask,uPic.xy+p*uPic.zw,0.).r;}
// Things grow towards the camera.
float near(float t){return mix(.36,1.,clamp(t,0.,1.1));}
/** Where a spot of the ground lies on the running sheet of sand; it snakes. */
vec2 sheet(vec2 p,float t){
 float k=near(t);vec2 q=vec2((p.x-uBand.x*.5)/k+uBlown,uGround.y*log(k)*1.56)/uGround.z;
 float a=q.x-uBlown*.45,b=q.x-uBlown*.3;
 q.y+=13.*sin(a/210.+q.y*.007+1.4*sin(a/590.))+5.*sin(b/83.+q.y*.013+1.7*sin(b/330.+2.));
 return q;
}
/** How much sand runs there, 0..1. */
float stream(vec2 q,float w){
 float wave=textureLod(uNoise,vec2((q.x-uBlown*.25)/1900.,q.y/900.)+.37,2.).r;
 float a=textureLod(uNoise,vec2(q.x/3000.,q.y/128.),1.5).r*.62+textureLod(uNoise,vec2((q.x+uBlown*.08)/2100.,q.y/64.)+.2,2.).g*.38;
 float low=mix(.62,.47,w)-(wave-.46)*.8;
 return smoothstep(low-.05,low+.20,a);
}
/** How high the low waves stand off the far edge. */
float crest(float x,float w){
 float r=textureLod(uNoise,vec2((x+uBlown*.30)/(760.*uGround.z),.31),4.).r*.68+textureLod(uNoise,vec2((x+uBlown*.36)/(380.*uGround.z),.67),4.).g*.32;
 return min(92.,10.+w*(38.+110.*smoothstep(.38,.58,r)))*uGround.z;
}
`;

export const SAND_FRAG = `${SHARED}
uniform sampler2D uSpeck;uniform vec2 uRes;
uniform vec3 uCurtain;              // x, strength, height
uniform vec4 uLight;                // the fire: band px, strength, reach
uniform float uBolt;
out vec4 o;
// Behind boots, wheel and chain: picture px, radius, strength.
const vec4 LEE[6]=vec4[6](vec4(312.,560.,46.,1.),vec4(1006.,556.,28.,.75),vec4(652.,568.,22.,.7),vec4(684.,614.,18.,.75),vec4(582.,638.,23.,.8),vec4(496.,672.,26.,.8));
/** Billows of dust, several sizes at once. */
float dust(vec2 q){return textureLod(uNoise,q/vec2(620.,360.),.6).r*.44+textureLod(uNoise,q/vec2(250.,150.)+.3,.6).g*.32+textureLod(uNoise,q/vec2(96.,62.)+.7,.6).b*.24;}
/** A puff that rolls on the spot: turned farther and farther, and begun again unseen. */
float puff(vec2 d,float n){
 float r=length(d),s=0.;
 for(int i=0;i<2;i++){
  float f=fract(uTime*.62+n*.37+float(i)*.5),g=-(.2+1.7*f)*(1.-smoothstep(0.,1.6,r)),c=cos(g),z=sin(g);
  s+=dust((mat2(c,z,-z,c)*d)*52.+vec2(n*91.+float(i)*47.-f*20.,n*37.))*(1.-abs(f*2.-1.));
 }
 return s;
}
void over(inout vec4 b,vec3 c,float a){b=vec4(c*a+b.rgb*(1.-a),a*.9+b.a*(1.-a));}
void main(){
 vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),p=px/uRatio;
 float w=smoothstep(.06,.8,air(p.x)),side=smoothstep(uFade.x,uFade.y,p.x);
 o=vec4(0);
 if(side<.004||w<.004)return;
 float S=uGround.z,h=uGround.x-p.y,t=-h/uGround.y,m=man(p),k=near(t);
 // The grain of the still, one or two pixels of the screen, carried along.
 float grain=textureLod(uSpeck,(px+vec2(uBlown*uRatio*k,0))/256./max(1.,uRatio*.75),0.).r;
 float g=.55+1.1*grain;
 vec4 b=vec4(0);
 if(t>-.01){
  vec2 q=sheet(p,t);
  float d=stream(q,w),e=stream(sheet(p-vec2(4.,7.*k)*S,t-7.*k*S/uGround.y),w);
  // Hair-fine streaks along the wind: grain drawn out, at three sizes.
  vec2 z=vec2(q.x,q.y)*uGround.z;
  float hair=textureLod(uSpeck,vec2(z.x/34.,z.y*.92)/256.*1.6,0.).g*.42+textureLod(uSpeck,vec2(z.x/60.,z.y*.42)/256.*1.5+.31,0.).b*.34+textureLod(uSpeck,vec2(z.x/110.,z.y*.17)/256.*1.4+.62,0.).a*.3;
  float streak=smoothstep(.16,.62,hair);
  float edge=smoothstep(-.01,.05,t)*(1.-m)*w;
  float al=d*(.28+.62*streak)*(.62+.66*grain)*edge;
  float under=clamp(e-d,0.,1.)*.19*edge;
  vec3 c=mix(vec3(.95,.72,.31),vec3(1.40,1.18,.60),clamp(.25+.6*streak+(d-e)*.7+(grain-.36)*.4,0.,1.));
  b=vec4(vec3(.20,.11,.03)*under,under);
  over(b,c,min(al,.84));
 }
 // --- what lifts off the far edge, behind everybody
 if(h>-12.*S&&w>.01){
  float top=crest(p.x+h*.5,w),v=clamp(h/top,0.,1.);
  vec2 q=vec2(p.x+uBlown*.40+h*.8,h*1.2+uTime*9.)/S;
  float n=dust(q),n2=dust(q+vec2(9.,8.));
  float d=smoothstep(.20+.32*v,.48+.36*v,n)*pow(1.-v,1.15)*smoothstep(-12.*S,3.*S,h);
  vec3 c=mix(vec3(.66,.37,.13),vec3(1.10,.86,.46),clamp(.46+(n-n2)*3.2+.25*(1.-v),0.,1.));
  over(b,c,min(.86,d*w*(1.-m)*g*.92));
 }
 // --- puffs in the lee of boots, wheel and chain
 if(w>.05)for(int i=0;i<6;i++){
  vec4 L=LEE[i];float R=L.z/(uPic.z*1280.)*(.8+.5*w);vec2 d=(p-(L.xy/vec2(1280.,720.)-uPic.xy)/uPic.zw)/R;d.y+=.35;d*=vec2(.62,1.);
  float r=length(d);if(r>1.2||d.y>.55)continue;
  float n=puff(d,float(i)+1.);
  float al=smoothstep(.30+.18*r,.60+.1*r,n)*smoothstep(1.15,.25,r)*smoothstep(.55,.25,d.y)*w*L.w*(1.-m)*g*.80;
  over(b,mix(vec3(.72,.48,.20),vec3(1.12,.96,.58),smoothstep(.35,.62,n-.25*d.y)),al);
 }
 // --- far back: one tall thin curtain in the hardest gusts
 if(uCurtain.y>.01&&h>-4.){
  float v=h/uCurtain.z,x=(p.x-uCurtain.x-h*.45)/(125.*S);
  if(v<1.&&abs(x)<1.7){
   vec2 q=vec2(p.x-h*.6+uBlown*.2,h*.42)/S;
   float n=dust(q*vec2(1.5,.8)),fine=textureLod(uNoise,q/vec2(60.,210.),.3).a;
   float al=smoothstep(.30,.66,n*.72+fine*.30)*exp(-x*x*1.5)*pow(1.-max(v,0.),.75)*smoothstep(-4.,6.,h)*uCurtain.y*(1.-m)*g*.52;
   over(b,mix(vec3(.70,.42,.17),vec3(1.04,.82,.48),smoothstep(.34,.62,n)),al);
  }
 }
 float lamp=uLight.z/(1.+pow(distance(p,uLight.xy)/uLight.w,2.));
 b.rgb+=b.rgb*(vec3(1.,.45,.12)*lamp*.9+vec3(.62,.9,1.)*uBolt*.2);
 o=b*side;
}`;

/** One quad a grain; nothing about it is stored: its number says where it runs. */
export const GRAIN_VERT = `${SHARED}
out vec2 vP;flat out vec2 vR;flat out vec4 vC;
void main(){
 float id=float(gl_InstanceID);
 vec4 r=fract(sin(id*vec4(12.9898,78.233,39.425,93.989)+vec4(1.,2.,3.,4.))*vec4(43758.5453,22578.1459,19642.3490,53471.7180));
 vec4 z=fract(r.wxyz*vec4(37.1,53.7,71.3,91.9));
 float S=uGround.z,kind=z.x,L=uBand.x+80.;
 float t=pow(r.x,1.25)*.98,k=near(t),run=mix(.72,1.25,r.y),x,al,size=mix(.24,.52,z.y*z.y)*mix(.75,1.,k),len=min(4.,uSpeed*run*k*.0048);
 bool hop=kind>.84&&kind<.90,fly=kind>=.90;
 if(fly){t=0.;k=near(0.);run=mix(.8,1.35,r.y);}
 x=L*fract(r.z-uBlown*run*k/L)-40.;
 float w=smoothstep(.05,.75,air(x));
 vec2 p=vec2(x,uGround.x+t*uGround.y);
 if(fly){
  p.y-=crest(x,w)*1.05*pow(r.x,1.6)*(.85+.15*sin(uTime*(3.+4.*z.z)+id));
  al=.75;
 }else{
  al=smoothstep(.06,.5,stream(sheet(p,t),w));
  if(hop){
   float far=mix(46.,170.,z.z)*k*S,f=fract((uBlown*run*k+r.w*far*3.)/far);
   p.y-=4.*f*(1.-f)*mix(4.,30.,z.w*z.w)*k*S*w;
   al=.3+.7*al;size*=1.7;
  }else p.y-=z.z*2.2*k*S;
 }
 al*=w*(1.-man(p))*smoothstep(uFade.x-20.,uFade.y,x)*smoothstep(-40.,-10.,x);
 // Lit ones, and brown ones that show against pale sand.
 float dark=step(.9,fract(z.w*13.7));
 vec3 c=mix(fly?vec3(1.,.82,.48):vec3(1.,.96,.74),vec3(.52,.36,.17),dark)*mix(.78,1.06,z.z);
 al*=hop?.95:mix(.35,.9,r.w);vC=vec4(c*al,al);
 vR=vec2((hop?len*.5:len)*.5*uRatio*S,max(size*S*uRatio,.42));
 vP=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*(vec2(vR.x,0)+vR.y+1.);
 vec2 at=(p*uRatio+vP)/(uBand*uRatio);
 gl_Position=al<.03?vec4(2.,2.,0.,1.):vec4(at.x*2.-1.,1.-at.y*2.,0.,1.);
}`;
/** The last sheet of sand once more. Drawn, not blitted: Chromium refuses a blit now and then, and that frame is lost. */
export const AGAIN_FRAG = `#version 300 es
precision highp float;uniform sampler2D uSheet;out vec4 o;
void main(){o=texelFetch(uSheet,ivec2(gl_FragCoord.xy),0);}`;

export const GRAIN_FRAG = `#version 300 es
precision highp float;in vec2 vP;flat in vec2 vR;flat in vec4 vC;out vec4 o;
void main(){vec2 q=vec2(max(abs(vP.x)-vR.x,0.),vP.y);o=vC*clamp(vR.y+.5-length(q),0.,1.);}`;
