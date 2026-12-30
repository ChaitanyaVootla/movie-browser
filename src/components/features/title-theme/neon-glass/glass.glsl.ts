/** Rings of light under way at once. */
export const MOST_RINGS = 3;

/**
 * Dark panes of glass, one behind the other. What they show is the picture's own light, from its right part where nobody
 * stands: dimmer, shifted and doubled with every pane, and it slides with the hand. The letters are clear glass.
 */
export const MATERIAL = `
const vec3 TEAL=vec3(.012,.36,.40),PALE=vec3(1.,.86,.82);
float bright(vec3 c){return dot(c,vec3(.25,.6,.15));}
/** There and back between 0 and 1, turning softly, so that no line gets a kink. */
float swing(float t){return .5-.5*cos(t*3.14159);}
/** The light behind the glass at any point of the hero, without the man. */
vec3 world(vec2 p,float blur){
  vec2 v=(p-uStillAt.xy)/uStillAt.zw;
  if(uPhone>.5) v=vec2(.71+.28*swing(p.x/uSize.x),.80-(p.y-uFloor)/uStillAt.w*.62);
  else v.x=v.x<.35?.985-.27*swing(-v.x/.27):max(v.x,.705);
  v.y=.04+.92*swing((v.y-.04)/.92);
  return still(uStillAt.xy+v*uStillAt.zw,blur);
}
/** Teal turns to crimson, white stays white and black stays black. */
vec3 crimson(vec3 c){float w=min(c.r,min(c.g,c.b)); vec3 r=c-w; return w*vec3(1.,.80,.72)+(r.g+r.b)*vec3(.50,.006,.075)+vec3(r.r,0.,0.);}
/** 1 on the front pane, the one with the title. */
float front(vec2 p){return (uPhone>.5?smoothstep(uFloor-46.*uK,uFloor+16.*uK,p.y):1.)*smoothstep(1.,-1.,p.x-uFrontX+(p.y-uSize.y*.5)*.028);}
/** Broken glass round a point: xy a number of its own, z css px to its edge. Pieces grow outwards. */
vec3 shard(vec2 q){
  float r=length(q)+14.; vec2 g=vec2(log(r/14.)*1.9,atan(q.y,q.x)*1.7507),i=floor(g),f=g-i,id=vec2(0); float a=9.,b=9.;
  for(int y=-1+ZERO;y<2;y++) for(int x=-1;x<2;x++){
    vec2 o=vec2(x,y),n=i+o; n.y=mod(n.y+22.,11.); vec2 h=vec2(hash(n),hash(n+37.)); float d=length(o+.12+.76*h-f);
    if(d<a){b=a;a=d;id=vec2(hash(n+5.),hash(n+71.));} else b=min(b,d);
  }
  return vec3(id,(b-a)*r*.27);
}

vec4 material(Surface s){
  vec2 p=s.p; float k=uK;
  vec2 v=(p-uStillAt.xy)/uStillAt.zw,lean=(uHand.xy-uSize*.5)/uSize; lean=clamp(lean,-.5,.5);
  vec4 wave=relief(p+vec2(30.,80.),760.*k);
  float block; {vec2 b=abs(p-uBlock.xy)-uBlock.zw; block=length(max(b,0.))+min(max(b.x,b.y),0.);}
  float shade=mix(.24,1.,smoothstep(-20.*k,130.*k,block+wave.x*22.*k)); if(uPhone>.5) shade*=.72;
  if(uUnder>.5) shade=min(shade,mix(.26,1.,smoothstep(-10.*k,95.*k,s.ink+wave.x*18.*k)));

  // Which pane we look through: every edge passed on the way from the picture outwards is one more.
  float depth=0.,edge=0.,tint=1.; vec2 slip=vec2(0);
  for(int i=ZERO;i<5;i++){
    vec4 g=uPane[i]; if(g.y<=0.) continue;
    float x=g.x+lean.x*g.w*k+(p.y-uSize.y*.5)*.028*sign(g.z)+uSwing*g.w*.9*k,to=(p.x-x)*sign(g.z);
    float in_=smoothstep(-.6,.6,to); depth+=in_; tint*=mix(1.,g.y,in_);
    slip+=in_*vec2(g.w*1.5+lean.x*150.+uSlide*(80.+g.w),g.z+lean.y*46.)*k;
    // Its ground edge catches the light of all lines at once.
    edge=max(edge,(smoothstep(2.1,.6,abs(to-1.5))+.34*smoothstep(1.4,.4,abs(to-6.*k))+.10*exp(-max(to,0.)/(16.*k))*step(0.,to))*(.45+.55*g.y));
  }
  float glass=min(depth,1.),out_=uPhone>.5?1.:smoothstep(.04,.02,v.x);
  vec2 q=p+slip+wave.yz*26.*k*glass;
  vec3 light=world(q,0.),twin=world(q+vec2(46.,-27.)*k*(1.+lean.x),2.5*k),soft=world(q,46.*k);
  float pulse=uPulse.y*exp(-pow((p.x-uPulse.x+wave.x*30.)/(120.*k),2.));
  vec3 c=(light*(1.+pulse*2.2)+twin*.34*(1.+pulse))*tint*pow(vec3(.15,1.,1.06),vec3(min(depth+uPhone*1.3,2.)*.62))+soft*vec3(.012,.045,.048)+vec3(.0015,.008,.011);
  c+=vec3(.004,.026,.030)*smoothstep(.55,.0,abs(fract((p.x+p.y*.42)/(610.*k)+slip.x*.0006)-.5)*2.6)*glass;
  c*=mix(1.,shade,out_);
  vec3 rimLight=mix(TEAL*1.3,PALE,smoothstep(.08,.6,bright(soft)))*(.30+1.5*bright(soft)+pulse);
  c+=edge*rimLight*mix(1.,shade*(.45+.55*shade),max(out_,glass*step(v.x,.5)));

  // The man stays as he is: everything new shines behind him.
  vec3 real=still(p,0.); float behind=v.x<.70&&v.x>0.&&uPhone<.5?max(smoothstep(.012,.07,max(real.g,real.b)),smoothstep(1.,9.,s.people)):1.;

  // What the hand drew: light lines like the picture's, side by side, and their second image in the pane behind.
  float drawn=0.,halo=0.;
  vec4 bend=relief(p*vec2(.6,1.)+vec2(11.,140.),340.*k);
  if(uFieldAt.y>.5){
    for(int i=ZERO;i<3;i++){
      vec2 at=p+(i==0?vec2(0):i==1?vec2(-22.,15.)*k-lean*30.*k:vec2(30.,-22.)*k-lean*52.*k);
      if(at.x<uMarks.x||at.y<uMarks.y||at.x>uMarks.z||at.y>uMarks.w) continue;
      float h=-fieldAt(at).x,sx=-fieldAt(at+vec2(1.5,0)).x-h,sy=-fieldAt(at+vec2(0,1.5)).x-h,steep=max(length(vec2(sx,sy))/1.5,.05),much=i==0?1.:i==1?.42:.24;
      float lines=0.; for(int j=0;j<4;j++){ float level=1.3+2.35*float(j)+bend.x*(1.5-.2*float(j)); lines=max(lines,smoothstep(mix(1.3,2.3,float(j)/3.)*k,.4*k,abs(h-level)/steep)*(j==1?.6:j==2?.85:1.)); }
      drawn=max(drawn,lines*much*smoothstep(.15,.9,h)); halo=max(halo,smoothstep(0.,9.,h)*much);
    }
  }
  float ring=0.;
  for(int i=ZERO;i<${MOST_RINGS};i++){
    vec4 g=uRing[i]; if(g.w<=0.) continue;
    float far=length(p-g.xy);
    for(int j=0;j<3;j++){ float d=far-g.z+float(j)*34.*k; if(g.z-float(j)*34.*k>4.) ring=max(ring,g.w*(smoothstep(2.4*k,.5,abs(d))+.24*exp(-abs(d)/(15.*k)))/(1.+1.4*float(j))); }
  }
  float shine=max(drawn,ring);

  // The letters: clear glass, lit through by the lines behind them.
  float letter=smoothstep(.6,-.6,s.ink),rim=letter*smoothstep(-2.4,-.3,s.ink),near=smoothstep(11.*k,2.*k,s.ink)*(1.-letter);
  vec3 through=world(p+vec2(90.+lean.x*190.+uSlide*150.,uThrough+lean.y*60.)*vec2(k,1.)+wave.yz*40.*k,0.);
  float lamp=smoothstep(.10,.50,bright(through));
  vec3 fill=mix(vec3(.42,.78,.84),PALE,clamp(lamp+pulse*1.2+shine+halo*.6,0.,1.))+rim*vec3(.18,.24,.24);
  c*=1.-.62*near;
  vec3 drawnLight=mix(TEAL*1.5,PALE,smoothstep(.45,1.,shine)); float add=shine*(1.-.55*near)*(1.-letter);
  c=mix(c,drawnLight,clamp(add,0.,1.)*(.4+.6*smoothstep(.2,.7,shade))); c+=TEAL*halo*.75*(1.-letter)*(.4+.6*shade);
  c+=TEAL*.42*exp(-max(s.ink,0.)/(17.*k))*(1.-letter)*(.6+pulse);
  // A second, faint title in the pane behind.
  float ghost=inkAt(p-vec2(17.,-11.)*k-lean*vec2(44.,26.)*k); c+=TEAL*.11*smoothstep(1.4,.2,abs(ghost))*(1.-letter)*(1.-.7*near)*glass;
  c=mix(c,fill,letter);

  // The third click: the front pane breaks and falls out of the frame; behind it the title burns as a tube of light.
  float open=0.,falls=0.;
  if(uBreak.z>0.){
    float tube=smoothstep(2.3,.5,abs(s.ink+1.1)); vec3 naked=world(p+slip*.3,0.)*mix(.10,.62,out_>.5?smoothstep(20.*k,190.*k,min(s.ink,block)):1.)*mix(1.,shade,out_)*vec3(.34,1.,1.04)+soft*vec3(.02,.05,.05);
    naked+=TEAL*1.1*exp(-abs(s.ink)/(13.*k)); naked=mix(naked,vec3(.05,.42,.47),letter*.9); naked=mix(naked,vec3(1.,.96,.94),tube);
    open=smoothstep(1.,-1.,uDoor+(p.y-uSize.y*.5)*-.028-p.x)*front(p);
    c=mix(c,naked,open);
    for(int i=ZERO;i<3;i++){
      float t=max(0.,uBreak.z-.10-.11*float(i)),big=1.+t*(.10+.12*float(i));
      vec2 at=(p-uBreak.xy-vec2((float(i)-1.)*60.*t,1900.*t*t)*k)/big; vec3 g=shard(at); vec2 on=at+uBreak.xy;
      if(floor(g.x*2.999)!=float(i)||front(on)<.5||on.y>uSize.y+4.||on.y<-130.*k) continue;
      float cut=inkAt(on),l=smoothstep(.6,-.6,cut),tilt=(g.y-.5)*min(1.,uBreak.z*3.);
      vec3 piece=world(on+vec2(tilt*420.,tilt*150.)*k,0.)*(.16+.9*max(0.,tilt))*vec3(.36,1.,1.03)+vec3(.002,.012,.016);
      piece*=mix(1.,shade,max(out_,uUnder)*.8); piece=mix(piece,fill,l);
      piece+=smoothstep(2.2,.4,g.z)*mix(TEAL*1.6,PALE,g.y)*min(1.,uBreak.z*9.)*(.35+.65*shade);
      c=mix(c,piece,open); falls=1.;
    }
    float door=uDoor+(p.y-uSize.y*.5)*-.028; c+=PALE*.8*smoothstep(2.2,.5,abs(p.x-door))*step(4.,uDoor);
  }

  // The second click: the sign outside changes, all light turns crimson and back.
  float away=length((p-uHue.xy)*vec2(1.,1.15))+wave.x*50.*k,hue=smoothstep(70.*k,-70.*k,away-uHue.z)*smoothstep(-70.*k,70.*k,away-uHue.w);
  float a=max(out_,glass*mix(1.,behind,smoothstep(.025,.045,v.x)));
  if(uPhone>.5) a=smoothstep(uFloor-46.*k,uFloor+16.*k,p.y); else if(uUnder>.5&&v.x>.045&&v.x<.70) a=falls*behind;
  // Beside the panes the picture's own light comes back out of the page's shade, behind him.
  float back=uUnder<.5&&uPhone<.5?smoothstep(.36,.08,v.x)*step(.0,v.x)*behind:0.;
  // Over the bare picture only what is new covers it.
  float dim=uUnder*smoothstep(.0,.045,v.x)*smoothstep(1.,.7,shade)*step(.0,v.y)*step(v.y,1.); real*=mix(1.,shade,dim);
  real*=mix(1.,shade*.8,back*out_+back*(1.-out_)*smoothstep(130.*k,10.*k,block));
  vec3 over=mix(real,drawnLight,clamp(add,0.,1.)*behind)+TEAL*halo*.6*behind+real*pulse*.8; float new_=clamp(max(max(add,halo*.8),pulse*.7),0.,1.);
  c=mix(over,c,max(a,letter)); a=max(max(max(a,max(back,dim*behind)),max(new_*behind,hue*step(-.01,v.y))),letter);
  c=mix(c,mix(crimson(c),vec3(1.,.74,.70),letter*.6),hue);
  return vec4(c,a);
}`;
