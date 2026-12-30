/** Sand by night: the title packed out of it, the dune it stands on, what flies, and the storm. */
import { ABOVE, ARMS, COLUMN, SPIN, TILT, WOUND } from "./grains";
import { TITLE_GLSL } from "./title";

export const SAND = `
uniform sampler2D uMass,uGrains,uDune;
const vec3 DRY=vec3(.56,.395,.235),WET=vec3(.17,.098,.050);
/** Warm from the left; the wet city shines cold from the right. */
const vec3 WARM=vec3(1.26,1.,.72),COLD=vec3(.60,.82,1.12),SKY=vec3(.100,.135,.185);${TITLE_GLSL}
vec2 columnAt(float i){return texelFetch(uDune,ivec2(clamp(int(i),0,textureSize(uDune,0).x-1),0),0).rg;}
/** Css px from the top: where the dune begins there; x with the heaps, y without. */
vec2 crestAt(float x){float u=x/${COLUMN.toFixed(1)}+.5,i=floor(u),f=u-i;return .5*(1.-f)*(1.-f)*columnAt(i-1.)+(.75-(f-.5)*(f-.5))*columnAt(i)+.5*f*f*columnAt(i+1.);}
float massAt(vec2 p){return textureLod(uMass,(p-uMassAt.xy)/uMassAt.zw,0.).r;}
/** 1 where the letter's sand is. */
float packed(vec2 p,float n){return smoothstep(-.05,.07,massAt(p)*1.3-.14-n);}
/** The ripples of the wind; d css px under the crest, e right of the ridge. */
float ripple(vec2 p,float d,float e){
  float w=log(1.+max(d,0.)/70.)*13.+e*.017+1.3*noise(vec2(p.x*.011+3.,d*.012))+.5*noise(vec2(p.x*.035,d*.05))+.22*noise(vec2(p.x*.11,d*.13));
  float k=w*6.28319;
  return (.5+.5*sin(k+.75*sin(k)))*(.25+.9*noise(vec2(p.x*.013+9.,d*.02)));
}
/** The ridge runs down from the crest towards us: left of it the sand lies in the shade, right of it in the light. */
float ridgeAt(float d){float t=clamp(d/max(1.,uSize.y-uTitle.y-uTitle.w),0.,1.3);return mix(uRidge.x,uRidge.y,t)+uRidge.z*sin(t*4.6)*(1.-.4*t);}
vec3 grainOf(vec2 p){vec2 c=floor(p*1.25);return vec3(hash(c),hash(c+37.7),hash(c+91.3));}
/** The night city behind the wet glass goes on to the left: the still itself where it is only too dark, nearer and out of focus where it ends. */
vec3 cityAt(vec2 p){
  float edge=uStillAt.x+uStillAt.z*.125;
  vec3 here=still(p,1.2);
  vec2 q=vec2(uStillAt.x+uStillAt.z*(.300-(edge+30.-p.x)/uStillAt.z*.36),uStillAt.y+uStillAt.w*(.10+.62*(p.y-uStillAt.y)/uStillAt.w));
  // The drops on the glass bend what is behind them.
  vec2 cell=floor(p/vec2(17.,23.)),in_=fract(p/vec2(17.,23.))-.5; float e=hash(cell);
  vec2 at=(vec2(hash(cell+3.),hash(cell+8.))-.5)*.6; float big=step(.55,e)*(1.2+3.2*fract(e*37.));
  vec2 o=(in_-at)*vec2(17.,23.); float drop=smoothstep(big,big-1.1,length(o*vec2(1.,.8)));
  vec3 far=still(q-o*drop*5.,1.5);
  float run=smoothstep(.62,.9,noise(vec2(p.x*.16+noise(vec2(p.x*.05,p.y*.013))*3.,p.y*.006)));
  far=far*(1.+.55*run)+COLD*(drop*(.010+.050*smoothstep(.2,-.7,(o.y+o.x*.4)/max(big,.5)))+.006);
  float on=smoothstep(edge+130.,edge-10.,p.x);
  vec3 c=mix(here*1.9,far*2.1,on);
  return c*vec3(.86,1.,1.16)*mix(.50,1.,smoothstep(-20.,uSize.x*.30,p.x));
}
/** The whirl: shells of torn bands on tilted ways. Near and far side apart. */
void whirlAt(vec2 p,out vec4 near_,out vec4 far_){
  near_=far_=vec4(0); float t=uStorm.x;
  for(int i=ZERO;i<3;i++){
    float f=float(i),h0=clamp((uWhirl.y-p.y)/uWhirl.z,0.,1.1);
    float R=uWhirl.w*(.13+.34*h0+.53*h0*h0*h0)*1.08*(1.-.27*f);
    R*=1.+.34*(noise(vec2(h0*7.-t*2.6,f*9.+t*.8))-.5)+.16*(noise(vec2(h0*23.-t*6.,f*5.+t))-.5);
    float lean=uStorm.y*(sin(t*1.5+h0*3.4)*h0+.55*sin(t*.8)*(.25+h0));
    float u=(p.x-uWhirl.x-lean)/max(R,1.),z2=1.-u*u; if(z2<=0.) continue;
    float z=sqrt(z2),a=asin(u),edge=smoothstep(.02,.72,z2)*smoothstep(-.02,.05,(uWhirl.y-p.y)/uWhirl.z);
    for(int k=0;k<2;k++){
      float side=k==0?-1.:1.,h=(uWhirl.y-p.y+side*z*R*${ABOVE.toFixed(2)}+u*R*${TILT.toFixed(2)})/uWhirl.z;
      float w=(k==0?a-1.5708:1.5708-a)-t*${SPIN.toFixed(1)}+h*${WOUND.toFixed(1)};
      float arm=.5+.5*cos(w*${ARMS.toFixed(1)}+f*.9);
      float n=.50*noise(vec2(w*1.1,h*8.+w*.95-t*1.1+f*7.))+.32*noise(vec2(w*2.7,h*21.+w*2.3-t*2.))+.18*noise(vec2(w*8.,h*58.+w*6.));
      float d=smoothstep(.36,.78,n*.72+arm*.34+.06*(1.-h0))*edge*(k==0?.80:.94-.14*f);
      vec3 light=k==0?SKY*.9+WARM*.07:SKY*.8+WARM*(.18+.95*smoothstep(.45,-.95,u))*(.12+1.05*n*(.35+.65*arm))+COLD*.62*smoothstep(.15,1.,u)*(.4+n);
      vec4 c=vec4(DRY*light*(k==0?1.1:1.65)*d,d);
      if(k==0) far_=far_+c*(1.-far_.a); else near_=near_+c*(1.-near_.a);
    }
  }
}
vec4 material(Surface s){
  vec2 p=s.p;
  // On a phone the picture has ended where the title stands.
  float man=mix(s.people,max(s.people,(p.y-uInk.y+14.)*12.),uPhone);
  vec3 g=grainOf(p);
  vec4 rough=relief(p,64.),wide=relief(p+vec2(13.,57.),230.);
  vec3 to=normalize(uSun);
  float n=.55*noise(p*.42)+.45*g.x;

  // The title: thick blocks, seen a little from the right and from above.
  float si=titleAt(p),ink=si+rough.x*.7+(g.y-.5)*.6-.3;
  float whole=packed(p+(g.xy-.5)*2.,n);
  float letter=inside(ink)*whole;
  vec2 eye=vec2(uTitle.x+uTitle.z*1.45,uTitle.y-uTitle.w*.75);
  float side=0.,back=0.; vec2 hit=p;
  if(letter<.99&&si<uDeep*2.6) for(int i=ZERO;i<18;i++){
    float k=(float(i)+.35+.65*g.z)/18.,m=k*uDeep*.0021; vec2 q=(p-eye*m)/(1.-m);
    if(titleAt(q)+rough.x*.9+(g.y-.5)*.8<0.&&packed(q,n)>.5){side=1.;back=k;hit=q;break;}
  }
  vec2 bevel=vec2(titleAt(p+vec2(1.6,0.))-titleAt(p-vec2(1.6,0.)),titleAt(p+vec2(0.,1.6))-titleAt(p-vec2(0.,1.6)))/3.2;
  vec2 out_=vec2(titleAt(hit+vec2(2.5,0.))-titleAt(hit-vec2(2.5,0.)),titleAt(hit+vec2(0.,2.5))-titleAt(hit-vec2(0.,2.5)));
  vec2 bite=vec2(massAt(p+vec2(2.5,0.))-massAt(p-vec2(2.5,0.)),massAt(p+vec2(0.,2.5))-massAt(p-vec2(0.,2.5)));
  vec4 row=p.y<uMiddle?uTo0:uTo1; float low=clamp((p.y-row.y)/row.w,0.,1.);
  float layers=relief(vec2(p.x*.16,p.y*1.2)+7.,190.).x;
  float wet=clamp(smoothstep(.70,1.3,low+.35*wide.x)*.55+.20*smoothstep(.1,.6,layers)+.85*smoothstep(.05,.35,length(bite)),0.,1.);
  vec3 body=mix(DRY*1.12,WET,wet)*(.78+.44*g.x);
  vec3 ln=normalOf(-bevel*1.25*smoothstep(-4.2,-.4,si)+bite*2.4+rough.yz*.75+wide.yz*1.1+(g.yz-.5)*.46);
  vec3 lettering=body*(WARM*1.42*max(0.,dot(ln,normalize(vec3(-.42,-.50,.76))))+COLD*.62*max(0.,dot(ln,normalize(vec3(.86,-.30,.42))))+SKY);
  lettering+=WARM*step(.985,g.z)*max(0.,ln.z)*.35*(1.-wet);
  vec2 on_=out_/max(length(out_),.01);
  // Tops take the sky, the right flanks the cold light of the city; the deeper, the darker.
  vec3 flank=mix(DRY,WET,.35+.3*back)*(.62+.7*g.x)*(1.+.7*rough.x)*(COLD*(.10+.62*max(0.,dot(on_,vec2(.80,-.60))))+WARM*.20*max(0.,-on_.y)+SKY*.5)*(1.-.62*back);
  flank*=.55+.45*smoothstep(uTitle.y+uTitle.w,uTitle.y+uTitle.w-26.,p.y);

  // The dune.
  vec2 crest=crestAt(p.x)+(g.z-.5)*1.1; float top=p.y-crest.x,d=p.y-crest.y;
  vec2 falls=(crestAt(p.x+5.)-crestAt(p.x-5.))/10.; float fall=falls.y,heap=max(0.,crest.y-crest.x);
  // A heap is a small hill of its own before the crest.
  float hill=smoothstep(.5,5.,heap)*exp(-max(top,0.)/(8.+heap*.9));
  float e=p.x-ridgeAt(d)+wide.x*(3.+d*.05),soft=1.4+max(d,0.)*.17;
  float sunny=smoothstep(-soft*1.6,soft,e);
  float r0=ripple(p,d,e);
  vec2 rs=vec2(ripple(p+vec2(2.,0.),d-2.*fall,e+2.)-r0,ripple(p+vec2(0.,2.),d+2.,e)-r0)*.5;
  float tall=(1.6+d*.022)*smoothstep(1.,26.,d)*mix(.55,1.6,sunny);
  vec2 lie=mix(vec2(.42,.05),vec2(-.62-.25*fall,.10),sunny);
  vec3 dn=normalOf(lie+rs*tall*(1.-hill)+vec2((falls.x-falls.y)*1.5,.35)*hill+wide.yz*2.4+rough.yz*.5+(g.yz-.5)*.42+s.slope*1.6);
  // The letters throw their shadow towards us, away from the light.
  vec2 at_=vec2(p.x+d*1.05,uTitle.y+uTitle.w-2.-d*1.35);
  float shade=step(0.,d)*(1.-smoothstep(-2.-d*.05,2.+d*.14,titleAt(at_)))*massAt(at_)*smoothstep(uTitle.w*.8,uTitle.w*.3,d);
  float rim=exp(-max(top,0.)/3.2)*(.35+.65*smoothstep(uTitle.x+uTitle.z,uTitle.x-40.,p.x));
  vec3 dune=mix(DRY,WET,clamp(.12+.3*wide.x+.35*(1.-sunny)-min(0.,s.press)*.06,0.,1.))*(.78+.44*g.x);
  float key=max(0.,dot(dn,to))/to.z,glow=max(0.,dot(dn,normalize(vec3(-.80,-.34,.36))));
  float away=mix(1.,.55,smoothstep(0.,260.,d));
  float lit=max(sunny,hill*.75);
  // By the texts the light has gone, but for the crest.
  float dusk=exp(-max(d,0.)/34.)+hill*.8;
  dune*=(COLD*.92+WARM*.34)*key*.86*lit*away*(1.-.8*shade)+WARM*glow*(1.35*dusk*(1.-sunny*.6)+.16*sunny+.035)*(1.-.6*shade)+WARM*.75*rim+SKY*vec3(.85,1.,1.25)*(.25+.28*(1.-dn.y)*.5)*mix(.75*exp(-max(d,0.)/300.),1.,sunny);
  dune+=COLD*step(.993,g.z)*sunny*key*.3;
  float body_=clamp(top*uView.z+.5,0.,1.);
  // Towards the man it thins out to single grains.
  body_*=smoothstep(g.y*.9,g.y*.9+.12,smoothstep(-6.,120.,man-12.+wide.x*40.));
  dune*=smoothstep(uSize.y+6.,uSize.y-60.,p.y)*.75+.25;

  // Behind it all the city; in the air a little dust over the crest, and the whirl.
  float up=max(-top,0.);
  float night=uPhone>.5?smoothstep(uTitle.y-50.,uTitle.y-6.,p.y)*smoothstep(4.,34.,s.people)*smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-50.,p.y)*smoothstep(uTitle.x+uTitle.z+24.,uTitle.x+uTitle.z-50.,p.x):smoothstep(uStillAt.x+uStillAt.z*.36,uStillAt.x+uStillAt.z*.20,p.x);
  vec4 c=vec4(cityAt(p)*(1.-.45*smoothstep(90.,0.,up))*night,night);
  float veil=(1.-step(0.,top))*exp(-up/60.)*(.35+.65*noise(vec2(p.x*.008,p.y*.022)))*smoothstep(uSize.x*.04,uSize.x*.4,p.x)*smoothstep(uEnd+60.,uEnd-140.,p.x)*.26;
  c=vec4(vec3(.17,.155,.14)*veil,veil)+c*(1.-veil);
  vec4 near_=vec4(0),far_=vec4(0);
  if(uStorm.w>.002){ whirlAt(p,near_,far_); far_*=uStorm.w; near_*=uStorm.w*uStorm.z; c=far_+c*(1.-far_.a); }
  c=vec4(flank*side,side)+c*(1.-side);
  c=vec4(lettering*letter,letter)+c*(1.-letter);
  c=near_+c*(1.-near_.a);
  c=vec4(dune*body_,body_)+c*(1.-body_);
  vec4 fly=textureLod(uGrains,vec2(p.x/uSize.x,1.-p.y/uSize.y),0.);
  vec3 fc=fly.rgb/max(fly.a,.004); fc=mix(fc/12.92,pow((fc+.055)/1.055,vec3(2.4)),step(.04045,fc));
  fly.a*=1.-.55*smoothstep(20.,60.,d);
  c=vec4(fc*fly.a,fly.a)+c*(1.-fly.a);
  float keep=smoothstep(-2.,12.,man);
  // The title itself may stand before the picture, as the page puts it there.
  c*=max(keep,max(letter,side)*step(top,0.));
  return vec4(c.rgb/max(c.a,.003),c.a);
}`;

const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
/** One grain: a short streak along its way. */
export const GRAIN_VERTEX = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aIs; uniform vec2 uSize; uniform float uPx;
out vec2 vQ; flat out vec4 vIs; flat out float vLong;
void main(){
  float v=length(aAt.zw),r=max(aIs.x,.42/uPx),long_=min(v*.010,11.);
  vec2 way=v>1.?aAt.zw/v:vec2(1.,0.),q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 o=vec2(q.x*(r+long_*.5+.5),q.y*(r+.6));
  vec2 p=aAt.xy-way*long_*.5+vec2(way.x*o.x-way.y*o.y,way.y*o.x+way.x*o.y);
  vQ=o; vLong=long_*.5; vIs=vec4(r,aIs.yzw);
  vec2 c=p/uSize*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.);
}`;
export const GRAIN_FRAGMENT = `${HEAD}
uniform float uPx; in vec2 vQ; flat in vec4 vIs; flat in float vLong; out vec4 outColor;
void main(){
  float d=length(vec2(max(abs(vQ.x)-vLong,0.),vQ.y))-vIs.x;
  float a=clamp(.5-d*uPx,0.,1.)*vIs.w*mix(1.,.62,smoothstep(0.,6.,vLong));
  vec3 c=mix(vec3(.40,.29,.20),vec3(.93,.79,.60),vIs.y)*vIs.z;
  c*=1.-.35*smoothstep(-.3,1.,vQ.y/max(vIs.x,.4));
  outColor=vec4(min(c,1.)*a,a);
}`;
