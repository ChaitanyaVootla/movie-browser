import { TABLE } from "../stapler-jelly/table";
import { AXIS, LONG, ROOT, SLICES, THICK } from "./slicing";

/**
 * A worn board under a red lamp, seen from above, the title on it. The peeled clove, the razor blade half through it and the iron
 * pan with oil are found by rays. The bulb, two cloves in their skin and torn skin never move: they are painted as bodies in the
 * same light. Slices are flat sheets laid over all that; what lies under them shows.
 */
export const MATERIAL = `${TABLE}
#define LONG ${LONG.toFixed(3)}
#define THICK ${THICK.toFixed(3)}
#define PAN 1.16
#define BEND .72
#define AXIS vec3(${AXIS.map((v) => v.toFixed(4)).join(",")})
/** The red lamp of the still, on the right; a bulb above. */
#define LAMP normalize(vec3(.80,.60,-.10))
#define BULB normalize(vec3(-.25,1.,.30))
const vec3 RED=vec3(1.45,.34,.12),AMBER=vec3(1.30,1.0,.64);

float smax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
/** Across a clove: a round back, flat where it lies and where its neighbour was. */
float sect(vec2 q){float a=length(q*vec2(1.,.96))-1.;a=smax(a,-q.x-.74,.30);return smax(a,dot(q,vec2(.22,.975))-.60,.30);}
/** Its tip is at 0, the blunt end is where it is cut. */
float thick(float t){t=1.-t;float a=sqrt(max(0.,1.-pow(max(0.,(.36-t)/.36),2.))),u=clamp((t-.36)/.64,0.,1.),b=pow(max(1e-3,cos(u*1.5708)),.62+1.1*smoothstep(.35,1.,u));return THICK*mix(a,b,step(.36,t));}
/** Along the clove, up, across. */
vec3 still_(vec3 w){vec3 p=w-vec3(${ROOT.map((v) => v.toFixed(3)).join(",")});return vec3(p.x*AXIS.x+p.z*AXIS.z,p.y,p.z*AXIS.x-p.x*AXIS.z);}
vec3 along(vec3 w){vec3 p=still_(w-vec3(uClove.x,0.,0.));float c=cos(uClove.y),s=sin(uClove.y);p.yz=mat2(c,-s,s,c)*p.yz;return p;}
/** The middle of the clove leans over to its flat side towards the tip, like a claw. */
vec2 middle(vec3 p,float r){float k=THICK-r;k*=smoothstep(.80,.45,p.x/LONG);return p.yz-vec2(-.34*k,BEND*k);}
float clove(vec3 p){
  float t=clamp(p.x/LONG,0.,1.),r=max(.045,thick(t)); float s=sect(middle(p,r)/r)*r,o=max(abs(p.x-LONG*.5)-LONG*.5,0.);
  s=length(vec2(max(s,0.),o))+min(s,0.);
  // The green shoot at the tip.
  vec3 g=p-vec3(0.,-.34*THICK,BEND*THICK); float h=clamp((.16-g.x)/.56,0.,1.); g-=vec3(.16-.56*h,.16*h*h,-.05*h);
  return min(s,(length(g)-mix(.085,.018,h*h))*1.2);
}
float blade(vec3 p){
  p-=vec3(uBlade.w,uBlade.x-.5,uBlade.y); vec2 q=abs(p.yz);
  float d=length(max(q-vec2(.50,.98),0.))+min(max(q.x-.50,q.y-.98),0.);
  d=max(d,(q.x+q.y-1.40)*.7071);
  float slot=min(length(max(q-vec2(.03,.60),0.))-.05,min(length(q)-.17,length(vec2(q.x,q.y-.50))-.15));
  d=max(d,-slot);
  return max(d,abs(p.x)-.011);
}
/** Distance and what it is: 1 clove, 2 blade, 4 iron. */
vec2 map(vec3 w){
  vec3 p=along(w); vec2 r=vec2(max(clove(p)*.62,p.x-uClove.z),1.);
  float d=blade(still_(w)); if(d<r.x)r=vec2(d,2.);
  if(uPan.w>.01){
    vec3 q=w-vec3(uPan.x,0.,uPan.y); float l=length(q.xz);
    vec2 m=abs(vec2(l-PAN-.10-.16*q.y,q.y-.20))-vec2(.030,.19);
    d=length(max(m,0.))+min(max(m.x,m.y),0.)-.022;
    vec2 a=vec2(q.x*.80+q.z*-.60,q.x*.60+q.z*.80); vec3 h=abs(vec3(a.x-PAN-1.15,q.y-.40-.10*max(0.,a.x-PAN),a.y))-vec3(1.0,.035,.12);
    d=min(d,length(max(h,0.))+min(max(h.x,max(h.y,h.z)),0.)-.03);
    if(d<r.x)r=vec2(d,4.);
  }
  return r;
}
vec3 bend(vec3 p){vec3 n=vec3(0.);for(int i=ZERO;i<4;i++){vec3 e=2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.;n+=e*map(p+e*.006).x;}return normalize(n);}
/** What wet things mirror: the dark red room, the lamp, the bulb. */
vec3 env(vec3 d){
  vec3 c=mix(vec3(.030,.010,.007),vec3(.085,.026,.014),smoothstep(-.2,.7,d.y));
  c+=RED*(1.6*smoothstep(.90,.985,dot(d,LAMP))+.16*smoothstep(.2,1.,dot(d,LAMP)));
  return c+AMBER*(1.9*smoothstep(.955,.985,dot(d,BULB))+.10*smoothstep(.4,1.,dot(d,BULB)));
}
/** The board: old, dark, scored by knives, with rings of wet. */
vec3 plank(vec2 p,out float wet){
  vec2 q=vec2(p.x*.96+p.y*.28,p.y*.96-p.x*.28); float row=floor(q.y/1.9),in_=fract(q.y/1.9)*1.9; q.x+=row*3.7;
  float a=textureLod(uRelief,q*vec2(.045,.42)+row*.37,1.).r,b=textureLod(uRelief,q*vec2(.12,1.9)+.7,1.).r;
  vec3 c=mix(vec3(.045,.022,.012),vec3(.21,.115,.058),a*.8+b*.25);
  c*=.72+.5*smoothstep(.2,.8,b);
  c*=1.-.85*smoothstep(.035,.0,min(in_,1.9-in_));
  // Cuts of the knife.
  for(int i=ZERO;i<3;i++){float f=float(i),an=.5+f*.42; vec2 r=vec2(q.x*cos(an)+q.y*sin(an),q.y*cos(an)-q.x*sin(an)); float n=floor(r.y*2.1),x=fract(r.y*2.1)-.5-.06*sin(r.x*1.7+n*4.); float on=step(.80,hash(vec2(n,f+3.)))*smoothstep(.22,.10,abs(fract(r.x*.21+hash(vec2(n,f)))-.5)); c=mix(c,c*.40,on*smoothstep(.035,.008,abs(x))); c+=vec3(.05,.025,.01)*on*smoothstep(.03,.0,abs(x-.05));}
  float st=textureLod(uRelief,p*.07+.2,2.).r; wet=smoothstep(.60,.70,st)*.6;
  return c*(1.-.35*wet);
}

/** A direction on the picture (y down, up to 1 long) as the way a painted body faces there. */
vec3 room(vec2 a){float z=sqrt(max(.02,1.-dot(a,a)));return normalize(vec3(a.x,-a.y*uPitch.y+z*uPitch.x,a.y*uPitch.x+z*uPitch.y));}
/** Dry skin: ivory paper with violet veins along it. v along, f round it. */
vec3 paper(float v,float f,float seed){
  float a=textureLod(uRelief,vec2(v*.05+seed,f*.33+seed*1.7),0.).r,b=textureLod(uRelief,vec2(v*.22+seed,f*1.5),1.).r,c=textureLod(uRelief,vec2(v*.10-seed,f*4.),0.).r;
  vec3 g=mix(vec3(.90,.88,.88),vec3(.43,.20,.44),smoothstep(.44,.66,a)*.80);
  return g*(.66+.34*b+.22*c);
}
vec3 dry(vec3 g,vec3 n){float key=max(0.,dot(n,BULB)),lam=max(0.,dot(n,LAMP)),w=.5+.5*dot(n,LAMP);
  return g*(AMBER*(.07+.60*key)+RED*(.05*w+.42*lam)+vec3(.55,.42,.30)*lam*.42)*.80+env(reflect(vec3(0.,-uPitch.x,-uPitch.y),n))*.045;}
float huskWide(float t){return max(.022,thick(1.-t)/THICK*.29);}
float headWide(float s){return max(s<0.?sqrt(max(0.,1.-s*s/.74)):pow(max(1e-3,cos(min(s/1.12,1.)*1.5708)),1.25),.15-.02*s);}
/** A clove in its skin: from its root at 0 along u to the tip at 1. */
vec4 husk(vec2 p,vec2 at,vec2 u,float size,float seed){
  vec2 q=(p-at)/size,e=vec2(-u.y,u.x); q=vec2(dot(q,u),dot(q,e)); float px=1./(size*uView.z),t=clamp(q.x,0.,1.);
  float w=huskWide(t),st=(huskWide(t+.02)-huskWide(t-.02))/.04; st=1./sqrt(1.+st*st); q.y-=.62*(.29-w)*smoothstep(.2,.5,t);
  float v=clamp(q.y/w,-1.,1.),cover=smoothstep(px,-px,max((abs(q.y)-w)*st,abs(q.x-.5)-.5));
  float f=asin(v*.985); vec2 a=u*mix(-.75,.50,smoothstep(0.,.62,t))+e*v*.96; a/=max(1.,length(a)*1.03);
  vec3 g=paper(t*2.,f,seed); g=mix(g,vec3(.24,.13,.065)*(.6+.8*noise(vec2(f*9.,t*30.))),smoothstep(.17,.10,t+.03*sin(f*7.))); g=mix(g,vec3(.72,.55,.36),.6*smoothstep(.80,.97,t));
  g*=1.-.45*smoothstep(.10,.02,abs(f-.42+.18*sin(t*3.)))*smoothstep(.06,.2,t)*smoothstep(.98,.7,t);
  return vec4(dry(g,room(a))+vec3(.55,.22,.10)*.12*pow(abs(v),5.),cover);
}
/** The bulb: cloves under one skin, a dry neck along u. */
vec4 head(vec2 p,vec2 at,vec2 u,float size){
  vec2 q=(p-at)/size,e=vec2(-u.y,u.x); q=vec2(dot(q,u),dot(q,e)); float px=1./(size*uView.z),s=q.x;
  float w=headWide(s)+.03*noise(vec2(s*9.,q.y*20.))*smoothstep(.9,1.1,s),st=(headWide(s+.02)-headWide(s-.02))/.04; st=1./sqrt(1.+st*st);
  float v=clamp(q.y/w,-1.,1.),f=asin(v*.985),cover=smoothstep(px,-px,max((abs(q.y)-w)*st,max(s-1.62-.22*noise(vec2(q.y*26.,3.)),-.85-s)));
  float l=f*1.22+.36,c=fract(l)-.5,body=smoothstep(1.15,.6,s)*smoothstep(-.86,-.6,s);
  vec2 a=u*(s<0.?s*1.05:.62*smoothstep(0.,.8,s)*(1.-.7*smoothstep(1.,1.3,s)))+e*(v*.90+.55*c*body*(1.-v*v)); a/=max(1.,length(a)*1.03);
  vec3 g=paper(s*1.1,f*1.1+floor(l)*.23,.13+.31*floor(l)); g*=1.-.62*body*smoothstep(.36,.5,abs(c)); g*=1.-.35*smoothstep(1.,1.5,s)*noise(vec2(f*7.,1.));
  // Where the skin is torn a clove looks out.
  float hole=smoothstep(.02,-.02,length((q-vec2(.16,.30))*vec2(.9,1.5))-.30-.12*noise(q*9.)); g=mix(g,vec3(.66,.36,.44)*(.8+.3*noise(vec2(s*3.,f*20.))),hole*.75); g+=.16*smoothstep(.05,.0,abs(length((q-vec2(.16,.30))*vec2(.9,1.5))-.33-.12*noise(q*9.)));
  return vec4(dry(g,room(a)),cover);
}
/** Torn skin on the board, its long sides rolled up. b: along, across. */
vec4 peel(vec2 b,vec2 u,float seed,float px){
  float t=clamp(b.x,-1.,1.),end=pow(max(0.,1.-t*t),.55),torn=.55*noise(vec2(t*3.1+seed,seed))+.30*noise(vec2(t*9.,seed+4.))+.16*noise(vec2(t*23.,seed+8.));
  // Above it is torn, below it is the old edge of the clove.
  float top=-end*(.16+.62*torn),low=end*(.30+.05*sin(t*5.+seed)),v=clamp((b.y-top)/max(.03,low-top),0.,1.); float d=max(max(top-b.y,b.y-low)*.62,abs(b.x)-.98);
  float slope=mix(-1.7,1.5,v)+.8*(noise(vec2(t*3.+seed,v*5.))-.5); vec3 n=normalize(vec3(u.y*slope,1.,-u.x*slope)-vec3(u.x,0.,u.y)*.7*(t+.6*(noise(vec2(t*6.,v*2.+seed))-.5)));
  float vein=textureLod(uRelief,vec2(t*.06+seed,v*.30+seed),0.).r,fine=textureLod(uRelief,vec2(t*.10,v*1.9+seed),0.).r; vec3 g=mix(vec3(.95,.94,.96),vec3(.50,.28,.56),smoothstep(.42,.70,vein)*.70+.18*smoothstep(.6,.0,v)); g*=.68+.45*fine;
  float key=max(0.,dot(n,BULB)),lam=max(0.,dot(n,LAMP)); g=g*(AMBER*(.10+.58*key)+RED*(.04+.26*lam)+vec3(.55,.48,.44)*(.10+.4*lam))*.95; g+=vec3(1.,.93,.86)*(.30*smoothstep(.10,.0,v)+.16*smoothstep(.93,1.,v));
  return vec4(g,smoothstep(px,-px,d)*mix(.62,.92,smoothstep(.25,.75,fine*.5+abs(v-.5))));
}
/** One bubble of oil: a thin ring, dark within, a point of light. */
vec3 bubble(vec2 v,float r){float l=length(v)/r;return vec3(1.,.78,.36)*(.34*smoothstep(.45,.95,l)*smoothstep(1.15,.93,l)*smoothstep(-.9,.9,dot(v/r,vec2(-.6,.8)))+.80*smoothstep(.42,.0,length(v/r-vec2(.30,-.36))))-vec3(.13,.085,.03)*smoothstep(1.05,.8,l)*smoothstep(-.5,.9,dot(v/r,vec2(.6,-.8)));}

vec4 material(Surface s){
  vec3 o=eye(),d=ray(s.p),L=LAMP,K=BULB; float tb=o.y/max(1e-3,-d.y); vec3 P=o+d*tb;
  float desk=uLook.x,wet; vec3 c=plank(P.xz,wet);
  // A pool of light round the garlic, red from the right, dark under the texts.
  vec2 far_=(P.xz-vec2(.55,.1))*vec2(.30,.42); float pool=exp(-dot(far_,far_)),side=1./(1.+.055*pow(max(0.,8.-P.x),2.));
  vec3 light=AMBER*(.06+1.15*pool)+RED*(.10+1.25*side*(.35+.65*exp(-max(0.,P.z-1.)*.35)));
  float sh=1.,ao=1.; vec3 a0=vec3(.4,.5,-.2)-o; float off=length(a0-d*dot(a0,d)); vec3 a1=vec3(uPan.x,.2,uPan.y)-o; float offp=length(a1-d*dot(a1,d))+9.*step(uPan.w,.01);
  bool close_=off<3.3||offp<2.2||false;
  float t=tb; vec2 hit=vec2(9.,0.); float near=9.,tn=0.;
  if(close_){
    float u=.03; for(int i=ZERO;i<18;i++){float h=map(P+L*u).x;sh=min(sh,.5+.5*h/(.16*u+.01));u+=clamp(h,.03,.4);if(sh<0.||u>4.)break;} sh=smoothstep(0.,1.,sh);
    float g=map(P+vec3(0.,.02,0.)).x; ao=.35+.65*smoothstep(0.,.34,g);
    t=max(0.,tb-4.6); for(int i=ZERO;i<88;i++){hit=map(o+d*t);if(hit.x<near){near=hit.x;tn=t;}if(hit.x<.0015||t>tb)break;t+=max(.004,hit.x*.92);}
  }
  light=(AMBER*(.05+1.45*pool)*(.45+.55*ao)*mix(.62,1.,sh)+RED*(.10*ao+1.25*sh*side*(.35+.65*exp(-max(0.,P.z-1.)*.35))));
  vec3 bn=normalize(vec3(s.slope.x*.0,1.,0.)); vec3 rf=reflect(d,normalize(vec3((noise(P.xz*9.)-.5)*.12,1.,(noise(P.xz*9.+7.)-.5)*.12)));
  c=c*light*.80+env(rf)*(.05+.35*wet)*ao*sh;
  // Letters lie on it and throw their shade to the left.
  vec2 lq=(s.p-uInk.xy)/uInk.zw; float ll=log2(max(1.,float(textureSize(uLogo,0).x)/(uInk.z*uView.z)));
  vec2 ls=(s.p+vec2(5.,-1.)-uInk.xy)/uInk.zw; float la=textureLod(uLogo,ls,ll+1.6).a*step(0.,ls.x)*step(ls.x,1.)*step(0.,ls.y)*step(ls.y,1.); c*=1.-.72*la;
  vec4 lg=textureLod(uLogo,lq,ll); lg*=step(0.,lq.x)*step(lq.x,1.)*step(0.,lq.y)*step(lq.y,1.);
  // What lies there and never moves.
  float still_life=0.;
  if(uLook.z>.5&&P.x<.8&&s.p.y<uInk.y+2.){
    float z=uTable.z,px=1./(z*uView.z); vec2 b0=uTable.xy;
    vec2 A=(P.xz-vec2(-1.00,.26))/.66,ua=normalize(vec2(1.,.12)); vec2 B=(P.xz-vec2(-1.98,.06))/.34,ub=normalize(vec2(.8,-.6));
    vec2 h0=b0+vec2(-2.86,-1.02*uLook.z)*z,h1=b0+vec2(-2.62,-.02)*z,h2=b0+vec2(-1.98,-1.16)*z; vec2 u1=normalize(vec2(.90,-.42)),u2=normalize(vec2(.97,.20));
    vec2 sq=(s.p-h0-vec2(-.06,.42)*z)/z*vec2(1.,1.7); float dark=.85*exp(-pow(dot(sq,sq)*1.1,1.5)); sq=(s.p-h1-vec2(.36,.02)*z)/z; sq=vec2(dot(sq,u1)*1.5,dot(sq,vec2(-u1.y,u1.x))*3.4); dark=max(dark,.8*exp(-dot(sq,sq)*1.5)); sq=(s.p-h2-vec2(.36,.22)*z)/z; sq=vec2(dot(sq,u2)*1.5,dot(sq,vec2(-u2.y,u2.x))*3.2); dark=max(dark,.8*exp(-dot(sq,sq)*1.5));
    c*=1.-dark;
    A=vec2(dot(A,ua),dot(A,vec2(-ua.y,ua.x)));B=vec2(dot(B,ub),dot(B,vec2(-ub.y,ub.x)));
    c*=1.-.5*peel(A+vec2(.10,-.12),ua,2.3,.16).a; c*=1.-.45*peel(B+vec2(.12,-.10),ub,5.1,.22).a;
    vec4 k=peel(A,ua,2.3,px*2.); k.rgb*=.55+.45*smoothstep(0.,.3,ao); c=mix(c,k.rgb,k.a); still_life=k.a; k=peel(B,ub,5.1,px*3.); c=mix(c,k.rgb,k.a); still_life=max(still_life,k.a);
    k=husk(s.p,h2,u2,.98*z,.37); c=mix(c,k.rgb*.86,k.a); still_life=max(still_life,k.a);
    k=head(s.p,h0,normalize(vec2(.90,-.44)),.80*z*uLook.z); c=mix(c,k.rgb,k.a); still_life=max(still_life,k.a);
    k=husk(s.p,h1,u1,.98*z,.71); c=mix(c,k.rgb,k.a); still_life=max(still_life,k.a);
  }
  float dim=1.-uLook.y*smoothstep(uInk.y+uInk.w-4.,uInk.y+uInk.w+46.,s.p.y);
  c*=dim;
  float ground=0.;
  if(desk>.5){
    // The board runs out into the still's own dark table.
    float k=smoothstep(uEdge.x,uEdge.y,s.p.x+18.*(noise(s.p/40.)-.5)); vec3 pic=still(s.p,0.)*mix(.55,1.,smoothstep(uEdge.x,uEdge.y+60.,s.p.x));
    c=mix(c,pic,k); c*=mix(.10,1.,smoothstep(uSize.y+2.,uSize.y-60.,s.p.y)); ground=1.-smoothstep(uEdge.y,uEdge.y+90.,s.p.x);
  } else {
    vec2 q=(s.p-uTable.xy-vec2(.5,-.05)*uTable.z)/uTable.z/vec2(3.4,1.35); ground=smoothstep(1.,.25,length(q));
    ground=max(ground,uEdge.x*smoothstep(uEdge.y,uEdge.z,s.p.y))*smoothstep(uSize.y,uSize.y-60.,s.p.y);
    c*=mix(.55,1.,ground);
  }
  c=mix(c,vec3(.93,.90,.86)*(.86+.14*sh),lg.a);
  float a=max(max(ground,still_life),lg.a);
  // Oil: iron under gold.
  float oil=0.,to=(o.y-.17)/max(1e-3,-d.y); vec3 Q=o+d*to; vec2 oq=Q.xz-uPan.xy;
  if(uPan.w>.01&&length(oq)<PAN+.13&&to<t+.02){
    float hot=uPan.z,k=uBlade.z; vec2 w1=oq*3.+k*vec2(.25,.18); vec3 n=normalize(vec3((noise(w1)-.5)*(.05+.20*hot)+(noise(oq*15.-k*1.7)-.5)*.09*hot,1.,(noise(w1+9.)-.5)*(.05+.20*hot)+(noise(oq*15.+5.+k*1.3)-.5)*.09*hot));
    // Clear: the iron under it, seen through gold; brighter where the light has gone through to the far wall.
    vec3 rd=refract(d,n,.68); vec2 bq=oq+rd.xz/max(.3,-rd.y)*.15; float bl=length(bq),wall=smoothstep(PAN+.06,PAN-.16,bl),ir=textureLod(uRelief,bq*.42+.3,1.).r,turned=.5+.5*sin(bl*58.+3.*noise(bq*2.));
    vec3 g=vec3(.34,.30,.27)*(.35+.75*ir+.10*turned)*mix(.35,1.,wall)*(AMBER*.62+RED*.16); g*=vec3(1.12,.68,.16);
    float across=dot(oq,normalize(vec2(-.86,.42)))/PAN; g+=vec3(1.,.56,.09)*(.11+.16*smoothstep(-.4,1.,across)+.05*hot); g+=vec3(1.,.70,.20)*.50*exp(-pow((bl-PAN+.20)*7.,2.))*smoothstep(-.1,.9,across);
    float lens=noise(oq*2.6+n.xz*11.); g+=vec3(1.,.68,.20)*(.10+.05*hot)*exp(-pow((lens-.5)*8.,2.))*wall;
    float rim=length(oq); g+=vec3(1.,.72,.28)*.42*smoothstep(.055,.0,abs(rim-PAN-.055));
    for(int i=ZERO;i<8;i++){float f=float(i),h=hash(vec2(f,3.)),an=f*2.4+k*(.10+.12*h)*(h>.5?1.:-1.),ra=PAN*(.30+.60*hash(vec2(f,8.)))+.05*sin(k*.8+f); g+=bubble(oq-vec2(cos(an),sin(an))*ra,.05+.055*h*h);}
    vec3 r=reflect(d,n); g+=env(r)*(.10+.8*pow(1.-max(0.,-dot(d,n)),4.)); vec2 gl=(oq-vec2(.50,-.52)+n.xz*2.2)/vec2(.30,.10); g+=vec3(1.,.50,.20)*1.2*exp(-pow(dot(gl,gl),1.6)); gl=(oq-vec2(-.34,-.60)+n.xz*2.2)/vec2(.16,.06); g+=vec3(1.,.90,.66)*1.1*exp(-pow(dot(gl,gl),1.6)); c=mix(c,g,uPan.w); a=max(a,uPan.w); oil=1.; t=min(t,to+.05); hit.x=9.;
  }
  float px=1./(uTable.z*uView.z);
  if(close_&&oil<.5&&near<px*1.2){
    t=tn; hit=map(o+d*t); vec3 p=o+d*t,n=bend(p),q=along(p); float cover=smoothstep(px*1.2,.0015,near),lam=max(0.,dot(n,L)),key=max(0.,dot(n,K)); vec3 g; float self=.4+.6*smoothstep(0.,.35,map(p+n*.12+L*.10).x*3.);
    float fr=.04+.96*pow(1.-max(.26,-dot(n,d)),5.),foot=.45+.55*smoothstep(0.,.55,p.y); vec3 r=reflect(d,n);
    if(hit.y<1.5){
      // Garlic: smooth, wet, ivory; light goes in at the cut and at the thin places and comes out warm.
      float r0=max(.045,thick(clamp(q.x/LONG,0.,1.))),cutface=smoothstep(.035,.0,uClove.z-q.x)*smoothstep(.6,.95,dot(n,AXIS)); vec2 f=middle(q,r0)/r0;
      float turn=atan(f.y,f.x),line=textureLod(uRelief,vec2(q.x*.05+.1,turn*.62),0.).r,fine=textureLod(uRelief,vec2(q.x*.16,turn*2.6),1.).r;
      vec3 skin=mix(vec3(.93,.88,.66),vec3(.97,.94,.82),smoothstep(.4,2.,q.x)); skin*=.70+.24*line+.18*fine; skin=mix(skin,vec3(.80,.60,.62),.30*smoothstep(.55,.75,line)*smoothstep(.6,1.4,q.x));
      skin=mix(skin,vec3(.56,.68,.26),.75*smoothstep(.62,.05,q.x)); skin=mix(skin,mix(vec3(.24,.44,.09),vec3(.55,.72,.22),smoothstep(-.1,-.4,q.x)),smoothstep(.03,-.05,q.x));
      float e=sect(f),germ=length(f*vec2(1.5,1.)+vec2(.06,0.));
      vec3 flesh=mix(vec3(.96,.92,.76),vec3(.88,.80,.54),smoothstep(-.30,-.04,e)); flesh=mix(flesh,vec3(.80,.85,.50),.65*smoothstep(.30,.22,germ)); flesh*=1.-.20*smoothstep(.05,.0,abs(germ-.27)); flesh*=.94+.12*noise(f*13.);
      g=mix(skin,flesh,cutface); float soft=(max(0.,dot(n,K)+.45))/1.45,thru=pow(max(0.,1.-abs(dot(n,L))),2.),in_=exp(-max(0.,uClove.z-q.x)*1.5);
      float under=smoothstep(-.75,.55,n.y+.35*n.x); g*=AMBER*(.07+.60*soft*soft*under+.16*cutface)*foot+RED*(.03+.24*lam*self+.10*thru)*mix(.7,1.,foot)+vec3(.62,.50,.33)*lam*self*.46; g+=vec3(.98,.47,.13)*(.24*in_*(1.-.5*lam)+.10*thru+.13*(1.-under)+.10*smoothstep(.9,.2,q.x))*mix(.6,1.,foot);
      vec3 rn=normalize(n+.07*vec3(noise(q.xz*9.)-.5,noise(q.yx*9.)-.5,noise(q.zy*9.)-.5)); vec3 rr=reflect(d,rn); g+=env(rr)*(.10+.22*cutface+fr*.8)*self+vec3(1.,.93,.76)*.55*pow(max(0.,dot(rr,K)),34.)+vec3(1.,.55,.30)*.50*pow(max(0.,dot(rr,L)),24.)*self;
      // The wet runs in a long light along its back.
      vec3 up=normalize(rn-AXIS*dot(rn,AXIS)),hv=normalize(vec3(-.34,1.,.10)); hv=normalize(hv-AXIS*dot(hv,AXIS)); float strip=dot(up,hv); g+=vec3(1.,.95,.82)*(1.-cutface)*smoothstep(.1,.5,q.x)*(.42*smoothstep(.976,.995,strip)*smoothstep(.30,.62,line+.35*noise(vec2(q.x*2.3,1.)))+.10*smoothstep(.80,.99,strip));
    } else if(hit.y<2.5){
      // The blade: dull steel, stains, a little rust at the slot, bright along both edges.
      vec2 f=vec2(q.y-uBlade.x,q.z-uBlade.y); float edge=smoothstep(.36,.38,abs(f.x)),st=textureLod(uRelief,f*.55+.2,1.).r,br=noise(vec2(f.x*46.,f.y*1.5));
      r=reflect(d,normalize(n+vec3(0.,(br-.5)*.05,(st-.5)*.12))); vec3 up=mix(vec3(.13,.115,.11),vec3(.80,.72,.64),smoothstep(-.45,.85,r.y+r.x*.35+.55*(f.y*.5+f.x*.3)));
      g=(env(r)*.8+up*.62)*mix(.66,1.2,edge)*(.86+.22*st); g=mix(g,vec3(.20,.085,.035)*(AMBER*.5+RED*.2),.6*smoothstep(.66,.80,st)*(1.-edge)); g*=1.-.5*smoothstep(.02,.0,abs(abs(f.x)-.365)); g+=vec3(.95,.74,.5)*.30*edge*smoothstep(.3,.7,br*.5+st*.5);
      g*=.55+.45*smoothstep(-.1,.5,p.y);
    } else {
      vec2 m=p.xz-uPan.xy; float f=noise(vec2(atan(m.y,m.x)*26.+m.x*3.,p.y*26.+length(m)*9.)); g=vec3(.020,.017,.017)*(.5+1.0*f)*(AMBER*key*1.6+RED*lam*1.8+.4)+env(normalize(r+(f-.5)*.30))*(.10+.45*fr)+vec3(.9,.42,.2)*.10*smoothstep(.36,.41,p.y)*(.4+f); cover*=uPan.w;
    }
    c=mix(c*a,g,cover)/max(1e-3,mix(a,1.,cover)); a=mix(a,1.,cover);
  } else t=min(t,tb)+.05;
  // Slices, the lowest first.
  float foam=0.;
  for(int i=ZERO;i<${SLICES};i++){
    vec4 A=uAt[i],B=uFace[i]; vec2 C=uState[i]; if(C.y<.01)continue;
    vec3 n=B.xyz; float R=A.w*(1.-.22*C.x);
    vec3 x=normalize(cross(vec3(-AXIS.z,0.,AXIS.x),n)),y=cross(n,x); float cs=cos(B.w),sn=sin(B.w); vec3 e1=x*cs+y*sn,e2=y*cs-x*sn;
    // Its shade: thin, warm.
    vec2 at=P.xz+L.xz/L.y*max(0.,A.y)-A.xz; if(C.x<=0.&&oil<.5&&t>tb-.02){float q=length(at)/R; c*=mix(vec3(1.),vec3(.66,.40,.22),.55*smoothstep(1.12+A.y*.5,.86-A.y*.4,q)*C.y);}
    if(uPan.z>.02&&oil>.5&&C.x>0.){vec2 w=oq+uPan.xy-A.xz; foam+=exp(-pow(abs(length(w)-R*.98)*8.5,2.))*smoothstep(1.,.75,C.x)*smoothstep(0.,.06,C.x);}
    float den=dot(n,d); if(abs(den)<.02)continue; float h=dot(A.xyz-o,n)/den; if(h>t+.03)continue;
    vec3 w=o+d*h-A.xyz; vec2 q=vec2(dot(w,e1),dot(w,e2))/R; q*=1.+.04*sin(atan(q.y,q.x)*3.+float(i)*2.)*(1.+2.*C.x);
    float e=sect(q),aa=1.5*px/R,in_=smoothstep(aa,-aa,e); if(in_<.003)continue; in_*=C.y;
    // One side has curled up; the whole is a little wavy and wet.
    vec2 cd=vec2(cos(float(i)*2.4+.6),sin(float(i)*2.4+.6)); float up=smoothstep(.10,1.05,dot(q,cd))*(1.-C.x*.6); vec3 m=n*(den>0.?-1.:1.);
    m=normalize(m-(e1*cd.x+e2*cd.y)*up*.85+(e1*q.x+e2*q.y)*(.10+.7*C.x)*dot(q,q)+e1*(noise(q*2.6+float(i)*3.)-.5)*.16+e2*(noise(q*2.6+float(i)*3.+9.)-.5)*.16);
    float germ=length(q*vec2(1.5,1.)+vec2(.06,0.)),back=smoothstep(.1,-.5,dot(m,L)),lam=abs(dot(m,L)),key=abs(dot(m,K)),edge=smoothstep(-.17,.0,e),lie=smoothstep(.8,.95,abs(n.y))*(1.-C.x);
    vec3 g=mix(vec3(.88,.93,.78),vec3(1.,.70,.24),smoothstep(0.,.5,C.x)); g=mix(g,vec3(.72,.84,.42),.6*smoothstep(.30,.22,germ)*(1.-C.x)); g*=.90+.2*noise(q*vec2(3.,16.));
    g*=AMBER*(.12+.62*key)+RED*(.05+.18*lam*(1.+1.8*back))+vec3(.16,.13,.09);
    // Thin as a lens: the wood shows, a little brighter, darker where the edge bends the light.
    c*=1.+in_*lie*(.10-.40*smoothstep(.10,.0,abs(e+.05)));
    float body=mix(mix(.34,.085,lie)+.24*edge*edge+.13*smoothstep(.30,.24,germ)+.10*smoothstep(.05,.0,abs(germ-.27))+.20*up,.10+.42*edge,smoothstep(.1,.7,C.x))*smoothstep(1.,.72,C.x);
    float k=in_*body*mix(uPan.w,1.,step(C.x,0.)); c=mix(c*a,g,k)/max(1e-3,mix(a,1.,k)); a=mix(a,1.,k);
    vec3 r=reflect(d,m); float wet_=smoothstep(.935,.985,dot(r,normalize(vec3(.22,.58,-.78)))); vec3 sp=env(r)*(.05+.8*pow(1.-max(0.,-dot(m,d)),4.))+vec3(1.,.90,.72)*(.15*wet_*smoothstep(.35,.75,noise(q*3.1+float(i)*5.))+.27*smoothstep(-.075,-.02,e)*(.35+.65*smoothstep(-.4,.8,dot(q,vec2(.5,.8))))+.26*smoothstep(.45,.75,up)*smoothstep(1.,.80,up));
    sp*=in_*smoothstep(1.,.8,C.x)*mix(uPan.w,1.,step(C.x,0.)); c+=sp; a=max(a,min(1.,sp.g));
  }
  // It foams where garlic meets hot oil.
  if(foam>.01){vec3 b=vec3(0.); for(int k=ZERO;k<2;k++){float z=k==0?6.5:12.; vec2 w=oq*z+float(k)*3.7,id=floor(w); for(int j=ZERO;j<4;j++){vec2 g=id+vec2(float(j&1),float(j>>1)); float life=fract(hash(g+float(k)*9.)+uBlade.z*(.7+.8*hash(g+3.))); b+=max(vec3(-.05),bubble(w-g-.25-.5*vec2(hash(g+7.),hash(g+9.)),.12+.34*life))*smoothstep(1.,.86,life)*(k==0?1.:.7);}} foam=min(1.,foam); c+=(b*1.25+vec3(1.,.82,.50)*.10)*foam*uPan.w;}
  return vec4(c,a);
}`;
