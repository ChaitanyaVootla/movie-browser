/**
 * A wet country road at night. The photo's own car stands at the right edge of it with its headlights on; the picture is
 * carried on to the left: its sky, the rest of the car (its own other side), then a forest of tall bare trunks in mist.
 * The two beams come out of the photo's lamps; letters, trunks and whatever stands there cut their shadows into them.
 */
/** The car's outline, traced from the photo in shares of it; its left side beyond the picture is the right one mirrored. */
const CAR = [
  [-0.06, 0.745], [-0.08, 0.685], [-0.084, 0.655], [-0.084, 0.602], [-0.078, 0.572], [-0.07, 0.542], [-0.052, 0.522], [-0.03, 0.512], [0.012, 0.504], [0.03, 0.478], [0.046, 0.43], [0.06, 0.419],
  [0.105, 0.412], [0.175, 0.407], [0.235, 0.411], [0.257, 0.42], [0.268, 0.445], [0.285, 0.498], [0.3, 0.515], [0.31, 0.54], [0.317, 0.575], [0.324, 0.602], [0.324, 0.655], [0.318, 0.69], [0.3, 0.745],
] as const;

export const NIGHT_MATERIAL = `
const vec3 WARM=vec3(1.,.82,.50), FAR=vec3(.80,.74,.56), COLD=vec3(.12,.25,.37);
const vec2 CAR[${CAR.length}]=vec2[](${CAR.map(([u, v]) => `vec2(${u.toFixed(4)},${(v * 0.5625).toFixed(4)})`).join(",")});

/** To the car's outline, in shares of the still's width, negative inside; y: how much that edge faces the sky. */
vec2 car(vec2 q){
  float d=9.,side=1.; vec2 to=vec2(0);
  for(int i=ZERO,j=${CAR.length - 1};i<${CAR.length};j=i,i++){
    vec2 e=CAR[j]-CAR[i],w=q-CAR[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); float l=dot(b,b); if(l<d){d=l;to=b;}
    bvec3 c=bvec3(q.y>=CAR[i].y,q.y<CAR[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) side=-side;
  }
  d=sqrt(d);
  // The two mirrors.
  return vec2(min(side*d,min(length((q-vec2(.284,.269))*vec2(1.,1.5)),length((q-vec2(.028,.269))*vec2(1.,1.5)))-.0085),smoothstep(.0,.8,to.y/(d+1e-5)));
}
/** How much of the lamp one sees from p past the letters. */
float past(vec2 p,vec2 l){
  vec2 d=l-p; float far=length(d)+.01,t=1.+4.*hash(p+7.),see=1.; d/=far;
  for(int i=ZERO;i<22;i++){
    if(t>=far||see<=0.) break;
    float k=inkAt(p+d*t); see=min(see,.5+k/(.03*t+1.3)); t+=max(2.6,abs(k)*.9);
  }
  return smoothstep(0.,1.,see);
}
float rod(vec2 p,vec2 a,vec2 b,float r){vec2 e=b-a,q=p-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
float melt(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
/** What stands there: q from its feet, up to 1 high. Bent, the head sunk between the shoulders, arms down to the knees. */
float thing(vec2 q){
  q.x-=.10*q.y*q.y-.02*sin(q.y*5.);
  float d=melt(rod(q,vec2(-.036,-.05),vec2(-.030,.52),.021),rod(q,vec2(.040,-.05),vec2(.018,.52),.020),.05);
  d=melt(d,rod(q,vec2(-.006,.52),vec2(-.012,.68),.040),.09);
  d=melt(d,rod(q,vec2(-.022,.70),vec2(-.004,.86),.058),.13);          // the bent back
  d=melt(d,rod(q,vec2(-.082,.815),vec2(.088,.79),.026),.10);
  d=melt(d,min(rod(q,vec2(-.098,.80),vec2(-.128,.56),.0165),rod(q,vec2(-.128,.56),vec2(-.108,.325),.0125)),.05);
  d=melt(d,min(rod(q,vec2(.104,.78),vec2(.142,.55),.0160),rod(q,vec2(.142,.55),vec2(.132,.31),.0120)),.05);
  // The head: long, before the shoulders rather than on them.
  vec2 h=q-vec2(.060,.846); float c=cos(uLean),n=sin(uLean); h=vec2(h.x*c-h.y*n,h.x*n+h.y*c);
  return melt(d,rod(h,vec2(.0,-.01),vec2(.012,.050),.034),.050);
}
/** One lamp's light at p: a flat, wide beam from a lamp as broad as it is. */
float beam(vec2 p,vec2 lamp,vec2 aim){
  vec2 way=normalize(aim-lamp),d=p-(lamp-way*30.*uK);
  float a=atan(way.x*d.y-way.y*d.x,dot(way,d)),far=length(p-lamp);
  float ray=.62+1.0*(noise(vec2(a*27.+3.,1.))-.5)+.8*(noise(vec2(a*71.,4.))-.5);
  float cone=smoothstep(.185,.095,abs(a)+.02*(noise(vec2(far/(70.*uK),7.))-.5))*(.72+.28*smoothstep(.13,.0,abs(a)));
  return (cone*mix(1.,max(.10,ray*1.25+.1),smoothstep(30.*uK,260.*uK,far))+.022*exp(-a*a*.9))/(1.+pow(far/(uK*330.),1.7));
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK,L=uStillAt.x,W=uStillAt.z,H=uStillAt.w;
  float u=(p.x-L)/W,v=(p.y-uStillAt.y)/H,off=max(0.,L-p.x),bed=uStillAt.y+uBed*H;
  vec4 far1=relief(p*vec2(1.,1.7)+vec2(uMist*17.,-uMist*2.),760.*k),far2=relief(p*vec2(1.,1.5)+vec2(uMist*31.+90.,uMist*3.),290.*k);
  vec4 bark=relief(p*vec2(2.6,.42)+vec2(31.,7.),190.),crust=relief(p*vec2(1.5,.7)+vec2(3.,70.),74.),wet=relief(p*vec2(1.5,.5)+9.,150.),stone=relief(p*vec2(1.,2.2),40.);
  vec4 word=logoAt(p);

  // The photo, and what it becomes to its left: its sky drawn out, the car's own other side.
  vec3 c;
  if(u>=.022) c=still(p,0.);
  else {
    vec3 sky=still(vec2(L+max(0.,p.x-L)+min(off*.62,.3*W),p.y+off*.22*sin(off/(90.*k)+.4)),max(0.,off-10.)*.42);
    sky=mix(sky,vec3(.75,1.05,1.2)*dot(sky,vec3(.4,.5,.1)),smoothstep(0.,.16*W,off));sky*=mix(1.,max(.45,.66+.5*far1.x+.3*far2.x),smoothstep(0.,.2*W,off));
    c=mix(sky*mix(1.,.30,smoothstep(.0*W,.3*W,off)),still(vec2(L+(.25-u)*W,p.y),0.),smoothstep(.475,.53,v)*smoothstep(-.118,-.072,u));
    if(u>0.) c=mix(c,still(p,0.),smoothstep(0.,.022,u));
    c=mix(c,vec3(.004,.007,.009),smoothstep(uHill-.004,uHill+.02,v+.03*noise(vec2(p.x/(60.*k),2.)))*smoothstep(.0,.05,-u)*.8*(1.-smoothstep(.475,.53,v)*smoothstep(-.118,-.072,u)));
  }
  float power=uPower.x,bolt=uPower.y;
  // Far off everything is lost in blue mist.
  vec3 haze=vec3(.020,.041,.060)*(1.+.55*far1.x+.35*far2.x); c=mix(c,haze,smoothstep(.0,-.16,u)*mix(.62,.90,smoothstep(.0,.62,v)));
  c*=1.+bolt*vec3(1.5,2.1,2.9)*smoothstep(uHill+.03,uHill-.1,v)*step(-1.,s.people);
  // With the lamps out the photo's own go dark too.
  float lampy=smoothstep(.5,.56,v)*smoothstep(.345,.31,u);
  c*=mix(1.,.07+.93*min(power,1.25),lampy);

  // The car: black paint, glass and chrome over what the photo has of it; the mist stays behind it.
  vec2 cu=vec2(u,v*.5625); float dc=9.,body=0.;
  if(u>-.20&&u<.46&&v>.28){
    vec2 hull=car(cu); dc=hull.x*W; body=inside(dc)*smoothstep(.745,.70,v);
    float lum=dot(c,vec3(.3,.5,.2)),drops=pow(max(0.,crust.x),3.)*.8+pow(max(0.,stone.x),4.),wide=(u-.12)/.2;
    c+=vec3(.040,.058,.066)*exp(-max(dc,0.)/(80.*k))*smoothstep(.70,.52,v)*smoothstep(.28,.44,v)*(.85+.6*far1.x+.4*far2.x)*(.35+.65*power+3.*bolt)*smoothstep(-.20,-.10,u)*smoothstep(-2.,40.*k,s.people);
    // Paint: nearly black, the photo's own edges stay.
    vec3 paint=vec3(.0016,.0023,.0030)+c*(v<.585?vec3(.11,.13,.15):vec3(.62,.55,.50));
    vec3 sky=vec3(.090,.138,.168)*(1.+5.*bolt);
    float up=hull.y*(.55+.6*noise(vec2(u*23.,3.)));
    if(v<.503){
      float pane=smoothstep(-4.6*k,-5.8*k,dc)*smoothstep(.500,.494,v);
      float slant=u*3.1+v*1.9; vec3 seen=vec3(.0022,.0040,.0056)+c*.07+sky*.050*smoothstep(.50,.42,v)*(.4+.6*smoothstep(.25,.75,noise(vec2(slant*9.,2.))))+sky*.13*smoothstep(.028,.0,abs(slant-1.235))+sky*.07*smoothstep(.014,.0,abs(slant-1.31));
      paint=mix(paint,seen,pane);
      paint+=sky*(.12+.9*up)*exp(-pow((dc+4.2*k)/(.95*k),2.))*1.1*smoothstep(.51,.49,v);
    } else if(v<.592){
      float fold=.534+.012*wide*wide; paint+=sky*exp(-pow((v-fold)/.0060,2.))*(.62+.6*wet.x)*smoothstep(1.1,.75,abs(wide));
      paint+=sky*.20*smoothstep(.585,.545,v)*exp(-pow((abs(u-.12)-.082)/.016,2.))+sky*1.3*drops*smoothstep(.595,.53,v);
      paint+=WARM*power*.20*smoothstep(.560,.592,v)*(exp(-pow((u+.009)/.045,2.))+exp(-pow((u-.26)/.045,2.)));
    }
    // Chrome: the lip over the lamps, bars between them, the bumper.
    float lip=exp(-pow((v-.5925)/.0026,2.)),bumper=smoothstep(.668,.672,v)*smoothstep(.702,.698,v),t=(v-.670)/.030;
    float bars=step(.034,u)*step(u,.205)*smoothstep(.60,.604,v)*smoothstep(.664,.66,v)*pow(.5+.5*cos((v-.612)*6.2832/.0155),7.);
    vec3 warm=WARM*power*(.35+exp(-pow((u+.009)/.07,2.))+exp(-pow((u-.26)/.07,2.)));
    paint+=lip*(sky*1.5+warm*.30)*(.75+.5*wet.x)+bars*(sky*.7+warm*.16);
    paint=mix(paint,vec3(.006,.008,.010)+(sky*.9+warm*.34)*(exp(-pow((t-.16)/.10,2.))+.35*exp(-pow((t-.80)/.12,2.)))*(.8+.4*wet.x),bumper*.8);
    paint+=sky*up*exp(-pow((dc+1.1*k)/(1.0*k),2.))*.85*smoothstep(.60,.57,v);
    c=mix(c,paint,body);
  }
  float bright=1.-.965*body;

  // Where the beams point.
  vec2 aim=mix(uRest,vec2(min(uHand.x,uCar.x-50.*k),uHand.y),smoothstep(0.,90.,uHand.x+uHand.y)*smoothstep(uCar.x+170.*k,uCar.x-30.*k,uHand.x));
  aim=mix(aim,uAim.xy,uAim.z);
  vec2 high=aim-vec2(0.,uApart*(1.-.45*uAim.z));                     // the further lamp's own cone, over the nearer one's
  float ia=beam(p,uCar.xy,aim)*.80,ib=beam(p,uCar.zw,high);
  // In front of the black car one hardly sees them.
  ia*=mix(1.,.55,body); ib*=mix(1.,.30,body);
  float open=ia*past(p,uCar.xy)+ib*past(p,uCar.zw);
  float plain=ia+ib;

  // It stands in the mist with the light behind it: that streams round it, and its shadow comes towards us.
  float stood=0.,shade=0.,stream=0.; vec2 tq=vec2(p.x-uThing.x,uThing.y-p.y)/uThing.z;
  if(uThing.w>0.&&abs(tq.x)<1.5&&tq.y<1.6){
    float near=thing(tq+vec2(far1.x*.014,far1.w*.01)); stood=smoothstep(.022,-.016,near+.008*far2.x)*uThing.w;
    vec2 from=vec2(.02,.70),way=tq-from; float dark=0.;
    for(int i=ZERO;i<8;i++){float a=mix(.95,.42,(float(i)+hash(p)*.9)/8.); dark+=smoothstep(.035*(1.6-a),-.02,thing(from+way*a))*a;}
    shade=clamp(dark/3.,0.,1.)*uThing.w; float r=length(way*vec2(1.15,.9)),a=atan(way.y,way.x);
    stream=(exp(-r*r*7.)*1.8+exp(-r*r*1.9)*.42*(.45+1.5*noise(vec2(a*5.+2.,3.))*(.5+noise(vec2(a*17.+5.,6.+r)))))*(1.-.80*shade)*smoothstep(1.5,.8,abs(tq.x))*smoothstep(1.6,1.05,tq.y)*uThing.w;
  }
  open*=1.-shade*.7; plain*=1.-shade*.5;

  // Mist: it lies low and drifts; the hand parts it.
  float torn=s.press*(1.+.9*far2.x+.5*far1.x)+2.4*far2.x*step(.01,abs(s.press)),hand=smoothstep(-9.5,1.,torn);
  float thick=(.42+.55*far1.x+.4*far2.x)*mix(.55,1.35,smoothstep(bed-190.*k,bed-10.*k,p.y))*hand+max(0.,torn)*.028;
  thick=max(thick,.05);
  float forest=smoothstep(uTrees,uTrees-70.*k,p.x);
  vec3 glow=mix(WARM,FAR,smoothstep(80.*k,520.*k,length(p-uCar.zw)));
  vec3 cold=COLD*(.11+4.6*bolt);

  // The trunks, far to near, mist between them.
  for(int n=ZERO;n<4;n++){
    float z=float(n)/3.,cell=mix(27.,128.,z*z*.6+z*.4)*k,foot=bed+mix(-14.,46.,z)*k,mid=floor(p.x/cell);
    vec4 t=vec4(0);
    if(p.y<foot&&forest>0.) for(int j=ZERO;j<3;j++){
      float id=mid+float(j-1),a=hash(vec2(id,z*9.+1.)),b=hash(vec2(id+.5,z*7.+3.)),e=hash(vec2(id+.25,z*5.+6.));
      if(e>.86) continue;
      float x=(id+.16+.68*a)*cell,up=foot-p.y,thick2=mix(1.7,14.,z*z*.6+z*.4)*k*(.55+.95*b*b);
      if(x>uTrees-20.*k*z||(z>.2&&abs(x-uPost.x-52.*k)<uPost.y*(7.8-1.6*z))) continue;
      x+=(a-.5)*.09*up+(noise(vec2(p.y/(190.*k),id*5.+z))-.5)*thick2*1.3+(noise(vec2(p.y/(31.*k),id*3.+z))-.5)*thick2*.28+uGust*(.5-.5*z+.3)*sin(uMist*3.+id)*up*.012;
      thick2*=1.05-.22*up/(300.*k)+.5*exp(-up/(13.*k));
      float side=(p.x-x)/thick2,cut=abs(p.x-x)-thick2-(bark.x*2.4+crust.x*1.8)*z;
      // A dead branch or two.
      float long_=(12.+44.*a*a)*k*(.5+.7*z),at=foot-(120.+170.*b)*k,out_=(p.x-x)*(fract(b*7.)>.5?1.:-1.),bough=abs(p.y-at+out_*(.7-1.1*fract(a*5.))+(noise(vec2(out_/(7.*k),id))-.5)*7.*k)-(1.5*z+.55)*k*(1.-out_/long_);
      if(z>.5&&out_>0.&&out_<long_) cut=min(cut,bough);
      float in_=inside(cut); if(in_<=0.) continue;
      side=clamp(side,-1.,1.);
      float sun=smoothstep(mix(-.5,.30,z),1.,side+(bark.y*3.+crust.y*2.6+.4*bark.x)*z);
      vec3 wood=vec3(.105,.088,.066)*(.35+1.7*max(0.,.40+bark.x+.6*crust.x))*(plain*power*WARM*sun*mix(6.,15.,z)+COLD*mix(.5,.012,z)*(1.-.5*abs(side)));
      wood=mix(wood,haze*.8,.62*(1.-z)*(1.-z));
      t+=vec4(wood*in_,in_)*(1.-t.a);
    }
    c=c*(1.-t.a*forest)+t.rgb*forest;
    float lie=thick*mix(.36,.13,z)*bright*(1.-.62*stood*step(1.5,float(n)));
    c=c*(1.-lie*.55*forest)+lie*cold*.6*(1.+.6*far1.x+.6*far2.x)*max(forest,.3)*smoothstep(uEdge,uEdge-.12*W,p.x);
    c+=lie*open*power*glow*mix(1.,.8,z)*1.75*(.35+.95*smoothstep(-.35,.55,far2.x+.6*far1.x));
    if(n==1){
      c+=(glow*power*.42+cold*.25*bolt)*stream*(1.+.6*far1.x+.5*far2.x);
      c=mix(c,vec3(.0030,.0050,.0062)+glow*power*.006,stood*.95);
      // One old trunk stands before the place, always.
      float up=foot-p.y,x=uPost.x+(noise(vec2(p.y/(170.*k),41.))-.5)*16.*k-up*.03,thick2=uPost.y*(1.05-.2*up/(300.*k)+.5*exp(-up/(14.*k))),side=(p.x-x)/thick2;
      float in_=inside(abs(p.x-x)-thick2-(bark.x*2.6+crust.x*2.))*step(p.y,foot+30.*k)*step(1.,uPost.y);
      vec3 wood=vec3(.105,.088,.066)*(.35+1.7*max(0.,.40+bark.x+.6*crust.x))*plain*power*WARM*smoothstep(.25,1.,side+bark.y*3.+crust.y*2.6)*13.;
      c=mix(c,wood+vec3(.0015,.0022,.0028),in_);
    }
  }
  // Verge and wet road: a dark mirror with long streaks under the lamps.
  float down=p.y-bed;
  if(down>-12.*k){
    float road=smoothstep(-6.*k,8.*k,down+bark.x*5.*(u<0.?1.:0.)),deep=clamp(down/(150.*k),0.,1.);
    float keep=smoothstep(-.03,.30,u+.05*far2.x);
    vec3 ground=vec3(.010,.0125,.014)*(1.+.5*stone.x)*(.55+bolt*2.4);
    vec2 m=vec2(p.x+wet.y*70.*k,2.*bed-p.y+wet.z*26.*k);
    float image=beam(m,uCar.xy,aim)*.80+beam(m,uCar.zw,high);
    ground+=glow*power*image*(.045+.10*smoothstep(-.3,.9,wet.x)*(.5+stone.x))*(1.-.7*deep);
    c=mix(c,ground,road*(1.-keep));
    for(int n=ZERO;n<4;n++){
      vec2 l=(n<2?uCar.xy:uCar.zw)+vec2((n%2==0?-1.:1.)*.0185*W,0.);
      float x=(p.x-l.x+wet.x*9.*k*(.4+deep))/(k*(8.+19.*deep));
      c+=WARM*power*exp(-x*x)*road*exp(-down/(74.*k))*(.30+.42*smoothstep(-.9,.9,wet.x+.5*stone.x)+.9*pow(max(0.,stone.x),3.))*(n<2?.42:.66);
    }
  }
  // The lamps themselves: core, halo, and a long glare when the beams turn to us.
  for(int n=ZERO;n<4;n++){
    vec2 l=(n<2?uCar.xy:uCar.zw)+vec2((n%2==0?-1.:1.)*.0185*W,0.),d=(p-l)/k; float r=length(d);
    c+=vec3(1.,.9,.58)*power*(1.1*exp(-r*r/130.)+.20*exp(-r/19.)+.030*exp(-r/80.)*(1.-.8*body*smoothstep(.60,.55,v))*(1.+.7*far2.x)+(.10+.5*uGlare)*exp(-abs(d.y)/1.7)*exp(-abs(d.x)/70.));
  }

  // The letters, struck by the light from the side of the car.
  vec2 n2=vec2(inkAt(p+vec2(1.3,0))-inkAt(p-vec2(1.3,0)),inkAt(p+vec2(0,1.3))-inkAt(p-vec2(0,1.3)))/2.6;
  vec2 to=normalize(mix(uCar.zw,uCar.xy,.3)-p);
  float struck=clamp(plain*power*3.4,0.,1.25),rim=smoothstep(4.5*k,.4*k,-s.ink);
  vec3 face=vec3(.53,.60,.61)*(.95+.4*bolt)+vec3(.46,.32,.10)*struck;
  face*=1.-.4*rim*max(0.,-dot(n2,to))*min(1.,struck);
  face+=vec3(1.,.86,.5)*rim*max(0.,dot(n2,to))*struck*.9;
  c=mix(c*(1.-.42*smoothstep(26.*k,2.*k,s.ink)*(1.-smoothstep(0.,.5,open*power))),face*(1.+.12*stone.x),word.a);

  float grain=hash(floor(p*uView.z)+17.)-.5; c*=1.+grain*.5*smoothstep(.04,-.05,u)*(1.-word.a)*smoothstep(.5,.0,max(c.r,c.g));
  float calm=smoothstep(-6.,96.*k,s.text);
  c*=mix(mix(.17,1.,calm),1.,word.a);
  // Strong light goes white, as on film.
  c=mix(c,1.-exp(-c*1.35),smoothstep(.45,1.2,max(c.r,c.g)));
  c*=mix(.52,1.,smoothstep(-3.,40.*k,s.text)*(1.-word.a)+word.a);
  float edge=smoothstep(uEdge,uEdge-.13*W,p.x)*smoothstep(uEnd.y,uEnd.x,p.y)*smoothstep(6.,46.*k,s.people);
  return vec4(c,max(edge,word.a));
}`;
