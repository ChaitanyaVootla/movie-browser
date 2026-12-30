/** Shaders of the notebook: the still's wall runs on under it, a worn grained cover with the title in chalk, paper, ink, an apple. */
import { LONG, THICK, WIDE } from "./seat";

export const UNIFORMS = {
  uO: "vec4", uX: "vec3", uY: "vec3", uN: "vec3", uBook: "vec4", uTitle: "vec4",
  uApple: "vec4", uAx: "vec3", uAy: "vec3", uAz: "vec3", uPen: "float", uLamp: "vec3",
} as const;

/** uO: the corner on the table and the size k. uBook: wide, long, thick, how open. uLamp: light 0..1, where the beat is, how strong. */
const BOOK = `
#define WIDE ${WIDE.toFixed(1)}
#define LONG ${LONG.toFixed(1)}
#define THICK ${THICK.toFixed(1)}
vec3 onPlane(vec2 p,float h){vec3 d=vec3(p,0.)-uEye;return uEye+d*(dot(uO.xyz+uN*h-uEye,uN)/dot(d,uN));}
vec2 bookAt(vec3 w){w-=uO.xyz;return vec2(dot(w,uX),dot(w,uY));}
float board(vec2 q,float r){vec2 h=uBook.xy*.5;vec2 d=abs(q-h)-h+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
/** Clouds from the picture of the relief: 0..1, about one a step. */
float dapple(vec2 p){return clamp((texture(uRelief,p/6.).r-.5)*1.5+.5,0.,1.);}
/** Shadows on the book grow soft with the height of what throws them. */
float softLit(vec3 p,bool soft){
  float s=litAt(p); if(!soft) return s;
  vec2 u=mapAt(p); float o=0.,far=0.;
  for(int i=ZERO;i<6;i++){float a=float(i)*1.0472;vec2 t=textureLod(uShade,u+vec2(cos(a),sin(a))*.007,2.6).rg;float h=t.g/max(t.r,.02)*800.-p.z;o+=t.r*smoothstep(8.,34.,h);far+=max(0.,h);}
  return mix(s,1.-o/6.,smoothstep(20.,240.,far));
}
float textFar(vec2 p){return texture(uRoom,p/uSize).r;}
/** The wall of the still, also where the still has ended: its free strip goes on, there and back, ever softer. */
vec3 wall(vec2 p){
  vec2 u=(p-uStillAt.xy)/uStillAt.z; float side=smoothstep(.015,.17,u.x),high=uStillAt.w/uStillAt.z;
  float s=abs(mod(u.x+.15,.3)-.15)+.012; float t=u.y>high-.03?2.*(high-.03)-u.y:u.y;
  vec3 far=still(uStillAt.xy+vec2(s,clamp(t,.02,high))*uStillAt.z,34.);
  vec4 g=relief(p,310.),f=relief(p+91.,97.);
  far*=1.+.2*g.x+.13*f.x-.16*smoothstep(.1,.5,g.x*f.x*4.);
  far*=mix(.5,1.,smoothstep(-.75,.05,u.x));
  vec3 own=u.y<high?still(p,0.):far;
  return mix(far,own,side*smoothstep(high,high-.1,u.y));
}
`;

export const ROOM = `${BOOK}
vec4 room(vec2 p){
  float k=uO.w; vec3 c=wall(p);
  c=c*.74/(1.+.42*c);
  vec3 w=onPlane(p,0.); vec2 q=bookAt(w);
  float near=smoothstep(uBook.x+420.*k,uBook.x+40.*k,q.x);
  if(near>0.){
    vec2 u=mapAt(w); float s=0.;
    for(int i=ZERO;i<5;i++){float a=float(i)*1.2566+.3;s+=textureLod(uShade,u+vec2(cos(a),sin(a))*.006,3.).r;}
    float d=board(q,19.*k);
    float dark=(1.-.74*s*.2)*(1.-.62*exp(-max(d,0.)/(9.*k)))*(1.-.3*exp(-max(d,0.)/(46.*k)));
    c*=mix(1.,dark,near);
  }
  c*=uLamp.x;
  return vec4(c,1.);
}`;

const LEATHER = `
/** The title on the cover or on the page, by its place in the book. */
vec2 inkPlace(vec2 q){return uInk.xy+(q-uTitle.xy)/uTitle.zw*uInk.zw;}
float glint(vec3 n,vec3 h,float a){float d=max(dot(n,h),0.);d=d*d*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
/** Pebbles of the grain: the way each slopes, and how near its edge is. */
vec3 pebble(vec2 p){
  vec2 c=floor(p),best=vec2(0.); float a=9.,b=9.;
  for(int i=ZERO;i<9;i++){vec2 o=c+vec2(float(i%3)-1.,float(i/3)-1.);vec2 d=p-o-.14-.72*vec2(hash(o),hash(o+31.7));float l=dot(d,d);if(l<a){b=a;a=l;best=d;}else b=min(b,l);}
  return vec3(best,sqrt(b)-sqrt(a));
}
vec3 leather(vec3 at,vec3 n,vec2 q,vec3 v,float lit,float rim){
  float k=uO.w; vec3 tx=normalize(uX-n*dot(uX,n)),ty=cross(n,tx);
  vec4 f=relief(q.yx+17.,27.),w=relief(q,420.),m=relief(q+60.,150.);
  float seenAs=smoothstep(1.6,4.2,4.3*k*uPx)*(1.-rim); vec3 peb=pebble(q/4.3+vec2(w.x,m.x)*2.);
  float dome=mix(1.,smoothstep(.0,.42,peb.z),seenAs);
  vec2 slope=peb.xy*(.95-1.7*(1.-dome))*.8*seenAs+f.zy*.2;
  float d=-board(q*k,19.*k)/k;
  float edge=max(.3*rim,smoothstep(4.2,-.5,d+5.*w.x+3.*f.x));
  float corner=smoothstep(58.,6.,length(q-vec2(WIDE,0.))+24.*m.x);
  float worn=smoothstep(-.2,.4,m.x+.6*f.x+.4*w.x);
  float rub=clamp(edge*(.12+.9*worn)+corner*.6*smoothstep(-.1,.4,.5*f.x+m.x),0.,1.);
  // A few scratches of years in bags.
  float cut=0.; vec2 lean=vec2(0.);
  for(int i=ZERO;i<3;i++){float t=float(i);vec2 e=vec2(cos(t*1.9+.35),sin(t*1.9+.35)),c=q-vec2(500.-t*170.,64.+t*41.);
    float along=dot(c,e),away=dot(c,vec2(-e.y,e.x))+along*along*.0009;
    float l=smoothstep(1.,.1,abs(away))*smoothstep(62.,20.,abs(along))*smoothstep(-.3,.25,f.x);cut+=l;lean+=vec2(-e.y,e.x)*l*sign(away);}
  // The groove by the spine.
  float groove=exp(-pow((q.x-30.)/3.4,2.)); slope.x+=groove*(q.x-30.)*.16;
  slope+=w.yz*6.+m.yz*2.+lean*.5;
  vec2 tp=inkPlace(q*k); float far=textFar(at.xy);
  float a=logoAt(tp,1.).a,hollow=logoAt(tp+vec2(1.3,-1.1),1.6).a-logoAt(tp-vec2(1.3,-1.1),1.6).a,haze=logoAt(tp+vec2(-3.,2.),16.).a;
  vec2 inside=min(tp-uInk.xy,uInk.xy+uInk.zw-tp); haze*=smoothstep(0.,.2*uInk.w,min(inside.x,inside.y));
  slope+=vec2(-hollow,hollow)*.3;
  vec3 b=normalize(n-(tx*slope.x+ty*slope.y)*.5);
  vec3 h=normalize(uSun+v); float nl=max(dot(b,uSun),0.),nv=max(dot(b,v),.03);
  float fres=.045+.6*pow(1.-nv,5.);
  // It stands close: the end of the cover near it has the most of it.
  float close=exp(-max(0.,WIDE-q.x)/330.)*exp(-q.y/620.); vec3 r=reflect(-v,b);
  // The bright wall beside it is a lamp as large as a window.
  float pane=smoothstep(-.35,.95,dot(r,normalize(vec3(.86,-.42,.12))));
  float calm=mix(.42,1.,smoothstep(8.,120.,far));
  vec3 skin=mix(vec3(.0075,.0077,.0088),vec3(.1,.086,.07),rub*(.55+.45*smoothstep(-.3,.3,f.x)));
  skin=mix(skin,vec3(.085),clamp(cut,0.,1.)*.5);
  // Dust lies in the creases, and more of it on the calm middle.
  float dust=(1.-dome)*.35*smoothstep(.0,.5,w.x+m.x)*seenAs+.2*smoothstep(.0,.6,m.x+w.x);
  float speck=step(.9988,hash(floor(q*.7)))*smoothstep(.5,.2,length(fract(q*.7)-.5));
  skin+=vec3(.011,.0105,.01)*dust+vec3(.12)*speck;
  float rough=mix(.36,.62,rub);
  vec3 c=skin*(nl*lit*3.1+.32+.5*pane)*(.7+.9*close)*mix(1.,.45+.55*dome,seenAs);
  c+=(glint(b,h,rough)*fres*2.1*nl*lit*(.35+1.1*close)+pane*fres*(.25+3.1*close)*(.3+.7*lit))*calm*vec3(1.,.985,.96)*(1.-.45*rub);
  // Chalk: rubbed into the scratches, it holds on the pebbles and leaves the creases; it was gone over more than once.
  float body=smoothstep(.25,.95,a+.34*f.x),hold=mix(1.,.74+.26*dome,seenAs);
  float chalk=clamp(a*(.5+.5*body)*hold*(1.-.2*smoothstep(-.05,.4,m.x+.5*f.x)),0.,1.);
  vec3 white=vec3(.8,.79,.75)*(.78+.55*max(dot(b,uSun),0.)*mix(.4,1.,lit)+.12*hollow+.16*f.x);
  c+=vec3(.075)*haze*(1.-a)*(.4+.6*smoothstep(-.2,.3,f.x))*hold*(.4+.6*lit);
  return mix(c,white,chalk);
}`;

const PAPER = `
float ruled(float b,float wide){float r=abs(fract(b/30.-.9667)-.5)*30.;return smoothstep(wide+.55,wide-.35,r)*smoothstep(30.,44.,b);}
vec3 paper(vec3 at,vec3 n,vec2 q,vec3 v,float lit,float leaf,bool back){
  float k=uO.w; vec4 g=relief(q,300.),f=relief(q,38.);
  vec3 tx=normalize(uX-n*dot(uX,n)),ty=cross(n,tx);
  vec3 b=normalize(n-(tx*(g.y*1.5+f.y*.03)+ty*(g.z*1.5+f.z*.03)));
  float nl=dot(b,uSun),far=textFar(at.xy);
  vec3 stuff=vec3(.7,.665,.575)*(1.+.06*g.x+.04*f.x);
  float out1=min(min(q.x,WIDE-10.-q.x),min(q.y,LONG-14.-q.y));
  stuff*=mix(vec3(.72,.6,.42),vec3(1.),smoothstep(-4.,46.,out1+26.*g.x));
  stuff=mix(stuff,stuff*vec3(.84,.72,.54),smoothstep(.72,.95,dapple(q*.02)+.2*f.x)*.4);
  float line=ruled(q.y,.45); stuff=mix(stuff,vec3(.25,.33,.44),line*.6);
  // The title stands on the page below; a thin leaf lets it through.
  vec3 low=onPlane(uEye.xy+(at.xy-uEye.xy)*uEye.z/(uEye.z-at.z),uBook.z);
  float up=clamp(dot(at-low,uN)/(260.*k),0.,1.);
  vec2 tp=inkPlace(bookAt(low))+vec2(f.x,g.x)*.9;
  float ink=logoAt(tp,1.+leaf*(1.+9.*up)).a*(1.-leaf*mix(.12,.34,up));
  float bleed=logoAt(tp,7.).a*.16;
  float front=max(nl,0.)*lit,through=max(-nl,0.)*.55+max(nl,0.)*(1.-lit)*.12;
  vec3 light=vec3(1.,.97,.92)*(front*2.1+.16)+vec3(1.,.86,.62)*leaf*through*1.5;
  if(leaf<.5) light*=mix(.34,1.,smoothstep(-2.,58.,q.x))*mix(1.,.72,exp(-max(0.,WIDE-10.-q.x)/18.));
  vec3 c=stuff*light*.74;
  c=mix(c,vec3(.006,.0065,.009),clamp(ink+bleed*(1.-ink),0.,1.));
  // The lower half lies in the dark, there the page's own words stand.
  float words=smoothstep(0.,118.,far);
  c*=mix(.085,1.,words);
  // A heart beats through it.
  float d=length((q-vec2(330.,250.))*vec2(1.,.9)),ring=exp(-pow((d-uLamp.y*760.)/170.,2.));
  return c*(1.-min(uLamp.z*.62,.86)*ring)*uLamp.x;
}
vec3 leaves(vec3 at,vec3 n,vec2 q,float lit){
  // uv: round the block, up through it. Single leaves are thinner than a dot of the screen: what is seen are layers.
  float h=q.y/THICK,dip=q.y+1.6*sin(q.x*.013+1.)+2.2*dapple(vec2(q.x*.011,h*2.));
  float a=dapple(vec2(q.x*.006,dip*.21)),b=dapple(vec2(q.x*.011+9.,dip*.52)),c0=dapple(vec2(q.x*.035,dip*1.15));
  vec3 c=mix(vec3(.5,.41,.27),vec3(.8,.73,.57),smoothstep(.15,.8,a*.45+b*.35+c0*.3));
  c*=1.-.62*smoothstep(.7,.86,b)*smoothstep(.3,.6,c0);
  c*=mix(vec3(1.),vec3(.66,.5,.32),smoothstep(.5,.85,dapple(vec2(q.x*.014,h*2.+7.)))*.8);
  float shade=smoothstep(1.03,.8,h)*smoothstep(-.02,.2,h);
  float nl=max(dot(n,uSun)+.16*(c0-.5),0.);
  return c*(nl*.8+.1)*mix(.16,1.,shade)*uLamp.x;
}`;

const FRUIT = `
vec4 cell(vec3 p){
  // The nearest of the scattered points: how far, and three numbers of its own.
  vec3 i=floor(p-.5),best=vec3(0.); float d=9.;
  for(int n=ZERO;n<8;n++){vec3 o=i+vec3(float(n&1),float((n>>1)&1),float(n>>2));vec2 s=vec2(o.x+o.z*57.,o.y+o.z*13.);vec3 r=vec3(hash(s),hash(s+9.1),hash(s+4.7));
    float e=length(o+.2+.6*r-p);if(e<d){d=e;best=r;}}
  return vec4(d,best);
}
vec3 apple(vec3 at,vec3 n,float deep,vec3 v,float lit){
  vec3 q=(at-uApple.xyz)/uApple.w; q=vec3(dot(q,uAx),dot(q,uAy),dot(q,uAz)); vec3 d=normalize(q);
  float down=acos(clamp(d.y,-1.,1.)); vec2 uv=vec2(fract(atan(d.z,d.x)/6.2832),down/3.1416);
  float n1=dapple(vec2(d.x*3.+d.z*2.,d.y*3.-d.z*2.)+4.),n2=dapple(d.xy*7.+d.zx*5.);
  // Streaks run from the stem to the eye, broken and of all widths.
  float st=dapple(vec2(abs(uv.x-.5)*150.,uv.y*3.2+2.*n1))*.6+dapple(vec2(abs(uv.x-.5)*61.+9.,uv.y*2.1))*.4;
  float shy=smoothstep(.45,1.15,dot(d,normalize(vec3(-.8,-.45,.1)))+.5*(n1-.5));
  vec3 red=mix(vec3(.092,.0032,.0055),vec3(.2,.0065,.0065),smoothstep(.25,.8,n1));
  vec3 pale=vec3(.4,.115,.022);
  vec3 c=mix(red,pale,smoothstep(.52,.88,st+.3*shy)*(.34+.5*shy));
  c=mix(c,vec3(.44,.33,.07),shy*shy*smoothstep(.35,.75,st)*.55);
  c=mix(c,vec3(.09,.004,.008),smoothstep(.55,.2,st)*.45);
  // Down in the dent it is green, then brown and rough.
  float cup=smoothstep(.62,.22,down+.12*(st-.5)+.1*(n2-.5));
  c=mix(c,vec3(.3,.27,.06),cup*.75); float russet=smoothstep(.44,.2,down+.24*(st-.5)); c=mix(c,vec3(.2,.115,.045)*(.7+.6*n2),russet);
  c=mix(c,vec3(.12,.07,.03),smoothstep(2.86,3.04,down));
  // Lenticels: small and many at the eye, larger and fewer at the shoulders.
  vec4 s=cell(d*mix(13.,19.,smoothstep(1.2,2.6,down)));
  float dot1=smoothstep(.1+.11*s.y,.03,s.x)*step(.28,s.z)*(1.-russet);
  c=mix(c,vec3(.56,.4,.22),dot1*.62);
  // Where it fell once.
  vec3 hurt=normalize(vec3(.72,-.12,.62)); float bruise=smoothstep(.965,.985,dot(d,hurt)+.012*(n2-.5)+.008*(st-.5));
  c=mix(c,vec3(.075,.03,.014)*(.8+.5*n2),bruise*.86);
  float r=uApple.w; vec3 b=normalize(n+(vec3(n2,dapple(d.yz*9.),dapple(d.zx*9.))-.5)*.05-n*0.);
  float flesh=step(0.,deep);
  if(flesh>.5){
    // Broken cells, wet, cream and never grey: light goes into it and comes out again.
    vec3 w=q*30.; float f0=dapple(w.xy+w.z*.7),fx=dapple(w.xy+vec2(.5,0.)+w.z*.7),fy=dapple(w.xy+vec2(0.,.5)+w.z*.7),fine=dapple(w.zy*2.6+w.x);
    b=normalize(n-(uAx*(fx-f0)+uAy*(fy-f0))*1.1);
    float rim=smoothstep(.045,.0,deep+.02*(f0-.5));
    c=mix(vec3(.64,.51,.22),vec3(.72,.61,.35),smoothstep(.02,.26,deep))*(.86+.16*f0+.1*fine);
    c=mix(c,vec3(.6,.55,.2),rim*.6); c=mix(c,vec3(.42,.26,.08),smoothstep(.55,.95,n2)*.22);
  } else {
    // The skin at the tear is thin and frayed.
    c=mix(c,vec3(.5,.36,.16),smoothstep(-.05,-.001,deep+.02*(n2-.5))*.8);
  }
  float nl=dot(b,uSun),wrap=mix(max(nl,0.),max((nl+.35)/1.35,0.),.35+.65*flesh);
  float nv=max(dot(b,v),.03); vec3 h=normalize(uSun+v),m=reflect(-v,b);
  float fres=.035+.7*pow(1.-nv,5.);
  // It lies on black, that takes the light from below; the wall on the right is a wide pale window in its skin.
  float up=.5+.5*dot(b,uN),floor1=smoothstep(-.75,.35,dot(b,uN));
  vec3 lightIn=vec3(1.,.97,.92)*mix(wrap*mix(.12,1.,lit)*1.95,(.3+.7*wrap)*mix(.42,1.,lit)*1.25,flesh)+vec3(.75,.85,1.)*(.05+.16*up*up)*floor1;
  vec3 o=c*lightIn*mix(1.,.5,smoothstep(.42,.08,down));
  float bloom=(.35+.65*n1)*(1.-flesh)*(1.-.6*cup);
  o+=vec3(.86,.86,.95)*.013*bloom*(pow(1.-nv,1.6)*1.6+.35)*floor1*(.4+wrap);
  float gloss=glint(b,h,.2)*.55+glint(b,h,.44)*.75;
  float pane=smoothstep(.55,.93,dot(m,normalize(vec3(.9,-.38,.2))))*(.75+.25*n2);
  float shine=mix(1.,.3,russet)*mix(1.,.35,bruise);
  o+=vec3(1.,.985,.96)*(gloss*fres*max(nl,0.)*lit*1.35*(1.-.5*bloom*(1.-flesh))+pane*fres*1.15*floor1)*shine*mix(1.,.35,flesh);
  if(flesh>.5) o+=vec3(1.)*pow(max(dot(b,h),0.),70.)*.4*(.3+.7*lit);
  return o*mix(1.,uLamp.x,.8);
}`;

export const SKIN = `${BOOK}${LEATHER}${PAPER}${FRUIT}
vec4 skin(vec3 at,vec3 n,vec2 look,vec2 uv){
  int m=int(look.x+.5); vec3 v=normalize(uEye-at); float k=uO.w;
  if(m==5){
    if(look.y>=2.){
      if(uPen<look.y-2.) discard;
      float grow=1.-exp(-(uPen-look.y+2.)*60.),a=atan(uv.y,uv.x),r=length(uv);
      float e=.5*grow*(1.+.16*sin(a*3.+look.y*40.)+.1*sin(a*7.+look.y*90.)+.09*sin(a*13.));
      float s=smoothstep(e+.05,e-.05,r)+.3*smoothstep(e+.34,e,r+.1*dapple(uv*9.)); if(s<.02) discard;
      return vec4(vec3(.005,.0055,.008)*uLamp.x,min(s,1.)*.97);
    }
    if(uv.x>uPen) discard;
    float age=uPen-uv.x,fiber=dapple(at.xy*.8)*.8+dapple(at.xy*2.1)*.5-.65;
    float w=look.y*(.5+.32*(1.-exp(-age*14.)))+fiber*.3,d=abs(uv.y)*4.;
    float s=smoothstep(w+.55,w-.45,d)+.1*smoothstep(w+2.2,w,d+fiber); if(s<.02) discard;
    return vec4(vec3(.005,.0055,.008)*uLamp.x,min(s,1.)*.95);
  }
  bool back=dot(n,v)<0.; if(back) n=-n;
  float lit=m==2?1.:softLit(at+n*6.*k,m==0||m==3); if(m==0&&look.y>.5) lit=max(lit,.75);
  vec3 c;
  if(m==0) c=leather(at,n,uv,v,lit,look.y)*uLamp.x;
  else if(m==1){
    vec4 g=relief(uv,120.); float nl=max(dot(n,uSun),0.);
    c=vec3(.05,.046,.042)*(1.+.3*g.x)*(nl*lit*2.6+.22)*uLamp.x;
  }
  else if(m==2) c=leaves(at,n,uv,lit);
  else if(m==3||m==4) c=paper(at,n,uv,v,lit,m==4?1.:0.,back);
  else if(m==6) c=apple(at,n,look.y,v,lit);
  else{
    float g=dapple(vec2(uv.x*9.,uv.y*22.)); float nl=max(dot(n,uSun),0.);
    c=mix(vec3(.16,.09,.04),vec3(.055,.03,.016),g)*(nl*lit*2.4+.2)+.03*pow(1.-max(dot(n,v),0.),3.);
  }
  return vec4(c,1.);
}`;

export const BIT = `
vec4 bit(vec2 q,vec3 look,vec3 n){
  float r=length(q); int m=int(look.x+.5);
  if(m==0){float a=smoothstep(1.,.35,r)*look.z;return vec4(vec3(.62,.6,.55)*(.6+.4*look.y),1.)*a;}
  if(m==1){float a=par(max(0.,1.-r))*look.z*(.7+.6*noise(q*2.+look.y*30.));return vec4(vec3(.5,.485,.45),1.)*a;}
  if(m==2){float a=smoothstep(1.,.8,r);vec2 h=q+vec2(-.35,.4);return vec4(vec3(.45,.42,.3)*(.25+.5*r)+1.1*smoothstep(.34,.1,length(h)),.75)*a*look.z;}
  float a=smoothstep(.9,.76,r+.5*(noise(q*1.7+look.y*30.)-.3));vec3 c=look.y>.6?vec3(.34,.03,.025):vec3(.88,.82,.6);
  return vec4(c*(.45+.55*max(0.,dot(abs(n),abs(uSun)))),1.)*a*look.z;
}`;
