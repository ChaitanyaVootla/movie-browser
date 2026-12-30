/** As many dents of the first click, and as many claw strokes, as the shader's uniforms hold. */
export const MOST_DENTS = 3;
export const MOST_CLAWS = 2;

/**
 * Hammered silver: every dent of the hammer is a small hollow mirror for the same cold window, tarnish lies on it from straw
 * over blue to black, a map is cut into it whose lines stay black. The title stands up from it, polished.
 */
export const MATERIAL = `
/** The cold window in the dark hall the silver hangs in, as seen towards r (right, down). */
float window_(vec2 r,float dull){
  vec2 w=r-uSun.xy*.62;
  return smoothstep(.05+dull*.2,-.04,length(w*vec2(.7,1.))-.17);
}
/** All it sees there: a dark floor, a sharp horizon, a sky, the window. */
vec3 hall(vec2 r,float dull){
  float up=dot(r,uSun.xy)/max(.2,length(uSun.xy)),soft=.07+dull*.5;
  vec3 c=mix(vec3(.13,.155,.18),vec3(.022,.03,.04),smoothstep(-.75,-.2,up));
  c=mix(c,mix(vec3(.2,.26,.31),vec3(.5,.57,.62),smoothstep(.05,.7,up)),smoothstep(-soft,soft,up-.06));
  c*=mix(1.,.3,smoothstep(.72,1.2,up));
  return c+vec3(.62,.63,.63)*window_(r,dull);
}
/** Tarnish as it grows on silver: straw, copper, violet, blue, black. */
vec3 tarnished(float t){
  vec3 c=mix(vec3(.94,.935,.92),vec3(.86,.7,.42),smoothstep(.06,.2,t));
  c=mix(c,vec3(.5,.24,.13),smoothstep(.18,.32,t));
  c=mix(c,vec3(.19,.13,.24),smoothstep(.31,.44,t));
  c=mix(c,vec3(.12,.17,.22),smoothstep(.42,.6,t));
  c=mix(c,vec3(.04,.062,.085),smoothstep(.62,.86,t));
  return mix(c,vec3(.012,.016,.022),smoothstep(.86,1.05,t));
}
/** The hammer's dents, melted into each other: xy the slope, z 1 on the ridges between them, w the number of the nearest. */
vec4 dentAt(vec2 p){
  vec2 cell=floor(p),slope=vec2(0),near=vec2(9.); float all=0.;
  for(int j=ZERO;j<9;j++){
    vec2 c=cell+vec2(float(j%3)-1.,float(j/3)-1.);
    float n=hash(c),m=hash(c+31.7);
    vec2 to=p-c-.5-(vec2(n,m)-.5)*.78;
    float d=dot(to,to)-.1*hash(c+7.3),w=exp(-d*12.);
    slope+=to*w*(.7+.6*m); all+=w;
    if(d<near.x) near=vec2(d,n);
  }
  slope/=all;
  return vec4(slope,smoothstep(.75,.35,exp(-near.x*12.)/all),near.y);
}
float land(vec2 p){return noise(p)*.56+noise(p*2.3+7.)*.27+noise(p*5.1+3.)*.13+noise(p*11.+1.)*.05;}
/** The map: x how deep a line is cut here (0..1), yz which way its wall falls. */
vec3 cutMap(vec2 p){
  vec2 q=p/(235.*uK)+vec2(3.3,8.1);
  float e=1./(235.*uK),h=land(q);
  vec2 g=vec2(land(q+vec2(e,0))-h,land(q+vec2(0,e))-h);
  float steep=max(length(g),.0011),d=(h-.515)/steep;
  float w=1.15*uK,line=smoothstep(w+.75,w-.35,abs(d));
  // Waterlines off the coast, ever thinner.
  for(int i=ZERO;i<3;i++){
    float at=-(5.+float(i)*6.5+float(i*i))*uK;
    line=max(line,(.62-.17*float(i))*smoothstep(1.15,.2,abs(d-at)));
  }
  float wall=clamp(d/uK,-1.,1.)*exp(-d*d/(9.*uK*uK));
  vec2 fall=g/steep*wall;
  // Hills on the land, each two strokes and some hatching on its dark side.
  vec2 size=vec2(50.,33.)*uK;
  float row=floor(p.y/size.y);
  for(int j=ZERO;j<4;j++){
    float ry=row+float(j/2),shift=mod(ry,2.)*.5+.37*hash(vec2(ry,4.));
    float cx=floor(p.x/size.x-shift)+float(j%2);
    vec2 id=vec2(cx,ry); float n=hash(id+17.),m=hash(id+41.);
    vec2 top=(id+vec2(shift+.15+.5*n,-.25+.4*m))*size;
    float high=land(top/(235.*uK)+vec2(3.3,8.1));
    if(high<.575||m<.2) continue;
    vec2 o=(p-top)/uK; float tall=18.+12.*n;
    if(o.y<-1.5||o.y>tall) continue;
    float jag=(noise(vec2(o.y*.45,n*90.))-.5)*4.5,left=-o.y*(.62+.2*m)+jag,right=o.y*(.7+.25*n)+jag*.8;
    float fade=smoothstep(tall,tall*.55,o.y);
    float s=max(smoothstep(1.2,.4,abs(o.x-left)),smoothstep(1.6,.6,abs(o.x-right)));
    float mid=o.y*.1+jag*.5;
    if(o.x>mid&&o.x<right) s=max(s,.75*smoothstep(.55,.15,abs(fract((o.x*.8+o.y)/3.4)-.5)*3.4*.7));
    line=max(line,s*fade);
  }
  return vec3(line,fall);
}
/** Four gouges side by side. x how deep, yz the slope of its walls, w the burr thrown up beside it. */
vec4 clawed(vec2 p,vec4 at,float open){
  vec4 all=vec4(0);
  if(open<=0.) return all;
  vec2 way=vec2(cos(at.z),sin(at.z)),side=vec2(-way.y,way.x),q=vec2(dot(p-at.xy,way),dot(p-at.xy,side))/uK;
  if(abs(q.x)>190.||abs(q.y)>80.) return all;
  float rough=(noise(vec2(q.x*.16,at.x))-.5)*2.4;
  for(int i=ZERO;i<4;i++){
    float f=float(i),n=hash(vec2(f,at.x)),half_=(112.+42.*n)*(i==0||i==3?.74:1.),begin=-half_+(n-.5)*40.,end=begin+2.*half_*at.w;
    float t=(q.x-begin)/(2.*half_); if(t<0.||q.x>end) continue;
    float y=q.y-(f-1.5)*25.-(t-.5)*(t-.5)*34.*(1.+.2*f)-rough*.5;
    float w=(4.9*pow(t,.35)*sqrt(max(0.,1.-t))*1.5+.25)*open*min(1.,(end-q.x)/14.+.15);
    float in_=smoothstep(w+.5,w-.7,abs(y));
    if(in_>all.x) all.xyz=vec3(in_,side*clamp(y/w,-1.,1.));
    all.w=max(all.w,smoothstep(3.2,.2,abs(abs(y)-w-1.4))*step(.4,w)*(1.-in_));
  }
  return all;
}
float dullOf(float t){return .08+.4*smoothstep(.15,.9,t);}
vec4 material(Surface s){
  vec4 fine=relief(s.p,90.);
  float wide=noise(s.p/(150.*uK))*2.-1.,mid=noise(s.p/(47.*uK)+20.)*2.-1.;
  vec4 logo=logoAt(s.p);
  // How hard it trembles here: under the hand, round a blow, all of it after the third.
  float near=length(s.p-uHand.xy)/(150.*uK),t2=length(s.p-uTorch.xy)/(170.*uK);
  float shake=uHand.z*exp(-near*near)*.9+uTorch.z*exp(-t2*t2)*.75+uShake;
  vec2 fromRing=s.p-uRing.xy; float far=max(length(fromRing),1.),wave=(far-uRing.z)/(30.*uK);
  float ring=uRing.w*exp(-wave*wave);
  shake+=ring*.8;
  // The cut lines and the letters shiver with the plate.
  vec2 p=s.p+shake*1.1*vec2(sin(uTime*71.),cos(uTime*83.));

  vec4 dent=dentAt(mat2(.94,.34,-.34,.94)*p/(25.*uK));
  // From here on slopes point the way the surface looks: into the middle of a hollow.
  vec2 slope=-dent.xy*.27*(.8+.7*noise(p/(90.*uK)+15.))+(vec2(noise(p/(165.*uK)+40.),noise(p/(165.*uK)+70.))-.5)*.62;
  slope+=shake*.15*vec2(sin(uTime*66.+dent.w*40.),cos(uTime*59.+dent.w*77.));
  slope+=fromRing/far*sin(wave*2.4)*ring*.5;
  float bright=0.;
  for(int i=ZERO;i<${MOST_DENTS};i++){
    vec4 d=uDent[i]; vec2 o=s.p-d.xy; float r=length(o)/max(d.z,1.);
    if(r>1.7||d.w<=0.) continue;
    // Not round: the blow slipped a little, and the sheet gave way unevenly.
    vec2 off=o/max(length(o),1.); r*=1.+(noise(off*1.6+d.xy)-.5)*.42+mid*.07+fine.x*.12;
    float in_=smoothstep(1.02,.8,r);
    slope=mix(slope,slope*.22-o/max(d.z,1.)*.36,in_*d.w);
    slope+=off*.42*exp(-(r-1.08)*(r-1.08)*60.)*d.w;
    bright=max(bright,smoothstep(1.08,.72,r+fine.x*.22)*d.w);
  }
  vec3 map=cutMap(p);
  vec4 claw=vec4(0);
  for(int i=ZERO;i<${MOST_CLAWS};i++){vec4 c=clawed(s.p,uClaw[i],uClawOpen[i]);if(c.x+c.w>claw.x+claw.w) claw=c;}

  // The title, a little shaken too.
  float ink=s.ink+(inkAt(p)-s.ink)*step(s.ink,6.);
  vec2 g=vec2(inkAt(p+vec2(1.2,0))-ink,inkAt(p+vec2(0,1.2))-ink)/1.2;
  float word=inside(ink-.2);

  // Tarnish: thick by nature, thin on the ridges, wiped off by the hand; it stays in the lines and round the letters.
  float t=.67+.3*wide+.2*mid;
  float worn=.3*smoothstep(1.1,.0,length((s.p-uMoon.xy)/uMoon.zw))*(.75+.5*mid);
  t=max(t,.6)+.1*smoothstep(-.2,.9,wide);
  float corner=smoothstep(11.*uK,1.*uK,s.ink),calm=smoothstep(136.,2.,length(max(abs(s.p-uBlock.xy)-uBlock.zw,0.))+wide*14.);
  float bare=smoothstep(uBare.z,uBare.z-190.*uK,length(s.p-uBare.xy)+wide*46.*uK+mid*18.*uK)*uBare.w;
  t+=.26*calm;
  float wiped=smoothstep(1.2,6.5,-s.press+mid*.6+fine.x*4.5),line=map.x*(1.-bright*.75),raw=max(claw.x,claw.w);
  // Two finishes, as it lies and as it was wiped. Round the texts the first shows through the second, as light, not as
  // thinner tarnish: that would run through copper and violet there and draw an edge round them.
  float t0=mix(mix(max(t,corner*.8),1.05,line),0.,raw);
  t=mix(t,.02+.07*mid,max(wiped,max(bright,bare)));
  t=mix(mix(max(t,corner*.8),1.05,line),0.,raw);
  float stays=calm*mix(.6,1.,bare),tm=mix(t,t0,stays);

  vec2 n=mix(slope,slope*.35-map.yz*.6,min(1.,length(map.yz)*1.4));
  vec2 lean=(s.p-uMoon.xy)/uMoon.zw*.62; lean=uSun.xy*.62+lean/(1.+.45*length(lean));
  // What the cloth left: fine streaks along its way.
  vec2 cloth=s.stroke/max(length(s.stroke),.05);
  float streak=(noise(vec2(dot(s.p,vec2(-cloth.y,cloth.x))*.8,dot(s.p,cloth)*.035))-.5)*min(1.,length(s.stroke)*2.)*wiped;
  n+=vec2(-cloth.y,cloth.x)*streak*.16;
  vec2 r=n*(2.+1.5*(1.-smoothstep(.1,.5,tm)))+lean;
  float dull=mix(dullOf(t),dullOf(t0),stays);
  vec3 metal=mix(mix(tarnished(t),tarnished(t0),stays),vec3(.82,.84,.85),clamp(worn,0.,.7)*(1.-map.x)*(1.-calm)*(1.-corner*.75)*smoothstep(.3,.5,tm));
  vec3 c=metal*(hall(r,dull)*mix(.74,1.5,dull)+.07)*(1.+streak*.5)+vec3(.8,.92,1.)*window_(r,.12)*smoothstep(.3,.6,tm)*.26*(1.-map.x);
  c*=mix(vec3(1),vec3(.68,.8,.92),smoothstep(.25,.6,tm));
  c*=mix(1.,.5,smoothstep(74.*uK,6.*uK,s.ink));
  // Fresh gouges: the wall that looks to the light is bright, the other black, a thin burr beside them.
  float faces=dot(-claw.yz,uSun.xy)/max(.2,length(uSun.xy))+fine.x*.35;
  c=mix(c,vec3(.92,.95,.98)*(.025+1.05*smoothstep(-.1,.75,faces)),claw.x);
  c+=claw.w*vec3(.8,.88,.96)*.16;
  // The amber: a light that is carried past, and what the bare silver takes from his eyes.
  vec2 to=(uTorch.xy-s.p)/(210.*uK); float reach=length(to); to/=sqrt(1.+reach*reach);
  float glint=smoothstep(.5,.06,length(n*2.-to*1.15))*exp(-reach*reach*.55);
  c+=vec3(1.,.5,.1)*uTorch.z*(glint*mix(1.5,.75,dull)+.1*exp(-reach*reach*1.4))*mix(vec3(1),metal,.35);
  vec2 eye=normalize(uEyes-s.p);
  c+=vec3(1.,.48,.07)*uAmber*smoothstep(.3,.03,length(n*2.-eye*.42))*(1.-tm)*1.1;
  c*=1.+ring*.7*(1.-calm);

  // The letters stand above it and throw a shadow.
  float under=smoothstep(8.*uK,-3.*uK,inkAt(p+uSun.xy*10.*uK));
  c*=1.-.72*under*(1.-word);
  c*=mix(1.,.42,calm);
  float e=clamp(-ink/(5.5*uK),0.,1.);
  vec2 tilt=g*(1.-e)*(1.-e)*.62+slope*.1;
  vec3 grain=logo.rgb/max(logo.a,.05);
  vec3 silver=vec3(.95,.945,.93)*(hall(tilt*1.4+lean*.35+uSun.xy*.3,.12)*.8+.17)*mix(.74,1.12,smoothstep(.08,.75,dot(grain,vec3(.33))));
  silver+=vec3(1.,.5,.1)*uTorch.z*.8*smoothstep(.75,.1,length(tilt*1.4-to))*exp(-reach*reach*.7);
  silver+=vec3(1.,.5,.1)*uAmber*.22;
  c=mix(c,silver,word);

  // Beside him the plate is the wall of the picture; behind him, at the right, it shows only where a hand was. On a phone it
  // lies round his neck, higher at the sides, and the still is clear down to it, where the page fades it out.
  float him=s.people+wide*14.,left,clear=0.;
  vec3 below=still(s.p,1.);
  if(uPhone>.5){
    float line=uEdge-50.*smoothstep(88.,142.,abs(s.p.x-uEyes.x))+wide*7.;
    left=smoothstep(line-12.,line+20.,s.p.y);
    clear=smoothstep(uEdge-100.,uEdge-46.,s.p.y);
  } else left=smoothstep(6.,64.*uK,him)*step(s.p.x,uEyes.x);
  float hand=max(max(wiped,bright),max(max(claw.x,claw.w),ring*.35))*smoothstep(10.,70.*uK,him);
  hand*=uPhone>.5?1.:smoothstep(uSize.y,uSize.y-90.,s.p.y);
  float plate=max(max(left,hand),word),a=max(plate,clear);
  c=mix(below,c,plate/max(a,.001));
  return vec4(c,a);
}`;
