/**
 * One candle in a black and white room. Everything here is grey except what the flame reaches: `uFlame` is the place of
 * the wick, `uGlow` how much light it gives now. The letters stand out from a dark wall and throw shadows away from it.
 */
export const ROOM = `
void lay(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
const vec3 AMBER=vec3(1.,.5,.155);
/** The light at r px from the flame, colour and all: it goes to grey before it goes out. */
vec3 reach(float r){r/=uK;float L=1./(1.+r*r/16000.)+.34/(1.+r*r/150000.);return mix(vec3(.72,.7,.68),mix(AMBER,vec3(1.,.66,.33),.45),exp(-r*r/62000.))*L*uGlow;}
/** Height of the wax: a round candle, and what has run down it. q from the middle of its top, px of size 1. */
float run(vec2 q,float x,float y,float r){float wob=1.3*sin(q.y*.09+x);float d=length(vec2(q.x-x-wob,q.y-clamp(q.y,-2.,y))),end=smoothstep(14.,0.,abs(q.y-y+2.));return r*(1.+.45*end)*exp(-pow(d/(r*(1.+.4*end)),2.)*1.1);}
float wax(vec2 q){float w=uBody.x;return sqrt(max(0.,w*w-q.x*q.x))+run(q,-w*.86,64.,4.)+run(q,-w*.36,31.,3.4)+run(q,w*.3,96.,3.1)+run(q,w*.7,47.,3.8);}
/** Others: small flames in rows on a dark floor, further and further back. xyz light, w how solid. */
vec4 others(vec2 p){
  vec3 sum=vec3(0.); float solid=0.,down=p.y-uFloor.x,row=floor(uFloor.y/max(down,uFloor.y/40.));
  for(int i=ZERO;i<4;i++){
    float j=row+1.-float(i); if(j<2.||j>24.) continue;
    float tall=uFloor.z/j,gap=uFloor.w/j,u=(p.x-uFlame.x)/gap+.37*j+.5; vec2 id=vec2(floor(u),j);
    float h=hash(id+3.),h2=hash(id+71.); vec2 d=vec2((u-id.x-.5-(h-.5)*.5)*gap,uFloor.x+uFloor.y/j-p.y-h2*.3*tall); tall*=.8+.4*h2;
    float t=d.y/tall,t0=clamp(t,0.,1.),wide=max(.35,.42*tall*pow(t0,.5)*(1.-t0)*1.55),on=smoothstep(0.,.18,uLamps.x-abs(d.x-(p.x-uFlame.x))/uSize.x*1.1-h*.3)*(1.-smoothstep(0.,.3,uLamps.y-h2*.8))*step(h2,.93)*smoothstep(24.,11.,j);
    float body=smoothstep(1.15,.35,abs(d.x)/wide)*step(0.,t)*step(t,1.)*min(1.,tall*wide*.6),r=length(vec2(d.x,d.y-.4*tall));
    float stub=smoothstep(.62,.5,abs(d.x)/tall*3.4)*smoothstep(-1.1,-.02,t)*step(t,.0);
    sum+=on*(vec3(1.15,.8,.38)*body+AMBER*smoothstep(.5,.12,abs(u-id.x-.5))*(.17*exp(-r/(.5*tall))+.022*exp(-r/(1.3*tall)))+vec3(.5,.2,.055)*stub*.55); solid=max(solid,on*body);
  }
  return vec4(sum,solid);
}
vec4 material(Surface s){
  vec2 p=s.p,f=uFlame.xy+vec2(uLean.x*uFlame.z*.4,-uFlame.z*.45),to=f-p; float k=uK,r=length(to);
  vec4 big=relief(p,540.),fine=relief(p+177.,170.),grain=relief(p*1.3+51.,60.); vec4 o=vec4(0.);
  float clear=smoothstep(-6.,44.,s.people+big.x*8.);
  // The wall: old plaster, raked by the light. Shadows of the letters lean away and get softer the further they fall.
  float wall=smoothstep(uWall.y,uWall.x,p.x+big.x*40.)*clear*smoothstep(uSize.y,uSize.y-120.*k,p.y)*uWall.z;
  vec3 n=normalOf(big.yz*3.2+fine.yz*1.25+grain.yz*.4),L=normalize(vec3(to,105.*k));
  float shade=0.; for(int i=ZERO;i<5;i++){float z=.012+.03*float(i);shade=max(shade,smoothstep(1.+r*z*.12,-1.,inkAt(p+to*z))*(1.-.16*float(i)));}
  vec3 light=reach(r);
  vec3 c=vec3(.13,.125,.12)*(1.+.3*big.x+.22*fine.x)*light*max(0.,dot(n,L))*2.3*(1.-.92*shade)*(1.-.9*uLamps.z);
  c+=vec3(.0065)*(1.+.5*big.x);
  c*=mix(.32,1.,smoothstep(-4.,80.,s.text));
  lay(o,c,wall);
  // One by one, others.
  if(uLamps.z>0.){
    float at=uLamps.z*clear*smoothstep(uSize.y,uSize.y-90.*k,p.y)*mix(1.,smoothstep(uWall.y+90.*k,uWall.y+20.*k,p.x),uWall.z);
    lay(o,vec3(.0035,.003,.0028),at*.9*mix(smoothstep(uFloor.x-50.*k,uFloor.x+16.*k,p.y),1.,uWall.z));
    vec4 a=others(p); a.rgb+=AMBER*.02*exp(-abs(p.y-uFloor.x-20.*k)/(26.*k))*min(1.,uLamps.x)*max(0.,1.-uLamps.y);
    a*=mix(.13,1.,smoothstep(2.,40.,s.text))*mix(.22,1.,smoothstep(0.,17.*k,s.ink)); float m=clamp(max(a.r,a.w),0.,1.);
    lay(o,a.rgb/max(m,.001),m*at);
  }
  // The air round the flame.
  float halo=(.36*exp(-r/(30.*k))+.2*exp(-r/(85.*k))+.055*(1.-.7*uLamps.z)*exp(-r/(250.*k)))*uGlow*mix(.5,1.,clear);
  lay(o,vec3(1.,.5,.17),halo);
  vec2 q=(p-uFlame.xy)/k; q.y-=uBody.y;
  float w=uBody.x;
  if(abs(q.x)<w+14.&&q.y>-20.&&uFlame.z>0.){
    // Wax: lit from within under the flame, silver where only the room's own light is left.
    float rim=.2*w,edge=1.1*sin(q.x*.21+1.)+.8*sin(q.x*.47),y=q.y-edge;
    float h=wax(q); vec2 sl=vec2(h-wax(q+vec2(1.,0.)),h-wax(q+vec2(0.,1.)));
    vec3 wn=normalize(vec3(clamp(sl,-4.,4.)+fine.yz*1.2,1.));
    float side=w+.9*run(q,-w*.86,64.,4.)*step(q.x,0.)+.55*run(q,w*.7,47.,3.8)*step(0.,q.x);
    float top=-rim*sqrt(max(0.,1.-q.x*q.x/(w*w))),lip=-top;
    float body=clamp((side-abs(q.x))*k*uView.z+.5,0.,1.)*clamp((y-top)*k*uView.z+.5,0.,1.);
    float down=max(0.,y-lip*.6),g=uGlow*(1.+.12*fine.x);
    vec3 in1=vec3(1.25,.66,.23)*exp(-down/17.)+vec3(.92,.33,.075)*exp(-down/46.)*.62+vec3(.34,.17,.085)*exp(-down/120.)*.32;
    vec3 wc=in1*g*(.42+.62*pow(wn.z,.8))*(1.+.55*(h-w*wn.z)*.02);
    wc+=vec3(.62)*(pow(max(0.,wn.x),2.5)*.2+.016+.05*max(0.,-wn.y))*(1.+.2*big.x);
    wc+=vec3(1.,.6,.28)*g*pow(max(0.,dot(wn,normalize(vec3(0.,-.75,.66)))),18.)*.5*exp(-down/70.);
    // The pool: clear molten wax inside a thin bright wall.
    float e=length(vec2(q.x/(w*.87),y/(rim*.78)));
    float pool=smoothstep(1.03,.95,e),wallIn=smoothstep(.78,1.,e)*pool;
    vec3 pc=vec3(.98,.5,.15)*g*mix(.62,1.25,wallIn)+vec3(1.,.86,.55)*g*exp(-pow(q.x/3.2,2.))*smoothstep(-rim,rim*.7,y)*.8;
    wc=mix(wc,pc+vec3(.012),pool); wc+=vec3(1.,.72,.36)*g*smoothstep(1.32,1.05,e)*smoothstep(.95,1.04,e)*.55;
    lay(o,wc*mix(.55,1.,smoothstep(uBody.w,uBody.z,p.y)),body*smoothstep(uBody.w,uBody.z,p.y));
  }
  // The wick, bent over by its own fire, with a red end.
  vec2 v=(p-uFlame.xy)/k; float up=clamp(-v.y/17.,0.,1.),bend=5.*up*up*up+uLean.x*3.*up;
  float wd=length(vec2(v.x-bend,-v.y-clamp(-v.y,-7.,17.)))-(1.25+.35*up);
  // The flame: a drop round the wick, drawn out to a point. v.y up, t 0 at its foot .. 1 at its tip.
  float t=(-v.y*k+3.*k)/uFlame.z;
  if(t>-.06&&t<1.05&&uLean.z>0.){
    float t0=clamp(t,0.,1.),sway=(uLean.x*pow(t0,1.7)*.62+uLean.y*(.045*sin(t0*5.-uTime*9.)+.02*sin(t0*11.-uTime*17.))*t0)*uFlame.z;
    float half_=max(.001,2.41*pow(t0,.45)*pow(1.-t0,.95)*uFlame.w*(1.+uLean.y*.1*sin(t0*8.-uTime*13.)));
    float x=(p.x-uFlame.x-sway)/half_,ax=abs(x),soft=1.6/half_*mix(1.,2.6,t0);
    float inn=smoothstep(1.+soft,1.-soft-.12,ax),thick=sqrt(max(0.,1.-ax*ax));
    float foot=smoothstep(.05,.36,t0+.06*thick),hole=smoothstep(.36,.12,t0)*smoothstep(.95,.3,ax);
    vec3 fc=mix(vec3(1.,.36,.05),vec3(1.12,.74,.27),smoothstep(.12,.62,thick));
    fc=mix(fc,vec3(1.3,1.12,.74),smoothstep(.55,.95,thick)*smoothstep(.2,.42,t0)*smoothstep(1.02,.66,t0));
    fc=mix(fc,vec3(.75,.3,.075),hole*.8);
    float fa=inn*mix(.2,1.,foot)*mix(1.,.72,hole)*smoothstep(0.,.1,1.-t0+.02);
    vec3 blue=vec3(.05,.17,.85); float cup=inn*smoothstep(.3,.02,t0)*smoothstep(.15,1.,ax)*.75;
    lay(o,vec3(.012,.008,.006),smoothstep(.6,-.6,wd));
    lay(o,fc,fa*uLean.z); lay(o,blue,cup*uLean.z);
  } else lay(o,vec3(.02,.018,.016),smoothstep(.6,-.6,wd)*step(.001,uFlame.z));
  lay(o,vec3(1.,.24,.04),uEmber*smoothstep(3.1,.6,length(v-vec2(5.+uLean.x*3.,-16.))));
  // Smoke of a flame that is out: a thin sheet that folds as it climbs.
  if(uSmoke.x>0.&&v.y<-10.){
    float y=(-v.y-14.)/100.,sum=0.;
    float mid=pow(max(y,0.),1.3)*(13.*sin(y*3.-uTime*1.3)+7.*sin(y*6.7-uTime*2.1+1.7)),wide=1.+17.*smoothstep(.1,1.5,y)*(sin(y*4.7-uTime*1.6+.6)+.4*sin(y*10.3-uTime*2.7));
    for(int i=ZERO;i<9;i++){float a=float(i)/4.-1.,x=5.+mid+a*wide+2.2*y*sin(a*5.+y*9.-uTime*2.);float sg=.55+.9*y;sum+=exp(-pow((v.x-x)/sg,2.))*(1.-.6*a*a)/(1.+abs(wide)*.16);}
    float born=uSmoke.y-y/.95; sum*=smoothstep(0.,.25,born)*exp(-max(born,0.)*.35)*smoothstep(0.,.06,y)*exp(-y*.42);
    lay(o,vec3(.62),clamp(sum*uSmoke.x*.5,0.,.8)*mix(.45,1.,clear));
  }
  // The title: pale raised letters, grey by themselves, gold on the side of the flame.
  float al=smoothstep(.12,.8,logoAt(p).a); vec2 e1=vec2(1.4,0.);
  vec2 rise=vec2(inkAt(p+e1.xy)-inkAt(p-e1.xy),inkAt(p+e1.yx)-inkAt(p-e1.yx))/2.8;
  vec3 ln=normalize(vec3(rise*1.15*smoothstep(-uInk.z*.0062,0.,s.ink)+fine.yz*.6,1.)); float face=max(0.,dot(ln,normalize(vec3(to,190.*k))))*1.65;
  vec3 lc=vec3(.29,.29,.288)*(.72+.5*max(0.,-ln.y+.4*ln.z))+vec3(.98,.95,.9)*reach(r*.86)*1.35*face;
  lay(o,min(lc,vec3(1.12,1.04,.9))*(1.+.08*fine.x),al);
  return vec4(o.rgb/max(o.a,.001),o.a);
}`;
