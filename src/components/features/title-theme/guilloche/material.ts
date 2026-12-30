import { MOST_TUGS } from "./tugs";

/**
 * Line engraving, all of it worked out from formulas: strands of sine waves that run between two curved borders (the arrows)
 * or round a circle (the rosettes). Every line is about one css px wide, sharp at any zoom, and nothing of it is a drawing of
 * an existing print.
 */
export const MATERIAL = `
const float TAU=6.2831853;
/** How much a line covers here: \`phase\` counts lines, \`dens\` lines a css px, \`w\` half its width. Too dense to see = its tone. */
float hair(float phase,float dens,float w){
  float d=abs(fract(phase+.5)-.5)/max(dens,1e-4);
  return mix(clamp((w-d)*uView.z+.5,0.,1.),min(1.,2.*w*dens),smoothstep(.32,.62,dens/uView.z));
}
/** Strands that swing between -w and w: \`along\` in radians, \`y\` css px from the middle, \`dw\` how fast w changes, \`da\` radians a css px. */
float gWet;
float lace(float along,float y,float w,float dw,float da,float n,float lw){
  float v=y/w; if(abs(v)>1.+1./w) return 0.; lw+=.75*gWet;
  v=clamp(v,-1.,1.);
  float s=sqrt(max(1.-v*v,3e-4)),a=asin(v),k=n/TAU,gy=1./(w*s),gx=v*dw*gy;
  return max(hair((a-along)*k,length(vec2(gy,gx+da))*k,lw),hair((3.1415927-a-along)*k,length(vec2(gy,gx-da))*k,lw))
    *clamp((1.-abs(y/w))*w*uView.z+1.,0.,1.);
}
/** A ring of lace: middle r0, half width amp, m waves round it, petals that swell. */
float ring(vec2 d,float r0,float amp,float m,float petals,float deep,float turn,float n,float lw){
  float r=length(d)+1e-3,most=amp*(1.+deep)+1.; if(abs(r-r0)>most) return 0.;
  float t=atan(d.y,d.x)+turn;
  return lace(m*t,r-r0,amp*(1.+deep*cos(petals*t)),-amp*deep*petals*sin(petals*t)/r,m/r,n,lw);
}
/** Distance to an arrow, negative inside. a: middle and half height at the title, the same in the still. b: x where the head begins, x of the tip, half its height. */
float arrow(vec2 q,vec4 a,vec3 b,out float y,out float tall,out float u){
  float k=smoothstep(uBend.x,uBend.y,q.x),h=mix(a.y,a.w,k),way=b.y>b.x?1.:-1.;
  y=q.y-mix(a.x,a.z,k); u=(q.x-b.x)*way;
  float L=abs(b.y-b.x),t=clamp(1.-u/L,0.,1.);
  tall=u>0.?b.z*t:h;
  if(u<=0.) return min(abs(y)-h,max(-u,abs(y)-b.z)+step(b.z,abs(y))*9.)<0.||abs(y)<h?abs(y)-h:min(abs(y)-h,-u);
  return max((abs(y)-b.z*(1.-u/L))*L/length(vec2(L,b.z)),-u);
}
/** What fills an arrow: two strands that swell in turn, a thin one down the middle. */
float strands(float u,float y,float tall,float wave,float n){
  float H=max(tall-6.,1.),e=TAU/(wave*1.5),c=cos(u*e),d=H*.33*e*sin(u*e);
  float l=lace(u*TAU/wave,y,H*(.65+.33*c),-d,TAU/wave,n,.62);
  l=max(l,.85*lace(u*TAU/(wave*.75)+1.,y,H*(.65-.33*c),d,TAU/(wave*.75),n-2.,.5));
  return max(l,.9*lace(u*TAU/(wave*.5),y,H*.17,0.,TAU/(wave*.5),4.,.5))*smoothstep(3.,16.,tall);
}
/** How much of the pixel a letter covers. Not from the distance: noise in a small logo's alpha leaves steps along its edges. */
float letter(vec2 p){
  vec2 u=(p-uInk.xy)/uInk.zw,on=step(vec2(0),u)*step(u,vec2(1));
  float a=textureLod(uLogo,u,0.).a*on.x*on.y,s=max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x));
  return clamp((a-.5)*s+.5,0.,1.);
}
/** One of the title's three printings: x, y, z ink, w how much. */
vec4 printed(vec2 p,float ink,vec2 out_,float kind){
  float k=uInk.z/360.,body=letter(p),edge=body*(1.-inside(ink+1.6*max(.75,k)));
  if(kind<.5){
    // Solid white; the sides away from the light are hatched like a cut numeral.
    float shade=max(0.,dot(out_,vec2(.72,.69)))*smoothstep(-5.5*k-1.,-1.6,ink)*smoothstep(-1.1,-1.8,ink);
    float hatch=hair((p.x-p.y)/3.4,.416,shade*.8)*step(.1,shade);
    return vec4(mix(vec3(.985,.995,1.),vec3(.05,.27,.8),hatch*.42),body);
  }
  if(kind<1.5){
    float l=hair((p.y+2.2*sin(p.x/8.))/3.6,.28,1.12+.35*dot(out_,vec2(-.7,-.7))*smoothstep(-9.*k,0.,ink));
    return vec4(vec3(1.,.66,.06),body*max(edge,l));
  }
  float l=max(hair((p.x+p.y)/6.4,.22,1.4),hair((p.x-p.y)/6.4,.22,1.4));
  return vec4(mix(vec3(1.,.16,.035),vec3(1.,.93,.86),edge),body*max(edge,l));
}
vec4 material(Surface s){
  vec2 p=s.p,pull=vec2(0);
  float k=max(.62,min(1.15,uInk.z/360.));
  // The hand draws the lines along; they swing back.
  for(int i=ZERO;i<${MOST_TUGS};i++){ vec2 d=(p-uTug[i].xy)/(54.*k); pull+=uTug[i].zw*exp(-dot(d,d)); }
  vec2 near=p-uHand.xy; float l2=dot(near,near)/(58.*58.*k*k);
  pull+=near*.32*exp(-l2)*step(1.,uHand.x+uHand.y);
  float e=(length(p-uRing.xy)-uRing.z)/(34.*k);
  pull+=normalize(p-uRing.xy+.01)*uRing.w*exp(-e*e);
  float free=smoothstep(2.,46.,s.people);
  vec2 q=p-pull*free;

  // The picture's own three colours, so that nothing shows where our ground ends beside the men.
  vec3 sky=vec3(.0004,.3,.863),pale=vec3(.009,.258,.617),deep=vec3(.0137,.063,.342),night=vec3(.0006,.008,.075);
  float key=smoothstep(-1.,2.5,s.people),knock=smoothstep(2.,7.,s.people);
  vec4 foot=vec4(uStillAt.y+uStillAt.w,uStillAt.x,0,0);
  float low=uPhone>.5?smoothstep(foot.x-80.,foot.x-6.,p.y):smoothstep(uSize.y-150.,uSize.y-10.,p.y);
  float calm=max(uPhone>.5?smoothstep(110.,8.,s.text):.9*smoothstep(46.,4.,s.text),uPhone>.5?0.:smoothstep(uText.x-64.,uText.x+22.,p.y)*smoothstep(uText.y+330.,uText.y-90.,p.x+.5*(p.y-uText.x)));
  float dim=max(calm*.93,max(low*mix(.82,1.,uPhone),uPhone>.5?0.:.5*smoothstep(foot.y+120.,-120.,p.x)));
  // Where the title lies over a man the page's fade is over him too: the ground goes as dark as he does.
  dim=max(dim,uText.z*.8*smoothstep(uSize.x*.6,uSize.x*.22,p.x));
  vec3 c=mix(sky,night,dim);

  float wet=smoothstep(-.6,-4.5,s.press); gWet=wet;
  // Behind everything one giant rosette, with the men before its middle.
  vec2 g=q-uRose.xy; float R=uRose.z;
  float lines=ring(g,.4*R,.15*R,18.,6.,.25,uTurn,8.,.6);
  lines=max(lines,ring(g,.62*R,.13*R,12.,12.,.34,-uTurn*.8,14.,.6));
  lines=max(lines,ring(g,.88*R,.17*R,24.,8.,.3,uTurn*.6,9.,.6));
  lines=max(lines,.8*ring(g,.88*R,.1*R,16.,8.,-.4,-uTurn*.6+.2,11.,.5));
  vec3 thin=mix(vec3(.16,.62,1.),vec3(.03,.2,.62),dim);
  float quiet=1.-.96*calm;
  vec3 gold=vec3(1.,.63,.07);
  c=mix(c,mix(thin,gold,wet),lines*quiet*mix(.62,1.,wet)*knock);

  // The two arrows of the picture run on under the title, the lines in them against each other.
  float y,tall,u,d;
  float hush=mix(.3,1.,smoothstep(3.,30.,s.ink));
  vec2 z=q; z.y+=uRun.y*exp(-pow((q.x-uRun.x)/90.,2.))*sin((q.x-uRun.x)/19.);
  d=arrow(z,uDark,uDarkHead,y,tall,u);
  float body=inside(d); vec3 dark=mix(deep,night,max(calm*.6,uText.z*dim));
  dark=mix(dark,mix(vec3(.24,.47,1.),gold,wet),max(strands(u+uFlow.y,y,tall,150.,13.)*mix(.85,1.,wet),inside(abs(d+3.2)-.6)*.9)*hush*knock);
  c=mix(c,dark,body);
  z=q; z.y+=uRun.w*exp(-pow((q.x-uRun.z)/90.,2.))*sin((q.x-uRun.z)/19.);
  d=arrow(z,uPale,uPaleHead,y,tall,u);
  body=inside(d); vec3 light=mix(pale,night,max(calm*.5,uText.z*dim));
  c=mix(c,c*.72,smoothstep(7.,0.,d)*.5);
  light=mix(light,mix(vec3(.4,.82,1.),gold,wet),max(strands(u-uFlow.x,y,tall,118.,11.)*mix(.8,1.,wet),inside(abs(d+3.2)-.6)*.9)*hush*knock);
  c=mix(c,light,body);

  c=mix(c,vec3(1.,.42,.02),wet*.1*quiet*knock);

  // Seals that a click engraves.
  for(int i=ZERO;i<3;i++){
    vec4 a=uSeal[i]; vec2 m=uSealInk[i]; if(m.y<.004) continue;
    vec2 v=q-a.xy; float r=length(v); if(r>a.z*1.06) continue;
    float t=fract(atan(v.y,v.x)/TAU+a.w*.35),pen=smoothstep(m.x*1.06,m.x*1.06-.06,t);
    float w=float(i);
    float n=ring(v,.77*a.z,.17*a.z,12.+4.*w,6.+2.*w,.3,a.w,10.,.62);
    n=max(n,ring(v,.45*a.z,.22*a.z,8.+w,8.+w,.28,-a.w*1.4,9.,.6));
    n=max(n,ring(v,.17*a.z,.12*a.z,5.+w,5.+w,.3,a.w*2.,7.,.55));
    vec3 ink=i==0?gold:i==1?vec3(1.,.27,.08):vec3(.95,.98,1.);
    c=mix(c,night,.45*m.y*smoothstep(a.z*1.04,a.z*.8,r)*pen*quiet);
    c=mix(c,ink,n*pen*m.y*quiet*knock);
  }
  c*=1.+.05*relief(p,210.).x;

  // The title: a calm border round it, a thin contour, then the letters.
  vec2 at=p-pull*free*.16;
  float ink=inkAt(at);
  vec2 out_=vec2(inkAt(at+vec2(1.,0))-ink,inkAt(at+vec2(0,1.))-ink); out_/=max(length(out_),.2);
  float whole=1.-uFork.w;
  float moat=inside(ink-4.2*k)*whole,mark=inside(ink-5.7*k)*whole;
  c=mix(c,vec3(.0012,.018,.13),moat*.96);
  c=mix(c,vec3(.62,.88,1.),inside(abs(ink-5.2*k)-.55)*.75*whole);
  if(uFork.w>0.){
    // Three printings of it run apart and find each other again.
    for(int i=ZERO;i<3;i++){
      vec2 o=i==0?uFork.xy:i==1?uForkTo.xy:uForkTo.zw;
      vec2 b=p-o; float n=inkAt(b); vec2 f=vec2(inkAt(b+vec2(1.,0))-n,inkAt(b+vec2(0,1.))-n);
      vec4 t=printed(b,n,f/max(length(f),.2),float(2-i));
      c=mix(c,c*.3,inside(n-3.)*.7*uFork.w);
      c=mix(c,t.rgb,t.a); mark=max(mark,inside(n-1.));
    }
  } else {
    float to=length(p-uPrint.xy)-uPrint.z;
    vec4 t=printed(at,ink,out_,to<0.?uPrint.w:uWas);
    // Under the hand it is another print at once.
    if(wet>.01){ vec4 f=printed(at,ink,out_,1.); float cut=smoothstep(.35,.6,wet); t=mix(t,f,cut*(uPrint.w<.5||to>0.?1.:0.)); }
    c=mix(c,t.rgb,t.a);
    c=mix(c,vec3(1.),letter(at)*smoothstep(7.,0.,abs(to))*.9);
  }
  float a=key;
  // Beside the men the page's own fade goes on.
  float side=smoothstep(90.,14.,s.people);
  a*=1.-low*side*(uPhone>.5?step(p.y,foot.x):1.);
  // The letters stand before everybody: narrow pages lay them over the picture.
  return vec4(c,max(a,mark));
}`;
