/**
 * The press and the title in it. We look straight into it, the eye at `uEye`: both plates have a front (nearest to us), the
 * upper one shows its underside, the lower one its bed, and far behind them lies the red light. All of it is worked out per
 * pixel from the plates' edges, so it is right in every position of the ram.
 */
export const MATERIAL = `
const float FAR=2.6;          // the back edge of the plates, in distances of their front
const float STANDS=1.13;      // there the title stands
const vec3 RED=vec3(.82,.022,.012);
const vec3 COLD=vec3(.5,.66,.86);

/** What glows at this heat, 0..1. */
vec3 glow(float h){h=max(h,0.);return vec3(1.5*smoothstep(0.,.5,h),pow(h,1.9)*.95,pow(h,3.6)*.7)*h*1.5;}

/** Scratches: single thin lines at three angles, each with its own place, length and depth. */
float scratches(vec2 q){
  float all=0.;
  for(int i=ZERO;i<3;i++){
    float n=float(i),an=i==0?.1:i==1?-.52:1.18,len=i==0?170.:i==1?96.:64.,apart=i==0?9.:i==1?17.:26.;
    vec2 t=vec2(q.x*cos(an)+q.y*sin(an),q.y*cos(an)-q.x*sin(an)),c=vec2(t.x/len,t.y/apart);
    c.x+=hash(vec2(floor(c.y),n))*9.;
    vec2 id=floor(c),f=c-id; float h=hash(id+n*17.3);
    float d=(f.y-.2-.6*hash(id+n+3.7)+(f.x-.5)*.36*(h-.8)*4.)*apart;
    all+=exp(-d*d*2.4)*smoothstep(0.,.35,f.x)*smoothstep(1.,.55,f.x)*max(0.,h-.62)*2.7;
  }
  return all;
}

/** Worked steel: q on the plate, two reliefs there, how the face is tilted, how much cold light it gets, how near an edge (1 on it). In w how oily it is there. */
vec4 steel(vec2 q,vec4 big,vec4 fine,vec2 tilt,float key,float edge){
  float k=max(uK,.66); vec2 o=q/k;
  float hair=noise(vec2(o.x/190.,o.y/1.7))-.5,hair2=noise(vec2(o.x/38.,o.y/1.05)+9.)-.5,scar=scratches(o);
  float spill=noise(o/vec2(210.,24.)+vec2(3.,noise(o/70.)*.8))*.86+.14*noise(o/vec2(40.,4.)),film=smoothstep(.48,.78,spill+.04*big.x)*.9;
  vec3 n=normalOf(big.yz*mix(2.2,.7,film)+fine.yz*mix(.26,.05,film)+vec2(0.,(hair*.09+hair2*.07)*(1.-.8*film))+tilt);
  float sheen=pow(max(0.,dot(n,normalize(vec3(.35,-.62,1.72)))),mix(20.,70.,film));
  float worn=smoothstep(-.6,.9,big.x+.25*fine.x);
  vec3 c=mix(vec3(.004,.0045,.0055),vec3(.0125,.0148,.019),worn)*(.4+key)*(1.+1.3*hair+1.1*hair2);
  c+=COLD*(sheen*mix(mix(.17,.5,worn),.42,film)*(1.+(hair*.7+hair2*.5)*(1.-film))+scar*.2*(.25+worn)*(1.-.7*film))*key;
  // Pits, and where oil thins out it shows its colours.
  c*=1.-.4*smoothstep(.8,.93,noise(o/vec2(2.1,2.4)+40.))*(1.-film);
  c*=mix(1.,.66,film);
  float thin=film*(1.-film)*4.;
  c+=(.5+.5*cos(6.283*(spill*5.+vec3(0.,.33,.62))))*vec3(.011,.01,.017)*thin*key;
  // Edges are worn to the bare metal, in nicks.
  float bare=smoothstep(.42,.72,edge*(.62+.5*noise(o/vec2(17.,9.))+.34*fine.x)+.1*(noise(o/3.1)-.5));
  c=mix(c,COLD*(.13+.5*max(0.,dot(n,normalize(vec3(.3,-.75,.7)))))*(.35+key*.7)*(.8+.7*hair2),bare*.85);
  return vec4(c,film);
}

/** A hexagon bolt in its hole, o from its middle in shares of uK: a face for each side, a point of light on its shoulder. */
vec3 bolt(vec2 o,vec3 under,float key,vec3 warm){
  float hex=max(abs(o.x)*.866+abs(o.y)*.5,abs(o.y))-9.6,ring=length(o)-16.5,k=uK;
  float in_=inside(hex*k),hole=inside(ring*k)*(1.-in_);
  under*=1.-.5*exp(-max(ring,0.)/4.)*(1.-inside(ring*k));
  under=mix(under,vec3(.0015,.0018,.0025)+COLD*.16*key*smoothstep(-3.2,0.,ring)*smoothstep(-2.,14.,o.y)+warm*.3*smoothstep(-3.,0.,ring)*smoothstep(4.,-14.,o.y),hole);
  float side=floor((atan(o.y,o.x)+3.1416)/1.0472),an=(side+.5)*1.0472-3.1416,rim=smoothstep(-3.4,-2.2,hex);
  vec3 n=normalize(vec3(vec2(cos(an),sin(an))*rim*.95+o*.022,1.));
  float lit_=max(0.,dot(n,normalize(vec3(.38,-.72,.58))));
  vec3 head=vec3(.012,.0145,.019)+COLD*key*(.05+.3*lit_*lit_)*(.8+.4*noise(o/1.6))+warm*max(0.,n.y)*rim*1.2;
  vec2 g=o-vec2(2.7,-5.4),g2=o-vec2(-5.,-3.6);
  head+=vec3(.95,1.02,1.1)*key*(1.25*exp(-dot(g,g)/2.1)+.35*exp(-dot(g2,g2)/3.4));
  return mix(under,head,in_);
}

/** A tear in the steel: m = the field there (depth, how fresh, which way), q the place. White only in its depth, red at its torn sides, then bare bright metal. */
vec3 tear(vec4 m,vec2 q,float cold){
  float deep=smoothstep(-.6,-8.,m.x);
  vec2 way=normalize(m.zw+vec2(1e-4,0.));
  // Its furrows follow the tear itself, so they stay whole where it bends.
  float lines=noise(vec2(m.x*1.25+1.6*noise(q/vec2(26.,11.)),dot(q,way)/70.));
  float h=m.y*(.3+.78*deep)*(.62+.6*lines);
  return glow(h*h*1.15)*smoothstep(-.4,-2.,m.x)*(.25+.75*deep)+COLD*(.05+.34*lines*lines)*deep*cold*(1.-.85*m.y);
}

/** A polished column: x from -1 to 1 across it. */
vec3 column(float x,float red){
  float hot=exp(-pow((x-.44)/.13,2.)),soft=exp(-pow((x+.18)/.34,2.)),edge=exp(-pow((abs(x)-.9)/.13,2.));
  return vec3(.006,.007,.009)+COLD*(hot*.6+soft*.05)+RED*edge*red*.55;
}

vec4 material(Surface s){
  float k=uK; vec2 p=s.p;
  vec2 eye=uEye.xy;
  float open=uPress.x,L=uPress.y,right=uPress.z,tall=uPress.w,U=open+uDown;
  vec2 up=vec2(p.x,p.y-uDown),lo=vec2(p.x,p.y-uJolt);
  float shine=mix(uSize.x,right,uPosts.w);
  float over=step(p.y,eye.y),hU=eye.y-U,hL=L-eye.y;
  float off=max(abs(p.y-eye.y),.4),z=mix(hL,hU,over)/off,wx=eye.x+(p.x-eye.x)*z;
  vec4 bigU=relief(up+31.,620.*max(.6,k)),fineU=relief(up*vec2(.6,1.)+7.,190.*max(.6,k));
  vec4 bigL=relief(lo+vec2(210.,77.),700.*max(.6,k)),fineL=relief(lo*vec2(.6,1.)+50.,200.*max(.6,k));
  vec4 bed=relief(vec2(wx,z*190.*k+over*300.),330.*k);
  vec4 marksU=uFieldAt.y>.5?fieldAt(up):vec4(0);
  vec2 dU=uFieldAt.y>.5?vec2(fieldAt(up+vec2(1.5,0.)).x-marksU.x,fieldAt(up+vec2(0.,1.5)).x-marksU.x)/1.5:vec2(0);

  // How far it stands open, 1 at rest; the light goes with it.
  float gap=clamp((L-U)/max(1.,L-open),0.,1.),red=uRed*smoothstep(0.,.16,gap);
  float lampY=eye.y+(hL-hU)*.5/FAR,wide=(p.x-uEye.z)/uEye.w;
  float along=.28+.72*exp(-wide*wide*.7);

  // The far end: a slit of light in smoke.
  float half_=max(3.,(hU+hL)*.5/FAR),v=(p.y-lampY)/half_;
  vec3 c=RED*(.02+.42*exp(-wide*wide*1.2)*(.3+.7*exp(-v*v*2.6)))*uRed+vec3(1.,.13,.04)*exp(-wide*wide*2.2-v*v*22.)*.8*uRed;

  // Underside and bed: oily, they mirror the light.
  float isBed=step(z,FAR)*step(1.,z)*inside(wx-right);
  float mid=(hU-hL)*.5,at_=mix(hL,hU,over)-off*(FAR-z)-mix(-mid,mid,over);
  float m=at_/max(6.,(hU+hL)*.5)+bed.x*.42+(noise(vec2(wx/60.,z*60.))-.5)*.5;
  vec3 b=vec3(.007,.008,.01)+COLD*.045*exp(-clamp(z-1.,0.,9.)*9.)*(.6+bed.x)+RED*exp(-m*m*2.6)*along*along*.42*uRed+vec3(1.,.16,.06)*exp(-m*m*15.)*exp(-wide*wide*2.)*.3*uRed;
  b*=.55+.45*smoothstep(-.7,.4,bed.x);
  c=mix(c,b,isBed);
  // Past the plates' right end there is nothing but the still.
  float farRight=eye.x+(right-eye.x)/FAR;
  float a=max(isBed,step(FAR,z)*inside(p.x-farRight));
  // Its light runs out into the dark there.
  a*=mix(1.,1.-smoothstep(right+12.*k,right+58.*k,p.x),uPosts.w);

  // The far guide column.
  float inGap=step(p.y,eye.y+hL/1.9)*step(eye.y-hU/1.9,p.y);
  float q1=(p.x-uPosts.y)/(uPosts.z*.62);
  float i1=inside((abs(q1)-1.)*uPosts.z*.62)*inGap*uPosts.w;
  c=mix(c,column(q1,red)*.5,i1); a=max(a,i1);

  // Smoke in the light: rays that come towards us through the title.
  vec2 r=p-vec2(uEye.z,lampY);
  float way=atan(r.y,r.x),far=length(r*vec2(.62,1.))/k;
  float rays=pow(noise(vec2(way*6.5+4.,uFlow*.12+3.)),2.)*.8+pow(noise(vec2(way*17.,uFlow*.2+8.)),2.)*.45;
  c+=RED*rays*exp(-far/170.)*.5*uRed*uPlates;

  // The title: a hand thick, standing on the bed.
  vec2 feet=vec2(eye.x,uInk.y+uInk.w);
  vec2 t=vec2(p.x+uCreak*k*sin(p.y/(5.*k)+uFlow*61.),feet.y-(feet.y-p.y+uJolt)/(1.-uSquash));
  float body=0.,deep=0.;
  for(int i=ZERO+6;i>0;i--){
    float d=float(i)/6.;
    vec2 back=eye+(t-eye)*(1.+.019*d);
    float hit=inside(inkAt(back));
    deep=mix(deep,d,hit); body=max(body,hit);
  }
  vec2 e=vec2(1.7*k,0.);
  float l1=inkAt(t+e.xy),l2=inkAt(t-e.xy),l3=inkAt(t+e.yx),l4=inkAt(t-e.yx),ink=(l1+l2+l3+l4)*.25;
  vec2 g=vec2(l1-l2,l3-l4)/(3.4*k);
  float front=inside(ink),bevel=1.-clamp(-ink/(3.6*k),0.,1.);
  float beneath=clamp((t.y-uInk.y)/uInk.w,0.,1.);
  vec3 nl=normalOf(-g*bevel*1.25+s.slope*.6+vec2(0.,(noise(vec2(t.x/90.,t.y/2.2))-.5)*.05)+fineL.yz*1.2);
  float key=max(0.,dot(nl,normalize(vec3(.4,-.7,.72))));
  vec3 metal=vec3(.74,.82,.92)*(.17+1.08*key)*(.97+.12*bigL.x-.13*scratches(t*1.7/k))+COLD*pow(max(0.,dot(nl,normalize(vec3(.3,-.62,1.2)))),20.)*.75;
  metal+=RED*max(0.,nl.y)*red*.8;
  metal*=mix(1.1,.8,beneath);
  // What is pressed gets hot, from the top down; what the hand tore is hot for a moment.
  float hot=uHeat*(mix(.22,.86,smoothstep(.35,.95,uHeat))+.8*exp(-(t.y-uInk.y)/(17.*k)))*(.8+.4*noise(t/(13.*k)));
  metal=mix(metal,metal*vec3(.3,.1,.07),smoothstep(0.,.45,hot))+glow(min(1.,hot))*vec3(.8,.62,.5)*(.55+.6*key);
  // A tear burns the bright steel dark before it glows, else white would lie on white; the steel round it is red-hot for a moment.
  float torn=smoothstep(-.3,-3.,s.press),warm=smoothstep(.12,.85,s.fresh);
  metal*=mix(vec3(1.),mix(vec3(.4,.42,.46),vec3(.34,.07,.03),warm),torn);
  metal=mix(metal,metal*vec3(1.,.42,.26)+vec3(.3,.045,.01),warm*(1.-torn)*smoothstep(.0,-.3,s.press));
  metal+=tear(vec4(s.press,s.fresh,s.stroke),t,.5)*vec3(1.,.8,.62);
  vec3 side=vec3(.012,.013,.016)+RED*(.02+.5*deep)*red*along+glow(min(1.,hot*.62))*.3;
  float shade=exp(-max(ink,0.)/(7.*k))*.82*(1.-body);
  float seen=uPlates>.5?1.:max(body,shade);
  c=mix(c*(1.-shade),side,body*(1.-front)); c=mix(c,metal,front);
  a=mix(seen*mix(1.,a,uPlates),1.,max(front,body));
  if(uPlates<.5&&seen<.999&&body<.5)c=vec3(0.);
  // Its shadow falls towards us over the edge of the bed.
  float through=smoothstep(-2.*k,8.*k,inkAt(vec2(p.x+(p.x-eye.x)*.02,feet.y-6.*k)));

  // The right end faces of both plates, going away from us.
  float zr=(eye.x-right)/max(eye.x-p.x,.5),wy=eye.y+(p.y-eye.y)*zr;
  float end=step(right,p.x)*step(zr,FAR)*step(1.,zr)*uPosts.w;
  float isEnd=end*max(inside(wy-U)*inside(U-tall-wy),inside(L-wy));
  vec3 flank=(vec3(.004,.0045,.006)+COLD*.022*exp(-clamp(zr-1.,0.,9.)*3.4))*(.8+.3*bigL.x);
  isEnd*=1.-smoothstep(1.1,1.75,zr);
  c=mix(c,flank,isEnd); a=max(a,isEnd);

  // Above the ram: its two pistons and the dark.
  float high=inside(p.y-(U-tall))*inside(p.x-right-1.)*uPlates;
  float pa=(p.x-uRams.x)/uRams.z,pb=(p.x-uRams.y)/uRams.z,pz=abs(pa)<abs(pb)?pa:pb;
  float px=(abs(pz)-1.)*uRams.z,collar=max(px-11.*k,(U-tall)-p.y-13.*k);
  vec3 head=vec3(.003,.0035,.005);
  head=mix(head,column(pz,0.)*(.55+.2*fineU.x),inside(px)*uPosts.w);
  head=mix(head,column(pz*.8,0.)*.42+COLD*.05*smoothstep(3.*k,0.,(U-tall)-13.*k-p.y+16.*k-13.*k),inside(collar)*uPosts.w);
  head*=smoothstep(-10.,60.,p.y+20.);
  c=mix(c,head,high); a=mix(a,mix(.0,.94,uPosts.w),high);

  // The front of the upper plate.
  float eb=open-up.y,et=up.y-(open-tall),er=right-p.x,bw=8.*k;
  float isU=inside(max(-eb,max(-et,-er)))*uPlates;
  float fromUnder=1.-smoothstep(0.,bw,eb);
  dU*=.45;
  vec2 tilt=vec2(-(1.-smoothstep(0.,bw*.7,er)),(1.-smoothstep(0.,bw*.7,et))*1.1-fromUnder*1.2);
  float lamp=mix(.14+1.05*exp(-pow((p.x-uSize.x*.64)/(230.*k),2.)),.34+.8*exp(-pow((p.x-shine+150.*k)/(250.*k),2.)),uPosts.w);
  float edge=max(exp(-max(eb-bw*.4,0.)/(6.*k)),max(exp(-max(et,0.)/(5.*k)),exp(-max(er,0.)/(6.*k))*uPosts.w));
  vec4 fu=steel(up,bigU,fineU,tilt+dU*1.3,lamp,edge); vec3 f=fu.rgb;
  // Oil that has run down from above.
  float run=(6.+tall*.9*pow(noise(vec2(p.x/(15.*k),2.)),3.)+tall*.5*pow(noise(vec2(p.x/(47.*k),6.)),2.)),oil=smoothstep(.15,1.,1.-et/run)*uPosts.w,wet=noise(vec2(p.x/(5.*k),up.y/90.));
  f=mix(f,f*.22+COLD*lamp*.13*wet*wet*wet,min(1.,oil*1.6)*.9);
  f+=RED*red*along*(fromUnder*.75*(.8+.3*fineU.x)+(.05+.13*fu.w+.09*scratches(up/k))*exp(-eb/(21.*k)));
  // Bolts.
  vec2 bo=vec2(mod(p.x-uInk.x+22.*k,124.*k)-62.*k,up.y-(open-tall*.6))/k;
  if(uPosts.w>.5)f=bolt(bo,f,lamp,RED*red*along*.8);
  f+=tear(marksU,up,.4+lamp);
  // Nearly shut: what glows in there lights the seam and the scratches above it.
  float leak=uHeat*(1.-gap)*exp(-wide*wide*.5);
  f+=leak*(vec3(1.05,.075,.02)*exp(-max(eb,0.)/(19.*k))*(.5+1.5*scratches(up/k)+.6*fineU.x)+vec3(1.,.3,.09)*fromUnder*.8);
  f+=glow(uHeat*.5)*fromUnder*exp(-pow((p.x-uInk.x-uInk.z*.5)/(uInk.z*.5),4.));
  float dent=smoothstep(-.5,.5,fineU.x+.6*bigU.x);
  f+=COLD*(exp(-pow((eb-bw)/(1.1*k),2.))*.16*lamp+exp(-pow((et-2.*k)/(1.3*k),2.))*.2*lamp+exp(-pow((er-3.*k)/(1.3*k),2.))*.18*uPosts.w)*dent;
  float fadeIn=smoothstep(uFade.x,uFade.y,p.y);
  c=mix(c,f,isU); a=mix(a,fadeIn,isU);

  // The front of the lower plate, where the texts lie.
  float el=lo.y-L,isL=inside(max(-el,-er))*uPlates;
  float lipL=1.-smoothstep(0.,bw,el);
  vec2 tl=vec2(-(1.-smoothstep(0.,bw*.7,er)),lipL*1.15)+s.slope*.5;
  float lampL=.2+.7*exp(-pow((p.x-shine+90.*k)/(190.*k),2.))*exp(-max(0.,el)/(190.*k));
  vec4 wl=steel(lo,bigL,fineL,tl,lampL+lipL*.4,max(exp(-max(el-bw*.4,0.)/(6.*k)),exp(-max(er,0.)/(6.*k))*uPosts.w)); vec3 w=wl.rgb;
  w+=RED*red*along*(lipL*(.2+.9*through)*(.85+.3*fineL.x)+(.06+.12*wl.w)*exp(-max(el,0.)/(22.*k))*(.5+.5*through));
  w+=tear(vec4(s.press,s.fresh,s.stroke),lo,.35+lampL);
  w+=leak*(vec3(.8,.05,.015)*exp(-max(el,0.)/(13.*k))*(.5+.5*fineL.x+scratches(lo/k))+vec3(1.,.3,.09)*lipL*.7);
  w*=mix(.32,1.,smoothstep(2.,84.*k,s.text+18.*bigL.x));
  vec2 b2=vec2(p.x-right+50.*k,mod(lo.y-L-14.*k,78.*k)-39.*k)/k;
  if(uPosts.w>.5&&el>80.*k)w=bolt(b2,w,lampL,RED*red*.12);
  float nick=smoothstep(-.5,.5,fineL.x+.6*bigL.x);
  w+=COLD*(exp(-pow((el-bw)/(1.1*k),2.))*(.05+.2*lampL)+exp(-pow((er-3.*k)/(1.3*k),2.))*.16*uPosts.w)*nick;
  c=mix(c,w,isL); a=mix(a,1.,isL);

  // Shut: the seam still glows for a moment.
  c+=glow(uSeam)*exp(-pow((p.y-L)/(1.6*k),2.))*along*inside(p.x-right);

  // The guide column in front of the plates' right end, with a sleeve on each of them; its far side is lost in the dark.
  float R=25.*k,cx=right+2.*k,Rs=35.*k,qc=(p.x-cx)/R,qs=(p.x-cx)/Rs,arc=sqrt(max(0.,1.-qs*qs))*5.*k;
  float inC=inside((abs(qc)-1.)*R)*uPosts.w,upS=max((U-tall*.8)-p.y-arc,p.y-(U-tall*.2)-arc),loS=max(L+20.*k-p.y+arc,p.y-L-84.*k-arc);
  float sleeve=inside(max(min(upS,loS),(abs(qs)-1.)*Rs))*uPosts.w,q=mix(qc,qs,sleeve),isC=max(inC,sleeve);
  float ends=exp(-abs(min(upS,loS))/(1.5*k)),lamp_=exp(-pow((p.y-lampY)/(105.*k),2.));
  vec3 post=vec3(.005,.006,.008)+COLD*(exp(-pow((q+.34)/mix(.1,.17,sleeve),2.))*mix(.62,.3,sleeve)+exp(-pow((q-.12)/.42,2.))*.06);
  post*=.72+.5*noise(vec2(p.x/(1.6*k),p.y/(120.*k)))+.3*noise(vec2(p.x/(7.*k),p.y/(46.*k)));
  // A sleeve is turned from one block: broad dull light, a flange at each end.
  float in_=-min(upS,loS),flange=1.-smoothstep(6.6*k,7.4*k,in_);
  vec3 block=(vec3(.02,.024,.031)+COLD*.27*exp(-pow((q+.24)/.44,2.)))*(.62+.55*noise(vec2(p.x/(9.*k),p.y/(1.3*k))))*mix(.72,1.25,flange)*(1.-.75*exp(-pow((in_-8.4*k)/(1.2*k),2.)));
  post=mix(post,block+COLD*ends*.3*smoothstep(1.,-.6,q),sleeve);
  post+=RED*red*lamp_*(exp(-pow((q+.86)/.17,2.))*1.5+.16)*(1.-.68*sleeve);
  post*=smoothstep(1.02,.05,q)*(1.-.55*exp(-max(min(upS,loS),0.)/(7.*k))*(1.-sleeve));
  c=mix(c*(1.-.6*uPosts.w*exp(-max(max(abs(qc)*R-R,0.),0.)/(9.*k))*max(isU,isL)),post,isC); a=max(a,isC);

  // Light that comes out at the side, and the still's own rays: they fall on the steel as well.
  float past=smoothstep(right-60.*k,right+14.*k,p.x)*uPosts.w*(1.-isU)*(1.-isL)*(1.-isC);
  float spill=past*exp(-pow((p.y-lampY)/(46.*k),2.))*exp(-max(0.,p.x-right)/(70.*k))*.6*red*(.5+rays);
  c=mix(c,RED,spill*(1.-isEnd*.6)); a=max(a,spill);
  // They bend round the column and light up the grain and the scratches where they fall.
  float bend=isC*(1.-sqrt(max(0.,1.-q*q)))*mix(9.,13.,sleeve)*k,on=smoothstep(uStillAt.x,uStillAt.x+150.*k,p.x)*uPosts.w;
  vec3 own=still(p+vec2(0.,bend),1.)*on,near_=still(p+vec2(0.,bend),13.)*on;
  float grain=max(isU,max(isL,isC));
  c+=own*(1.-front)*mix(.95,1.25,isL)*mix(1.,.5,isEnd)*mix(1.,.5,sleeve)+vec3(near_.r,near_.r*.07,near_.r*.05)*grain*(.1+2.6*dot(c,vec3(3.)));

  a*=smoothstep(uSize.y,uSize.y-64.,p.y)*max(smoothstep(0.,9.,s.people),uPosts.w<.5?1.:0.);
  return vec4(c,a);
}`;
