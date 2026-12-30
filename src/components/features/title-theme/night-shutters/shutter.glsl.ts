/** The look of the shutters: brick wall, steel plates, the title cut through them, chain, and the light outside. All linear. */
const TOOLS = `
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void lay(inout vec3 o,vec3 c,float a){o=mix(o,c,clamp(a,0.,1.));}
/** How far a point is from the open side, where the evening comes in: from the right, on a phone from above. */
float deepIn(vec2 p){return max(uPhone>.5?p.y-uWin.y:uWin.w-p.x,0.);}
vec3 key(vec2 p){
  float e=deepIn(p)/uK,f=exp(-e/150.)*.95+exp(-e/560.)*.55;
  vec3 day=mix(vec3(1.05,.30,.10)*.5,vec3(1.,.60,.23)*2.1,uDay.y);
  return f*(mix(vec3(.10,.21,.38)*.95,day,uDay.x)+vec3(.74,.90,1.)*(uLamps.x*.7+uLamps.y*1.1))*uFlick;
}
/** Grazing light from the open side on a rough thing. \`ao\` 0 in a corner. */
vec3 shade(vec3 color,vec3 n,float gloss,vec2 p,float ao){
  vec3 L=normalize(mix(vec3(.84,-.30,.45),vec3(.22,-.86,.46),uPhone)),h=normalize(L+vec3(0.,0.,1.)),K=key(p);
  float d=max(dot(n,L),0.),s=pow(max(dot(n,h),0.),mix(9.,70.,gloss))*mix(.05,.95,gloss);
  vec3 dim=mix(vec3(.030,.046,.072),vec3(.085,.125,.170),uDay.x)+vec3(.05,.07,.09)*uLamps.y;
  return color*(dim*(.62+.38*n.z-.35*n.y)*mix(.35,1.,ao)+K*d*ao*1.25)+K*s*mix(.2,1.,ao)*.8;
}
/** Blows from outside: how far the steel stands out towards us (x) and its slope; the last ones, then old ones that never go. w: the shadow each throws on the plate beside it. */
vec4 dents(vec2 q){
  vec4 o=vec4(0.);
  for(int i=ZERO;i<13;i++){
    vec4 D=uDent[min(i,7)]; if(i>7) D=uOld[max(i-8,0)]; if(D.w<.05) continue;
    vec2 v=(q-D.xy)/D.z; float a=atan(v.y,v.x),sd=D.x*.37+D.y*.11,l=length(v)*(1.+.11*sin(a*2.+sd)+.08*sin(a*3.-sd*2.)+.04*sin(a*7.+sd));
    if(l>2.6) continue;
    // A blunt cap with a hard fold round its foot, and creases that run out from the middle.
    vec2 to=v/max(length(v),.05); float in_=1.-smoothstep(.86,1.06,l),fold=exp(-pow((l-1.14)*6.5,2.)),crease=sin(a*5.+sd*3.+l*1.5)*smoothstep(.1,.5,l)*in_,steep=D.w/D.z;
    o+=vec4(D.w*max(1.-l*l*.95,0.)*in_,steep*((-2.1*l*in_+fold*.55)*to+vec2(-to.y,to.x)*crease*.38),smoothstep(1.85,.98,l)*smoothstep(.80,1.05,l)*smoothstep(-.15,.75,dot(to,vec2(-.86,.50)))*min(steep*1.5,1.));
  }
  return o;
}
/** What stands before the steel outside: only its darkness. */
float dark(vec2 p,float n){vec2 v=(p-uBlob.xy)/(uBlob.z*vec2(1.,1.7));return 1.-uBlob.w*smoothstep(1.25,.35,length(v)+n*.28);}
/** The evening, the night, the lamps behind the steel. \`v\` 0 at the top of the letters, 1 at their foot. */
vec3 outside(vec2 p,float n){
  vec2 u=(p-uInk.xy)/uInk.zw; float v=clamp(u.y,-.4,1.3);
  vec3 s=still(uStillAt.xy+uStillAt.zw*vec2(.175+.235*clamp(u.x,-.1,1.15),.02+.29*clamp(v,0.,1.05)),3.);
  float l=dot(s,vec3(.35,.5,.15));
  vec3 gold=mix(vec3(1.,.66,.25)*.92,vec3(1.08,.97,.76),smoothstep(.02,.50,l))*mix(1.,.80,smoothstep(.2,1.2,v));
  // The sun sinks: the light goes down through the letters, redder and redder.
  float sun=smoothstep(uSink-.42,uSink+.30,v);
  vec3 red=mix(vec3(.05,.045,.09),vec3(1.05,.26,.05),sun);
  vec3 night=vec3(.075,.150,.255)*(.75+.5*l)*mix(1.15,.75,v);
  vec3 day=mix(red,gold,uDay.y);
  vec3 c=mix(night,day,uDay.x);
  float left=smoothstep(.72,.30,u.x);
  c=mix(c,vec3(.93,.985,1.04),clamp(uLamps.x*left+uLamps.y,0.,1.)*(.90+.1*n));
  return c*dark(p,n)*mix(1.,uFlick,.75);
}
`;

const WALL = `
/** Old house brick in running bond: colour in rgb and what is above the mortar in a; its slope comes out in \`sl\`. \`round_\` 1 where a brick goes round the corner. */
vec4 brick(vec2 g,vec4 mid,vec4 fine,float round_,out vec2 sl){
  vec2 size=vec2(64.,20.)*uK; float row=floor(g.y/size.y); g.x+=size.x*(.5*mod(row,2.)+.05*(hash(vec2(row,3.))-.5)*(1.-round_));
  vec2 id=vec2(floor(g.x/size.x),row),v=(fract(g/size)-.5)*size; float h=hash(id+17.),h2=hash(id*1.7+5.),h3=hash(id*2.3+11.);
  v.y+=mid.y*7.*uK+(h2-.5)*1.1*uK+v.x*(h3-.5)*.025;
  vec2 b=size*.5-vec2(1.9,1.8)*uK; float d=mix(box(v,b,1.7*uK),abs(v.y)-b.y,round_);
  // Corners broken off, edges worn; now and then a face has come away.
  float chip=smoothstep(.28,.75,fine.x+.5*mid.x+.35*(h3-.5))*3.6*uK; d+=fine.x*.8*uK+chip*smoothstep(-6.*uK,-1.*uK,d);
  float up=smoothstep(.9*uK,-1.5*uK,d),edge=smoothstep(-3.6*uK,-.4*uK,d)*smoothstep(2.*uK,-.6*uK,d),spall=step(.86,h2)*smoothstep(-.1,.35,mid.x+fine.x*.6);
  vec2 q=v/b; sl=(abs(q.y)*b.x>abs(q.x)*b.x-b.x+b.y?vec2(0.,sign(v.y)):vec2(sign(v.x)*(1.-round_),0.))*edge*1.25+vec2(h-.5,h2-.5)*.13;
  vec3 c=mix(vec3(.150,.050,.026),vec3(.255,.112,.058),h); c=mix(c,vec3(.092,.040,.030),step(.74,h3)); c=mix(c,vec3(.31,.175,.095),step(.9,h)*.6);
  c*=.86+.34*fine.x+.20*mid.x; c=mix(c,vec3(.27,.135,.075),spall*.55);
  return vec4(mix(vec3(.235,.205,.160)*(.76+.35*fine.x),c,up),up);
}
/** What years of rain and smoke leave on a wall: runs down from \`y\`, broken up. */
float soot(vec2 p,float y,float reach){float d=(p.y-y)/reach; return step(0.,d)*exp(-d*1.6)*smoothstep(.25,.85,noise(vec2(p.x*.07/uK,p.y*.006/uK))*.65+noise(vec2(p.x*.23/uK,p.y*.012/uK+4.))*.45);}
vec3 wall(vec2 p,vec4 big,vec4 mid,vec4 fine){
  vec2 sl; float k=uK,y0=uWin.y-3.*k;
  // One long stone over the window.
  vec2 lc=vec2((uWin.x+uWin.z)*.5,y0-15.*k),lb=vec2((uWin.z-uWin.x)*.5+24.*k,15.*k); float ld=box(p-lc,lb,2.*k)+fine.x*1.1*k+smoothstep(.35,.8,fine.x+.4*mid.x)*4.*k;
  vec4 c=brick(vec2(p.x-uCorner.x,p.y-y0),mid,fine,smoothstep(5.*k,3.*k,uCorner.x-p.x),sl);
  float ao=mix(.80,1.,c.a); vec3 col=c.rgb; vec2 all=sl+big.yz*5.*k+mid.yz*2.2*k+fine.yz*1.1*k;
  float dirt=max(soot(p,y0,150.*k),.8*soot(p+vec2(31.*k,0.),-30.*k,120.*k)); ao*=1.-.55*smoothstep(9.*k,0.,ld)*step(0.,ld)*step(lc.y,p.y);
  if(ld<0.){
    vec2 v=(p-lc)/lb; float e=smoothstep(-4.5*k,-.5*k,ld),crack=smoothstep(1.3*k,.3*k,abs(p.x-lc.x-lb.x*.46-(noise(vec2(p.y*.16/k,2.))-.5)*16.*k));
    col=mix(vec3(.205,.182,.142),vec3(.135,.122,.100),.5+.5*mid.x)*(.88+.35*fine.x)*(1.-.75*crack); all=vec2(step(.97,abs(v.x))*sign(v.x),abs(v.x)>.97?0.:sign(v.y))*e*1.15+mid.yz*3.*k+fine.yz*1.6*k; ao=1.; c.a=1.;
    dirt=smoothstep(.2,1.,.5+.5*v.y+.6*mid.x)*.6;
  }
  return shade(mix(col,vec3(.020,.018,.017),clamp(dirt,0.,1.)*.72),normalOf(all),.10*c.a,p,ao);
}
/** Round the corner: the side of the house runs back towards the end of the street, its courses with it, in the evening sun. */
vec3 side(vec2 p,vec4 mid,vec4 fine,out float foot){
  float f=(p.x-uCorner.x)/max(uCorner.z-uCorner.x,1.),h=(p.y-uCorner.w*f)/(1.-f),u=f/(1.-f)*(uCorner.z-uCorner.x)*3.9; foot=h-uCorner.y;
  vec2 sl; vec4 c=brick(vec2(u,h-uWin.y+3.*uK),mid,fine,smoothstep(12.*uK,8.*uK,u),sl); vec3 K=key(vec2(uWin.w,p.y));
  float l=.66+.42*dot(sl+mid.yz*3.*uK+fine.yz*1.6*uK,vec2(.75,-.65))+.25*fine.x;
  vec3 o=c.rgb*(1.-.45*soot(vec2(u,h),uWin.y-60.*uK,260.*uK))*(K*max(l,.06)*1.75*mix(.5,1.,c.a)+vec3(.05,.07,.10)*(.3+.7*uDay.x));
  return o+K*vec3(.30,.20,.11)*exp(-(p.x-uCorner.x)/(1.7*uK))*(.5+.5*c.a);
}
/** Ground at the foot of the house, for a blade that grows at x. */
float footAt(float x){float f=clamp((x-uCorner.x)/max(uCorner.z-uCorner.x,1.),0.,1.),fe=(uWin.w-uCorner.x)/max(uCorner.z-uCorner.x,1.); return mix(uCorner.y,uCorner.w,min(f,fe))+max(0.,x-uWin.w)*.10;}
/** Tall dry grass that has grown up at the corner; the sun stands behind it. */
vec4 grass(vec2 p){
  vec4 o=vec4(0.); float k=uK;
  if(p.x>uCorner.x-150.*k&&p.x<uWin.w+92.*k&&p.y>uCorner.y-104.*k) for(int i=ZERO;i<27;i++){
    float layer=float(i/9),cell=(5.6-layer*.7)*k,id=floor(p.x/cell)+float(i-(i/9)*9)-4.,h=hash(vec2(id,layer+3.)),h2=hash(vec2(id*1.3+9.,layer)),h3=hash(vec2(id,layer*7.+21.));
    float bx=(id+h)*cell,far=(bx-uCorner.x-12.*k)/((bx<uCorner.x+12.*k?80.:46.)*k),H=(74.*exp(-far*far)*(.35+.65*h2*h2)+9.*h3*exp(-far*far*.35))*k,by=footAt(bx)+(layer*5.-3.)*k,t=(by-p.y)/max(H,1.);
    if(t<0.||t>1.||H<4.*k) continue;
    float lean=(h3-.42)*H*.62,w=(1.25-.95*t)*k,a=smoothstep(w+.65,w-.35,abs(p.x-bx-lean*t*t));
    vec3 K=key(vec2(uWin.w,p.y)),c=mix(vec3(.018,.018,.008),mix(vec3(.44,.285,.075),vec3(.165,.135,.038),h2),smoothstep(.12,.95,t)*(.35+.65*h))*(K*mix(1.1,.55,layer*.5)+.10*uDay.x);
    c=mix(vec3(dot(c,vec3(.2,.6,.2)))*vec3(.55,.8,1.2),c,.25+.75*uDay.x); o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));
  }
  return o;
}
/** The chain on the wall: every other link seen from the side. Returns colour and cover; \`sh\` is its shadow. */
vec4 chain(vec2 p,out float sh){
  float k=uK,s=p.y-uChain.y,x=p.x-uChain.x-uSway.x*s/(180.*k)-uSway.y*sin(s/(62.*k))*k,P=13.6*k,end=uChain.z;
  float run=s+uSway.z,g=run/(2.*P); vec2 a=vec2(x,(fract(g)-.5)*2.*P),b=vec2(x,(fract(g+.5)-.5)*2.*P);
  float on=step(0.,s)*step(s,end);
  vec2 ca=vec2(a.x,a.y-clamp(a.y,-4.6*k,4.6*k)); float la=length(ca),da=(la-4.7*k),ta=1.95*k;
  float db=length(vec2(b.x,b.y-clamp(b.y,-6.6*k,6.6*k))),tb=2.0*k;
  vec2 ring=vec2(p.x-uChain.x-uSway.x*(end+12.*k)/(180.*k),s-end-10.*k); float lr=length(ring),dr=lr-11.*k,tr=2.7*k;
  vec3 na=vec3(ca/max(la,.01)*clamp(da/ta,-1.,1.),0.),nb=vec3(clamp(b.x/tb,-1.,1.),0.,0.),nr=vec3(ring/max(lr,.01)*clamp(dr/tr,-1.,1.),0.);
  float A=inside(abs(da)-ta)*on,B=inside(db-tb)*on,R=inside(abs(dr)-tr);
  vec3 n=nb; if(A>.5&&(abs(a.y)<6.*k||B<.5)) n=na; if(R>.5) n=nr;
  n.z=sqrt(max(1.-dot(n.xy,n.xy),.02));
  float xs=x+8.*k; sh=max(smoothstep(8.5*k,2.*k,abs(xs))*on*(.6+.4*cos(g*6.283)),smoothstep(6.*k,1.*k,abs(length(ring+vec2(8.,-3.)*k)-11.*k)));
  float w=noise(p*.35/k+uSway.z*.1);
  return vec4(shade(mix(vec3(.16,.17,.18),vec3(.12,.055,.024),w*.7),n,.62,p,1.),max(max(A,B),R));
}`;

const STEEL = `
float scratch(vec2 q,float turn,float cell,float seed){
  float c=cos(turn),s=sin(turn); vec2 v=vec2(c*q.x+s*q.y,c*q.y-s*q.x)/uK; float row=v.y/cell,i=floor(row),h=hash(vec2(i,seed)),u=v.x/(cell*7.)+h*9.,j=floor(u),f=fract(u),h2=hash(vec2(j,i+seed));
  float d=(fract(row)-.2-.6*h2-(f-.5)*.3*(h-.5))*cell;
  return step(.60,h2)*smoothstep(0.,.12,f)*smoothstep(1.,.55,f)*smoothstep(.95,.15,abs(d));
}
/** One plate between y \`a\` and \`b\`: rolled steel under old grey paint, rust at the seams, rivets, scars. */
vec3 plate(vec2 q,vec2 p,float a,float b,float id,vec4 dent,vec4 big,vec4 mid,vec4 fine,float ink,Surface S){
  float k=uK,dT=q.y-a,dB=b-q.y,e=min(dT,dB); vec2 sl=big.yz*3.4*k+mid.yz*.85*k+fine.yz*.34*k+dent.yz*1.5;
  float ao=1.,rust=0.,bare=0.;
  // The bent lip of the plate and the groove behind it.
  float side=dT<dB?-1.:1.; sl.y+=side*(smoothstep(6.*k,0.,e)*1.5-smoothstep(3.*k,0.,abs(e-9.*k))*.75); ao*=1.-.45*smoothstep(3.*k,0.,abs(e-10.*k)); bare+=smoothstep(5.*k,1.*k,e)*.8;
  // A strap across, and the two at the rails.
  float strap=min(abs(q.x-mix(uInk.x+uInk.z*.31,uInk.x+uInk.z*.735,step(.5,id))),1e4); strap=id==1.?1e4:strap;
  float edge=min(q.x-uWin.x,uWin.z-q.x); float st=min(strap-15.*k,uPhone>.5?1e4:edge-26.*k);
  sl.x+=(strap<40.*k?sign(q.x-mix(uInk.x+uInk.z*.31,uInk.x+uInk.z*.735,step(.5,id))):(q.x-uWin.x<uWin.z-q.x?1.:-1.))*smoothstep(2.2*k,0.,abs(st))*1.2; ao*=1.-.45*smoothstep(9.*k,0.,st)*step(0.,st);
  // Rivets.
  vec2 rv=vec2(mod(q.x-uWin.x,27.*k)-13.5*k,e-18.*k); float rid=floor((q.x-uWin.x)/(27.*k))+id*40.+(dT<dB?0.:13.);
  if(st<0.){float yy=mod(q.y-a-9.*k,27.*k)-13.5*k; vec2 r2=vec2(strap<15.*k?abs(q.x-mix(uInk.x+uInk.z*.31,uInk.x+uInk.z*.735,step(.5,id)))-8.*k:edge-13.*k,yy); if(e>30.*k){rv=r2; rid=floor((q.y-a)/(27.*k))+id*31.+.5;}}
  float lr=length(rv)/(5.4*k),gone=step(hash(vec2(rid,7.)),.05),dome=smoothstep(1.08,.92,lr);
  vec2 rdir=vec2(rv.x*(st<0.&&strap<15.*k&&e>30.*k?sign(q.x-uInk.x-uInk.z*mix(.31,.735,step(.5,id))):1.),rv.y*(e<30.*k&&dB<dT?-1.:1.));
  sl=mix(sl,rdir/(5.4*k)*1.7*(gone>.5?-1.:1.),dome); ao*=mix(1.,gone>.5?.12:1.,dome)*(1.-.55*smoothstep(1.75,1.05,lr)*smoothstep(.95,1.05,lr)); bare+=dome*.55;
  rust+=smoothstep(3.4,.8,lr)*.55*hash(vec2(rid,3.));
  // Age.
  float wear=big.x*.55+mid.x*.55+fine.x*.30,s1=scratch(q,.32,31.,1.),s2=scratch(q+40.,-.62,43.,2.),s3=scratch(q+90.,1.35,58.,3.),sc=max(max(s1,s2),s3*.8);
  rust+=smoothstep(26.*k,2.*k,e)*.45+smoothstep(.25,.95,wear)*.75+.35*smoothstep(.2,.9,noise(vec2(q.x*.085/k,q.y*.012/k+id*3.))*noise(vec2(q.x*.31/k,q.y*.02/k)))*step(18.*k,dT);
  bare+=sc*.9+smoothstep(.42,.60,fine.x*.9+mid.x*.35+min(length(dent.yz)*.32,.34))*.8;
  float wiped=smoothstep(-.6,-4.,S.press);
  // What the torch left round the letters: slag, burnt blue-black.
  float burn=smoothstep(13.*k,0.,ink),bead=smoothstep(4.2*k,1.*k,ink+fine.x*2.2*k); sl+=mid.yz*burn*5.*k+fine.yz*bead*3.*k; ao*=1.-.35*burn;
  vec3 c=mix(vec3(.070,.086,.092),vec3(.100,.114,.112),.5+.5*mid.x);
  c=mix(c,vec3(.215,.222,.225),clamp(bare,0.,1.)); c=mix(c,vec3(.125,.046,.017)*(.75+.5*fine.x),clamp(rust*.85-.12+wear*.2,0.,.88)*(1.-.75*sc)*(1.-.5*wiped));
  c=mix(c,vec3(.040,.042,.055),burn*.7); c=mix(c,vec3(.17,.145,.115),.20*(1.-wiped)*smoothstep(-.6,.8,big.x+mid.x)+clamp(S.press,0.,3.)*.12); c*=1.-.25*wiped;
  float gloss=clamp(.30+.35*clamp(bare,0.,1.)+.22*wiped-.32*clamp(rust,0.,1.)+.1*burn,.03,.8);
  // A blow stands out of the plate: its near side takes the evening, the other one is black.
  float turn=-dot(dent.yz,vec2(.86,-.50)); vec3 low=max(key(p),key(vec2(uWin.w-120.*k,uWin.y+90.*k))*.85);
  return shade(c,normalOf(sl+S.slope*.55),gloss,p,ao)*(1.-.88*smoothstep(.12,.85,-turn))*(1.-.70*dent.w)+low*mix(vec3(.46,.40,.34),c*4.4,.72)*smoothstep(.20,1.15,turn)*(.85+.40*fine.x+.2*mid.x);
}`;

const MATERIAL = `
vec4 material(Surface S){
  float k=uK; vec2 p=S.p;
  float end=smoothstep(uSize.y,uSize.y*.76,p.y); end*=end;
  // Night over the whole picture, him too, all of it alike; the lamps bring some of it back, the morning the rest.
  float lit=clamp(uLamps.x*.35+uLamps.y,0.,1.),veil=(1.-uDay.x)*mix(.80,.44,lit); vec3 V=mix(vec3(.0022,.0070,.0190),vec3(.050,.082,.110),lit)*end;
  // Which plate: each hangs a little lower than the one above when they are pulled up.
  float yA=uJoint.x,yB=uJoint.y; vec3 up=uLift*vec3(1.,.70,.30);
  vec2 j=uShake; float id=p.y<yA-(up.x+up.y)*.5+j.y?0.:p.y<yB-(up.y+up.z)*.5+j.y?1.:2.,o=id<.5?up.x:id<1.5?up.y:up.z;
  vec2 q=p+vec2(-j.x*(id==1.?1.:-.6),o-j.y);
  vec4 big=relief(q+id*271.,610.*k),mid=relief(q*vec2(1.,1.25)+id*97.+33.,190.*k),fine=relief(q+id*53.,58.*k),wb=relief(p+410.,520.*k),wm=relief(p+77.,150.*k),wf=relief(p+19.,46.*k);
  if(uPhone<.5&&p.x>uWin.w+95.*k) return vec4(V,veil);
  vec4 dent=dents(q);
  // Letters: the hole in front, and its far edge, nearer to the middle of our view.
  vec2 far=(vec2(uSize.x*.5,uInk.y+uInk.w*.9)-p)*.0125*vec2(1.,.8),bend=dent.yz*5.*k; vec2 at=q+bend; float ink=inkAt(at);
  float front=logoAt(at).a,back=logoAt(at-far*k).a;
  float a=id<.5?uWin.y-80.*k:id<1.5?yA:yB,b=id<.5?yA:id<1.5?yB:uSize.y+80.*k,gap=uGap*k*(.25+1.05*noise(vec2(p.x*.013/k,yA+id*step(p.y,yA)))+.25*noise(vec2(p.x*.11/k,3.)))+min(dent.x*.16,5.*k)+uGape.y*exp(-abs(p.x-uGape.x)/(170.*k));
  float hole=clamp((gap*.5-min(q.y-a,b-q.y))*uView.z+.5,0.,1.);
  vec3 out_=outside(p,mid.x);
  vec3 steel=plate(q,p,a+gap*.5,b-gap*.5,id,dent,big,mid,fine,id==1.?ink:1e3,S);
  // The lip above throws a shadow on the plate below it.
  float lip=q.y-a-gap*.5; steel*=1.-.6*smoothstep(13.*k,0.,lip)*step(.5,id)*(1.-smoothstep(4.*k,16.*k,uLift));
  // The burnt inside of the cut, lit from behind.
  float groove=.55+.45*noise(vec2((at.x+at.y)*.55/k,at.y*.05/k));
  vec3 cut=mix(key(vec2(uWin.w,p.y))*vec3(.50,.40,.34)*.52,out_*vec3(.62,.36,.22),.55)*groove*(.7+.4*fine.x);
  if(id==1.){lay(steel,cut,front); lay(steel,out_,front*back);}
  if(hole>0.){
    // Pulled up: one looks out into the street between two thick plates.
    float wide=smoothstep(5.*k,16.*k,uLift*.4);
    vec2 u=vec2((p.x-uInk.x)/uInk.z,(p.y-uWin.y)/(yB-uWin.y)); vec3 view=still(uStillAt.xy+uStillAt.zw*vec2(.175+.235*clamp(u.x,-.1,1.12),.10+.36*u.y),1.2);
    view=mix(view*view*1.1+view*.55,out_,1.-uDay.y*(1.-max(uLamps.x,uLamps.y)))*dark(p,mid.x);
    lay(steel,mix(out_,view,wide),hole);
  }
  // The bar across the door, in its three brackets.
  vec2 bar=vec2(p.x,p.y-uBar.x+up.x*.9-uBar.y-j.y*1.5-(p.x-uInk.x-uInk.z*.5)*uBar.z); float hb=9.5*k,db=abs(bar.y)-hb;
  if(uBar.x>0.){
    steel*=1.-.62*smoothstep(15.*k,-2.*k,bar.y-hb)*step(0.,bar.y);
    if(db<0.){
      float r=bar.y/hb; vec2 sl=vec2(0.,sign(r)*smoothstep(.62,.95,abs(r))*1.5)+mid.yz*2.*k+fine.yz*.9*k; float w=smoothstep(.75,.98,abs(r)),s=scratch(bar+200.,.12,17.,5.);
      vec3 c=mix(vec3(.105,.108,.108),vec3(.27,.27,.265),clamp(w*.8+s,0.,1.)); c=mix(c,vec3(.135,.050,.019),smoothstep(.0,.8,mid.x+fine.x*.4+.1)*.8*(1.-s));
      steel=shade(c,normalOf(sl),.45,p,1.);
    }
    for(int i=ZERO;i<3;i++){
      vec2 v=vec2(p.x-mix(uWin.x+46.*k,uWin.z-46.*k,float(i)*.5)+j.x*.6,p.y-uBar.x+up.x*.9-j.y); float d=box(v,vec2(11.,24.)*k,3.*k);
      steel*=1.-.45*smoothstep(8.*k,0.,box(v+vec2(6.,-4.)*k,vec2(11.,24.)*k,3.*k))*step(0.,d);
      if(d<0.){
        vec2 bv=vec2(v.x,abs(v.y)-17.5*k); float lb=length(bv)/(4.4*k); float hex=smoothstep(1.05,.9,lb);
        vec2 sl=v/vec2(11.,24.)/k*smoothstep(-3.*k,0.,d)*1.3+mid.yz*2.*k+fine.yz*.8*k; sl.y+=smoothstep(3.*k,0.,abs(abs(v.y)-11.5*k))*sign(v.y)*.9; sl=mix(sl,vec2(bv.x,bv.y*sign(v.y))/(4.4*k)*1.3,hex);
        steel=shade(mix(mix(vec3(.115,.118,.118),vec3(.24),hex*.7),vec3(.13,.05,.02),smoothstep(-.1,.7,mid.x+.3*fine.x)*.7),normalOf(sl),.42,p,1.-.5*smoothstep(1.5,1.,lb)*(1.-hex));
      }
    }
  }
  // Light that hangs in the dust: round every opening, and in long shafts towards us.
  float glow=exp(-max(ink,0.)/(6.*k))*.13+exp(-max(ink,0.)/(34.*k))*.034,slit=uGap+uLift*.35/k;
  float gA=abs(p.y-yA+(up.x+up.y)*.5),gB=abs(p.y-yB+(up.y+up.z)*.5); glow+=(exp(-gA/(8.*k))+exp(-gB/(8.*k)))*.055*min(slit,6.)+(exp(-gA/(44.*k))+exp(-gB/(44.*k)))*.0038*min(slit,22.);
  vec2 dir=normalize(mix(vec2(.80,-.60),vec2(.30,-.95),uPhone))*uInk.w*.105; float ray=0.,much=1.;
  for(int i=ZERO;i<11;i++){vec2 u=(q+dir*(float(i)+.4+.8*hash(p))-uInk.xy)/uInk.zw; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) ray+=textureLod(uLogo,u,3.6).a*much; much*=.86;}
  float dust=clamp(.62+.55*relief(p*vec2(.8,1.)+vec2(uDrift*9.,-uDrift*5.),420.*k).x+.3*wm.x,0.,1.4);
  vec3 air=(mix(vec3(.05,.12,.22),mix(vec3(1.,.20,.05)*.6,vec3(1.,.58,.21),uDay.y),uDay.x)+vec3(.62,.82,1.)*(uLamps.x*.7+uLamps.y*1.3))*uFlick;
  float open=1.-front*back*step(.5,id)*step(id,1.5);
  steel+=air*(glow+ray*.0085*dust)*open*dark(p,mid.x);
  // Something breathes at the cracks.
  float mist=uFog*(exp(-max(ink,0.)/(8.*k))*.42*(1.-front*.8)+exp(-gB/(15.*k))*.95+exp(-gA/(15.*k))*.75)*smoothstep(-1.1,.9,relief(p-vec2(0.,uDrift*16.),240.*k).x+.35*wm.x);
  lay(steel,vec3(.20,.31,.43)*mix(.50,1.5,uLamps.y),mist*.7);

  // The wall round the window: bricks, then how deep the steel lies in it.
  vec3 c=steel; float wallA=0.,shadow=0.; vec4 blades=vec4(0.);
  if(uPhone<.5){
    vec3 W=wall(p,wb,wm,wf); float sh=0.; vec4 ch=chain(p,sh);
    float rev=13.*k,hx=(uWin.x+uWin.z)*.5,x0=uWin.x,x1=uWin.z,y0=uWin.y;
    // Rails on both sides of the steel.
    float rl=min(abs(p.x-x0-8.*k),abs(p.x-x1+8.*k)),rs=(p.x<hx?p.x-x0:p.x-x1+16.*k)/(16.*k);
    if(rl<8.*k){
      vec2 sl=vec2((smoothstep(.22,.0,abs(rs-.12))-smoothstep(.22,.0,abs(rs-.88)))*-1.1+smoothstep(.12,.0,abs(rs-.36))*.9-smoothstep(.12,.0,abs(rs-.64))*.9,0.)+wm.yz*2.*k+wf.yz*.8*k; float deep=smoothstep(.34,.42,rs)*smoothstep(.66,.58,rs);
      vec2 bo=vec2(p.x-(p.x<hx?x0+3.5*k:x1-3.5*k),mod(p.y-20.*k,74.*k)-37.*k); 
      c=shade(mix(vec3(.13,.132,.13),vec3(.13,.05,.02),smoothstep(-.2,.6,wm.x+.4*wf.x)*.8),normalOf(sl),.45,p,mix(1.,.16,deep));
    }
    // The shadow of the wall on what lies deeper.
    c*=mix(.42,1.,smoothstep(0.,22.*k,p.y-y0))*mix(.55,1.,smoothstep(0.,16.*k,p.x-x0))*mix(.80,1.,smoothstep(0.,20.*k,x1-p.x));
    float out2=max(max(x0-p.x,p.x-x1),y0-p.y);
    if(out2>0.){
      c=W*mix(1.,.35,sh*step(x1,p.x));
      // The left reveal looks towards the light.
      float lr=x0-p.x; if(lr>0.&&lr<rev&&p.y>y0-4.*k) c=W*1.7+key(p)*vec3(.030,.016,.008);
      if(p.x<x1&&p.y<y0&&p.y>y0-6.*k&&p.x>x0) c=W*.25;
      if(p.x>x1) lay(c,ch.rgb,ch.a*step(0.,uChain.x));
    }
    // Round the corner. The bricks of its far end are not all alike.
    float ed=uWin.w-p.x+(wf.x*1.1+(hash(vec2(floor((p.y-y0)/(19.*k)),9.))-.5)*2.6)*k,foot=p.y-uCorner.y; vec3 sd=side(p,wm,wf,foot);
    if(p.x>uCorner.x) c=sd;
    c+=still(vec2(max(p.x,uWin.w)+18.*k,p.y),46.*k)*exp(-max(ed,0.)/(15.*k))*.22*uDay.x;
    wallA=smoothstep(-.7,.7,ed*uView.z)*(p.x>uCorner.x?smoothstep(1.5*k,-1.5*k,foot+wf.x*3.*k):1.);
    if(p.x<uCorner.x) c*=mix(1.,.16,smoothstep(-26.*k,6.*k,p.y-uCorner.y)*smoothstep(uWin.z,uWin.z+30.*k,p.x));
    // Its shadow on the ground.
    float gy=p.y-footAt(p.x); shadow=.50*smoothstep(-6.*k,26.*k,gy+wm.x*9.*k)*exp(-pow(max(p.x-uWin.w,0.)/((52.+22.*wm.x)*k),1.5))*step(uCorner.x,p.x);
    blades=grass(p);
  } else {
    // On a phone the shutter comes up from below: its heavy head stands in the evening.
    float t=p.y-uWin.y+up.x-j.y,hd=13.*k; 
    if(t<hd){vec2 sl=vec2(0.,-smoothstep(5.*k,0.,t)*1.6+smoothstep(4.*k,0.,hd-t)*1.2)+mid.yz*2.*k+fine.yz*.9*k; vec2 bo=vec2(mod(p.x,46.*k)-23.*k,t-hd*.55); float lb=length(bo)/(3.6*k); sl=mix(sl,bo/(3.6*k)*1.4,smoothstep(1.05,.9,lb)); c=shade(mix(vec3(.15,.152,.15),vec3(.14,.055,.022),smoothstep(-.1,.7,mid.x+.4*fine.x)*.75),normalOf(sl),.5,p,1.-.5*smoothstep(1.6,1.,lb)*step(1.,lb));}
    else c*=1.-.6*smoothstep(12.*k,0.,t-hd);
    c+=still(vec2(p.x,uWin.y-14.*k),30.*k)*exp(-max(t,0.)/(7.*k))*.35*uDay.x;
    wallA=smoothstep(-.7,.7,t*uView.z);
  }
  // Texts: one soft dark over the lowest plate. The page ends below.
  float low=smoothstep(yB-4.*k,yB+34.*k,p.y); c*=mix(1.,mix(.34,.80,smoothstep(0.,190.*k,S.text)),low);
  c*=end;
  vec4 whole=vec4(V*veil,veil); whole=vec4(whole.rgb*(1.-shadow),shadow+whole.a*(1.-shadow));
  float own=wallA*smoothstep(-2.,8.*k,S.people); whole=mix(whole,vec4(c,1.),own);
  blades*=smoothstep(2.,14.*k,S.people); whole=vec4(blades.rgb*end+whole.rgb*(1.-blades.a),blades.a+whole.a*(1.-blades.a));
  return vec4(whole.rgb/max(whole.a,.001),whole.a);
}`;

export const SHUTTER_MATERIAL = TOOLS + WALL + STEEL + MATERIAL;
