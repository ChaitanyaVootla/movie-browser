/**
 * An old sea chest of our own, traced as a body: oak planks, forged straps, a padlock, weed and barnacles. It stands on
 * wet sand that runs out into the still. One unit = half its length; y up, z towards its front.
 */
export const CHEST_MATERIAL = `
#define DIST 7.
vec2 gL;                       // cos, sin of the lid
float gWood,gIron,gWeed,gLock; // what map() found last
vec4 T(vec2 u,float perUnit){vec4 t=textureLod(uRelief,u*perUnit,max(0.,log2(perUnit*512./(uChest.z*uView.z))));return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.);return max(a,b)+h*h*.25/k;}
/** The lid's own space: its hinge is the origin, z runs to its front edge. */
vec3 inLid(vec3 p){vec2 l=vec2(p.y-.86,p.z+.6);return vec3(p.x,gL.x*l.x-gL.y*l.y,gL.x*l.y+gL.y*l.x);}
float map(vec3 p){
  float ax=abs(p.x),t=p.y/.86,mid=abs(ax-.45)-.075,strap=min(mid,max(.865-ax,.41-abs(p.z)));
  float side=smax(ax-.92-.08*t,abs(p.z)-.53-.07*t,.07),deck=abs(p.y-.43)-.43;
  float wood=max(smax(side,deck,.03),-max(side+.1,.12-p.y));
  float iron=max(max(side-.027,deck),max(min(strap,min(abs(p.y-.775)-.075,p.y-.1)),-side-.05));
  vec3 l=inLid(p);
  float arc=length(vec2(l.y+.2186,l.z-.6))-.6386,sh=smax(arc,ax-1.,.06);
  wood=min(wood,max(smax(sh,-l.y,.02),-sh-.1));
  iron=min(iron,max(max(sh-.027,-l.y),max(min(min(mid,max(.865-ax,-.14-arc)),l.y-.085),-sh-.05)));
  // The hasp hangs from the lid over the staple; the padlock hangs in the staple.
  vec3 h=abs(vec3(l.x,l.y+.045,l.z-1.235))-vec3(.085,.19,.004);
  float hasp=length(max(h,0.))+min(max(h.x,max(h.y,h.z)),0.)-.018;
  vec2 k=vec2(p.x,p.y-.70); k=vec2(uLock.x*k.x+uLock.y*k.y,uLock.x*k.y-uLock.y*k.x);
  vec3 b=abs(vec3(k.x,k.y+.24-.03*cos(k.x*9.),p.z-.70))-vec3(.13,.115,.03);
  float lock=length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.035;
  vec2 bow=vec2(k.x,k.y-clamp(k.y,-.12,-.02)); lock=min(lock,length(vec2(length(bow)-.085,p.z-.70))-.023);
  lock=min(lock,length(vec2(length(p.yz-vec2(.44,0.))-.135,p.x-1.03))-.026);
  // Weed that came up with it, over the lid and down its front.
  float x0=l.x+.66+.05*sin(l.y*5.+1.)+.02*sin(l.y*17.),k2=min(abs(x0+.03)-.052,abs(x0-.13)-.034),out_=l.y>0.?arc:l.z-1.2;
  float weed=max(max(abs(out_-.05-.020*sin(l.y*16.+l.x*40.))-.007,k2-.014*sin(l.y*31.+l.x*9.)),max(-.42+.22*sin(l.x*19.)-l.y,.32-l.z));
  gWood=wood; gIron=min(iron,hasp); gLock=lock; gWeed=weed;
  return min(min(wood,gIron),min(lock,weed));
}


/** Acorn barnacles, one to a cell: height, slope, how much shell (over 1: the mouth). */
vec4 barnacles(vec2 u,float much){
  vec2 c=floor(u),f=u-c; vec4 o=vec4(0.);
  // Which one stands highest here, then that one only.
  vec2 g=vec2(0.); float best=0.;
  for(int i=ZERO;i<9;i++){
    vec2 k=vec2(float(i%3)-1.,float(i/3)-1.); vec2 d=f-k-.5-.55*(vec2(hash(c+k+11.),hash(c+k+23.))-.5); float r=hash(c+k+41.); r=.17+.63*r*r;
    float z=step(hash(c+k+3.7),much)*(r-length(d)); if(z>best){best=z;g=k;}
  }
  if(best>0.){
    vec2 d=f-g-.5-.55*(vec2(hash(c+g+11.),hash(c+g+23.))-.5); float w=hash(c+g+31.)*40.,r=hash(c+g+41.); r=.17+.63*r*r;
    // A leaning cone of ribbed plates, its mouth a small crooked kite.
    vec2 tip=r*.22*vec2(cos(w),sin(w)),e=d-tip*(1.-min(1.,length(d)/r)); float a=atan(e.y,e.x),n=11.+floor(8.*hash(c+g+53.)),rib=sin(a*n+w+.8*sin(a*4.+w*3.)),l=length(e)/r;
    float foot=.90+.08*sin(a*3.+w)+.025*rib,m=.27+.07*cos(2.*a+w)+.04*cos(3.*a),t=clamp((l-m)/(foot-m),0.,1.),in_=smoothstep(m,m-.07,l);
    float z=r*(1.-pow(t,.75))*step(l,foot)*(1.-.12*step(.7,sin(a*2.5+w)));
    o=vec4(z,(e/max(length(e),.001))*mix(-1.25,2.2,in_)+vec2(-e.y,e.x)/max(length(e),.001)*cos(a*n+w+.8*sin(a*4.+w*3.))*.42*(1.-in_)*t,1.+in_*.5+.001*floor(499.*(.5+.5*rib))*(1.-in_)+in_*.5);
  }
  return o;
}
vec3 wall(vec2 p){
  // The still's own wall goes on behind the title: two pieces of it, read to and fro, melted into each other.
  float w=uStillAt.z,x0=uStillAt.x,edge=x0+.13*w,from=x0+.03*w,long_=.33*w;
  vec4 n=relief(p,460.);
  float a=(edge-p.x)/long_,b=abs(fract(a*.5)*2.-1.);
  float dy=p.y-uStillAt.y; vec2 q=vec2(from+(1.-b)*long_,uStillAt.y+.66*uStillAt.w-abs(.66*uStillAt.w-dy));
  vec2 q2=vec2(from+abs(fract(a*.5+.31)*2.-1.)*long_,uStillAt.y+abs(.66*uStillAt.w-dy*.9));
  vec3 c=mix(still(q,1.),still(q2,1.),smoothstep(-.25,.25,n.x+.12*sin(p.x*.011)));
  float own=smoothstep(-.10,.10,(p.x-edge)/w+.10*n.x);
  return mix(c,still(p,.7),own);
}
void over(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);float A=a+o.a*(1.-a);o=vec4((c*a+o.rgb*o.a*(1.-a))/max(A,1e-4),A);}

/** Light on top of what is there. */
void glow(inout vec4 o,vec3 c){float A=o.a+clamp(max(c.r,max(c.g,c.b)),0.,1.)*(1.-o.a);o=vec4((o.rgb*o.a+c)/max(A,1e-4),A);}

vec4 material(Surface s){
  gL=vec2(cos(uLid),sin(uLid));
  vec3 warm=vec3(1.,.80,.52),green=vec3(.05,.62,.36),ember=vec3(1.,.13,.030);
  vec2 p=s.p; float crest=0.;
  for(int i=ZERO;i<2;i++){vec4 w=uWave[i];vec2 v=s.p-w.xy;float r=length(v)+.01,k=(r-w.z)/(46.+.12*w.z),g=exp(-k*k)*w.w;p-=v/r*g;crest+=g*-k;}
  vec2 q=(s.p-uChest.xy)/uChest.z; float wide=step(1.,uStillAt.x);
  vec4 o=vec4(0.); vec4 fog=relief(p*vec2(.6,1.)+vec2(uTime*9.,0.),520.),fog2=relief(p*vec2(.7,1.)-vec2(uTime*16.,uTime*5.),210.);
  // The wall.
  float reach=(p.x-uStillAt.x)/uStillAt.z,cw=wide*(1.-smoothstep(.22,.38,reach+.05*fog.x));
  if(cw>.001){vec3 c=wall(p)*mix(.62,1.,smoothstep(-.35,.12,reach));c*=mix(.34,1.,smoothstep(-6.,110.,s.text));over(o,c*(1.+crest*.05),cw);}
  // The eye: a little above, to the right of its front.
  vec3 f=normalize(vec3(-.45,-.285,-.86)),r=normalize(cross(f,vec3(0.,1.,0.))),up=cross(r,f);
  vec3 rd=normalize(f*DIST+r*q.x-up*q.y),ro=-f*DIST;
  vec3 key=normalize(-r*.62+up*.72-f*.50),back=normalize(r*.86+up*.32+f*.28);
  float open=max(uLid-.02,0.),lamp=uGlow,lift0=smoothstep(.02,.10,open);
  // Wet sand.
  float tg=-ro.y/min(rd.y,-.02); vec3 g=ro+rd*tg; vec2 gv=vec2(dot(g,r),dot(g,normalize(vec3(-f.x,0.,-f.z))));
  float far=-gv.y,cg=smoothstep(3.6,1.1,far+.5*fog.x)*mix(1.,smoothstep(3.6,1.5,abs(gv.x)),1.-wide)*smoothstep(4.2,1.4,gv.x+.4*fog2.x);
  // The way of the eye to the chest.
  vec3 at=ro; at.y-=uJolt; vec3 lo=vec3(-1.12,-.01,-.75-open*.6),hi=vec3(1.14,1.34+min(open,1.)*1.05,.86+open*.1);
  vec3 iv=1./rd,ta=(lo-at)*iv,tb=(hi-at)*iv,t0=min(ta,tb),t1=max(ta,tb); float tn=max(t0.x,max(t0.y,t0.z)),tf=min(t1.x,min(t1.y,t1.z)),haze=0.,fume=0.;
  // One loop for all of it, so that map() stands in the program once (it is what the compiler takes its time for).
  // j < 0: along the eye's ray. Then one place to light, on the chest or on the sand: four steps for the way it looks,
  // three for how open it lies, the rest towards the light.
  bool hit=false; vec3 x=vec3(0.),P=g,n=vec3(0.,1.,0.),nn=vec3(0.); float ao=1.,near=9.,r1=1.,t=tn; vec4 part=vec4(0.);
  int j=tf>tn?-1:4; bool work=tf>tn||cg>.002;
  for(int i=ZERO;i<92&&work;i++){
    float hh=.05+.11*float(j-4); vec3 k=j<4?.5773*(2.*vec3(float(((j+3)>>1)&1),float((j>>1)&1),float(j&1))-1.)*.006:j<7?n*hh:n*.02+key*t;
    vec3 y=j<0?at+rd*t:P+k; float d=map(y);
    if(j<0){
      x=y; hit=d<.0022||i>62&&d<.02;
      if(hit){P=x;j=0;} else if(t>tf||i>62){j=4;t=.04;work=cg>.002;}
      else {
        vec2 gap=max(vec2(max(abs(x.x)-1.,abs(x.z)-.6),abs(x.y-.88-.45*open)-.45*open),0.);
        float go=min(d*.86,.14),gd=length(gap); haze+=go*(.24*exp(-11.*gd)+1.1*exp(-75.*gd)); fume+=go*exp(-3.1*length((x-vec3(0.,.56,.0))*vec3(.62,1.,1.))); t+=go;
      }
    } else {
      if(j<4){nn+=k*d;part=vec4(gWood,gIron,gWeed,gLock);if(j==3){n=normalize(nn);t=.04;}}
      else if(j<7){ao-=(hh-d)*(1.1-.28*float(j-4)); if(j==4) near=d; if(j==6) work=near<2.2&&dot(n,key)>0.;}
      else {r1=min(r1,9.*d/t);t+=clamp(d,.04,.22);work=r1>.01&&t<2.6&&j<27;}
      j++;
    }
  }
  float sh=smoothstep(0.,1.,max(r1,0.));
  if(cg>.002&&!hit){
    vec4 a=T(g.xz,.23),b=T(g.xz+7.,.9),c=T(g.xz+3.,3.4);
    float pool=smoothstep(.02,-.20,a.x+.35*b.x+.05)*smoothstep(.0,.2,near);
    // A furrow of the hand: seen from above it is as long again as it is on the screen.
    vec3 n=normalize(vec3(-(a.y*.5+b.y*.42+c.y*.5)*(1.-pool)-.02*c.y,1.,-(a.z*.5+b.z*.42+c.z*.5)*(1.-pool)-.02*c.z)-(r*s.slope.x+normalize(vec3(-f.x,0.,-f.z))*s.slope.y)*.9);
    vec2 id=floor(g.xz*7.),e=fract(g.xz*7.)-.5-.5*(vec2(hash(id),hash(id+9.))-.5); float sz=.10+.22*hash(id+5.)*hash(id+6.),st=smoothstep(sz,sz-.06,length(e)*(1.+.3*sin(atan(e.y,e.x)*3.+hash(id)*9.)))*step(hash(id+2.),.30)*(1.-pool);
    n=normalize(mix(n,vec3(e.x/sz,.75,e.y/sz),st*.85));
    vec3 col=mix(vec3(.060,.047,.030),vec3(.105,.086,.056),clamp(.5+.9*b.x+.6*c.x,0.,1.))*mix(1.,.42,pool);
    col=mix(col,mix(vec3(.05,.052,.05),vec3(.26,.24,.20),hash(id+1.)),st);
    col*=1.-.45*smoothstep(0.,-7.,s.press);
    float ao=smoothstep(-.05,.62,near)*.85+.15;
    vec3 light=warm*1.5*mix(.30,1.,exp(-.10*gv.x*gv.x))*max(0.,dot(n,key))*sh+green*(.40+.85*max(0.,dot(n,back)))*ao+.05*ao;
    vec3 h=normalize(key-rd),h2=normalize(back-rd);
    float wet=mix(40.,260.,pool);
    vec3 cc=col*light+warm*pow(max(0.,dot(n,h)),wet)*sh*mix(.10,.9,pool)+green*pow(max(0.,dot(n,h2)),wet*.5)*ao*mix(.35,1.1,pool);
    vec3 rf=reflect(rd,n); cc+=mix(vec3(.004,.022,.015),green*.32,smoothstep(.0,.55,rf.y)*smoothstep(-.8,.7,dot(rf,r)))*mix(.18,.75,pool)*pow(1.-max(0.,dot(n,-rd)),1.6)*ao;
    // What falls out under the lid.
    float df=g.z-.62,spill=(smoothstep(.05,.7,df)*exp(-max(df,0.)*1.05)*exp(-pow(abs(g.x)*.72,3.))+.35*smoothstep(1.02,1.6,g.x)*exp(-max(g.x-1.,0.)*1.5)*step(abs(g.z),1.4));
    cc+=(col*7.+.10+.5*pool)*ember*spill*lamp*min(1.6,open*5.)*max(.25,n.y);
    cc*=mix(.24,1.,smoothstep(-8.,90.,s.text));
    over(o,cc,cg);
  }
  // Its heap of bones stays where it is, the sand runs up to it.
  vec2 sv=(p-uStillAt.xy)/uStillAt.zw; float heap=wide*smoothstep(.0,.03,sv.y+.012*fog2.x-min(.715+8.*sv.x*sv.x,.864+1.2*(sv.x-.134)))*smoothstep(.002,.050,sv.x+.02*fog2.x)*smoothstep(.27,.22,sv.x)*step(sv.x,.3);
  if(heap>.002) over(o,still(p,.6)*1.15,heap);
  // The low mist of the still lies where sand and wall meet.
  float seam=exp(-pow((far-1.9)/1.1,2.))*(.5+.8*fog.x+.35*fog2.x)*smoothstep(3.8,1.2,gv.x);
  over(o,vec3(.010,.105,.066),clamp(seam,0.,1.)*.62*max(cw,cg)*mix(.3,1.,smoothstep(0.,80.,s.text)));
  // Damp air that a hand has stirred glows along its way.
  vec4 w=relief(s.p*vec2(.8,1.)+vec2(uTime*8.,uTime*16.),170.); float wake=uFieldAt.y>.5?smoothstep(1.5,11.,-fieldAt(s.p+vec2(fog2.x*46.+w.y*30.,w.x*40.)).x)*(1.-cg*.75)*max(cw,cg):0.;
  if(wake>.003){glow(o,mix(vec3(.035,.30,.19),ember*.85,exp(-max(0.,length(q+vec2(0.,.6))-1.)*.75)*.9)*wake*smoothstep(-.35,.5,w.x+.5*fog2.x)*.8*mix(.25,1.,smoothstep(-2.,26.,s.ink))*mix(.35,1.,smoothstep(0.,50.,s.text)));}
  // The chest itself.
  if(hit){
      float wood=part.x,iron=part.y,weed=part.z,lock=part.w; vec3 l=inLid(x);
      bool top=l.y>-.002&&(x.y>.83||open>.05&&l.y>-.001&&length(vec2(l.y+.2186,l.z-.6))<.72); vec3 b=top?l:x;
      vec3 bn=n; if(top) bn=vec3(n.x,gL.x*n.y-gL.y*n.z,gL.x*n.z+gL.y*n.y);
      bool end=abs(bn.x)>.72; float turn=atan(l.z-.6,l.y+.2186);
      // Along the planks, across them; the same directions in space.
      vec2 uv=end?vec2(b.z,b.y):top?vec2(b.x,turn*.64):vec2(b.x,b.y);
      vec3 du=end?vec3(0.,0.,1.):vec3(1.,0.,0.),dv=end||!top?vec3(0.,1.,0.):vec3(0.,-sin(turn),cos(turn));
      if(top){du=vec3(du.x,gL.x*du.y+gL.y*du.z,gL.x*du.z-gL.y*du.y);dv=vec3(dv.x,gL.x*dv.y+gL.y*dv.z,gL.x*dv.z-gL.y*dv.y);}
      float side_=(end?3.:0.)+(top?7.:0.);
      vec4 big=T(uv+side_,.35),fine=T(uv*vec2(1.,1.)+side_,2.6);
      vec3 col; vec2 sl; float gloss,cav=1.,metal=0.;
      float in_=smoothstep(-.045,-.075,max(abs(x.x)-.92-.08*x.y/.86,abs(x.z)-.53-.07*x.y/.86)); if(top) in_=smoothstep(-.05,-.09,max(length(vec2(l.y+.2186,l.z-.6))-.6386,abs(l.x)-1.));
      float rust=smoothstep(-.05,.5,big.x*.8+fine.x*.6+.08);
      if(weed<.004){
        vec4 vein=T(vec2(b.x*3.,b.y*.35),2.4); col=mix(vec3(.009,.020,.006),vec3(.052,.050,.012),clamp(.45+vein.x+.4*fine.x,0.,1.)); sl=vec2(vein.y*.8,fine.z*.5); gloss=.85;
      } else if(min(iron,lock)<wood){
        // Forged: hammer marks, rust in the hollows, bright where it is rubbed.
        vec4 ham=T(uv+side_+2.,1.25); sl=ham.yz*.55+fine.yz*.55; metal=1.-.8*rust;
        col=mix(vec3(.046,.048,.050)*(1.+.5*ham.x),mix(vec3(.038,.014,.007),vec3(.125,.046,.017),clamp(.5+fine.x,0.,1.)),rust); gloss=mix(.66,.36,rust);
        // Studs along the straps, cut off square and hammered round.
        if(iron<lock){vec2 sv=abs(uv.x)<.93&&!end?vec2(min(abs(abs(uv.x)-.45),abs(abs(uv.x)-.925)),mod(uv.y+.02,.155)-.0775):vec2(mod(uv.x+.09,.18)-.09,mod(uv.y+.02,.155)-.0775);
          if(!end&&abs(abs(uv.x)-.45)>.1&&abs(uv.x)<.86) sv=vec2(mod(uv.x,.16)-.08,b.y-(top?.045:.775));
          if(!end){sv.x*=1.;} float sd=length(sv),stud=smoothstep(.034,.029,sd); vec2 dir=sd>.001?sv*vec2(end||abs(abs(uv.x)-.45)>.1&&abs(uv.x)<.86?1.:sign(uv.x)*sign(abs(uv.x)-(abs(uv.x)<.7?.45:.925)),1.)/sd:vec2(0.);
          sl=mix(sl,dir*1.5*smoothstep(.0,.034,sd),stud); cav*=1.-.75*smoothstep(.016,.0,abs(sd-.037)); col=mix(col,col*.7+vec3(.05),stud);}
        else if(abs(x.z-.70)<.12){vec2 kh=vec2(x.x,x.y-.455); float hole=min(length(kh)-.026,max(abs(kh.x)-.010-.12*max(-kh.y,0.),abs(kh.y+.035)-.035)); cav*=smoothstep(-.002,.007,hole); col*=1.+.6*smoothstep(.03,.0,abs(hole-.018));}
        cav*=mix(.55,1.,smoothstep(.0,.02,wood-iron));
      } else {
        // Oak, black with water and age, silver where the sun got at it.
        float H=.205,v=(uv.y+.012)/H,row=floor(v),y=(fract(v)-.5)*H,own=hash(vec2(row,side_+2.));
        vec4 g1=T(vec2(uv.x*.13+own*9.,uv.y+own*5.),1.7),g2=T(vec2(uv.x*.10+own*3.,uv.y),5.2),kn=T(vec2(uv.x*.5+own*2.,uv.y*.9),.6);
        float ring=fract(g1.x*4.+uv.y*3.+kn.x*2.2+own),line=ring*ring*(1.-smoothstep(.9,1.,ring)),split=smoothstep(.035,.008,abs(g1.x-.12))*smoothstep(.0,.25,kn.x+.1);
        float joint=smoothstep(.012,.002,H*.5-abs(y)); sl=vec2(g2.y*.12+fine.y*.2,g1.z*.55+g2.z*.75+(line-.4)*.18-sign(y)*1.5*smoothstep(.026,.006,H*.5-abs(y)));
        float old=clamp(.32+.55*g1.x+.5*g2.x-.42*line+.45*big.x+.3*(own-.5),0.,1.);
        col=mix(vec3(.0045,.004,.0035),vec3(.031,.019,.0115),old); col=mix(col,vec3(.066,.063,.053),.5*smoothstep(.60,1.,old+.25*fine.x));
        cav*=(1.-.92*joint)*(1.-.85*split); gloss=mix(.72,.42,old); if(!top) col*=mix(.75,1.,smoothstep(.05,.5,b.y));
      }
      // What lives on it: shells in the corners, a skin of green, sand it stood in.
      // They sit close together in a few places: a lower corner, the lid's far end, one strap.
      float corner=max(.34-length(b-vec3(-.80,.10,.60))*.62,max(.27-length(b-vec3(.86,.22,.60))*.55,top?.30-length(b-vec3(.62,.38,.95))*.62:.0));
      float grow=smoothstep(.02,.16,big.x*.16+corner)*(1.-in_)*step(.006,weed); vec4 shell=barnacles(uv*8.6+side_*3.,.72*grow);
      float sh_=step(.02,shell.x); col=mix(col,vec3(.028,.052,.017)*(1.+fine.x),(1.-in_)*smoothstep(.05,.55,big.x*.7+max(corner,0.)*1.1+fine.x*.4-.08)*.6*step(.006,weed));
      if(sh_>.5){float hi=smoothstep(.02,.34,shell.x),mouth=smoothstep(.55,.9,shell.w-1.),rib=clamp((shell.w-1.)*2.,0.,1.); col=mix(vec3(.050,.056,.036),vec3(.225,.215,.180),hi)*(.72+.32*rib)*(1.+.8*fine.x); col=mix(col,vec3(.010,.009,.008),mouth); sl=shell.yz*.95+fine.yz*.4; gloss=.42; metal=0.; cav=mix(.5,1.,hi)*(1.-.7*mouth);}
      float sand=smoothstep(.13,.0,x.y-.07*fine.x-.10*big.x-.02)*(1.-in_); col=mix(col,vec3(.090,.074,.047)*(1.+.8*fine.x),sand); sl=mix(sl,fine.yz*.9,sand); gloss=mix(gloss,.3,sand); metal*=1.-sand;
      vec3 bump=normalize(n-(du*sl.x+dv*sl.y)*.85);
      ao=clamp(ao,.08,1.)*mix(.25,1.,smoothstep(-.02,.22,x.y))*cav;
      float sun=max(0.,dot(bump,key))*sh*(1.-in_);
      float sky=.5+.5*dot(bump,up),bk=max(0.,dot(bump,back));
      vec3 light=warm*2.35*sun*mix(.62,1.,smoothstep(.0,.95,x.y))+green*(.16+.30*sky+1.75*bk)*ao+vec3(.030,.036,.034)*ao; light*=1.-.9*in_;
      vec3 v=-rd,h=normalize(key+v),h2=normalize(back+v); float pw=exp2(2.+8.5*gloss),fr=pow(1.-max(0.,dot(bump,v)),4.);
      vec3 f0=mix(vec3(.045),col*2.6+.05,metal); vec3 cc=col*(1.-.55*metal)*light;
      float norm=(pw+8.)*.04; vec3 lustre=(f0+fr*.4)*(warm*2.2*sun*pow(max(0.,dot(bump,h)),pw)+green*1.6*ao*pow(max(0.,dot(bump,h2)),pw*.6))*norm*cav*(1.-in_); cc+=lustre/(1.+1.1*max(lustre.r,lustre.g));
      vec3 rf=reflect(rd,bump); float shine=smoothstep(-.2,.9,dot(rf,back))*.9+.25*smoothstep(.1,.8,rf.y); cc+=(f0+fr*.55)*green*shine*ao*gloss*(1.-in_)*1.1;
      // The light inside: on its own walls, and on every edge that looks into the gap.
      vec3 to=vec3(0.,.42,.05)-x; float dd=dot(to,to); vec3 tl=to/sqrt(dd);
      cc+=(col*2.6+.030)*ember*lamp*in_*(2.6/(.22+dd))*(.35+.65*max(0.,dot(bump,tl)));
      float lip=smoothstep(.10,.0,abs(x.y-.86-(top?.5*open:0.)))*smoothstep(-.03,.05,max(abs(x.x)-.97,abs(x.z)-.57)+.06); cc+=(col*5.+.03)*ember*lamp*lip*min(1.,.25+open*6.)*(1.-in_)*1.3;
      // The gap itself, a line of ember.
      float slit=(x.y-.866-.5*max(uLid-.026,0.)*step(.5,1.-lift0))/(.011+.006*fine.x); cc+=ember*vec3(1.,2.6,2.2)*lamp*exp(-slit*slit)*(1.-lift0)*1.5*smoothstep(-.02,.0,max(abs(x.x)-.97,abs(x.z)-.57)+.03)*(.6+.6*big.x+.5);
      if(lock<.02||iron<.02&&abs(x.x)<.11) cc+=(col*3.+.02)*ember*lamp*min(1.,open*4.)*smoothstep(.45,.9,x.y)*max(0.,dot(bump,normalize(vec3(0.,.86,.6)-x)))*2.;
      over(o,cc,1.);
  }
  // Light in the damp air at the gap, and further out on everything.
  float lift=smoothstep(.03,.45,open),gl=(haze*2.1*(1.-lift)+fume*.62*lift)*lamp; {float k=1.-exp(-gl*mix(3.2,1.7,lift)); glow(o,ember*vec3(1.,.75+2.6*k*k,1.+2.2*k)*k*mix(.95,1.45,lift));}
  vec2 gq=q-vec2(-.18,-.98-.20*open); float halo=lamp*(.10+.61*lift)*exp(-length(gq*vec2(.62,.95))*1.75);
  glow(o,ember*halo*.36*mix(.35,1.,smoothstep(0.,60.,s.text))*mix(1.,.45,lift*smoothstep(-.85,-.55,q.y)));
  // Beams through the damp, out of the open lid towards the title.
  if(lift>.01){
    vec2 bq=q-vec2(-.05,-.62); float bl=length(bq),an=atan(bq.y,bq.x),be=relief(vec2(an*90.+uTime*3.,bl*6.+uTime*2.),150.).x*.8+relief(vec2(an*40.-uTime*2.,3.),150.).x;
    float cone=smoothstep(.25,-.35,sin(an)+.15)*smoothstep(.55,1.1,bl);
    glow(o,ember*vec3(1.,1.5,1.6)*cone*lift*lamp*smoothstep(-.10,.75,be+.12)*exp(-bl*.55)*.42*mix(.35,1.,smoothstep(-2.,24.,s.ink))*smoothstep(-10.,40.,s.people));
  }
  // The title: its own metal, the ember on the sides that look at the chest.
  vec2 lu=(p-uInk.xy)/uInk.zw,ins=step(vec2(0.),lu)*step(lu,vec2(1.)); vec4 logo=texture(uLogo,lu,-.8)*ins.x*ins.y;
  float dk=smoothstep(9.,-1.,s.ink)*.5; over(o,vec3(.001,.004,.003),dk*(1.-logo.a));
  if(logo.a>.002){vec3 m=logo.rgb/logo.a; vec2 gi=vec2(inkAt(p+vec2(1.5,0.))-inkAt(p-vec2(1.5,0.)),inkAt(p+vec2(0.,1.5))-inkAt(p-vec2(0.,1.5)))/3.; vec2 tc=uChest.xy-vec2(0.,uChest.z)-p; float dc=length(tc);
    m*=1.+crest*.06; m+=ember*lamp*min(1.4,open*2.6)*(.05+1.5*max(0.,dot(gi,tc/dc))*smoothstep(-5.,-.5,s.ink))*exp(-dc/(uChest.z*3.4)); over(o,m,logo.a);}
  // Mist that rolls out of it.
  if(uMist.x>.003){
    float dm=length((s.p-uChest.xy+vec2(0.,uChest.z*.55))*vec2(1.,1.35)),low=smoothstep(uSize.y*.22,uSize.y*.74,s.p.y+90.*fog.x);
    float body=smoothstep(-.05,.75,.42+fog.x*.95+fog2.x*.55-smoothstep(uMist.y*.45,uMist.y,dm+90.*fog.x)*1.3)*mix(.10,1.,low);
    vec3 mc=(vec3(.018,.125,.082)+ember*vec3(.30,.42,.5)*lamp*lift*exp(-dm/(uChest.z*1.5)))*(1.+.7*fog2.x);
    // It pours over the rim and creeps along the ground; the chest itself stays to be seen.
    float free=smoothstep(.75,1.35,max(abs(q.x)*.9,abs(q.y+.75)));
    over(o,mc,body*uMist.x*.80*mix(.16,1.,free)*mix(.22,1.,smoothstep(-4.,70.,s.text))*mix(.55,1.,smoothstep(-2.,24.,s.ink))*smoothstep(-70.,50.,s.people));
  }
  // A blow is seen in the picture too, as a breath of light.
  over(o,vec3(.45,.75,.6),clamp(abs(crest),0.,6.)*.010*(1.-cw)*wide);
  return o;
}`;
