/** Colours as one picks them from the screen, for a shader that works in linear light. */
export const rgb = (hex: string): string => {
  const v = [1, 3, 5].map((i) => ((parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(4));
  return `vec3(${v.join(",")})`;
};

/** Pieces of paper that hang loose or fly at the same time. */
export const FLAPS = 9;
export const FRONDS = 3;
/** Old bills whose place on the wall is chosen, and the sheets the poster man brings. */
export const BILLS = 7;
export const POSTS = 3;

/** One piece of paper on the picture: its cover, where on it we are, and its shade on the wall. */
export const FLAP_GLSL = `
/** a: hinge x, y, direction, length; b: half width, height over the wall, seed, side. Gives cover, along 0..1, across -1..1. */
vec3 flapAt(vec2 p,vec4 a,vec4 b,float soft){
  vec2 q=p-a.xy; float c=cos(a.z),s=sin(a.z); q=vec2(q.x*c+q.y*s,q.y*c-q.x*s);
  float u=q.x/max(a.w,1.),k=clamp(u,0.,1.);
  // Torn: never the same width twice, and it runs out to a crooked end.
  float wide=b.x*(1.-.5*k*k*k)+b.x*.34*(noise(vec2(q.x*.055,b.z*51.+step(0.,q.y)*7.))-.5)+2.6*(noise(vec2(q.x*.33,b.z*17.+step(0.,q.y)*3.))-.5);
  float end=a.w*(1.-.2*noise(vec2(q.y*.09+9.,b.z*33.)))-(5.*noise(vec2(q.y*.4,b.z*7.)));
  float d=max(abs(q.y)-wide,max(-q.x,q.x-end));
  return vec3(smoothstep(soft,-soft,d),u,q.y/max(b.x,1.));
}`;

/**
 * A wall of film posters, sixty years of them: the photo is the newest sheet, torn at its left edge; under it the title's sheet,
 * two older layers in the colours of 1969, and the bare wall. How many are gone is what the field says.
 */
export const MATERIAL = `
${FLAP_GLSL}
const vec3 CORE=${rgb("#efe3cb")};
vec3 pal(float set,float i){
  vec3 cream=${rgb("#f2dfb6")},orange=${rgb("#dd5f1b")},brown=${rgb("#54240f")},mustard=${rgb("#e3a222")},red=${rgb("#b3281b")},teal=${rgb("#1f7d78")};
  i=mod(i,4.);
  if(set<.5) return i<.5?orange:i<1.5?cream:i<2.5?brown:mustard;
  if(set<1.5) return i<.5?mustard:i<1.5?red:i<2.5?cream:brown;
  if(set<2.5) return i<.5?teal:i<1.5?orange:i<2.5?cream:mustard;
  return i<.5?red:i<1.5?mustard:i<2.5?cream:orange;
}
/** An older layer: single sheets side by side, each another pattern. */
float box_(vec2 q,vec2 b){ q=abs(q)-b; return max(q.x,q.y); }
float star(vec2 q,float r){
  float a=mod(atan(q.x,-q.y)+.62832,1.256637)-.62832; vec2 k=length(q)*vec2(cos(a),abs(sin(a))),B=.43*r*vec2(.809,.588);
  return dot(k-vec2(r,0.),normalize(vec2(B.y,r-B.x)));
}
float line_(float x,vec2 a,vec2 b){ return mix(a.y,b.y,clamp((x-a.x)/(b.x-a.x),0.,1.)); }
/** A long car of those years from the side, u: -1..1 along it, y up from the road. x its body, y the glass, z the tyres, w the hubs and the chrome. */
vec4 carAt(vec2 u){
  float x=u.x,top=x<-.46?line_(x,vec2(-1.,.385),vec2(-.46,.325)):x<-.22?line_(x,vec2(-.46,.325),vec2(-.22,.56)):x<.08?.56:x<.33?line_(x,vec2(.08,.56),vec2(.33,.33)):line_(x,vec2(.33,.33),vec2(1.,.262));
  float body=max(max(u.y-top,.115-u.y),abs(x+.02*(u.y-.2))-1.),glass=max(max(u.y-top+.052,.35-u.y),.018-abs(x+.06));
  float a=length(u-vec2(-.6,.125)),b=length(u-vec2(.62,.125)),r=min(a,b);
  return vec4(max(body,.165-r),glass,r-.14,min(r-.062,max(abs(u.y-.215)-.009,abs(x)-.93)));
}
/**
 * What the bills show, u px from the middle at full size: 0 the car before a rising sun, 1 a star, 2 parts of very large letters,
 * 3 a palm before the sun, 4 a bow of stripes. z: how large they hang there.
 */
vec3 art(vec2 u,float kind,vec2 S,float set,float px){
  vec3 c; float e=1./(px*uView.z);
  if(kind<.5){
    vec2 q=u-vec2(-14.,58.); float a=sin(atan(q.y,q.x)*22.),l=length(q);
    c=mix(${rgb("#d9531a")},${rgb("#f0b339")},smoothstep(-1.,1.,a*l/22./e)); c=mix(c,${rgb("#f7e6bf")},inside((l-88.)*px));
    c=mix(c,${rgb("#4a1c10")},inside((58.-u.y)*px)); c=mix(c,${rgb("#e8a62c")},inside((abs(u.y-74.)-4.)*px)); c=mix(c,${rgb("#f0dcae")},inside((abs(u.y-90.)-3.)*px));
    vec4 k=carAt(vec2(u.x,58.-u.y)/162.)*162.*px;
    c=mix(c,${rgb("#8d1d14")},inside(k.x)); c=mix(c,${rgb("#f7e6bf")},inside(k.y)); c=mix(c,${rgb("#220d08")},inside(k.z)); c=mix(c,${rgb("#f7e6bf")},inside(k.w));
  } else if(kind<1.5){
    c=pal(set,1.); vec2 q=u+vec2(0.,16.); float d=star(q,96.);
    for(int i=ZERO;i<3;i++) c=mix(c,i<1?pal(set,3.):pal(set,0.),inside((abs(u.y-104.-float(i)*15.)-5.)*px));
    c=mix(c,pal(set,2.),inside((d-9.)*px)); c=mix(c,${rgb("#f7e6bf")},inside(d*px)); c=mix(c,pal(set,0.),inside((star(q,60.))*px));
  } else if(kind<2.5){
    c=${rgb("#f0dcae")}; vec2 q=u-vec2(-92.,8.);
    // A round one, a tall one with three arms, and the leg of a third.
    vec2 o=abs(q)-vec2(18.,52.); float round_=abs(length(max(o,0.))+min(max(o.x,o.y),0.)-22.)-17.;
    q=u-vec2(26.,8.); float arms=min(box_(q-vec2(-24.,0.),vec2(17.,90.)),min(min(box_(q-vec2(4.,-75.),vec2(38.,15.)),box_(q-vec2(0.,-2.),vec2(32.,14.))),box_(q-vec2(4.,75.),vec2(38.,15.))));
    q=u-vec2(126.,8.); float leg=max(abs(q.x+q.y*.34-6.)-19.,abs(q.y)-90.),leg2=max(abs(q.x-q.y*.34-14.)-19.,abs(q.y)-90.);
    float d=min(round_,min(arms,min(leg,leg2)));
    c=mix(c,${rgb("#4a1c10")},inside(d*px)); c=mix(c,${rgb("#c22f1c")},inside((d+6.)*px));
  } else if(kind<3.5){
    float band=floor((u.y+S.y)/44.); c=mix(${rgb("#ecb040")},${rgb("#c9401b")},clamp(band/5.,0.,1.));
    vec2 q=u-vec2(8.,8.); float l=length(q),slit=step(0.,q.y)*step(abs(fract(q.y/15.)-.5),.5*clamp(q.y/80.,0.,.8));
    c=mix(c,${rgb("#f9eac6")},inside((l-74.)*px)*(1.-slit));
    // The palm: a bent trunk, seven leaves that hang.
    float bend=14.*sin((u.y-20.)*.013),trunk=max(abs(u.x+10.-bend)-(4.5+max(0.,u.y)*.03),max(-52.-u.y,u.y-S.y)); vec2 w=u-vec2(-22.,-52.); w.y-=.0052*w.x*w.x;
    float a=atan(w.y,w.x),leaf=length(w)-(18.+62.*pow(abs(cos(a*3.5)),.55)*(.75+.25*cos(a*2.)))+5.*abs(fract(length(w)*.12)-.5);
    c=mix(c,${rgb("#2b120b")},inside(min(trunk,leaf*.7)*px)); c=mix(c,${rgb("#2b120b")},inside((118.+5.*sin(u.x*.05)-u.y)*px));
  } else {
    float v=u.y<0.?S.x-24.-u.x:length(u-vec2(S.x-24.,0.)),b=(v-44.)/34.,f=fract(b); c=pal(set,2.);
    if(b>0.&&b<4.) c=mix(pal(set,floor(b)),pal(set,floor(b)+1.),smoothstep(1.-e/34.,1.,f));
  }
  return mix(c,CORE*.95,inside((min(S.x-abs(u.x),S.y-abs(u.y))-8.)*px));
}
vec2 sizeOf(float kind){ return kind<.5?vec2(212.,112.):kind<1.5?vec2(116.,150.):kind<2.5?vec2(158.,122.):kind<3.5?vec2(112.,152.):vec2(116.,150.); }
/** The bills of one layer: a wall full of them, each large; in the oldest layer some hang where one can see them. */
vec3 older(vec2 p,float layer){
  float z=uOld,size=z; vec2 q=p/z+vec2(70.,40.)*layer; float col=floor(q.x/236.); q.y+=hash(vec2(col,layer*5.))*200.;
  vec2 id=vec2(col,floor(q.y/304.)),u=(fract(q/vec2(236.,304.))-.5)*vec2(236.,304.); float h=hash(id+layer*17.),kind=1.+floor(mod(h*37.+id.x+id.y*2.,4.)); if(kind>1.5&&kind<2.5) kind=4.;
  float set=floor(fract(h*13.)*2.99); vec2 S=vec2(116.,150.);
  if(kind>2.5&&kind<3.5) S=vec2(116.,152.);
  if(layer>1.5) for(int i=ZERO;i<${BILLS};i++){
    vec4 b=uBill[i]; vec2 v=(p-b.xy)/b.z,T=sizeOf(mod(b.w,10.)); float t=.035*sin(float(i)*2.3+1.); v=vec2(v.x*cos(t)+v.y*sin(t),v.y*cos(t)-v.x*sin(t));
    if(b.z>0.&&abs(v.x)<T.x&&abs(v.y)<T.y){ u=v; S=T; kind=mod(b.w,10.); set=floor(b.w/10.); size=b.z; }
  }
  return art(u,kind,S,set,size);
}
float letterAt(vec2 p){
  vec2 u=(p-uInk.xy)/uInk.zw,on=step(vec2(0),u)*step(u,vec2(1));
  float a=textureLod(uLogo,u,0.).a*on.x*on.y,k=max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x));
  return clamp((a-.5)*k+.5,0.,1.);
}
/** The shade of a few palm leaves that hang far from the wall: large, and soft at every edge. */
float palms(vec2 p){
  float open=1.;
  for(int i=ZERO;i<${FRONDS};i++){
    vec4 f=uFrond[i]; vec2 q=p-f.xy; float c=cos(f.z),s=sin(f.z); q=vec2(q.x*c+q.y*s,q.y*c-q.x*s); float t=q.x/f.w;
    if(t<-.06||t>1.12) continue;
    q.y-=.2*f.w*t*t; float a=abs(q.y),side=step(0.,q.y),gap=f.w*.088,g=(q.x-a*.8)/gap+.5*side,id=floor(g),h=hash(vec2(id,side*7.+float(i)*13.)),at=(id+.5-.5*side)*gap/f.w;
    float len=f.w*.37*sqrt(max(0.,sin(3.14*clamp(at*.92+.07,0.,1.))))*(.74+.42*h),k=a/max(len,1.),wide=.33*(1.-k*k),blur=.2+.24*k;
    float leaf=smoothstep(wide+blur,wide-blur,abs(fract(g)-.5+.14*(h-.5)))*smoothstep(1.15,.7,k)*step(-.03,at)*step(at,.99);
    open*=1.-max(leaf,smoothstep(10.,1.,a)*smoothstep(1.05,.9,t)*smoothstep(-.06,0.,t));
  }
  return 1.-open;
}
float seamAt(vec2 p,float rough){ return mix(p.x-mix(uSeam.x,uSeam.y,p.y/uSize.y)-22.*sin(p.y*.011+1.)*(1.-uPhone),uSeam.z-p.y,uPhone)+rough; }
const vec2 V=vec2(-.12,.9928);
/** Px past the fold where the pack leaves the wall; below 0 it is off. */
float pastFold(vec2 p){ return dot(p,V)-uPeel.x-10.*sin(p.x*.0105+1.)-5.*sin(p.x*.027); }
/** How many sheets are off here by the finale: 9 = down to the wall. The three new bills go up one over the other. */
float goneAt(vec2 p){
  float g=0.; if(uPeel.w>.5) g=uPeel.w<1.5?(pastFold(p)<0.?9.:0.):9.;
  if(uPeel.w>1.5) for(int i=ZERO;i<${POSTS};i++){ vec4 b=uPost[i]; if(p.x>b.x&&p.x<b.y&&p.y<b.z) g=2.4-1.2*float(i); }
  return g;
}

vec4 material(Surface s){
  vec2 p=s.p,to=normalize(vec2(.84,-.54));
  vec4 big=relief(p,700.),mid=relief(p*vec2(1.,.8)+57.,230.),fine=relief(p+13.,70.),fibre=relief(p*vec2(2.6,.8)+31.,96.);
  float rough=16.*big.x+13.*mid.x+7.*fine.x+3.*fibre.x,tear=.19*mid.x+.15*fine.x+.08*fibre.x;
  float seam=seamAt(p,rough);
  float w=uStillAt.z,own=mix(smoothstep(uStillAt.x+.37*w,uStillAt.x+.25*w,p.x),1.,uPhone);
  bool photo=seam>0.,show=uPeel.w>.5; vec2 p2=p+to*5.,p3=p+to*17.;
  float gone=-s.press*(photo?1.:uYears),seam2=seamAt(p2,rough),seam3=seamAt(p3,rough),keep=smoothstep(10.,46.,s.people);
  float gone2=(uFieldAt.y>.5?-fieldAt(p2).x:0.)*(seam2>0.?1.:uYears),gone3=(uFieldAt.y>.5?-fieldAt(p3).x:0.)*(seam3>0.?1.:uYears);
  float g=gone+tear*step(.02,gone); if(photo) g*=keep;
  float off=photo||!show?0.:goneAt(p),off2=show&&seam2<0.?goneAt(p2):0.,off3=show&&seam3<0.?goneAt(p3):0.,bare=step(5.,off);
  float deep=3.12+.95*smoothstep(-.35,.1,mid.x+.6*big.x+.35*fine.x);
  if(!photo&&uPeel.w>1.5){ g=off; gone2=off2; gone3=off3; }
  if(bare>.5) g=max(uPeel.w<1.5?0.:3.2,deep);
  if(off2>5.) gone2=9.;
  if(off3>5.) gone3=9.;
  // Under the photo the title's sheet came off with it.
  float lv=photo?g+smoothstep(1.05,2.,g):g+1.,k=min(floor(lv),4.),f=lv-k;
  float lv2=(seam2>0.?gone2*keep*1.35:gone2+1.)+tear,lv3=(seam3>0.?gone3*keep*1.35:gone3+1.)+tear;
  // White fibres stay where a sheet tore off.
  float rimw=.02+.3*pow(max(0.,.36+mid.x+.45*fine.x),2.)+.05*fibre.x;
  float white=(k>.5&&f<rimw&&(k>1.5||photo)&&lv<4.)?1.:0.;
  if(!photo&&k<1.5) white=smoothstep(-(4.+11.*max(0.,.45+mid.x+.4*fine.x)),-(3.+11.*max(0.,.45+mid.x+.4*fine.x)),seam);
  if(show&&!photo&&off<5.&&off>0.) white=0.;
  if(bare>.5&&f<.1&&lv<4.) white=1.;

  // The sheets themselves.
  vec3 c; float letter=letterAt(p),gloss=0.;
  vec2 lu=(p-uInk.xy)/uInk.zw; float upper=step(lu.y,uLine);
  vec2 from=p-vec2(uInk.x+uInk.z*.46,uInk.y+uInk.w*1.5);
  if(k<.5){ c=still(p,1.); }
  else if(k<1.5){
    float ray=sin(atan(from.y,from.x)*17.),r=length(from);
    c=mix(${rgb("#0e3a3a")},${rgb("#15504d")},smoothstep(-1.,1.,ray*r/17./1.6)*smoothstep(1100.,120.,r));
    vec4 l=textureLod(uLogo,lu,0.); vec3 ink=l.rgb/max(l.a,.02);
    c*=1.-.55*letterAt(p-vec2(3.,4.)*uInk.z/600.);
    c=mix(c,ink*vec3(1.,.97,.9),letter*(1.-.35*smoothstep(.42,.75,fine.x*.7+fibre.x*.6)));
  } else if(k<3.5){
    c=older(p,k-1.);
    // Behind the letters each of them had one plain colour.
    vec2 pad=max(vec2(uInk.x-p.x,uInk.y-p.y),p-uInk.xy-uInk.zw)-vec2(20.,15.)*mix(1.,.6,uPhone); float panel=max(pad.x,pad.y);
    c=mix(c,k<2.5?${rgb("#c94e14")}:${rgb("#e6aa30")},inside(panel)); c=mix(c,CORE*.9,inside(abs(panel-2.5)-2.));
    // The same title was posted here before, in other inks.
    float drop=letterAt(p-vec2(5.,6.)*uInk.z/600.);
    vec3 dark=k<2.5?${rgb("#3b140a")}:${rgb("#f4e2ba")},ink=k<2.5?mix(${rgb("#fbeecb")},${rgb("#ffd75a")},upper):mix(${rgb("#7c1b10")},${rgb("#51200f")},upper);
    c=mix(c,dark,max(drop,.0)*.95); c=mix(c,ink,letter);
  } else {
    // Stucco, glue and what the years left on it.
    float glue=smoothstep(-.1,.5,relief(p*vec2(1.6,.55)+91.,300.).x+.4*fine.x);
    c=mix(${rgb("#c9995f")},${rgb("#a8773f")},.5+.5*big.x)*(.92+.2*fine.x+.12*fibre.x);
    c=mix(c,${rgb("#d9bd8d")},glue*.55);
    float by=smoothstep(60.,0.,s.ink); c=mix(c,${rgb("#e2bd85")},by*.55);
    c=mix(c,${rgb("#43110a")},letter*(.96-.3*smoothstep(.25,.7,fine.x+.4*mid.x)));
  }
  if(k>.5&&k<3.5){
    // Faded by the sun, worn along the folds the sheets came in.
    float grey=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(grey)*vec3(1.1,1.,.82),k<1.5?.06:.16);
    vec2 fold=abs(fract(p/vec2(196.,236.)+k*.37)-.5)*vec2(196.,236.); float line=min(fold.x,fold.y);
    c=mix(c,CORE*.7,(1.-letter)*smoothstep(1.4,.3,line+1.6*fibre.x)*max(0.,.3+.8*mid.x+.4*fine.x)*(k<1.5?.3:1.));
    c*=.94+.1*fibre.x+.06*fine.x;
  }
  c=mix(c,CORE*(.8+.16*fibre.x+.12*fine.x),white);

  // Light of the evening, low from the right: every wrinkle shows.
  float paper=k<.5?smoothstep(190.,0.,seam)*own:1.;
  vec2 bend=k>3.5?mid.yz*1.6+fine.yz*2.2+fibre.yz*.5:big.yz*9.+mid.yz*3.2+fine.yz*.7+white*(fibre.yz*1.1+fine.yz*.8);
  bend+=s.slope*(white*5.);
  vec3 n=normalOf(bend*paper),sun=normalize(vec3(.72,-.42,.56));
  float day=max(0.,dot(n,sun))/sun.z,shade=palms(p-vec2(0.));
  float under=clamp((k-lv2)*7.,0.,1.)*step(white,.5+step(1.2,k-lv2))+clamp((k-lv3)*3.,0.,1.)*.4;
  under=clamp(under,0.,1.);
  // Under the photo's own edge.
  if(!photo) under=max(under,step(0.,seam2)*.85+smoothstep(0.,14.,seam3)*.35*step(seam2,0.));
  under=clamp(under,0.,1.);
  float open=mix(1.,.34,shade*(k<.5?paper*.7:1.))*(1.-.68*under);
  vec3 warm=vec3(1.18,.86,.53),cool=vec3(.2,.27,.31);
  vec3 light=warm*day*open+cool*(.75+.25*n.x);
  vec3 lit_=c*light*1.06;
  if(k<.5) lit_=mix(c,c*(light/(warm+cool*.75))*1.02,paper);

  c=lit_; float peel=0.;

  // The whole pack leaves the wall as one heavy sheet: round a wide roll, and then it hangs over with its back to us.
  if(uPeel.w>.5&&uPeel.w<1.5){
    float R=uPeel.y*(1.+.14*sin(p.x*.0085+2.)),z=pastFold(p),arc=z<0.?R*(3.14159-asin(clamp(-z/R,0.,1.))):R*3.14159+z; vec2 src=p-V*(z+arc);
    float hem=src.y-uPeel.z-16.*big.x-9.*mid.x-3.*fine.x,e=min(hem,-seamAt(src,rough)*.97),on=inside(-e)*step(-R,z);
    float gloom=z>0.?.78*smoothstep(R*2.,0.,-e):0.; gloom=max(gloom,.6*smoothstep(R*1.6,0.,-z-R)*step(z,-R)*step(seam,0.)); gloom*=1.-on;
    float lip=clamp(1.-e/(R*1.05),0.,1.),wave=smoothstep(0.,R,z);
    // Bright where it goes over, in its own shade below that, and the end curls up into the light again.
    float down=z/R,bulge=down<0.?down:1.15*down*exp(-.9*down)+.16*wave*sin(z*.012+1.6*sin(p.x*.006));
    vec3 m=vec3(V*(bulge-1.5*lip*lip)+vec2(.26*wave*sin(p.x*.0105+z*.005),0.),down<0.?sqrt(max(0.,1.-down*down)):1.); m=normalize(m-vec3(big.yz*3.+mid.yz*.8+fine.yz*.35,0.));
    float streak=noise(vec2(src.x*.008,src.y*.05)),blot=smoothstep(.1,.6,noise(src*.011)*.7+.5*mid.x);
    vec3 back=mix(${rgb("#e2cfa6")},${rgb("#b8996a")},.4*blot+.3*streak)*(.93+.1*fibre.x);
    float lamp=max(0.,dot(m,sun)/sun.z); lamp=.62*lamp*lamp+.38*lamp; lamp*=down<0.?.42+.58*sqrt(max(0.,1.+down)):1.;
    vec3 pack=back*(warm*lamp*mix(1.,.55,palms(p))+cool*(.55+.4*m.z));
    // As thick as sixty years of paper: at its end one sees every sheet.
    float T=mix(15.,8.,uPhone),n_=floor(e/T*5.); vec3 cut=n_<1.?CORE:n_<2.?${rgb("#c94e14")}:n_<3.?CORE*.8:n_<4.?${rgb("#1f6f6a")}:${rgb("#4a2415")};
    pack=mix(pack,cut*(warm*.95+cool),step(e,T)*(1.-.3*step(.7,fract(e/T*5.)))); pack*=1.-.45*smoothstep(T*2.4,T,e)*step(T,e);
    c*=1.-gloom; c=mix(c,pack,on); peel=max(on,min(1.,gloom*4.))*keep;
  }
  // A new bill runs off its roll downwards, and the broom comes after it: wet paste shines where it has just been.
  if(uPeel.w>1.5&&seam<0.){
    for(int i=ZERO;i<${POSTS};i++){
      vec4 b=uPost[i]; if(b.w<=0.||p.x<b.x||p.x>b.y) continue;
      float y=p.y-b.z,r=uRoll,v=y/r; c*=1.-.62*smoothstep(r*3.2,r*.8,y)*step(0.,y);
      vec3 m=vec3(0.,v,sqrt(max(0.,1.-v*v))); c=mix(c,CORE*(.82+.1*fibre.x)*(warm*max(0.,dot(m,sun)/sun.z)+cool),inside(abs(y)-r)*b.w);
    }
  }
  if(seam<0.&&uWet.x+uWet.y>.004){
    float behind=uBroom.y-p.y,lately=uWet.x*step(uWet.z,p.x)*step(p.x,uWet.w)*smoothstep(-8.,14.,behind)*exp(-max(0.,behind)/uBroom.w*.42),wet=max(lately,uWet.y*step(p.y,uSize.y));
    // Long strokes of the bristles, nearly level, and a wide glare that goes with the broom.
    float bow=p.y+11.*sin(p.x*.0052+1.)+.05*p.x,bristle=noise(vec2(p.x*.0045,bow*.13))*.6+noise(vec2(p.x*.009+7.,bow*.34))*.4,aside=(p.x-uBroom.x)/(uBroom.w*4.2);
    float glare=mix(.55,1.,exp(-aside*aside)*uWet.x)*(.4+.6*smoothstep(-.35,.3,big.x+.4*mid.x));
    c*=1.-.3*wet; c+=vec3(1.,.87,.66)*wet*glare*(.09+.42*smoothstep(.42,.8,bristle));
  }
  if(uBroom.z>.01){
    float a=uTilt,z=uBroom.w/62.; vec2 q=p-uBroom.xy; q=vec2(q.x*cos(a)+q.y*sin(a),q.y*cos(a)-q.x*sin(a))/z; vec2 h=q-vec2(-9.,13.);
    float hair=noise(vec2(q.x*.9,3.)),long_=20.+5.*hair,wood=length(max(abs(q)-vec2(56.,7.),0.))-4.,stick=max(abs(q.x)-4.6,-q.y);
    c*=1.-.5*uBroom.z*smoothstep(13.,-5.,min(length(max(abs(h)-vec2(58.,14.),0.))-6.,max(abs(h.x)-5.,-h.y)));
    float br=box_(q,vec2(60.,long_)); c=mix(c,mix(${rgb("#3a2415")},${rgb("#d8b778")},hair*(.5+.5*smoothstep(24.,8.,abs(q.y))))*(warm*.8+cool),inside(br*z)*uBroom.z);
    vec3 grain=mix(${rgb("#b5572a")},${rgb("#7d3517")},noise(vec2(q.x*.05,q.y*.7)));
    c=mix(c,${rgb("#c99a5a")}*(warm*max(.15,.75+q.x*.12)+cool),inside(stick*z)*uBroom.z); c=mix(c,grain*(warm*(1.-.05*q.y)+cool),inside(wood*z)*uBroom.z);
  }

  // Loose pieces: first what they throw on the wall, then they themselves.
  for(int i=ZERO;i<${FLAPS};i++){
    vec4 a=uFlapA[i],b=uFlapB[i];
    if(b.x<.5||length(p-a.xy)>a.w+b.x+b.y*2.+20.) continue;
    float mask=mix(1.,keep,step(0.,seam));
    float drop=flapAt(p+to*(4.+b.y*.55),a,b,3.+b.y*.3).x;
    c*=1.-.6*drop*mask;
    vec3 q=flapAt(p,a,b,.6/uView.z);
    if(q.x<=0.) continue;
    // It leaves the wall at the hinge, bends over to us and rolls in at its end, where the printed side shows.
    float along=clamp(q.y,0.,1.),x=q.z,rolled=smoothstep(.83,.845,along),t=clamp((along-.84)/.16,0.,1.);
    float grain=noise(vec2(along*a.w*.028+b.z*9.,x*b.x*.42)),blot=noise(vec2(along*a.w*.035,x*1.3)+b.z*31.);
    vec3 back=CORE*vec3(.93,.87,.77)*(.84+.22*grain); back=mix(back,${rgb("#b08d5c")},smoothstep(.56,.8,blot)*.55);
    vec3 front=mix(${rgb("#1a5f5b")},mix(${rgb("#dd5f1b")},${rgb("#e3a222")},step(.72,fract(b.z*13.))),step(.45,fract(b.z*7.)));
    front=mix(front*(.88+.2*grain),CORE,smoothstep(.72,.9,abs(x)+.25*(blot-.5)));
    vec2 way=vec2(cos(a.z),sin(a.z)),side=vec2(-way.y,way.x);
    float tilt=mix(1.1,-.95,smoothstep(0.,.8,along))+.3*(blot-.5); vec3 col=back;
    if(b.w<0.){ tilt=.9*sin(along*5.+b.z*6.); col=front; }
    else { col=mix(back,front,rolled); tilt=mix(tilt,mix(-1.6,1.6,t),rolled); }
    vec3 m=normalize(vec3(way*tilt+side*(x*.5+.12*(grain-.5)),1.));
    float sunny=max(.04,dot(m,sun)/sun.z)*mix(1.,.62,palms(p));
    sunny*=1.-.55*smoothstep(.06,0.,along)-.5*rolled*smoothstep(.16,0.,t);
    if(b.w>0.) sunny*=1.-.35*smoothstep(.7,.83,along)*(1.-rolled);
    c=mix(c,col*(warm*sunny+cool),q.x*mask);
  }

  // A large soft evening shade under the texts; the foot of the hero sinks into the page.
  float calm=smoothstep(130.,0.,s.text);
  // The new bills are bright and busy: the shade reaches further while they are what lies behind the texts.
  float bills=clamp((uPeel.w-2.)*2.5,0.,1.)*step(.5,k);
  calm=mix(calm,smoothstep(165.,45.,s.text),bills);
  c*=1.-calm*mix(mix(.62,.8,max(max(bare,peel),step(1.5,k))),.86,bills);
  c*=mix(smoothstep(uSize.y+10.,uSize.y-uSize.y*.24,p.y)*1.02,smoothstep(uSize.y-2.,uSize.y-70.,p.y),uPhone);
  c*=mix(smoothstep(-260.,320.,p.x)*mix(1.,.8,smoothstep(150.,0.,p.y)),1.,uPhone);
  float a=1.;
  // On the photo only what is torn, what flies and its fold are ours.
  if(photo){
    float touched=max(step(.5,k),peel);
    for(int i=ZERO;i<${FLAPS};i++){ vec4 a_=uFlapA[i],b_=uFlapB[i]; if(b_.x>.5&&length(p-a_.xy)<a_.w+b_.x+b_.y*2.+20.) touched=max(touched,max(flapAt(p,a_,b_,.6/uView.z).x,flapAt(p+to*(4.+b_.y*.55),a_,b_,3.+b_.y*.3).x)*keep); }
    a=max(max(own,touched),smoothstep(190.,110.,seam));
    if(uPhone>.5) a=max(touched,smoothstep(90.,30.,seam));
  }
  return vec4(c,a);
}`;
