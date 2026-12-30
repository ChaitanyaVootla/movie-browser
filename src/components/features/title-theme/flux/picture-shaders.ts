/**
 * The living still of Back to the Future: one small float picture carries the fire's flow, one pass
 * redraws the photograph with it, two more add the light on the curves and the sparks. One output
 * each. Every length is in picture pixels (1920 x 1080).
 */
import { LANE_COUNT } from "./picture-light";
import { RIBBON } from "./picture-map";

const HEAD = `#version 300 es
precision highp float;
uniform sampler2D uNoise;
vec4 N(vec2 p){return textureLod(uNoise,p,0.);}
`;

/**
 * One step of the fire. rg = how far away the photograph's pixel shown here comes from, b = our own
 * flame's heat. Both are carried by the same flow: eddies, the rise of hot air, the visitor's
 * stroke, the roll of a surge. The offset always eases back, so the photograph comes back to itself.
 */
export const FLOW_FRAG = `${HEAD}
uniform sampler2D uField;
uniform sampler2D uPhoto;
uniform vec4 uBox;
uniform vec2 uSize;
uniform vec4 uStep;
uniform vec4 uWind;
uniform vec4 uRoll;
out vec4 o;
vec2 eddy(vec2 u){
  const float e=.014;
  float a=N(u+vec2(e,0)).r,b=N(u-vec2(e,0)).r,c=N(u+vec2(0,e)).r,d=N(u-vec2(0,e)).r;
  return vec2(c-d,b-a);
}
void main(){
  vec2 b=gl_FragCoord.xy/uSize,p=uBox.xy+b*uBox.zw;
  float dt=uStep.x,t=uStep.y,fire=uStep.z,kick=uStep.w;
  float bed=smoothstep(520.,650.,p.y)*(1.-smoothstep(694.,710.,p.y));
  vec4 here=textureLod(uField,b,0.);
  // Eddies ride up with the hot air; the small ones do the licking.
  vec2 v=eddy(p*.00155+vec2(-t*.05,t*.27))*330.+eddy(p*.0043+vec2(.3-t*.09,t*.62))*170.;
  // The visitor's stroke pushes; far from it nothing is felt.
  vec2 q=p-uWind.xy;v+=uWind.zw*exp(-dot(q,q)/52000.);
  // The surge's front rolls out along the road: over the top forward, underneath back.
  vec2 r=(p-uRoll.xy)/uRoll.z;v+=vec2(-r.y,r.x*.75)*uRoll.w*exp(-dot(r,r)*.9);
  float h=here.b;
  float up=70.+215.*h+kick*430.*smoothstep(700.,600.,p.y)*exp(-pow((p.x-1440.)/430.,2.));
  vec2 rise=v+vec2(46.,-up);
  vec2 shift=v*bed*vec2(.8,1.)*(.5+.5*min(1.,kick*3.+max(fire-1.,0.)))-vec2(0.,kick*120.*bed);
  vec2 off=(textureLod(uField,b-shift*dt/uBox.zw,0.).rg-shift*dt)*exp(-dt*2.7);
  float heat=textureLod(uField,b-rise*dt/uBox.zw,0.).b;
  // It cools as it climbs, unevenly, so tongues tear off.
  float tear=N(p*.0052+vec2(.7,t*.95)).g;
  heat=heat*exp(-dt*(1.15+.9*smoothstep(640.,520.,p.y)))-dt*(.16+1.5*max(tear-.42,0.));
  // Fuel is where the photograph itself burns, in clumps that wander along it.
  vec3 c=textureLod(uPhoto,p/vec2(1920.,1080.),3.5).rgb;
  float fuel=smoothstep(.5,.95,c.g)*smoothstep(.75,.98,c.r)*smoothstep(630.,662.,p.y)*(1.-smoothstep(690.,704.,p.y))*smoothstep(1330.,1410.,p.x);
  float clump=smoothstep(.40,.78,N(vec2(p.x*.0021-t*.10,t*.21)).b*.62+N(vec2(p.x*.0072-t*.16,.4+t*.55)).a*.5);
  float roll=uRoll.w>0.?exp(-dot(r,r)*1.6)*min(1.,uRoll.w/520.):0.;
  heat+=dt*(fuel*(clump*3.3*fire+kick*7.)+roll*smoothstep(700.,660.,p.y)*4.5);
  o=vec4(clamp(off,-90.,90.),clamp(heat,0.,1.5),1);
}`;

const COMMON = `
uniform sampler2D uPhoto;
uniform sampler2D uMask;
uniform sampler2D uField;
uniform vec4 uCrop;
uniform vec4 uBox;
uniform vec2 uRes;
uniform vec4 uNow;
uniform vec4 uSky;
uniform vec4 uGlow[2];
const vec2 SIZE=vec2(1920.,1080.);
vec3 photo(vec2 p,float l){return textureLod(uPhoto,p/SIZE,l).rgb;}
/* The still's own fire, from its dark edge to its white heart. */
vec3 flame(float h){
  vec3 c=mix(vec3(0),vec3(.42,.13,.09),smoothstep(0.,.22,h));
  c=mix(c,vec3(.86,.36,.12),smoothstep(.14,.46,h));
  c=mix(c,vec3(.99,.66,.16),smoothstep(.4,.78,h));
  c=mix(c,vec3(1.,.87,.42),smoothstep(.72,1.08,h));
  return mix(c,vec3(1.,.95,.8),smoothstep(1.04,1.42,h));
}
/* The colour of the streaks' light, lamp to tail. */
vec3 cold(float x){return mix(mix(vec3(.16,.80,.95),vec3(.55,.74,1.),smoothstep(420.,820.,x)),vec3(.62,.50,1.),smoothstep(900.,1300.,x));}
vec3 screen(vec3 a,vec3 b){return 1.-(1.-a)*(1.-clamp(b,0.,1.));}
`;

export const PICTURE_FRAG = `${HEAD}${COMMON}
out vec4 o;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float stars(vec2 p,float cell,float px){
  vec2 g=floor(p/cell),f=p-g*cell;float k=hash(g);
  vec2 at=cell*(.18+.64*vec2(hash(g+7.1),hash(g+3.7)));
  float r=length(f-at)/px;
  return exp(-r*r*1.1)*k*k*k*(.75+.25*sin(uNow.y*(1.1+2.*k)+k*60.));
}
void main(){
  vec2 uv=mix(uCrop.xy,uCrop.zw,vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes),p=uv*SIZE;
  float t=uNow.x,fire=uNow.z,flash=uNow.w,open=uSky.x,wet=uSky.y,charge=uSky.z;
  vec2 mask=vec2(textureLod(uMask,uv,1.8).r,textureLod(uMask,uv,0.).g);
  float free=1.-smoothstep(.02,.5,mask.r),line=mask.g;
  float road=smoothstep(707.,719.,p.y),air=free*(1.-road);
  vec2 b=(p-uBox.xy)/uBox.zw;
  float near=smoothstep(.02,.16,b.x)*smoothstep(0.,.3,b.y)*(1.-road)*free;
  vec4 f=near>0.?textureLod(uField,b,0.):vec4(0);
  // Heat over the fire bends what is behind it.
  float haze=near*smoothstep(400.,590.,p.y)*(1.-smoothstep(650.,700.,p.y));
  vec2 off=f.rg*near+(N(p*vec2(.0062,.0031)+vec2(0.,t*.55)).rg-.5)*vec2(9.,5.)*haze*(.6+.4*fire);
  vec3 c=photo(p+off,0.);
  // The curves rest a little under the photograph's light; what runs along them brings it back.
  vec3 low=photo(p,3.),fine=max(c-low,0.);
  c-=fine*line*.24*(1.-road);

  // Smoke: large slow swells over the photograph's own.
  float n1=N(p*vec2(.00062,.0009)+vec2(-t*.0105,t*.0032)).r,n2=N(p*vec2(.0017,.0024)+n1*.16+vec2(-t*.021,t*.009)).g;
  float swell=n1*.62+n2*.38-.5,thick=clamp(.5+swell*1.5,0.,1.);
  c*=1.+swell*.32*air*(1.-line*.8)*(1.-smoothstep(560.,660.,p.y));
  // Lit from inside, by the fire and by what runs along the curves.
  float rise=max(655.-p.y,0.),side=smoothstep(1150.,1420.,p.x);
  float blaze=max(fire-1.,0.)+.16*(N(vec2(t*.33,.2)).r-.5);
  c+=air*side*thick*blaze*(vec3(.50,.17,.07)*exp(-rise/105.)+vec3(.15,.06,.10)*exp(-rise/300.));
  for(int i=0;i<2;i++){
    vec4 g=uGlow[i];
    if(g.z<=0.)continue;
    vec2 d=(p-g.xy)/vec2(330.,190.);
    c+=(air*(.25+1.1*thick)+.18*(1.-free))*g.z*cold(g.x)*exp(-dot(d,d))*.34;
  }
  c+=air*thick*flash*vec3(.13,.11,.30)*exp(-length((p-vec2(960.,400.))/vec2(620.,330.)));
  // Held: everything but the curves sinks; the fire sinks towards red, or its yellow would turn olive.
  float hearth=side*smoothstep(540.,640.,p.y)*(1.-road);
  c*=1.-charge*(1.-line)*mix(vec3(.3),vec3(.06,.22,.34),hearth);

  // The fire: the photograph's core breathes towards yellow, our flames rise out of it.
  float bed=near*smoothstep(600.,660.,p.y);
  float ember=clamp(N(vec2(p.x*.0034-t*.14,p.y*.006+t*.5)).b*1.5-.55,0.,1.);
  c*=mix(vec3(1),vec3(1.,.91,.62),bed*ember*.75);
  float h=f.b*near*(.82+.36*N(p*vec2(.011,.0065)+vec2(-t*.1,t*1.1)).a);
  // Flames hide the blue of the smoke behind them, or they would turn pink over it.
  c=screen(c*mix(vec3(1),vec3(.9,.5,.22),smoothstep(.06,.6,h)*smoothstep(690.,640.,p.y)),flame(h));

  // The road takes the light: soft, broken by its own grain.
  if(p.y>704.){
    float y=p.y-712.,fall=road*(1.-smoothstep(30.,170.,y));
    float shake=N(p*vec2(.0031,.021)+vec2(0.,t*.16)).r-.5;
    vec2 m=vec2(p.x+shake*46.,690.-y*.75);
    vec2 k=vec2(14.,10.);
    float seen=0.;
    for(int i=0;i<3;i++)seen+=textureLod(uField,(m+k*(float(i)*2.-2.)*vec2(1.,-1.)-uBox.xy)/uBox.zw,0.).b;
    seen=seen/3.*smoothstep(1180.,1420.,p.x);
    float lit=dot(c,vec3(.4,.4,.2));
    c+=fall*(seen*.8+max(blaze,0.)*.8*side)*(lit*2.2+.05)*vec3(.62,.30,.12);
    c*=1.+fall*side*.35*(N(vec2(p.x*.0023-t*.12,t*.2)).b-.5);
    for(int i=0;i<2;i++){vec4 g=uGlow[i];if(g.z>0.){float d=(p.x-g.x)/300.;c*=1.+fall*g.z*1.5*cold(g.x)*exp(-d*d);}}
    if(wet>0.){
      // Wet: every light above drawn out long and downwards. Lights only, no outline survives it.
      float up=712.-y*1.12,ripple=(N(vec2(p.x*.0016+shake*.02,p.y*.012-uNow.y*.05)).g-.5)*(10.+.22*y);
      vec3 s=vec3(0);
      for(int i=0;i<4;i++)s+=photo(vec2(p.x+ripple*(1.+.3*float(i)),up-float(i)*(16.+.22*y)+8.),4.6+min(1.,y/200.));
      s=max(s*.25-.15,0.);
      s=mix(vec3(dot(s,vec3(.3,.5,.2))),s,.82)*.92;
      s+=flame(textureLod(uField,(vec2(p.x+ripple,up)-uBox.xy)/uBox.zw,0.).b*.8)*.34*step(1150.,p.x);
      vec2 q=vec2(p.x+ripple*1.4,up-120.);
      s+=vec3(.8,.85,1.)*(stars(q,74.,3.2)+.7*stars(q*1.7,96.,4.))*open*smoothstep(40.,140.,y)*.7;
      // Two grains whose tiles never fall together: the asphalt breaks the light without a pattern.
      float grain=.5+1.05*N(p*vec2(.0037,.0143)+.13).b*N(p*vec2(.0061,.0231)+vec2(.61,.37)).a*1.3;
      c+=s*wet*road*grain*(1.-.7*smoothstep(0.,330.,y));
    }
  }
  if(open>0.){
    // The smoke thins from the middle outwards; its thick parts go last. A veil of it stays.
    float away=length((p-vec2(1180.,140.))/vec2(1150.,620.));
    float gap=smoothstep(-.42,.42,open*1.75-.5-away*.55-(thick-.5)*.62);
    float sky=air*(1.-smoothstep(300.,620.,p.y))*(1.-smoothstep(.34,.7,dot(low,vec3(.3,.5,.2))));
    vec3 veil=photo(p,6.);
    vec3 night=mix(vec3(.012,.014,.052),vec3(.052,.036,.128),smoothstep(0.,560.,p.y))+veil*(.16+.26*thick);
    // The traced curves stay, as light on the night.
    c=mix(c,night+fine*1.15+c*line*.12,gap*sky);
    c+=vec3(.10,.09,.24)*sky*gap*(1.-gap)*thick*open;
    float px=max(1.35,1.1*SIZE.x*(uCrop.z-uCrop.x)/uRes.x);
    c+=vec3(.82,.87,1.)*gap*gap*sky*(1.-line*.9)*(1.-.45*thick)*(stars(p,47.,px)+.75*stars(p+11.,83.,px*1.35));
  }
  o=vec4(clamp(c,0.,1.),1);
}`;

/** The curves, as ribbons: only light is added, on the photograph's own lines and softly round them. */
export const RIBBON_VERT = `#version 300 es
in vec4 aA;
in vec2 aB;
uniform vec4 uCrop;
uniform vec4 uLane[${LANE_COUNT}];
out vec2 vP;
out vec3 vR;
flat out vec4 vRun;
void main(){
  vec2 u=(aA.xy/vec2(1920.,1080.)-uCrop.xy)/(uCrop.zw-uCrop.xy);
  vP=aA.xy;vR=vec3(aA.z,aA.w,aB.y);vRun=uLane[int(aB.x+.5)];
  gl_Position=vec4(u.x*2.-1.,1.-u.y*2.,0,1);
}`;

export const RIBBON_FRAG = `${HEAD}${COMMON}
uniform vec4 uGather;
in vec2 vP;
in vec3 vR;
flat in vec4 vRun;
out vec4 o;
/* Brightest at the head, a long tail behind it. A negative power runs the other way. */
float run(float arc,float head,float power,float tail){
  float d=(arc-head)*sign(power);
  return abs(power)*(d>0.?exp(-d*d/500.):.62*exp(d/tail)+.38*exp(d/34.));
}
void main(){
  float arc=vR.y,l=run(arc,vRun.x,vRun.y,uGather.z)+run(arc,vRun.z,vRun.w,uGather.w);
  float g=uGather.x;
  if(g>0.){
    // Held: light streams in from both ends and piles up over the roof.
    float d=abs(arc-500.),in1=N(vec2(d*.0019+uGather.y*.62,arc*.0002+vRun.x*.0001+vP.y*.0011)).r;
    l+=g*g*exp(-d/(90.+420.*g))*(.3+.95*in1)+g*.7*smoothstep(.56,.86,in1);
  }
  if(l<.004)discard;
  float s=vR.x*${RIBBON.toFixed(1)};
  vec3 c=photo(vP,0.),own=max(c-photo(vP,3.),0.);
  float thin=exp(-s*s/5.),glow=exp(-s*s/110.);
  vec3 tint=cold(vP.x);
  o=vec4((own*1.7+mix(tint,vec3(1),.45)*thin*.78+tint*glow*.27)*l*vR.z,0);
}`;

/** Sparks: the bent path of each while the shutter was open. */
export const SPARK_STEPS = 7;
export const SPARK_VERT = `#version 300 es
in vec4 aA;
in vec4 aB;
in vec4 aC;
uniform vec4 uCrop;
uniform float uPx;
out vec4 vAt;
out vec4 vC;
void main(){
  float k=float(gl_VertexID>>1)/${SPARK_STEPS.toFixed(1)},side=float(gl_VertexID&1)*2.-1.;
  vec2 head=aA.xy,mid=aA.zw,tail=aB.xy;
  float w=max(aB.z,1.55*uPx),len=length(mid-head)+length(tail-mid);
  vec2 a=mix(tail,mid,k),b=mix(mid,head,k),at=mix(a,b,k),dir=b-a;
  float l=length(dir);dir=l>.01?dir/l:vec2(1.,0.);
  float along=k*len;
  if(k<=0.){at-=dir*w;along=-w;}
  if(k>=1.){at+=dir*w;along=len+w;}
  at+=vec2(-dir.y,dir.x)*side*w;
  vAt=vec4(side*w,along,len,w);
  vC=vec4(aC.rgb*min(1.,pow(aB.z/w,.8)),aB.w);
  vec2 u=(at/vec2(1920.,1080.)-uCrop.xy)/(uCrop.zw-uCrop.xy);
  gl_Position=vec4(u.x*2.-1.,1.-u.y*2.,0,1);
}`;

export const SPARK_FRAG = `#version 300 es
precision highp float;
in vec4 vAt;
in vec4 vC;
out vec4 o;
void main(){
  float over=max(max(-vAt.y,vAt.y-vAt.z),0.),r=length(vec2(vAt.x,over))/vAt.w;
  float body=vC.a>.5?smoothstep(1.,.35,r):exp(-r*r*4.);
  float tail=vAt.z>vAt.w?mix(.12,1.,clamp(vAt.y/vAt.z,0.,1.)):1.;
  o=vec4(vC.rgb*body*tail*tail,0);
}`;
