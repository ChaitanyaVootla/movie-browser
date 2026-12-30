import { GOES_ON } from "../night-shutters/wide-land.glsl";

/** How many piped roses there can be at once. */
export const ROSES = 6;

/**
 * A cake of two tiers seen straight from the front: pink buttercream with everything piped on it in cream, a violet tier
 * under the texts. `q` is in piping units: from the middle of the top edge, one unit = one css px at a title 487 px wide.
 */
export const MATERIAL = `${GOES_ON}
const float WIDE=25.,KISS=43.;
/** A border of shells that run outwards from the middle. */
float shells(vec2 q,float r0){
  float h=0.,x=q.x/WIDE;
  for(int i=ZERO;i<2;i++){
    float u=fract(x)+float(i),w=min(1.,u*2.2),r=r0*sqrt(w*(2.-w))*(1.-.6*u),v=q.y/max(r,.01);
    if(r>.4&&abs(v)<1.)h=max(h,sqrt(1.-v*v)*r*(1.+.2*cos(asin(v)*7.)));
  }
  return h;
}
/** Kisses of cream on the top edge. */
float kisses(vec2 q){
  float x=mod(q.x,KISS)-KISS*.5,t=q.y/39.;
  if(t<0.||t>1.||floor(q.x/KISS)*KISS>uCake.z/uK*1.14-KISS*.95)return 0.;
  float r=18.5*pow(1.-t,.72)*(1.+.1*sin(t*17.+1.)),v=(x-2.5*t*t)/r;
  return abs(v)<1.?r*sqrt(1.-v*v)*(1.+.24*cos(asin(v)*5.+t*12.)):0.;
}
float cord(float d,float r){return d<r?sqrt(r*r-d*d):0.;}
/** Loops of thin cream that hang under the border, with a pearl where two meet. */
float loops(vec2 q){
  float u=(q.x-uLoops.x)/uLoops.y,f=fract(u),g=2.*f-1.,h=0.;
  if(u<-.1||u>4.1)return 0.;
  if(u>0.&&u<4.)for(int i=ZERO;i<2;i++){
    float sag=i==0?27.:15.,s=-4.*sag*g/uLoops.y;
    h=max(h,cord(abs(q.y-9.-sag*(1.-g*g))/sqrt(1.+s*s),i==0?2.7:2.));
  }
  float e=min(f,1.-f)*uLoops.y;
  return max(h,cord(length(vec2(e,q.y-13.)),4.6));
}
float piped(vec2 q){
  q.x=abs(q.x);
  if(q.y>70.)return shells(q-vec2(0,uTier.y),11.5);
  return q.y<0.?max(shells(q,12.5),kisses(vec2(q.x,-q.y-3.))):max(shells(q,12.5),loops(q));
}
/** A rose piped from its middle outwards; z grows 0..1, then sinks into the icing until 2. */
float rose(vec2 q,float g){
  float r=length(q);
  if(r>=1.)return 0.;
  float turn=r*2.1-atan(q.y,q.x)/6.2832,s=fract(turn)*2.-1.;
  float there=smoothstep(g*2.7,g*2.7-.25,turn+.5);
  return there*(sqrt(1.-r*r)*.62+.34*sqrt(1.-s*s)*(1.+.22*cos(s*8.)))*smoothstep(1.,.93,r);
}
/** Light on cream: it goes in and comes out again, so the shadows are warm and never dark. */
vec3 soft(vec3 color,vec3 n,float gloss){
  float w=clamp(dot(n,uSun)*.62+.42,0.,1.);
  float shine=pow(max(0.,dot(n,normalize(uSun+vec3(0,0,1)))),60.)*gloss;
  return color*mix(vec3(.4,.24,.25),vec3(1.16,1.1,1.02),w)+shine;
}
vec3 pastry(vec2 at,float deep){
  float b=mod(at.y+4.,62.);
  float pores=noise(at*.42)*.6+noise(at*1.1)*.4;
  vec3 c=vec3(.78,.47,.17)*(.62+.6*smoothstep(.2,.62,pores));
  c=mix(c,vec3(.93,.84,.68),smoothstep(46.,46.8,b));
  c=mix(c,vec3(.5,.02,.05)*(1.+.5*pores),smoothstep(54.,54.8,b)*smoothstep(62.,61.2,b));
  return c*deep;
}
vec4 material(Surface s){
  float k=uK,mid=uCake.x,top=uCake.y,half_=uCake.z;
  float bow=11.*pow((s.p.x-mid)/half_,2.),level=(s.p.y-top)/k; level+=bow*clamp(level/uTier.y,0.,1.4);
  bool up=level<uTier.y;
  // Cut in two between BUDA and PEST: each half carries what is on it.
  float side=s.p.x<uSlice?-1.:1.,open=up?uOpen:0.;
  vec2 p=s.p-vec2(side*open,0.);
  bool gap=open>.2&&abs(s.p.x-uSlice)<open;
  float ink=s.ink,press=s.press; vec2 slope=s.slope;
  if(open>.2){
    ink=inkAt(p);
    if(uFieldAt.y>.5){vec4 f=fieldAt(p);press=f.x;slope=vec2(fieldAt(p+vec2(1.5,0)).x-f.x,fieldAt(p+vec2(0,1.5)).x-f.x)/1.5;}
  }
  vec4 knife=relief(vec2(p.x*.16+p.y*.03,p.y)+31.,330.*k),big=relief(p+7.,420.*k),fine=relief(p,95.);
  vec2 q=vec2((p.x-mid)/k,level);
  float t=(p.x-mid)/half_;
  q.x*=1.+.16*pow(abs(t),6.);

  // The painted valley goes on behind the cake, mirrored where the still ends; on wide pages its bridge runs on instead, or the whole hotel stood there twice.
  vec2 at=vec2(s.p.x<uStillAt.x+3.?2.*uStillAt.x+6.-s.p.x:s.p.x,s.p.y);
  vec3 on=vec3(0); float hazy=2.;
  if(uGoes.y>0.){on=goesOn(s.p,uGoes);at=vec2(on.x,s.p.y);hazy+=2.2*smoothstep(0.,uStillAt.z*.3,uStillAt.x-s.p.x);}
  vec3 c=still(at,hazy);
  if(on.z>0.)c=mix(c,still(vec2(on.y,s.p.y),hazy),on.z);
  float a=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w-125.,uStillAt.y+uStillAt.w-80.,s.p.y):1.-smoothstep(uFade.x,uFade.y,s.p.x);
  float wide=half_+(up?0.:36.*k)+(knife.x+big.x)*1.4*k;
  float edge=abs(p.x-mid)-wide;
  c*=1.-.5*exp(-max(edge,0.)/(16.*k))*step(top,s.p.y)*(gap?0.:1.);

  if(gap){
    // Into the slice: two cut faces that run together at the back, in one point perspective.
    float u=abs(s.p.x-uSlice)/open,sc=mix(.66,1.,u),eye=uTier.y*.5,y=eye+(q.y-eye)/sc;
    float lightOn=side<0.?1.:.6;
    if(y>2.&&y<uTier.y)c=mix(pastry(vec2((1./sc-1.)*260.*side,y),mix(.34,1.,u)*lightOn),vec3(.8,.3,.4)*lightOn,step(1.-6.5*k/max(open,7.*k),u)*step(.3,uOpen/(60.*k)));
    else if(y>=uTier.y)c=vec3(.09,.03,.13)*mix(.5,1.,u);
    a=max(a,step(2.,y));
  }

  // The walls.
  float body=gap?0.:inside(edge)*step(top,s.p.y);
  if(body>0.){
    float deep=clamp(-press/(10.*k),0.,1.);
    vec2 way=s.stroke;
    float combs=noise(vec2(dot(p,vec2(-way.y,way.x))*.75/k,dot(p,way)*.02))-.5;
    float round_=(p.x-mid)/wide;
    vec2 n=vec2(-round_*.62/sqrt(max(.02,1.02-round_*round_)),0.)+knife.yz*vec2(.16,1.)*2.6+big.yz*3.;
    n=n*(up?1.:.45)+slope*.85+fine.yz*.2;
    n+=vec2(-way.y,way.x)*combs*.7*deep*length(way);
    vec3 pink=mix(uPink,uPink*vec3(1.06,1.3,1.22),.5+.5*knife.x);
    vec3 col=up?pink:vec3(.075,.022,.115)*(1.+.15*knife.x);
    // Under the icing: a layer of cream, then sponge.
    col=mix(col,up?vec3(.86,.62,.56):vec3(.2,.09,.26),smoothstep(.12,.5,deep));
    float crumb=noise(p*.5/k)*.55+noise(p*1.3/k)*.45;
    col=mix(col,vec3(.72,.42,.15)*(.55+.75*smoothstep(.25,.6,crumb)),smoothstep(.68,.86,deep+fine.x*.12)*(up?1.:.45));
    n+=fine.yz*3.*smoothstep(.7,.9,deep);
    col=soft(col,normalOf(n),.1)*mix(vec3(.6,.42,.5),vec3(1),smoothstep(1.,.86,abs(round_)));
    // What stands on it keeps the light away.
    vec2 toSun=uSun.xy/uSun.z*4.5*k;
    float grow=0.,shade=smoothstep(3.*k,-3.*k,inkAt(p+toSun)-grow)*.55+.35*exp(-max(0.,ink-grow)/(4.5*k));
    if(up&&(q.y<58.||q.y>uTier.y-26.))shade=max(shade,.6*smoothstep(0.,3.,piped(q+toSun/k)));
    if(!up&&q.y<uTier.y+34.)shade=max(shade,.7*smoothstep(uTier.y+34.,uTier.y+8.,q.y));
    for(int i=ZERO;i<${ROSES};i++){vec4 r=uRose[i];if(r.w>.01)shade=max(shade,.55*(1.-smoothstep(.85,1.25,length(p-r.xy+toSun*.8)/r.z))*min(1.,r.w*2.)*min(1.,2.-r.w));}
    col*=1.-shade*vec3(.55,.8,.72)*(1.-.5*deep);
    c=mix(c,col,body);
    a=max(a,body);
  }

  // All cream: roses, the string between two of them, borders, and the title on top.
  vec3 cream=vec3(.93,.8,.6);
  if(!gap&&body>0.){
    for(int i=ZERO;i<${ROSES};i++){
      vec4 r=uRose[i];
      vec2 o=(p-r.xy)/max(r.z,1.);
      if(r.w<.01||dot(o,o)>=1.)continue;
      float g=min(1.,r.w),sink=max(0.,r.w-1.),e=.8/r.z,h=rose(o,g);
      if(h<=.02)continue;
      vec2 n=vec2(h-rose(o+vec2(e,0),g),h-rose(o+vec2(0,e),g))/e*(1.-sink);
      float turn=fract(length(o)*2.1-atan(o.y,o.x)/6.2832)*2.-1.;
      vec3 col=soft(vec3(.5,.27,.68),normalOf(-n*.9),.35)*mix(vec3(.45,.35,.5),vec3(1),smoothstep(1.,.45,abs(turn))*smoothstep(.05,.5,h));
      c=mix(c,col,smoothstep(.02,.14,h)*(1.-sink*sink));
    }
    if(uString.w>.01){
      float u=(p.x-uCake.x)/uString.x,g=clamp(abs(u),0.,1.),drawn=step(1.-min(1.,uString.w),g);
      float s1=2.*uString.z*u/uString.x,d=abs(p.y-uString.y-uString.z*(1.-u*u))/sqrt(1.+s1*s1),r=3.6*k;
      if(abs(u)<1.&&d<r&&drawn>0.){
        float v=(p.y-uString.y-uString.z*(1.-u*u))/sqrt(1.+s1*s1)/r;
        c=mix(c,soft(cream,normalOf(vec2(s1*.4,1.)*(v+.5*sin(v*8.+p.x*.6/k))*.9),.3),inside(d-r)*min(1.,2.-uString.w));
      }
    }
  }
  // The lower border belongs to the lower tier and stays where it is.
  bool low=abs(level-uTier.y)<14.;
  float lx=(s.p.x-mid)/k; lx*=1.+.16*pow(abs(lx*k/half_),6.);
  if(low||!gap&&q.y>-46.&&q.y<60.){
    vec2 b=low?vec2(lx,level):q;
    float h=abs(low?s.p.x-mid:p.x-mid)<half_+(low?36.:2.)*k?piped(b):0.;
    if(h>.05){
      vec2 n=vec2(piped(b+vec2(.6,0))-h,piped(b+vec2(0,.6))-h)/.6;
      vec3 col=soft(cream,normalOf(clamp(n,-2.5,2.5)*.7-vec2(t*t*t*.9,0.)),.3)*mix(.62,1.,smoothstep(.0,5.,h));
      c=mix(c,col,smoothstep(.05,1.6,h));
      a=1.;
    }
  }
  if(!gap){
    // The title: thick strands from a star nozzle. A finger flattens them and draws them out along its way.
    float flat_=smoothstep(.1,.5,-press/(10.*k)),grow=.1*k,e=1.3*k;
    vec4 near=vec4(inkAt(p+vec2(e,0)),inkAt(p-vec2(e,0)),inkAt(p+vec2(0,e)),inkAt(p-vec2(0,e)));
    vec2 g=vec2(near.x-near.y,near.z-near.w)/(2.*e);
    float d=ink*.3+dot(near,vec4(.175))-grow;
    if(flat_>.01){
      float streak=noise(vec2(dot(p,vec2(-s.stroke.y,s.stroke.x))*.55/k,3.))*7.*k;
      for(int i=ZERO+1;i<4;i++)d=min(d,mix(1e3,inkAt(p-s.stroke*float(i)*7.*k)-grow+float(i)*.8*k+streak-3.*k,step(.05,flat_)));
    }
    float m=inside(d);
    if(m>0.){
      float x=max(0.,-d),round_=clamp(1.-x/(9.*k),0.,1.);
      // The nozzle turned while it went: its ridges run round the strand.
      float ridge=sin((p.x*.8+p.y*.6)/k*6.2832/6.+round_*round_*2.4),full=smoothstep(0.,2.5*k,x)*(1.-flat_);
      vec2 n=g*round_/sqrt(max(.08,1.-round_*round_))*1.1*(1.-flat_)+slope*flat_+fine.yz*.25;
      n+=vec2(.8,.6)*cos((p.x*.8+p.y*.6)/k*6.2832/6.+round_*round_*2.4)*.62*full;
      vec3 col=soft(vec3(1.,.93,.75),normalOf(n),.4);
      col*=mix(vec3(1),mix(vec3(.8,.61,.54),vec3(1),smoothstep(-1.,0.,ridge)),full)*mix(vec3(.88,.68,.62),vec3(1),smoothstep(0.,2.4*k,x));
      c=mix(c,col*mix(1.,.85,flat_),m);
      a=max(a,m);
    }
    // Where the two halves have just met again.
    float cut=exp(-abs(p.x-uSlice)/(1.1*k))*uSeam*step(4.,q.y)*step(q.y,uTier.y-6.)*(up?1.:0.);
    c*=1.-.6*cut;
  }
  // One calm evening shade under the texts and to the page's foot.
  c*=mix(1.,.62,smoothstep(70.*k,10.,s.text)*(up?0.:1.));
  c*=1.-.75*smoothstep(uSize.y-70.,uSize.y,s.p.y);
  return vec4(c,a);
}`;
