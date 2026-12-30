/** How many hands can press through the wallpaper at once. */
export const HANDS = 8;
/** And how many torn strips fall. */
export const SHEETS = 4;

/**
 * The photo's room goes on to the left: a wall with old damask paper (a pattern of our own in the photo's colours), stained,
 * coming off, over dark panelling. The letters stand off the wall; one bare bulb throws their shadows wherever it swings.
 */
export const WALL_MATERIAL = `
const vec3 BULB=vec3(1.,.735,.42);

/** 1 where the bulb reaches this place of the wall past the letters, which stand uHigh off it. */
float reached(vec2 p,vec3 l){
  vec2 d=l.xy-p; float far=length(d)+.01,stop=far*min(.92,uHigh/l.z),t=1.5,see=1.; d/=far;
  for(int i=ZERO;i<20;i++){
    if(t>=stop||see<=0.) break;
    float k=inkAt(p+d*t); see=min(see,.5+k/(.036*t+.9)); t+=max(1.6,abs(k)*.85);
  }
  return smoothstep(0.,1.,see);
}
float rod(vec2 p,vec2 a,vec2 b,float r){vec2 e=b-a,q=p-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float leaf(vec2 p,vec2 a,vec2 b,float w){vec2 e=b-a;float l=length(e);e/=l;p-=a;vec2 q=vec2(dot(p,e)/l,dot(p,vec2(-e.y,e.x)));return max(abs(q.y)-w*pow(max(0.,sin(3.1416*clamp(q.x,0.,1.))),.7)*(1.25-.6*q.x),max(-q.x,q.x-1.)*l);}
/** The paper's pattern: below 0 on the velvet. q in css px of the first size. */
float damask(vec2 q){
  q/=vec2(104.,104.); float col=floor(q.x); vec2 c=vec2(abs(fract(q.x)-.5),fract((q.y+.72*col)/1.44)*1.44-.72);
  float up=-c.y;
  float r=length(vec2(c.x/.215,c.y/.29)),a=atan(c.y,c.x);
  float d=(abs(r-1.)-.17-.07*cos(a*14.))*.2;                      // the oval's scalloped frame
  d=min(d,(r-.42-.13*cos(a*6.+1.57)-.05*cos(a*12.))*.22);          // the flower in it
  d=min(d,leaf(vec2(c.x,up),vec2(0.,.33),vec2(0.,.62),.060));
  d=min(d,leaf(vec2(c.x,up),vec2(.03,.34),vec2(.17,.55),.045));
  d=min(d,leaf(vec2(c.x,up),vec2(.07,.31),vec2(.29,.41),.040));
  d=min(d,abs(length(vec2(c.x-.33,up-.36))-.045)-.013);
  d=min(d,leaf(vec2(c.x,up),vec2(0.,-.33),vec2(0.,-.66),.036));
  d=min(d,leaf(vec2(c.x,up),vec2(.02,-.36),vec2(.20,-.50),.044));
  d=min(d,leaf(vec2(c.x,up),vec2(.05,-.33),vec2(.33,-.36),.034));
  d=min(d,abs(length(vec2(c.x-.36,up+.31))-.042)-.012);
  float s=smoothstep(0.,1.,c.x*2.),line=.72-.36*s;                 // the ogee that ties one to the next
  d=min(d,(abs(abs(c.y)-line)-.011-.016*smoothstep(.25,.0,abs(s-.5)))*.75);
  return d*104.;
}
/** A hand behind the paper: q in hands, fingers up. */
float hand(vec2 q){
  float d=melt(rod(q,vec2(-.075,.10),vec2(-.07,-.06),.105),rod(q,vec2(.075,.11),vec2(.07,-.05),.10),.1);
  d=melt(d,rod(q,vec2(-.125,-.12),vec2(-.195,-.37),.043),.05);
  d=melt(d,rod(q,vec2(-.045,-.15),vec2(-.060,-.47),.046),.05);
  d=melt(d,rod(q,vec2(.040,-.14),vec2(.085,-.43),.045),.05);
  d=melt(d,rod(q,vec2(.115,-.09),vec2(.205,-.31),.039),.05);
  d=melt(d,rod(q,vec2(-.12,.07),vec2(-.325,-.10),.042),.07);
  return melt(d,rod(q,vec2(0.,.12),vec2(.02,.48),.085),.08);
}
float ragged(float x){return noise(vec2(x,3.7))*2.-1.;}
float pressed(vec2 q){
  float d=hand(q);
  // Paper does not follow every curve: it hangs in tents from the finger tips.
  float tight=1.-smoothstep(-.045,.05,d),wide=1.-smoothstep(-.05,.17,d);
  return (tight*.8+wide*.55)*mix(1.15,.45,smoothstep(-.40,.30,q.y))*smoothstep(.56,.2,q.y);
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK; vec3 l=uLamp.xyz; float power=uLamp.w;
  vec4 lumps=relief(p,470.*k),fine=relief(p+31.,96.),rag=relief(p*vec2(1.,.8)+7.,150.*k),old=relief(p*vec2(1.2,.45)+200.,620.*k),chalk=relief(p+77.,230.*k);
  vec4 grain=relief(p*vec2(3.6,.22),210.);
  vec4 word=logoAt(p);
  vec2 to=l.xy-p; float far=length(to);
  float open=uWall.w;                                              // 1 with a wall, 0 where the people stand at the title
  float reach=power/pow(1.+far*far/(k*k*27000.),1.08);
  float free=smoothstep(8.*k,50.*k,s.ink);

  // Hands behind the paper.
  vec2 tent=vec2(0); float risen=0.;
  for(int i=ZERO;i<${HANDS};i++){
    vec4 h=uHands[i]; if(h.w<=0.) continue;
    float size=(i%3==0?118.:102.)*k; vec2 q=(p-h.xy)/size; if(dot(q,q)>.62) continue;
    float c=cos(h.z),n=sin(h.z); mat2 m=mat2(c,-n,n,c); q=m*q; if(i%2==1) q.x=-q.x;
    float a=pressed(q),e=.012;
    vec2 g=vec2(pressed(q+vec2(e,0))-a,pressed(q+vec2(0,e))-a)/e;
    if(i%2==1) g.x=-g.x;
    tent+=(g*m)*h.w*.15; risen=max(risen,a*h.w);
  }

  // The paper: pattern, its raised edge, wear, sun, water.
  float d=damask(p/k+vec2(14.,30.))*k+fine.x*.5,velvet=clamp(.5-d*uView.z*.8,0.,1.);
  velvet*=mix(1.,smoothstep(-.75,.1,old.x+.5*rag.x),.75);
  float water=old.x*.8+.30*lumps.x+smoothstep(300.*k,0.,p.y)*.42-.20,mark=smoothstep(.0,.035,water)*(1.-.62*smoothstep(.03,.17,water))+.5*smoothstep(.30,.33,water)*(1.-.5*smoothstep(.33,.46,water));
  vec3 c=mix(vec3(.196,.094,.056),vec3(.074,.024,.018),velvet);
  c=mix(c,c.ggg*vec3(1.35,1.12,.80)*1.6,.32+.22*old.x);
  c*=1.-.60*min(1.,mark)*mix(vec3(.75),vec3(.65,.9,1.),.6);
  c*=1.+.16*fine.x+.20*lumps.x;
  vec2 slope=lumps.yz*5.5*k+fine.yz*.5+rag.yz*1.3*k+tent;
  // Every 312 px one sheet meets the next.
  float roll=(fract(p.x/(312.*k)+.13)-.5)*312.*k,seam=abs(roll);
  c*=1.-.55*smoothstep(1.4,.2,seam); slope.x+=sign(roll)*.35*exp(-seam/2.2);

  c=mix(c,vec3(dot(c,vec3(.4)))*vec3(1.5,1.12,.78)+vec3(.05,.034,.02),clamp(risen*.72,0.,.85));

  // Where it has come off: by itself at the seams, and under the hand.
  float loose=1.02*smoothstep(.42,.66,noise(vec2(floor(p.x/(312.*k)+.13-.5),p.y/(150.*k)+3.4)))*exp(-seam/(38.*k))*free*smoothstep(uWall.x-20.*k,uWall.x-60.*k,p.x);
  float off=max(loose,clamp(-s.press*.1,0.,1.1))+.46*rag.x+.20*fine.x+.14*chalk.x-.56;
  vec2 g=(loose>-s.press*.1?vec2(-sign(roll)*loose/(38.*k),0.):-.1*s.slope*step(-11.,s.press))+.46*rag.yz+.20*fine.yz+.14*chalk.yz; float gLen=length(g)+4e-3;
  float bare=smoothstep(0.,.015,off),core=bare*smoothstep(3.2*k+2.6*k*rag.x,.6,off/gLen),curl=(1.-bare)*smoothstep(10.*k,0.,-off/gLen);
  // Old plaster: cracks, glue, and somebody has counted on it.
  vec3 plaster=vec3(.225,.192,.145)*(1.+.22*chalk.x+.22*fine.x)*(1.-.62*smoothstep(.16,.0,chalk.w))*(1.-.35*smoothstep(.1,.5,old.x));
  vec2 t=p/k/vec2(66.,58.),ti=floor(t),tf=(fract(t)-.5)*vec2(66.,58.); float n=hash(ti+3.),tally=9.;
  tf+=vec2(n-.5,hash(ti+8.)-.5)*10.;
  for(int i=ZERO;i<4;i++) tally=min(tally,rod(tf,vec2(float(i)*8.-12.+2.*n,-13.+3.*hash(ti+float(i))),vec2(float(i)*8.-13.,12.+3.*n),.15));
  tally=min(tally,rod(tf,vec2(-19.,9.),vec2(19.,-8.),.15));
  float cut=smoothstep(1.3,.2,tally+fine.x*.7)*step(.3,n);
  plaster*=1.-.62*cut;
  c=mix(c,plaster,bare); c=mix(c,vec3(.40,.335,.25),core*.85);
  slope=mix(slope,chalk.yz*3.*k+fine.yz*.8+lumps.yz*3.*k,bare)-g/gLen*curl*1.0;
  vec3 dir=normalize(vec3(to,l.z)),nor=normalOf(slope);
  float soft=.34*smoothstep(.02,.25,length(tent)),lambert=max(0.,dot(nor,dir)+soft)/(1.+soft)/mix(dir.z,1.,.30);
  float see=reached(p,l);
  // The lifted edge keeps the light off the plaster beside it.
  see*=1.-.55*bare*smoothstep(7.*k,1.,off/gLen)*smoothstep(-.2,.7,dot(-g/gLen,normalize(to)));

  // Rail and panels under it.
  float down=p.y-uWall.y;
  if(down>0.){
    float rail=down/k; vec3 wood=vec3(.085,.044,.022)*(1.+.55*grain.x+.18*fine.x);
    float ny=rail<5.?-.9:rail<9.?.1:rail<12.?.9:rail<19.?-.15:rail<23.?.7:0.;
    vec2 q=vec2((fract(p.x/(168.*k)+.5)-.5)*168.,rail-118.),b=abs(q)-vec2(66.,78.); float box=max(b.x,b.y),plane=smoothstep(-7.,-6.,box)*smoothstep(1.,0.,box)*step(24.,rail);
    slope=vec2(b.x>b.y?sign(q.x)*.7*plane:0.,(b.x>b.y?0.:sign(q.y)*.7*plane)+ny)+grain.yz*.4;
    c=wood; nor=normalOf(slope); lambert=max(0.,dot(nor,normalize(vec3(to,l.z*1.3))))/mix(dir.z,1.,.4)*(rail<23.?1.:.62); see=mix(see,1.,smoothstep(0.,30.,rail)*.7);
    c*=1.-.7*smoothstep(3.,.0,abs(rail-23.5));
  }
  // The frame of the window at which the photo begins.
  float wide=uWall.z,in_=(p.x-uWall.x)/wide;
  if(in_>0.){
    float f=in_; c=vec3(.135,.098,.060)*(1.+.35*grain.x+.12*fine.x);
    float nx=f<.10?-.8:f<.16?.6:f<.42?-.25:f<.50?.8:f<.58?-.7:f<.86?.12:.9;
    nor=normalOf(vec2(nx,0.)+grain.yz*.3); lambert=max(0.,dot(nor,normalize(vec3(to,l.z))))*1.5; see=1.;
  } else c*=1.-.5*exp(in_*wide/(7.*k));

  vec3 light=BULB*reach*lambert*mix(.03,1.,see)*2.7+vec3(.040,.034,.030)*(1.-.25*(1.-see))*(.6+.8*nor.z)*uLow;
  c*=light;
  c*=1.-.22*smoothstep(7.*k,0.,s.ink);

  // The letters: old painted wood, the edge towards the bulb catches it.
  vec2 n2=vec2(inkAt(p+vec2(1.4,0))-inkAt(p-vec2(1.4,0)),inkAt(p+vec2(0,1.4))-inkAt(p-vec2(0,1.4)))/2.8;
  float rim=smoothstep(uInk.z*.0062,uInk.z*.001,-s.ink),turned=dot(n2,normalize(to));
  vec3 face=vec3(.86,.77,.60)*(vec3(.40,.385,.37)*uLow+BULB*vec3(1.,1.12,1.4)*1.15*pow(reach,.55));
  face*=(1.+.10*fine.x+.10*grain.x)*(1.-.10*smoothstep(.25,.6,chalk.x));
  face*=1.-.5*rim*max(0.,-turned); face+=BULB*vec3(1.,1.1,1.3)*rim*max(0.,turned)*(.10+1.2*reach);

  float calm=smoothstep(-4.,74.*k,s.text);
  c*=mix(.30,1.,calm);
  float mine=open*smoothstep(uWall.x+wide+1.,uWall.x+wide-1.,p.x)*smoothstep(uEnd.y,uEnd.x,p.y)*smoothstep(-2.,26.*k,s.people)*smoothstep(uTop.x,uTop.y,p.y);
  vec4 o=vec4(c*mine,mine);
  // Its light on the photo's room.
  vec3 air=BULB*reach*(1.-mine)*.05*smoothstep(0.,30.,s.people)*smoothstep(uEnd.y,uEnd.x,p.y);

  // Strips that have come off, tumbling down: front with the pattern's red, back pale.
  for(int i=ZERO;i<${SHEETS};i++){
    vec4 h=uSheets[i]; if(h.w<=0.) continue;
    float size=(17.+7.*float(i%3))*k; vec2 q=(p-h.xy)/size; if(dot(q,q)>4.5) continue;
    float c2=cos(h.z),n3=sin(h.z),flip=cos(h.w*4.6+float(i)); q=vec2(q.x*c2+q.y*n3,-q.x*n3+q.y*c2);
    float bow=q.y*q.y*.16*flip; float along=q.y*.37+.5; vec2 e=vec2(abs(q.x-bow+.16*ragged(q.y*2.3+float(i)*7.))-(.62-.34*along+.16*ragged(q.y*5.+float(i)*3.))*max(.14,abs(flip)),abs(q.y)-1.35-.22*ragged(q.x*4.+float(i)));
    float in2=inside(max(e.x,e.y)*size); 
    vec3 pc=flip>0.?mix(vec3(.15,.074,.045),vec3(.060,.022,.016),step(.0,sin(q.x*5.+sin(q.y*4.)*2.))):vec3(.30,.245,.175);
    float turned2=.50+.42*sin(q.y*1.7+flip*2.)-.3*smoothstep(.2,.7,abs(q.x-bow));
    o=mix(o,vec4(pc*(1.+.2*fine.x)*(BULB*reach*2.4*turned2+vec3(.045,.04,.034)*uLow),1.),in2*smoothstep(-1.,8.*k,s.people));
  }

  // Cord, socket, glass, wire.
  vec2 v=p-l.xy; float cs=cos(uTilt),sn=-sin(uTilt); vec2 q=vec2(v.x*cs+v.y*sn,-v.x*sn+v.y*cs)/k; float r=length(q);
  float lamp=0.; vec3 lc=vec3(0);
  float cord=inside((abs(q.x)-1.7)*k)*step(q.y,-47.);
  lc=vec3(.10,.065,.038)*(.35+.65*smoothstep(1.8,-.4,abs(q.x+.4)))*(.55+.45*sin(q.y*1.05+q.x*1.6))*(uLow*.5+2.6*exp(-max(0.,-q.y-47.)/60.)*power); lamp=cord;
  float cap=max(abs(q.x)-(q.y<-39.?mix(3.6,8.2,smoothstep(-50.,-39.,q.y)):8.2),max(-q.y-50.,q.y+25.)),ca=inside(cap*k);
  vec3 brass=mix(vec3(.026,.022,.020),vec3(.50,.30,.10)*(.65+.35*cos((q.y+38.)*2.1)),step(-37.,q.y))*(.10+.9*pow(max(0.,1.-abs(q.x+2.6)/9.),2.))*(uLow*.6+1.7*power*smoothstep(-52.,-24.,q.y));
  lc=mix(lc,brass,ca); lamp=max(lamp,ca);
  float glass=melt(length(q)-16.5,rod(q,vec2(0.,-8.),vec2(0.,-24.),6.4),13.),ga=inside(glass*k);
  float bend=clamp(1.+glass/16.5,0.,1.);
  float zig=abs(q.y+1.5-6.*(abs(fract(q.x/5.6+.25)-.5)*4.-1.)*.9)*.42,wire=smoothstep(1.1,.25,zig)*step(abs(q.x),8.4);
  float stem=min(rod(q,vec2(-3.,-24.),vec2(-8.2,-5.),.35),rod(q,vec2(3.,-24.),vec2(8.2,-5.),.35));
  vec3 heat=mix(vec3(1.,.16,.02),vec3(1.,.80,.46),smoothstep(.05,.8,power));
  vec3 gc=heat*power*(.42*exp(-r*r/95.)+.16+.30*pow(bend,5.));
  gc=mix(gc,vec3(.02,.012,.006),.5*smoothstep(.9,.0,stem)); gc+=heat*wire*(.10+4.*power);
  gc+=vec3(.5,.46,.4)*smoothstep(2.6,.4,length((q-vec2(-7.,-7.))*vec2(1.,.55)))*.35+vec3(.16,.14,.12)*pow(bend,7.)*uLow;
  float gcov=max(clamp(power,0.,1.)*.86,.30+.5*pow(bend,4.));
  o=mix(o,vec4(face,1.),word.a);
  // The glass is clear: what is behind it stays, the lamp stands before the letters.
  o=vec4(o.rgb*(1.-ga*gcov)+gc*ga,max(o.a,ga*gcov)); o=mix(o,vec4(lc,1.),lamp*(1.-ga*.7));
  vec3 bloom=heat*power*(.55*exp(-r*r/420.)+.16*exp(-r/24.)+.030*exp(-r/90.));
  vec3 sum=o.rgb+(bloom+air)*mix(.35,1.,calm);
  float add=max(max(bloom.r,air.r)*1.2,0.); float a=max(o.a,clamp(pow(add,.4545),0.,1.)*(1.-o.a)*step(-1.,s.people));
  sum=mix(sum,1.-exp(-sum*1.3),smoothstep(.5,1.4,sum.r));
  return vec4(sum/max(a,1e-3),a);
}`;
