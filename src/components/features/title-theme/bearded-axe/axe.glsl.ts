/**
 * A bearded axe of our own in an old oak beam, both traced as bodies. x runs along the beam (its near end is +x), y up
 * (0 = the beam's top), z towards us. One unit = uView0.z css px. The beam is two halves that meet in a crooked line.
 */
export const AXE_MATERIAL = `
#define DIST 9.
float gBeam,gHead,gShaft;
vec4 T(vec2 u,float perUnit){vec4 t=textureLod(uRelief,u*perUnit,max(0.,log2(perUnit*512./(uPlace.z*uView.z))));return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
float smax(float a,float b,float k){float h=max(k-abs(a-b),0.);return max(a,b)+h*h*.25/k;}
/** Where the beam gives way: the line, and how wide it stands open there. */
float seam(float x){return .10+.05*sin(x*1.7+.6)+.022*sin(x*5.3+1.)+.008*sin(x*17.);}
float gape(float x){return uSplit.x*smoothstep(uSplit.y,uSplit.y-1.4,abs(x-uSplit.z))*(1.+.12*sin(x*3.1));}
/** The axe's own space: x along the handle to its grip, -y to the edge. */
vec3 inAxe(vec3 p){vec3 q=p-uAxe.xyz;q=vec3(uTurn.z*q.x-uTurn.w*q.z,q.y,uTurn.w*q.x+uTurn.z*q.z);return vec3(uTurn.x*q.x+uTurn.y*q.y,uTurn.x*q.y-uTurn.y*q.x,q.z);}
float bow(float x){return .055*sin(x*1.35-.3)-.02*x*step(0.,x);}
float map(vec3 p){
  // Hewn by hand: no face is quite straight.
  float zc=seam(p.x),w=gape(p.x),y=p.y+.018*sin(p.x*1.9+p.z)+.010*sin(p.x*4.7-p.z*3.),z=p.z+.02*sin(p.x*1.3+p.y*2.);
  float slabs=min(max(zc+w-p.z,z-uBeam.y-w),max(p.z-zc+w,-uBeam.y-w-z));
  gBeam=smax(slabs,max(abs(y+uBeam.x*.5)-uBeam.x*.5,p.x-uBeam.z+.05*p.z+.02*sin(p.z*7.)),.07);
  vec3 q=inAxe(p);
  float hx=clamp(q.x,-.23,2.10),rad=.066+.018*smoothstep(.6,.0,hx)+.028*smoothstep(1.84,2.10,hx)+.010*smoothstep(1.05,1.09,hx)*smoothstep(1.82,1.78,hx);
  gShaft=(length(vec3(q.x-hx,q.y-bow(hx),q.z*1.28))-rad)*.86;
  vec2 a=q.xy;
  float prof=max(max(.315-length(a-vec2(.475,-.165)),.80-length(a-vec2(-.975,-.27))),max(length(a-vec2(.03,.36))-1.21,max(a.x-.44,a.y)));
  float k=clamp((a.y+.85)/.85,0.,1.),th=.008+.030*smoothstep(.0,.13,k)+.050*k*k;
  float blade=max(prof,abs(q.z)-th)*.85; vec3 b=abs(vec3(a.x,a.y-.015,q.z))-vec3(.125,.125,.078);
  float eye=length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.036,h=max(.07-abs(blade-eye),0.);
  gHead=min(blade,eye)-h*h*3.57;
  return min(gBeam,min(gHead,gShaft));
}
void over(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);float A=a+o.a*(1.-a);o=vec4((c*a+o.rgb*o.a*(1.-a))/max(A,1e-4),A);}
/** Light on top of what is there. */
void glow(inout vec4 o,vec3 c){float A=o.a+clamp(max(c.r,max(c.g,c.b)),0.,1.)*(1.-o.a);o=vec4((o.rgb*o.a+c)/max(A,1e-4),A);}
/** The still's own cloud, taken from its far side, goes on behind the title. */
vec3 sky(vec2 p){
  vec4 n=relief(p*vec2(.55,1.)+vec2(uTime*3.,0.),620.),n2=relief(p*vec2(.4,1.)-vec2(uTime*5.,0.),240.);
  float a=(uStillAt.x+.03*uStillAt.z-p.x)/(.085*uStillAt.z),b=abs(fract(a*.16+.05*n.x)*2.-1.),v=clamp((p.y-uStillAt.y)/uStillAt.w,0.,1.);
  vec3 c=still(uStillAt.xy+uStillAt.zw*vec2(.895+.09*b,.05+.62*v+.05*n.x),4.5);
  return c*(1.+.55*n.x+.28*n2.x);
}

vec4 material(Surface s){
  vec3 warm=vec3(1.,.83,.60),cool=vec3(.50,.58,.68),gold=vec3(1.,.50,.16);
  vec2 p=s.p; float crest=0.;
  for(int i=ZERO;i<2;i++){vec4 w=uWave[i];vec2 v=s.p-w.xy;float r=length(v)+.01,k=(r-w.z)/(44.+.12*w.z),g=exp(-k*k)*w.w;p-=v/r*g;crest+=g*-k;}
  vec4 o=vec4(0.); float wide=step(1.,uStillAt.x),reach=(p.x-uStillAt.x)/uStillAt.z;
  vec4 fog=relief(p*vec2(.6,1.)+vec2(uTime*7.,0.),480.),fog2=relief(p*vec2(.7,1.)-vec2(uTime*13.,uTime*4.),200.);
  vec2 q=(s.p-uPlace.xy)/uPlace.z;
  // Sky and far shore behind the title, then the still itself, drawn by us as far as his throne.
  float cw=wide*(1.-smoothstep(.20,.36,reach+.04*fog.x));
  if(cw>.001){
    vec3 c=sky(p); float ry=uPlace.y-p.y;
    for(int i=ZERO;i<2;i++){float fi=float(i),rl=(.60-.24*fi)*uPlace.z*(1.+.95*relief(vec2(p.x+fi*311.,40.+fi*90.),760.-220.*fi).x+.22*relief(vec2(p.x+fi*97.,9.),150.).x); c=mix(c,c*(.60-.16*fi)+vec3(.002,.003,.005),smoothstep(2.5,-2.5,ry-rl)*smoothstep(.06,-.08,reach)*(.55+.3*fi));}
    c+=vec3(.045,.052,.060)*exp(-pow((ry-uPlace.z*.16)/(uPlace.z*.26),2.))*(.6+.9*fog.x);
    c=mix(c,still(p,.7),smoothstep(-.012,.034,reach+.012*fog2.x));
    // A storm stands over the title; it clears towards him and along the water.
    c*=mix(.13,1.,clamp(smoothstep(-.30,.16,reach+.12*fog.x)*(.55+.45*smoothstep(-.3,.4,fog2.x))+.30*exp(-pow((ry-uPlace.z*.30)/(uPlace.z*.30),2.))*smoothstep(-.55,-.1,reach),0.,1.));
    c*=mix(.55,1.,smoothstep(-4.,130.,s.ink)); over(o,c*(1.+crest*.04),cw);
  }
  // The eye: a little above it, a little to the right.
  vec3 f=normalize(vec3(uEye.x,uEye.y,-1.)),r=normalize(cross(f,vec3(0.,1.,0.))),up=cross(r,f),rd=normalize(f*DIST+r*q.x-up*q.y),ro=-f*DIST;
  vec3 key=normalize(r*.60+up*.74-f*.42),back=normalize(-r*.80+up*.42+f*.34);
  // Where the beam begins on this ray, and the axe.
  vec3 iv=1./rd,ta=(vec3(-40.,-uBeam.x-.05,-uBeam.y-.36)-ro)*iv,tb=(vec3(uBeam.z+.06,.05,uBeam.y+.36)-ro)*iv,t0=min(ta,tb),t1=max(ta,tb);
  float tn=max(t0.x,max(t0.y,t0.z)),tf=min(t1.x,min(t1.y,t1.z)); if(tn>tf){tn=99.;tf=-99.;}
  vec3 mid=ro-(uAxe.xyz+vec3(uTurn.x*uTurn.z,uTurn.y,-uTurn.x*uTurn.w)*.82+vec3(uTurn.y,-uTurn.x,0.)*.12); float bb=dot(mid,rd),dc=bb*bb-dot(mid,mid)+2.2;
  if(dc>0.){dc=sqrt(dc);tn=min(tn,-bb-dc);tf=max(tf,-bb+dc);}
  // One loop, so that map() stands in the program once. j < 0: along the ray; then four steps for the way the place
  // looks, three for how open it lies, the rest towards the light.
  bool hit=false,work=tf>tn; float close=9.; vec3 x=vec3(0.),n=vec3(0.,1.,0.),nn=vec3(0.); vec3 part=vec3(9.); float ao=1.,r1=1.,t=tn,haze=0.; int j=-1;
  for(int i=ZERO;i<104&&work;i++){
    float hh=.04+.10*float(j-4); vec3 k=j<4?.5773*(2.*vec3(float(((j+3)>>1)&1),float((j>>1)&1),float(j&1))-1.)*.005:j<7?n*hh:n*.018+key*t;
    vec3 y=j<0?ro+rd*t:x+k; float d=map(y);
    if(j<0){
      hit=d<.0022||i>70&&d<.015;
      if(hit){x=y;j=0;} else if(t>tf||i>70) work=false;
      else {close=min(close,d/(DIST+t)*DIST);float go=min(d*.88,.5);haze+=min(go,.2)*exp(-6.*max(0.,abs(y.z-seam(y.x))-gape(y.x))-1.9*max(0.,y.y)-2.*max(0.,y.x-uBeam.z))*step(.004,gape(y.x));t+=go;}
    } else {
      if(j<4){nn+=k*d;part=vec3(gBeam,gHead,gShaft);if(j==3){n=normalize(nn);t=.03;}}
      else if(j<7){ao-=(hh-d)*(1.2-.3*float(j-4)); if(j==6) work=dot(n,key)>0.;}
      else {r1=min(r1,10.*d/t);t+=clamp(d,.03,.24);work=r1>.01&&t<3.4&&j<30;}
      j++;
    }
  }
  // A soft outline for what the ray just missed.
  if(!hit) over(o,vec3(.020,.019,.018),smoothstep(1.3/(uPlace.z*uView.z)*2.,0.,close)*.8);
  if(hit){
    float sh=smoothstep(0.,1.,max(r1,0.)),lamp=uSplit.w,metal=0.,gloss=.3,cav=1.; ao=clamp(ao,.10,1.); vec3 col,g=vec3(0.),v=-rd;
    if(part.x<min(part.y,part.z)){
      // Oak, two hundred years in the weather: silver on top, brown to black below it.
      bool end=n.x>.7,top=n.y>.6; float zc=seam(x.x),w=gape(x.x),side_=x.z>zc?0.:3.7; bool inner=!end&&!top&&abs(x.z-zc)<w+.03&&w>.004;
      vec2 uv=top?vec2(x.x,x.z):vec2(x.x,x.y+5.); vec3 du=vec3(1.,0.,0.),dv=top?vec3(0.,0.,1.):vec3(0.,1.,0.); float old,line,split;
      vec4 fine,hew;
      if(end){
        vec2 e=vec2(x.z-.10,x.y+uBeam.x*.42); float er=length(e),an=atan(e.y,e.x); vec4 wob=T(vec2(an*.5,er*.3),.7); hew=T(x.zy,.8);fine=T(x.zy+3.,4.2);
        float ring=fract(er*10.+wob.x*.9+.35*hew.x); line=ring*ring*(1.-smoothstep(.9,1.,ring));
        float ra=an*1.25+.10*wob.x+.05*fine.x+.2; split=smoothstep(.022,.004,abs(fract(ra)-.5)/1.25*er+.012*er)*smoothstep(.08,.3,er)*step(.25,hash(vec2(floor(ra),2.)));
        old=clamp(.62+.40*fine.x+.30*hew.x-.50*line,0.,1.); g=vec3(0.,fine.z,fine.y)*.35+vec3(0.,hew.z,hew.y)*.4;
        col=mix(vec3(.030,.018,.010),vec3(.205,.140,.082),old)*(1.-.5*smoothstep(.45,.85,max(abs(x.z)/uBeam.y,abs(x.y+uBeam.x*.5)/uBeam.x*2.)));
      } else {
        vec2 lane=vec2(uv.x*.10+side_,uv.y); vec4 g1=T(lane,.95),g2=T(vec2(uv.x*.13+5.,uv.y),3.1); fine=T(uv+2.,3.6); hew=T(uv*vec2(.55,1.),.62);
        float knot=smoothstep(.26,.03,length(vec2((fract(uv.x*.31+.2)-.5)*2.1,uv.y-(top?-.38:4.38)-.1*sin(floor(uv.x*.31+.2)*5.)))); 
        float ring=fract(g1.x*5.+uv.y*4.2+knot*2.6); line=ring*ring*(1.-smoothstep(.88,1.,ring));
        split=smoothstep(.045,.0,abs(g1.x-.10+.05*g2.x))*smoothstep(-.05,.25,hew.x+.12)+smoothstep(.03,.0,abs(g2.x-.42))*.6*smoothstep(.1,.4,g1.x+.2);
        old=clamp(.46+.45*g2.x+.35*fine.x-.40*line+.35*hew.x-.4*knot,0.,1.); g=du*(hew.y*.30+fine.y*.16)+dv*(hew.z*.34+g2.z*.62+(line-.4)*.30+g1.z*.35);
        col=top?mix(vec3(.034,.028,.022),vec3(.285,.260,.220),old):mix(vec3(.018,.0115,.007),vec3(.112,.070,.038),old);
        if(inner){col=mix(vec3(.12,.065,.026),vec3(.42,.25,.11),clamp(.5+g2.x+.5*fine.x,0.,1.));split=0.;g*=1.6;}
        if(!top) col*=mix(.50,1.,smoothstep(-1.4,-.1,x.y));
      }
      cav*=1.-.88*clamp(split,0.,1.);
      // The line it will give way along, and every cut of the axe: a black slit with torn pale lips.
      if(top){
        float run=smoothstep(uCrack.y+.3,uCrack.y-.7,abs(x.x-uCrack.x)),hair=abs(x.z-zc)-w-.020*run*(1.+fine.x); cav*=mix(1.,smoothstep(-.006,.014,hair),run); col=mix(col,vec3(.42,.27,.135)*(1.+fine.x),smoothstep(.035,.0,hair)*run*.55);
        for(int i=ZERO;i<4;i++){
          vec4 c=uGash[i]; if(c.w<.01) continue; vec2 d=x.xz-c.xy; d=vec2(uTurn.z*d.x-uTurn.w*d.y,uTurn.w*d.x+uTurn.z*d.y); float along=abs(d.x)/c.z,tear=T(vec2(d.x*.35+c.x,d.y*2.),2.).x;
          float half_=.046*sqrt(max(0.,1.-along*along)),ed=abs(d.y+.012*tear)-half_,lip=smoothstep(.0,.035,.075+.17*tear*smoothstep(1.7,.6,along)-ed)*smoothstep(1.75,1.05,along);
          vec3 raw=mix(vec3(.30,.165,.070),vec3(.60,.385,.190),clamp(.5+.9*tear+.6*fine.x,0.,1.)); col=mix(col,raw,lip*min(1.,c.w)); g+=vec3(0.,0.,sign(d.y))*lip*.55*min(1.,c.w); cav*=1.-.95*smoothstep(.006,-.012,ed)*step(along,1.)*min(1.,c.w*2.);
        }
      }
      // A furrow the hand tore: the same pale wood under the grey.
      float furrow=smoothstep(-.5,-6.,s.press); vec3 raw=mix(vec3(.20,.11,.045),vec3(.56,.36,.18),clamp(.45+.8*fine.x+.5*hew.x,0.,1.)); col=mix(col,raw,furrow*.9); g+=(du*s.slope.x+dv*s.slope.y)*.8;
      gloss=.22+.18*(1.-old);
    } else {
      vec3 a=inAxe(x); vec3 ex=vec3(uTurn.x*uTurn.z,uTurn.y,-uTurn.x*uTurn.w),ey=vec3(-uTurn.y*uTurn.z,uTurn.x,uTurn.y*uTurn.w);
      if(part.y<part.z){
        // Forged iron, black from the fire, hammer marks, its edge ground bright.
        vec4 ham=T(a.xy+7.,2.1),fine=T(a.xy*vec2(1.,1.)+3.,5.),scr=T(vec2(a.x*.25,a.y*2.6)+11.,2.6); float cut=1.21-length(a.xy-vec2(.03,.36)),bevel=smoothstep(.150,.128,cut+.012*ham.x);
        float worn=smoothstep(-.35,.9,.55*ham.x+.35*fine.x+.45*smoothstep(.55,.12,cut)+.15); metal=1.;
        col=mix(vec3(.030,.029,.028),vec3(.170,.167,.162),worn); col=mix(col,vec3(.100,.046,.020),.7*smoothstep(.05,.55,-ham.x+.6*scr.x-.02)*(1.-bevel));
        g=(ex*ham.y+ey*ham.z)*.95+(ex*fine.y+ey*fine.z)*.34; gloss=mix(.36,.60,worn);
        vec3 bright=vec3(.44,.46,.49)*(1.+.35*scr.x+.25*fine.x); col=mix(col,bright,bevel); g=mix(g,ey*scr.z*.16+ex*fine.y*.05+ey*.20,bevel); gloss=mix(gloss,.74,bevel);
        cav*=1.-.45*smoothstep(.012,.0,abs(cut-.139)); 
      } else {
        // Ash, dark with hands, and a strap of leather wound round the grip.
        float wrap=smoothstep(1.05,1.09,a.x)*smoothstep(1.82,1.78,a.x),turn=atan(a.z*1.28,a.y-bow(a.x));
        vec4 g1=T(vec2(a.x*.16,turn*.14),2.2),g2=T(vec2(a.x*.3,turn*.2)+4.,5.); 
        float dirt=smoothstep(-.1,.6,g1.x*.7+g2.x*.6+.18); col=mix(vec3(.30,.195,.100),vec3(.070,.040,.019),dirt)*mix(.45,1.,smoothstep(.12,.6,a.x))*mix(1.,.62,smoothstep(1.75,1.95,a.x)); g=ey*(g1.z*.5+g2.z*.6)+ex*g2.y*.12; cav*=1.-.7*smoothstep(.05,.0,abs(g2.x-.2))*smoothstep(.0,.3,g1.x+.15); gloss=.36;
        float wi=fract(a.x*8.6+turn*.159),gr=min(wi,1.-wi); vec4 hide=T(vec2(a.x,turn*.12),4.4);
        vec3 lc=mix(vec3(.030,.015,.008),vec3(.125,.062,.030),clamp(.5+.8*hide.x,0.,1.)); col=mix(col,lc,wrap); g=mix(g,ex*(wi-.5)*-1.3*smoothstep(.25,.0,gr)+(ex*hide.y+ey*hide.z)*.35,wrap); cav*=1.-.8*wrap*smoothstep(.09,.0,gr); gloss=mix(gloss,.4,wrap);
      }
      ao*=mix(.45,1.,smoothstep(-.02,.20,x.y+.02));
    }
    vec3 b=normalize(n-(g-n*dot(g,n))*.9); float sun=max(0.,dot(b,key))*sh,ba=max(0.,dot(b,back)),se=.5+.5*b.y;
    vec3 light=warm*2.15*sun+cool*(.10+.42*se*se)*ao+cool*1.0*ba*ao;
    vec3 h1=normalize(key+v),h2=normalize(back+v); float pw=exp2(2.+8.*gloss),fr=pow(1.-max(0.,dot(b,v)),4.);
    vec3 f0=mix(vec3(.040),col*1.9+.03,metal),cc=col*(1.-.75*metal)*light;
    vec3 lustre=(f0+fr*.35)*(warm*2.0*sun*pow(max(0.,dot(b,h1)),pw)+cool*1.5*ao*pow(max(0.,dot(b,h2)),pw*.6))*(pw+8.)*.04; cc+=lustre/(1.+.7*lustre.r);
    // What the steel mirrors: the grey sky with its bright band, the dark ground, the gold of the throne.
    vec3 rf=reflect(rd,b); vec3 env=cool*(.10+.75*smoothstep(-.15,.65,rf.y))+warm*.55*smoothstep(.55,.95,dot(rf,key))+gold*.10*smoothstep(.2,-.3,rf.y)*smoothstep(-.2,.6,dot(rf,r)); cc+=(f0+fr*.4)*env*ao*mix(.35,1.25,metal)*(.35+gloss);
    cc*=cav;
    // The light in the beam: on its torn insides, and up on everything over it.
    if(lamp>.002){float zd=abs(x.z-seam(x.x))-gape(x.x),deep=smoothstep(.05,-.9,x.y); vec3 to=normalize(vec3(0.,-.35,seam(x.x))-vec3(0.,x.yz)); cc+=(col*2.6+.02)*gold*lamp*mix(.18,1.,smoothstep(-6.,70.,s.text))*(exp(-max(zd,0.)*7.)*(.9+1.3*deep)*step(x.y,.05)*step(.004,gape(x.x))+1.5*max(0.,dot(b,to))*exp(-1.1*length(vec2(x.y,x.z-.1)))*step(0.,x.y));}
    float text=part.x<min(part.y,part.z)?mix(.34,1.,smoothstep(-8.,85.,s.text)):1.;
    over(o,cc*text*mix(.55,1.,smoothstep(-5.5,-.8,x.x)),1.);
  }
  // Light in the damp air over the split.
  float gl=haze*uSplit.w; if(gl>.002){float k=1.-exp(-gl*.62); glow(o,gold*vec3(1.,.72+.62*k,.6+1.5*k*k)*k*.92*mix(.10,1.,smoothstep(-6.,70.,s.text)));}
  if(uSplit.w>.01){
    // Rays that stand in it, up past the title.
    float ry=(uPlace.y-s.p.y)/uPlace.z,ra=(s.p.x-uPlace.x)/uPlace.z; float be=relief(vec2(ra*95./(1.+.10*ry)+uTime*4.,uTime*3.),170.).x+.6*relief(vec2(ra*150./(1.+.16*ry)-uTime*6.,60.),120.).x;
    glow(o,gold*vec3(1.,1.02,1.1)*uSplit.w*smoothstep(-.25,.95,be+.5*fog.x+.05)*exp(-max(ry,0.)*.95)*smoothstep(-.12,.25,ry)*.46*smoothstep(uSplit.y+.2,uSplit.y-2.,abs(ra-uSplit.z))*smoothstep(uBeam.z+.5,uBeam.z-.6,ra)*mix(.35,1.,smoothstep(-2.,24.,s.ink))*smoothstep(-20.,40.,s.people));
  }
  // The hand's way through the air: cloud torn open.
  float wake=uFieldAt.y>.5&&!hit?smoothstep(1.,9.,-fieldAt(s.p+vec2(fog2.x*40.,fog.x*30.)).x):0.; if(wake>.003) glow(o,vec3(.150,.168,.185)*wake*smoothstep(-.35,.55,fog2.x+.6*fog.x)*mix(.22,1.,smoothstep(-2.,26.,s.ink))*mix(.4,1.,smoothstep(0.,50.,s.text))*cw);
  // The title: its own steel; the foot of its first letter stands in the wood.
  vec2 lu=(p-uInk.xy)/uInk.zw,ins=step(vec2(0.),lu)*step(lu,vec2(1.)); vec4 logo=texture(uLogo,lu,-.8)*ins.x*ins.y;
  over(o,vec3(.002,.002,.003),smoothstep(10.,-1.,s.ink)*.5*(1.-logo.a));
  if(logo.a>.002){vec3 m=logo.rgb/logo.a*1.10; vec2 gi=vec2(inkAt(p+vec2(1.5,0.))-inkAt(p-vec2(1.5,0.)),inkAt(p+vec2(0.,1.5))-inkAt(p-vec2(0.,1.5)))/3.;
    float edge=smoothstep(-5.,-.5,s.ink); m+=warm*.30*edge*max(0.,dot(gi,vec2(.66,-.75)))+gold*uSplit.w*(.12+1.3*edge*max(0.,gi.y))*exp(-max(0.,uPlace.y-p.y)/(uPlace.z*1.7)); m*=1.+crest*.07; over(o,m,logo.a);}
  over(o,vec3(.62,.64,.66),clamp(abs(crest),0.,6.)*.010*(1.-cw)*wide);
  return o;
}`;
