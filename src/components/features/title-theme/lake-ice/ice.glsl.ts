/** Pieces of the hand's cracks, and pockets of air under the ice, that the shader's uniforms hold. */
export const MOST_CRACKS = 30;
export const MOST_AIR = 9;

/**
 * Clear lake ice seen from above: white planes of old cracks that hang down into the dark, flat bubbles frozen in on their
 * way up, the letters let into it like something warm, and blown snow that ends where the picture's own snow begins.
 */
export const MATERIAL = `
/** The picture's own cracks, in shares of the still, go on into the clear ice; z,w beyond 0..1 is outside the picture. */
const vec4 OLD[11]=vec4[11](
  vec4(.385,.70,.088,-.02),vec4(.385,.715,-.06,.775),vec4(.385,.70,.535,-.05),vec4(.385,.72,.30,1.16),vec4(.385,.72,.235,.86),
  vec4(.385,.72,.47,1.3),vec4(-.03,.30,.262,.415),vec4(.205,.735,.02,1.08),vec4(.03,-.05,.165,.21),vec4(.30,1.10,.42,1.9),vec4(.22,.81,.10,1.7));
const vec3 WARM=vec3(1.,.40,.075),cold_=vec3(.52,.72,.86);

float grain(vec2 p,float size,float blur){return (textureLod(uRelief,p/size,blur).r-.5)*1.54;}
/** One crack a-b: x its white line, y the veil of its plane as it goes down. q is already bent. eye: px aside per px down. */
vec2 crack(vec2 q,vec2 a,vec2 b,vec2 eye,float deep,float wide){
  vec2 e=b-a; float long_=length(e); if(long_<3.) return vec2(0); vec2 u=e/long_,r=q-a,n=vec2(-u.y,u.x);
  float along=dot(r,u),side=dot(r,n);
  float on=smoothstep(-3.,3.,along)*smoothstep(3.,-3.,along-long_);
  float tip=smoothstep(0.,60.,long_-along+20.);
  float thick=wide*(.35+.65*tip)*(.55+.9*smoothstep(-.3,.7,grain(vec2(along,side*.2)+a,210.,2.)));
  float line=on*clamp(thick+.5-abs(side),0.,1.);
  float lean=dot(eye,n)+.10*sin(a.x*3.1+a.y),z=-side/(abs(lean)<.02?.02:lean);
  float veil=0.;
  if(z>0.&&z<deep){
    float k=z/deep,g=grain(vec2(along*.8,z*1.7)+b,150.,1.2);
    veil=on*tip*(pow(1.-k,1.7)*(.5+.75*g)+.35*smoothstep(.12,.0,abs(k-.62-.3*g))*(1.-k));
  }
  return vec2(line,max(0.,veil));
}
/** Gas that has frozen in on its way up: flat milky discs, one below the other. d: which one, from the top. x how much, y its rim, z how thick. */
vec3 bubble(vec2 p,float cell,float many,float d){
  vec2 g=p/cell,i=floor(g); float n=hash(i+cell),m=hash(i+17.3),o=hash(i+d*7.7+3.);
  float r=mix(.06,.30,pow(m,2.6))*(1.-.13*d)*mix(.55,1.1,o);
  vec2 c=(vec2(n,hash(i+5.1))-.5)*(1.-2.4*.30)+(vec2(o,hash(i+d+9.))-.5)*r*.7,e=fract(g)-.5-c;
  float w=atan(e.y,e.x),l=(length(e*vec2(1.,1.+.3*(o-.5)))*(1.+.045*sin(w*2.+n*9.)+.03*sin(w*3.+o*20.))-r)*cell;
  float here=step(1.-many,hash(i+41.))*step(d,1.+6.*hash(i+77.));
  return vec3(smoothstep(.7,-.9,l),smoothstep(2.6,.2,abs(l+1.3)),smoothstep(0.,-r*cell,l))*here;
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK;
  vec4 big=relief(p,900.*k),mid=relief(p+vec2(71.,233.),270.*k),fine=relief(p+19.,96.*k),dust=relief(p+vec2(7.,3.),38.),b2=relief(p+vec2(410.,90.),900.*k);
  // Where we look from: everything deeper slides under it, also with the hand.
  vec2 eye=(p-uEye.xy-(uHand.xy-uSize*.5)*.42)/(uEye.z)*vec2(1.,1.1);
  vec2 bend=vec2(big.x*30.+mid.x*11.+fine.x*3.2,b2.x*30.+relief(p+vec2(133.,31.),270.*k).x*11.+relief(p+57.,96.*k).x*3.2)*k,q=p+bend,q2=p+bend-vec2(big.x,b2.x)*30.*k;
  // How far the wind has swept it: 0 the picture's snow, 1 clear ice.
  float way=uPhone>.5?(p.y-uEdge.x)/uEdge.y:(uEdge.x-p.x-.28*(p.y-uSize.y*.5))/uEdge.y;
  vec2 bx=abs(p-uBlock.xy)-uBlock.zw; float block=length(max(bx,0.))+min(max(bx.x,bx.y),0.)-34.*k;
  // The warm letters and the texts always lie on clear ice, also where the window is narrow.
  float need=max(smoothstep(90.*k,20.*k,s.ink),smoothstep(30.*k,-20.*k,block));
  float swept=max(way,need*.75)+big.x*.42+mid.x*.20+fine.x*.09+dust.x*.05;
  float calm=max(smoothstep(80.*k,10.,s.ink),smoothstep(60.,0.,s.text));
  float drift=smoothstep(.36,.62,big.x*.55+b2.x*.5+mid.x*.25+fine.x*.10)*(1.-calm)*smoothstep(1.25,.35,way);
  float wiped=smoothstep(-1.,-7.,s.press+fine.x*2.);
  float snow=max(1.-smoothstep(-.05,.13,swept),drift*.9);
  // The third click: wind from the top right lays snow over the ice, deep there and thinner and thinner towards the lower
  // left, where the texts are. It drifts up against the letters and leaves dark ice in their lee.
  float gone=0.,lying=0.;
  if(uBlow.y>0.){
    vec2 wind=vec2(-.87,.49),along=vec2(dot(p,wind),dot(p,vec2(.49,.87)));
    float long1=grain(vec2(along.x*.24,along.y)+vec2(90.,20.),360.*k,0.),long2=grain(vec2(along.x*.17,along.y)+vec2(10.,310.),130.*k,0.);
    float up=clamp((uBlock.y-uBlock.w-p.y)/(120.*k),-3.,3.),off=uPhone>.5?-3.:clamp((p.x-uBlock.x-uBlock.z)/(200.*k),-3.,3.);
    float lay=.62*log(exp(1.6*up)+exp(1.6*off))/1.6+long1*.62+long2*.30+mid.x*.14;
    gone=max(smoothstep(.02,.80,lay),.30*smoothstep(-.85,.30,lay+dust.x*.45+fine.x*.2)*(.35+.65*smoothstep(-.35,.5,long2)));
    float lee=inkAt(p-wind*6.*k)+(mid.x*7.+fine.x*5.+dust.x*2.)*k;
    gone*=smoothstep(4.*k,14.*k,lee)*smoothstep(.5,3.*k,s.ink);
    float passed=smoothstep(70.*k,-70.*k,(uSize.x-p.x)*.87+p.y*.49-uBlow.x+(big.x*60.+long2*50.+fine.x*14.)*k);
    lying=passed*uBlow.y; gone*=lying;
  }
  // It thaws from the letters outwards, soon as one uneven oval: the distance to the letters alone would grow into a box.
  vec2 half_=uInk.zw*.64; float oval=(length((p-uInk.xy-uInk.zw*.5)/half_)-1.)*half_.y,from=mix(s.ink,max(oval,s.ink*.5),smoothstep(8.*k,56.*k,s.ink));
  float thaw=smoothstep(30.*k,-14.*k,from-uThaw*1040.*k+34.*k*(1.-min(1.,uThaw*14.))+(big.x*64.+mid.x*46.+fine.x*18.)*k*min(1.,uThaw*6.));
  gone*=1.-thaw; lying*=uGlow;
  snow*=1.-wiped;

  // The dark water under it, a little light where the ice is thinner.
  float glim=.5+.5*big.x+.25*b2.x;
  vec3 c=mix(vec3(.0012,.0065,.016),vec3(.006,.045,.082),smoothstep(.15,1.05,glim));
  c=mix(c,vec3(.03,.13,.20),smoothstep(1.5,.05,way)*.8);
  float warm=exp(-max(s.ink,0.)/(13.*k))*.30+exp(-max(s.ink,0.)/(64.*k))*.34;
  warm*=uSunny*(1.-.92*lying);
  // Bubbles, the deep ones first.
  float white=0.,heap=smoothstep(.0,.75,b2.x*.9+mid.x*.35+.14),clear=1.-.9*smoothstep(34.*k,6.,s.ink);
  for(int i=ZERO;i<6;i++){
    float d=float(5-i),fog=exp(-d*.42); vec2 at=p+eye*(6.+d*24.)*k;
    vec3 b=bubble(at,82.*k,.20+.42*heap,d),t=bubble(at+vec2(311.,97.),31.*k,.02+.30*heap,d);
    c=mix(c,mix(vec3(.12,.30,.40),vec3(.42,.60,.70),b.z)*fog,b.x*.62*clear);
    white=white*(1.-b.x*.7)+(b.x*(.10+.30*b.z)+b.y*.34+t.x*.34)*fog*clear;
  }
  // Old cracks, then the hand's.
  vec2 cr=vec2(0);
  for(int i=ZERO;i<11;i++){
    vec4 o=OLD[i]; vec2 a=uStillAt.xy+o.xy*uStillAt.zw,b=uStillAt.xy+o.zw*uStillAt.zw;
    vec2 t=crack(q,a,b,eye,(120.-float(i)*5.)*k,(1.5-.06*float(i))*k);
    cr=max(cr,t*(i>5?.6:.85));
  }
  float now=0.;
  for(int i=ZERO;i<${MOST_CRACKS};i++){
    if(uSplit[i]<=0.) continue;
    vec4 o=uCrack[i]; vec2 lo=min(o.xy,o.zw)-150.*k,hi=max(o.xy,o.zw)+150.*k;
    if(q2.x<lo.x||q2.y<lo.y||q2.x>hi.x||q2.y>hi.y) continue;
    vec2 t=crack(q2,o.xy,o.zw,eye,105.*k,1.9*k*uSplit[i])*vec2(1.,min(1.,uSplit[i]*1.3));
    cr=max(cr,t*smoothstep(0.,.25,uSplit[i])); now=max(now,t.x*uSplit[i]);
  }
  // Air that somebody's breath has pushed under the ice.
  float air=0.; vec2 swell=vec2(0);
  for(int i=ZERO;i<${MOST_AIR};i++){vec2 d=p+vec2(mid.x,fine.x)*3.*k-uAir[i].xy; float t=uAir[i].z*uAir[i].z/(dot(d,d)+30.); air+=t; swell+=t*d/(uAir[i].z+6.);}
  float skin=(1.-1./sqrt(max(air,1e-3)))*60.*k,pocket=smoothstep(-.7,1.,skin),flat_=smoothstep(0.,11.*k,skin);
  vec2 tilt=swell/max(air,.01)*(1.-flat_);
  c=mix(c,c*.5+vec3(.05,.15,.20)+cold_*(.16+.10*mid.x+.05*fine.x),pocket*.85);
  white=white*(1.-pocket*.8)+pocket*(1.1*smoothstep(2.4*k,0.,skin)+.9*smoothstep(.25,.95,-tilt.x*.6-tilt.y)*(1.-flat_)+.10*smoothstep(.3,.8,big.x+fine.x*.5));
  // Light: cold from above, warm from the letters; both only show where something white is in the way.
  float lace=cr.x*.95+cr.y*.42+white*.55;
  c+=lace*(cold_*(.55+.45*smoothstep(1.4,.1,way))*(1.-min(.85,warm*1.4))+WARM*warm*1.9);
  c+=WARM*warm*warm*(.42+.20*mid.x+.10*fine.x);
  c+=cold_*now*.35;
  // Fine scratches and a breath of dust on the surface.
  float scratch=smoothstep(.62,.95,grain(vec2(p.x*.35+p.y*.9,p.y*.04-p.x*.03),260.,.0))*.05+smoothstep(.5,1.1,dust.x+mid.x*.7)*.05;
  c+=cold_*scratch*(1.-wiped)*(1.-calm*.6);
  c=mix(c,vec3(.75,.85,.92),clamp(wiped*s.fresh*smoothstep(.1,.7,dust.x+fine.x*.4)*.7,0.,1.));

  // The letters: solid and warm, a finger thick, cut into the ice.
  // Their sides go down into the ice and lose their light there.
  float body=0.,sink=1.;
  for(int i=8+ZERO;i>0;i--){float z=float(i)/8.,b=inside(inkAt(p+eye*z*34.*k)); body=max(body,b); sink=mix(sink,z,b);}
  float torn=cr.y*2.5+cr.x*2.;
  vec4 ink=logoAt(p+vec2(fine.y,fine.z)*3.*k+eye*torn);
  float al=smoothstep(.04,.96,ink.a); vec3 tint=ink.rgb/max(ink.a,.02);
  c=mix(c,mix(vec3(.62,.17,.022),vec3(.075,.018,.012),pow(sink,.7))*(.85+.4*mid.x+.25*fine.x)*uSunny+c*sink*.35,body*(1.-al));
  float glass=.94+.16*mid.x+.10*fine.x;
  vec3 letter=tint*glass*mix(.5,1.12,uSunny);
  // In the snow they stop glowing: solid, deep burnt orange; what is white in the title stays white.
  letter=mix(letter,vec3(.60,.105,.006)*(.86+.22*glass),lying*smoothstep(.2,.55,1.-tint.b/max(tint.r,.02)));
  letter+=vec3(1.,.8,.5)*(1.-lying)*smoothstep(3.*k,.0,-s.ink)*.10*max(0.,.4-dot(normalOf(mid.yz*9.),vec3(.4,.7,0.)));
  letter=mix(letter,vec3(.93,.96,1.),clamp(cr.x*.75+cr.y*.16,0.,.8));
  c=mix(c,letter,al);

  // Snow: the picture's own where there is one.
  vec2 v=(p-uStillAt.xy)/uStillAt.zw; float has=smoothstep(1.,.93,v.y)*smoothstep(.01,.24,v.x+mid.x*.05);
  has*=mix(1.,smoothstep(4.,26.,s.people),smoothstep(0.,.2,gone));   // new snow never shows the two of them again
  float lump=dot(normalOf(mid.yz*2.6+fine.yz*2.2+dust.yz*1.1),uSun)/uSun.z;
  vec3 flake=mix(vec3(.50,.60,.74),vec3(.66,.74,.86),.5+.5*big.x)*(.55+.48*lump);
  flake=mix(flake,still(p,1.)*(.86+.16*lump),has*.8);
  flake=mix(flake,flake*vec3(.42,.78,1.02),smoothstep(.9,.25,gone)*step(.001,gone)*(1.-snow));   // thin snow lets the ice through
  float cover=max(snow,gone);
  c*=1.-.35*smoothstep(0.,.6,cover)*(1.-cover);
  c=mix(c,flake,cover);
  c*=mix(.46,1.,smoothstep(-60.*k,110.*k,block+mid.x*30.));
  float edge=uPhone>.5?smoothstep(uEdge.x-uEdge.y*.9,uEdge.x-uEdge.y*.35,p.y):smoothstep(uEdge.z,uEdge.z-uEdge.w,p.x);
  edge=max(edge,need);
  float free=smoothstep(2.,30.,s.people+mid.x*8.);
  if(uPhone>.5) free=max(free,smoothstep(uEdge.x-uEdge.y*.55,uEdge.x-uEdge.y*.1,p.y+mid.x*12.));  // there the page has already faded them out
  return vec4(c,max(edge*free,al));
}`;
