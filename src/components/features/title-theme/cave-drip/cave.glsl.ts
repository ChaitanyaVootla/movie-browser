export const MOST_DROPS = 7;
export const MOST_RINGS = 22;

/**
 * The inside of a cave: wet ledges of sandstone, a roof with dripstones, a black pool. One warm lamp lights it, the picture's
 * cold day stands outside. What lies above the water line is mirrored below it, letters and lamp too.
 */
export const CAVE_MATERIAL = `
/** Where the rock ends and the picture's day begins, at height y. */
float edgeAt(float y){
  float t=clamp((uPlace.x-y)/uPlace.x,0.,1.);
  return uPlace.z+uK*(150.*pow(t,2.4)-18.*sin(t*5.)+46.*(noise(vec2(y/(64.*uK),2.))-.5)+20.*(noise(vec2(y/(19.*uK),5.))-.5)+6.*(noise(vec2(y/(6.*uK),8.))-.5));
}
/** The water line at x: along the rock first, then down and round under his path. */
float shoreAt(float x){
  // In steps, as the beds break off.
  float out_=smoothstep(uPlace.z-60.*uK,uPlace.z+225.*uK,x),u=out_*3.+.3*noise(vec2(x/(50.*uK),33.))-.15,st=floor(u);
  out_=mix(out_,clamp((st+smoothstep(.5,1.,u-st))/3.,0.,1.),.75);
  return mix(uPlace.x,uPlace.y,out_)+uK*((3.+6.*out_)*(noise(vec2(x/(37.*uK),9.))-.5)+(1.5+2.*out_)*(noise(vec2(x/(8.*uK),3.))-.5));
}
float roofAt(float x){
  float end=smoothstep(uPlace.w,uPlace.w-330.*uK,x);
  return (uRoof+uK*(30.*(noise(vec2(x/(96.*uK),21.))-.5)+13.*(noise(vec2(x/(27.*uK),25.))-.5)))*end-14.*uK*(1.-end);
}
/** The lantern, q from its flame in its own size: rgb and cover. */
vec4 lantern(vec2 q){
  vec4 o=vec4(0); if(abs(q.x)>26.||q.y>30.||q.y<-52.) return o;
  float px=1./(uView.z*uLampK);
  // The glass: a belly between two collars.
  float wide=10.5+3.*sin(clamp((q.y+20.)/34.,0.,1.)*3.1416),glass=max(abs(q.x)-wide,abs(q.y+3.)-17.);
  float in_=smoothstep(px,-px,glass);
  vec2 f=q-vec2(0.,3.); float t=clamp((2.-f.y)/19.,0.,1.),half_=4.1*sqrt(max(0.,1.-t))*(.35+1.1*min(1.,t*4.+.15));
  float flame=smoothstep(1.5,-1.2,abs(f.x)-half_)*step(f.y,3.)*step(-17.5,f.y);
  float glow=exp(-dot(f*vec2(1.2,.8),f*vec2(1.2,.8))/120.);
  float curve=q.x/wide;
  vec3 g=vec3(1.,.42,.1)*(.16+1.5*glow)+vec3(1.,.85,.55)*smoothstep(.07,.0,abs(curve+.72))*.7+vec3(1.,.7,.4)*smoothstep(.05,0.,abs(curve-.8))*.4;
  g=mix(g,vec3(1.3,.98,.55)*mix(1.15,.8,t),flame);
  o=vec4(g,1.)*in_*mix(.62,1.,glow);
  // Tin: tank, collar, chimney cap, two wires, the bail.
  float tank=max(abs(q.x)-(15.+1.2*smoothstep(14.,24.,q.y)),abs(q.y-20.)-6.5);
  float cap=max(abs(q.x)-(7.+4.5*smoothstep(-31.,-22.,q.y)),abs(q.y+26.)-6.);
  float top=length((q-vec2(0.,-33.))*vec2(1.,1.3))-4.5;
  float arc=abs(length((q-vec2(0.,-2.))*vec2(1.,.70))-17.)-.9; arc=max(arc,q.y-16.);
  float bail=abs(length((q-vec2(0.,-29.))*vec2(1.,.74))-13.5)-.7; bail=max(bail,q.y+31.);
  float tin=min(min(tank,cap),min(top,min(arc,bail)));
  float a=smoothstep(px,-px,tin);
  float turn=clamp(q.x/15.,-1.,1.);
  vec3 m=vec3(.03,.028,.026)+vec3(.55,.24,.06)*exp(-abs(q.y-14.)*.35)*step(12.,q.y)*(1.-turn*turn);
  m+=vec3(.5,.22,.06)*exp(-abs(q.y+20.)*.4)*step(q.y,-19.)*(1.-turn*turn)+vec3(.16,.2,.22)*smoothstep(.55,.95,turn)+vec3(.25,.16,.1)*smoothstep(.12,.0,abs(turn+.55))*.5;
  o=vec4(m*a,a)+o*(1.-a);
  return o;
}
/** One hanging or rising drop of clear water, premultiplied. */
vec4 dropAt(vec2 p,vec4 d,float tall){
  vec2 q=(p-d.xy)/d.z; q.y/=tall;
  if(d.w<=0.||abs(q.x)>1.6||abs(q.y)>1.7) return vec4(0);
  // A tail below: it has come up from there.
  float r=length(vec2(q.x*(1.+.55*smoothstep(-.2,1.2,q.y)*(tall-1.)),q.y)),a=smoothstep(1.+.75/(d.z*uView.z),1.-.75/(d.z*uView.z),r);
  vec2 to=(uLamp.xy-d.xy); float far=length(to)/uK; to/=max(length(to),1.);
  float lamp=1.1/(1.+far*far/26000.);
  vec3 c=still(d.xy+vec2(-q.x,-q.y)*42.*uK+vec2(120.*uK,0.),6.)*.75+vec3(.012,.018,.022);
  c*=mix(1.,.12,smoothstep(.55,1.,r));
  // The lamp once as a spark on the near side, once gathered through the drop on the far one.
  c+=vec3(1.,.8,.5)*lamp*1.9*smoothstep(.34,.1,length(q-to*.52));
  c+=vec3(1.,.5,.16)*lamp*1.15*smoothstep(.55,.0,abs(r-.74))*smoothstep(.1,.95,dot(q,-to)/max(r,.2));
  c+=vec3(.5,.72,.8)*.55*smoothstep(.3,.08,length((q-vec2(.5,-.42))*vec2(1.,1.4)));
  return vec4(c,1.)*a*d.w;
}
/** The same without steps and stones: what the pool mirrors would tear along them. */
float axisAt(float x){return mix(uPlace.x,uPlace.y+4.*uK,smoothstep(uPlace.z-40.*uK,uPlace.z+290.*uK,x));}
vec4 material(Surface s){
  float shore=shoreAt(s.p.x),below=s.p.y-shore;
  float wet=step(0.,below),near=clamp(below/max(1.,uSize.y-shore),0.,1.);
  float calm=smoothstep(4.*uK,90.*uK,s.text);
  // Rings that run together. They bend what is mirrored.
  vec2 bend=vec2(0); float crest=0.;
  if(wet>.5){
    for(int i=ZERO;i<${MOST_RINGS};i++){
      vec4 g=uRing[i]; vec2 d=s.p-g.xy; float squash=.27+.13*smoothstep(uPlace.x,uSize.y,g.y),scale=.55+.6*smoothstep(uPlace.x,uSize.y,g.y);
      if(g.w<=0.||abs(d.x)>g.z+34.*uK) continue;
      d.y/=squash; float r=length(d)+.01,x=(r-g.z)/(8.5*uK*scale),e=exp(-x*x*.30)*g.w;
      bend+=d/r*cos(x*2.1)*e; crest+=sin(x*2.1+.6)*e*mix(1.6,.8,clamp(abs(d.x)/r,0.,1.));
    }
    // The pool is never quite flat.
    float z=below/(1.+below*.004);
    bend+=.16*(vec2(noise(vec2(s.p.x/(30.*uK),z/(4.5*uK)+uFlow*.35)),noise(vec2(s.p.x/(24.*uK)+40.,z/(3.6*uK)-uFlow*.3)))-.5);
  }
  vec2 q=s.p;
  float axis=axisAt(s.p.x); q.y=mix(s.p.y,min(axis-(s.p.y-axis)*(1.02+.1*near),mix(axis,1e4,step(s.p.x,uPlace.z-40.*uK))),wet);
  q+=wet*bend*vec2(9.,17.)*uK*(.35+.9*near);

  vec4 big=relief(q*vec2(1.,1.25),430.*uK),mid=relief(q+77.,150.*uK),fine=relief(q+31.,54.*uK);
  // Its R turns round with the time.
  vec2 lq=q; float rx=uInk.x+.667*uInk.z; if(abs(q.x-rx)<.075*uInk.z) lq.x=rx+(q.x-rx)/(abs(uFlip)<.04?.04:uFlip);
  vec4 word=textureLod(uLogo,(lq-uInk.xy)/uInk.zw,0.)*step(length(max(abs(lq-uInk.xy-uInk.zw*.5)-uInk.zw*.5,0.)),0.);
  float ink=inkAt(lq);
  // On a phone we look out through a hole above the title instead.
  vec2 hole=(q-uHole.xy)/uHole.zw,outward=mix(vec2(1.,0.),-normalize(hole+1e-4),uPhone);
  float d=mix(q.x-edgeAt(q.y),(1.-length(hole))*uHole.w+uK*(26.*(noise(q/(38.*uK))-.5)+13.*(noise(q/(13.*uK))-.5)),uPhone);
  float side=d; d+=mid.x*5.*uK;
  float roof=q.y-roofAt(q.x)-big.x*8.*uK;
  // A shelf runs from the foot of the wall down to his path.
  float shelf=smoothstep(uPlace.z-50.*uK,uPlace.z+40.*uK,q.x)*smoothstep(uPlace.z+300.*uK,uPlace.z+190.*uK,q.x);
  float top_=shoreAt(q.x)-uK*(46.+16.*mid.x+10.*big.x)*shelf-q.y,ledge=step(.02,shelf)*step(top_,1e3)*smoothstep(1.,-1.,top_);
  d=mix(d,min(d,top_),step(.02,shelf));

  // Ledges: sandstone that lies in beds, each one a little further out than the one below.
  float bed=(q.y+uK*(34.*noise(vec2(q.x/(210.*uK),4.))+16.*big.x+7.*mid.x)+.10*q.x)/(uK*52.),row=floor(bed),f=bed-row;
  float own=hash(vec2(row,3.)); f=mix(f,fract(f*2.+own*.3),step(.55,own)*.8);
  float lip=smoothstep(.70,.93,f)*smoothstep(1.,.97,f),under=smoothstep(.0,.16,f);
  vec2 slope=big.yz*21.*uK+mid.yz*8.*uK+fine.yz*1.1*uK;
  slope.y+=.40*(1.-f)-2.2*lip;
  float crack=1.-smoothstep(.0,.16,mid.w+.35*fine.x);
  float high=0.,shade=1.;
  // The rock turns away from us towards the day outside.
  float turn=smoothstep(-60.*uK,0.,side)*(1.-ledge); slope-=outward*1.7*turn*turn;
  slope=mix(slope,slope*.7+vec2(0.,1.5*smoothstep(-34.*uK,0.,top_)-.3),ledge*step(0.,-top_));

  // Dripstones hang from the roof, one over every drop.
  float hang=smoothstep(1.2,-1.2,roof),tipD=1e3; vec2 tipSlope=vec2(0);
  for(int i=ZERO;i<${MOST_DROPS};i++){
    vec3 t=uTip[i]; float up=t.y-q.y; if(up<-2.||abs(q.x-t.x)>60.*uK) continue;
    float w=t.z*(1.7+9.5*(1.-exp(-max(0.,up)/(20.*uK)))+.11*max(0.,up)/uK)*uK*(1.+.10*sin(up/(7.*uK)+t.x)+.16*mid.x);
    float x=q.x-t.x-3.*uK*sin(up/(31.*uK)+t.x)*smoothstep(0.,40.*uK,up),e=abs(x)-w;
    if(e<tipD){tipD=e;tipSlope=vec2(-2.1*x/max(w,1.)*abs(x)/max(w,1.)-.4*x/max(w,1.),.55+.25*sin(up/(5.*uK)));}
  }
  float tip=smoothstep(.7,-.7,tipD);
  slope=mix(slope,slope*.55+vec2(0.,-1.6*smoothstep(-34.*uK,0.,roof)+.3),hang);
  slope=mix(slope,slope*.22+tipSlope,tip);
  float front=max(hang,tip); high=front;
  float rock=max(smoothstep(1.,-1.,d),front);

  // Colour of wet sandstone: ochre and grey beds, black seams, a green breath where the day reaches it.
  vec3 stone=mix(vec3(.17,.135,.10),vec3(.115,.115,.11),noise(vec2(bed*.6,2.)));
  stone=mix(stone,vec3(.24,.18,.115),smoothstep(.35,.75,noise(vec2(q.x/(140.*uK),bed*1.3+8.)))*.6);
  stone=mix(stone,vec3(.22,.20,.165),front*.55);
  stone*=.72+.5*fine.x+.35*mid.x;
  stone*=mix(1.,.22,crack*(1.-front*.6))*mix(.30,1.,under)*mix(1.,.5,lip);
  stone*=mix(1.,.30,smoothstep(44.*uK,0.,roof)*(1.-front));

  vec3 n=normalOf(slope);
  vec3 toLamp=vec3(uLamp.xy-q,mix(74.,40.,front)*uK); float far=length(toLamp); toLamp/=far;
  float fall=1./(1.+pow(far/(165.*uK),2.5));
  vec3 warm=vec3(1.,.50,.17)*uLamp.w;
  vec3 half_=normalize(toLamp+vec3(0,0,1.));
  vec3 fineN=normalOf(slope*.8+fine.yz*1.6*uK);
  float gloss=pow(max(0.,dot(fineN,half_)),30.)*(.35+.9*smoothstep(.35,.7,noise(q/(38.*uK))));
  // Threads of water on the wall; they run upwards as long as time runs.
  float thread=noise(vec2(q.x/(7.5*uK)+3.*mid.x,q.y/(190.*uK)+7.)); thread=smoothstep(.66,.9,thread)*(1.-front*.5);
  float bead=noise(vec2(q.x/(5.*uK),(q.y+uFlow*46.*uK)/(13.*uK)));
  gloss+=thread*pow(max(0.,dot(normalOf(slope*.35+vec2((bead-.5)*1.2,0.)),half_)),22.)*(.25+1.3*smoothstep(.45,.85,bead));
  vec3 c=stone*warm*max(0.,dot(n,toLamp))*fall*4.6+warm*vec3(1.,1.15,1.35)*gloss*fall*.75;
  // The cold day from outside: grazes the edge and the roof.
  vec3 day=vec3(.20,.36,.40);
  float in2=max(0.,-d)/uK,open_=exp(-in2/90.),rim=exp(-in2/7.);
  c*=mix(1.,.55,exp(-in2/34.)*(1.-ledge));
  c+=stone*day*(.08+.7*open_*max(0.,dot(n,normalize(vec3(outward*.85+vec2(0.,-.1),.35)))));
  c+=day*(rim*.30*smoothstep(.3,.75,noise(q/(13.*uK)))+open_*pow(max(0.,dot(fineN,normalize(vec3(outward*.62,.75)))),26.)*.20);

  // Light the hand has left here: the past. It cools while time runs, and goes when time is turned back.
  float age=uNow-s.stroke.x,left_=clamp(-s.press/9.,0.,1.),kept=pow(left_,1.4)*smoothstep(-.02,.0,age)*smoothstep(12.,5.,age)*(1.-wet*.7);
  // Never as bright as the letters close to them.
  kept*=mix(.42,1.,smoothstep(3.*uK,26.*uK,ink));
  if(kept>.002){
    vec3 from=normalize(vec3(-s.slope*1.9,.8)),hot=mix(vec3(1.,.70,.36),vec3(1.,.27,.05),smoothstep(.0,5.,age));
    float on=max(0.,dot(n,from));
    c+=hot*kept*(stone*on*on*7.5+.9*pow(max(0.,dot(fineN,normalize(from+vec3(0,0,1.)))),24.)*(.4+thread)+.02*left_);
    c+=hot*pow(left_,6.)*exp(-max(0.,age)*2.2)*.55;
  }

  // The letters stand before the wall, lit by the same lamp, and throw their shadow away from it.
  vec2 away=normalize(q-uLamp.xy); float thrown=clamp(far/(150.*uK),.35,1.6)*13.*uK;
  float dark=smoothstep(3.6*uK,-1.*uK,inkAt(q-away*thrown));
  c*=1.-.80*dark*(1.-front);
  // Outside: the picture itself. Near the rock we draw it, the page has faded it out there.
  float outside=(1.-rock);
  vec3 view=still(q,mix(1.,3.,wet));
  vec3 all=mix(view*mix(1.,.55,smoothstep(26.*uK,0.,d)),c,rock);
  // The air round the flame.
  float air=exp(-far*far/(uK*uK*3600.))*.26+exp(-far/(uK*130.))*.10;
  all+=warm*air*(1.+.5*big.x);
  // The logo file carries a soft black shadow of its own: only what is white in it is letter.
  float w=pow(word.g,.75)*mix(1.,.5*exp(-below/(26.*uK)),wet);
  vec3 letter=vec3(.80,.82,.80)*mix(1.,.93,smoothstep(0.,1.,fall))+warm*fall*.55;
  // Before the flame they are black against it.
  letter*=mix(1.,.10,smoothstep(26.*uLampK,9.*uLampK,length((q-uLamp.xy)*vec2(1.,.7))));
  float turnA=uLamp.z; vec2 hook=uLamp.xy-vec2(0.,42.*uLampK),h=q-hook;
  h=vec2(cos(turnA)*h.x+sin(turnA)*h.y,-sin(turnA)*h.x+cos(turnA)*h.y);
  vec4 lamp=lantern(h/uLampK-vec2(0.,42.));
  // The wire it hangs on.
  float wire=smoothstep(1.,.3,abs(q.x-hook.x+sin(clamp((hook.y-q.y)/(260.*uK),0.,3.))*turnA*60.*uK))*step(q.y,hook.y)*(1.-front);
  all=mix(all,vec3(.05,.035,.02)*(.4+2.*exp(-(hook.y-q.y)/(60.*uK))),wire*.9);
  lamp.rgb*=mix(.35,1.,uLamp.w);
  all=all*(1.-lamp.a)+lamp.rgb;
  all=mix(all,letter,w);

  float cover=max(rock,max(smoothstep(uPlace.z+300.*uK,uPlace.z+170.*uK,q.x)*(1.-uPhone),max(lamp.a,max(wire,min(1.,air*7.)))));
  if(wet>.5){
    float mirror=mix(.62,.20,near)*(1.-.5*smoothstep(uPlace.z-30.*uK,uPlace.z+60.*uK,s.p.x)*smoothstep(uPlace.z+300.*uK,uPlace.z+200.*uK,s.p.x));
    // Wet stones where it meets the land.
    vec3 deep=vec3(.0035,.0065,.0075);
    all=deep+all*mirror;
    float cold=smoothstep(uPlace.z-160.*uK,uPlace.z+260.*uK,s.p.x),lit_=uLamp.w/(1.+pow(length((s.p-vec2(uLamp.x,shore))*vec2(1.,1.5))/(170.*uK),2.));
    all+=max(0.,crest)*(warm*.42*lit_+day*(.16+.34*cold));
    all*=1.-.55*clamp(-crest,0.,1.);
    all*=mix(.13,1.,calm);
    all*=smoothstep(uSize.y,uSize.y-70.*uK,s.p.y);
    all+=vec3(.10,.12,.12)*smoothstep(1.5*uK,.2,below)*(.05+.35*cold+.6*lit_)*smoothstep(.35,.7,noise(vec2(s.p.x/(15.*uK),77.)));
    cover=1.;
  } else {
    // Damp ground at the water's edge.
    float damp=smoothstep(-15.*uK,-1.,below)*outside; all*=1.-.72*damp; cover=max(cover,damp*.8);
    all*=mix(mix(.45,1.,calm),1.,w);
  }
  float away_=smoothstep(3.,26.,s.people);
  cover*=max(away_,wet);
  for(int i=ZERO;i<${MOST_DROPS};i++){
    vec4 o=dropAt(s.p,uDrop[i],uTall[i]); all=all*(1.-o.a)+o.rgb; cover=cover*(1.-o.a)+o.a;
  }
  return vec4(all,cover);
}`;
