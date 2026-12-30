/** The front of an old radio: a glass scale with lamps behind it, a needle, a knob, speaker cloth; and what a badly tuned station does to a picture. */
export const DISTRICTS = 13;
export const MOST_WAVES = 4;

export const RADIO_MATERIAL = `
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float ring(vec2 p,vec2 c,float r){return abs(length(p-c)-r);}
/** A numeral about 1 high round (0, 0): distance to its middle line. */
float digit(vec2 p,int n){
  if(n==9){p=-p;n=6;}
  if(n==0) return abs(length(vec2(p.x,max(abs(p.y)-.22,0.)))-.26);
  if(n==1) return min(seg(p,vec2(.05,-.48),vec2(.05,.48)),seg(p,vec2(.05,-.48),vec2(-.13,-.33)));
  if(n==2) return min(p.y<-.22||(p.x>0.&&p.y<-.08)?ring(p,vec2(0,-.22),.26):9.,min(seg(p,vec2(.22,-.08),vec2(-.27,.48)),seg(p,vec2(-.27,.48),vec2(.27,.48))));
  if(n==3) return min(p.x>-.02||p.y<-.27?ring(p,vec2(0,-.25),.23):9.,p.x>-.02||p.y>.27?ring(p,vec2(0,.23),.25):9.);
  if(n==4) return min(seg(p,vec2(.12,-.48),vec2(.12,.48)),min(seg(p,vec2(.12,-.48),vec2(-.28,.2)),seg(p,vec2(-.28,.2),vec2(.28,.2))));
  if(n==5) return min(min(seg(p,vec2(.21,-.48),vec2(-.18,-.48)),seg(p,vec2(-.18,-.48),vec2(-.21,-.04))),p.x>-.18||p.y>.27?ring(p,vec2(-.02,.19),.29):9.);
  if(n==6) return min(ring(p,vec2(0,.22),.26),seg(p,vec2(-.245,.14),vec2(.12,-.48)));
  if(n==7) return min(seg(p,vec2(-.26,-.48),vec2(.26,-.48)),seg(p,vec2(.26,-.48),vec2(-.08,.48)));
  return min(ring(p,vec2(0,-.25),.21),ring(p,vec2(0,.21),.27));
}
float slab(vec2 p,vec4 b,float r){vec2 c=(b.xy+b.zw)*.5,h=(b.zw-b.xy)*.5-r,q=abs(p-c)-h;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
/** Colour of a lamp behind amber glass, l = how much of it. */
vec3 amber(float l){return l*vec3(1.,.20,.012)+l*l*vec3(.55,.46,.06)+l*l*l*vec3(.0,.16,.08);}
/** How far a badly tuned picture is torn sideways at this height, css px at the scale of the title. */
float torn(float y){
  float a=floor(y/(13.*uK)+uSeed*3.1),b=floor(y/(47.*uK)-uSeed*1.7);
  float x=(hash(vec2(a,uSeed))-.5)*step(1.-.42*uNoise,hash(vec2(a,uSeed+4.)))*44.+(hash(vec2(b,uSeed+9.))-.5)*step(1.-.6*uNoise,hash(vec2(b,uSeed+2.)))*70.;
  return (x+5.*sin(y/(9.*uK)+uSeed*7.)*uNoise)*uNoise;
}
/** The still's own flames, drawn out to the left: what burns behind the glass. */
vec3 flames(vec2 p){
  // Pieces of it side by side, each from another height, blended where they meet. They climb.
  float wide=.105*uStillAt.z*1.45,x=(uGlass.z-p.x)/wide,v=(uGlass.w-p.y)/(1.45*uStillAt.w); vec3 sum=vec3(0); float all=0.;
  for(int i=ZERO;i<2;i++){
    float at=x+float(i)*.5,no=floor(at),f=fract(at),w=1.-abs(f*2.-1.); w*=w*(3.-2.*w); if(hash(vec2(no,3.))>.5) f=1.-f;
    vec2 q=vec2(.398+.105*f+.004*sin(v*60.+uBurn*7.+no),.20+.16*hash(vec2(no,float(i)))+.030*uBurn-v+.006*sin(x*9.+uBurn*5.));
    sum+=still(uStillAt.xy+q*uStillAt.zw,1.)*w; all+=w;
  }
  return sum/max(all,.01);
}

vec4 material(Surface s){
  vec2 p=s.p; float k=uK,shift=uNoise>.004?torn(p.y)*k:0.;
  float hiss=(hash(floor(p*min(uView.z,1.5)/1.5)+uSeed*17.)-.5)*uNoise;
  vec4 g=uGlass; float d=slab(p,vec4(g.x,g.y,g.z,g.w),15.*k)/k;
  // The set ends where the picture's fire begins.
  float side=(uEnd.x-p.x)/k,up_=(p.y-uEnd.y)/k,end_=smoothstep(-.7,.7,side)*smoothstep(-.7,.7,up_);
  vec2 away=vec2(0); float ripple=0.;
  for(int i=ZERO;i<${MOST_WAVES};i++){vec4 w=uWave[i]; if(w.w<=0.) continue; vec2 e=p-w.xy; float r=length(e)+.01,x=(r-w.z)/(17.*k); float a=exp(-x*x*.5)*w.w; away+=e/r*cos(x*2.2)*a; ripple+=a;}

  // How bright it is behind the glass: two lamps of its own, and the fire at its end.
  float x01=clamp((p.x-g.x)/(g.z-g.x),0.,1.),y01=(p.y-g.y)/(g.w-g.y),low=abs(y01-.5)*2.;
  vec2 one=(p-vec2(mix(g.x,g.z,.17),g.y+.30*(g.w-g.y)))/k,two=(p-vec2(mix(g.x,g.z,.56),g.y+.30*(g.w-g.y)))/k;
  float back=.055+.62*exp(-dot(one*vec2(.0056,.0105),one*vec2(.0056,.0105))*1.4)+.66*exp(-dot(two*vec2(.0056,.0105),two*vec2(.0056,.0105))*1.4);
  back=back*uPower+.62*pow(x01,5.)*(.35+.65*uPower);
  float nx=(p.x-uNeedle)/k,halo=exp(-abs(nx)/26.);
  back+=halo*.10*(.4+.6*uPower);

  // --- the cloth ---------------------------------------------------------------------------------------------------
  vec2 t=(p+away*2.2*k)/mix(max(3.*k,2.6),1.75,uPhone),cell=floor(t),f=fract(t)-.5; float over=mod(cell.x+cell.y,2.);
  // Threads go over and under one another.
  vec2 bow=over>.5?vec2(f.x*.75,f.y*2.3):vec2(f.x*2.3,f.y*.75);
  float thread=over>.5?hash(vec2(cell.y,1.)):hash(vec2(cell.x,2.)),gold=step(.98,hash(floor(vec2(cell.x/3.,cell.y))+7.))*over;
  vec3 cloth=mix(vec3(.034,.019,.012),vec3(.046,.026,.015),thread)*(over>.5?1.12:.88); cloth=mix(cloth,vec3(.20,.10,.030),gold*.5);
  cloth*=.80+.40*noise(p/(3.0*k*vec2(over>.5?9.:1.,over>.5?1.:9.)));
  vec4 soft=relief(p,520.*k);
  vec3 n=normalOf(bow*.62+soft.yz*8.*k+away*1.5+s.stroke*clamp(-s.press/6.,0.,1.)*.55);
  float sunk=max(0.,p.y-g.w)/k,below=exp(-sunk/105.);
  vec3 lampN=normalize(vec3((uNeedle-p.x)/k*.0006,-.72,.62)); vec3 fireN=normalize(vec3(.86,-.18,.42));
  float glowAt=back*.0+.25*uPower+.75*uPower*(exp(-pow((x01-.17)*3.4,2.))+exp(-pow((x01-.56)*3.4,2.)))*.75+uFire.y*3.0*smoothstep(uFire.x+.1,uFire.x-.1,1.-x01);
  vec3 c=cloth*(vec3(1.,.52,.20)*max(0.,dot(n,lampN))*glowAt*below*4.6+vec3(1.,.36,.10)*max(0.,dot(n,fireN))*(1.6*pow(clamp((p.x-uInk.x)/(g.z-uInk.x),0.,1.),2.)+.22)*(.7+.3*uPower)+vec3(.34,.30,.30)*.62);
  // The hand has laid the nap: it shines there.
  float laid=clamp(-s.press/6.,0.,1.); c+=cloth*vec3(1.,.62,.30)*laid*(1.6+3.*max(0.,dot(n,fineTurn(s.stroke))));
  c+=cloth*vec3(1.,.55,.2)*ripple*1.6;
  c*=mix(1.,.62,smoothstep(95.*k,0.,s.ink));

  // --- the wood and brass round the glass --------------------------------------------------------------------------
  vec3 env=amber(.35*glowAt+.10);
  float rail=(p.y-(g.w+25.*k))/k;
  if(p.y<g.w+25.*k){
    vec4 grain=relief(vec2(p.x*.16,p.y)+away*2.,210.*k);
    vec3 wood=mix(vec3(.030,.011,.005),vec3(.085,.032,.012),smoothstep(-.5,.6,grain.x+.5*(noise(vec2(p.x/(90.*k),p.y/(2.1*k)))-.5)));
    vec3 wn=normalOf(grain.yz*3.*k+vec2(0.,.35*smoothstep(-16.,0.,rail)));
    c=wood*(vec3(.30,.26,.25)+vec3(1.,.5,.18)*(exp(-max(d,0.)/20.)*glowAt*1.5+2.2*pow(x01,4.)));
    c+=vec3(1.,.62,.36)*pow(max(0.,dot(wn,normalize(vec3(.1,-.55,.85)))),60.)*.055;
  }
  // Two brass lines: one round the glass, one over the cloth.
  float bz=(d-5.5)/5.5,b2=rail/3.2; float brass=max(smoothstep(1.04,.92,abs(bz)),smoothstep(1.1,.85,abs(b2)));
  if(brass>0.){
    bool frame=abs(bz)<1.04; vec2 e=vec2(slab(p+vec2(1,0),g,15.*k)-slab(p-vec2(1,0),g,15.*k),slab(p+vec2(0,1),g,15.*k)-slab(p-vec2(0,1),g,15.*k))*.5;
    vec3 bn=normalize(frame?vec3(e*clamp(bz,-1.,1.)*1.1,.75):vec3(0.,clamp(b2,-1.,1.)*1.1,.75));
    float up=dot(bn,normalize(vec3(.25,-.75,.6))),in_=frame?max(0.,-bz):0.;
    vec3 br=vec3(.62,.36,.13)*(.10+.42*pow(max(0.,up),3.)+.35*pow(max(0.,dot(bn,fireN)),4.)*(.5+2.*x01*x01));
    br+=vec3(1.,.80,.52)*pow(max(0.,up),26.)*.55*(.45+.55*uPower)+amber(back)*in_*.7;
    br*=.8+.4*noise(vec2(p.x/(38.*k),p.y/(3.*k)));
    c=mix(c,br,brass);
  }
  c*=1.-.55*smoothstep(12.,0.,rail-3.)*step(3.,rail);

  // --- the scale ---------------------------------------------------------------------------------------------------
  if(d<1.){
    float deep=smoothstep(0.,-17.,d);
    vec4 fleck=relief(p+31.,330.*k);
    float l=back*(.86+.22*fleck.x+.10*(noise(vec2(p.x/(1.6*k),p.y/(44.*k)))-.5))*mix(1.,.55,low*low)*mix(.30,1.,deep);
    // Dust on the pane; where the hand went it is clean.
    float dust=(.10+.20*noise(p/(27.*k))+.12*noise(p/(5.*k)))*(1.-laid);
    l*=1.+.85*laid;
    float at=(p.x-uScale.x)/uScale.y,near=clamp(floor(at+.5),0.,${DISTRICTS - 1}.),off=(at-near)*uScale.y/k; int no=int(near)+1;
    // Each number has a small lamp of its own; the one behind the twelfth is dead.
    float lamp=uLit[int(near)],spot=exp(-(off*off+pow((p.y-mix(g.y,g.w,.53))/k,2.))/min(620.,pow(uScale.y/k*.36,2.)));
    l+=spot*lamp*.34; if(no==12) l*=1.-.62*spot;
    vec3 pane=amber(l*l*1.15+l*.22);
    if(uFire.y>.001){
      float front=smoothstep(uFire.x+.16,uFire.x-.10,1.-x01+.10*(noise(vec2(p.y/(24.*k),uBurn*3.))-.5));
      vec3 fl=flames(p); fl*=1.15+2.8*dot(fl,vec3(.4,.5,.1));
      pane=mix(pane,fl+amber(.24*smoothstep(.1,1.,y01)+.04),front*uFire.y);
    }
    // Print: two lines with their ticks, the numbers between them.
    float H=(g.w-g.y)/k,y=(p.y-g.y)/k,tick=abs(fract(at*5.+.5)-.5)/5.*uScale.y/k,big=abs(off);
    float inScale=step(-.55,at)*step(at,${DISTRICTS - 1}.45);
    float fine=.55+.6/uView.z/k*.5;
    float ink=9.; ink=min(ink,abs(y-H*.27)-.35); ink=min(ink,abs(y-H*.77)-.35);
    ink=min(ink,max(tick-.35,max(H*.27-y,y-H*.27-5.))); ink=min(ink,max(tick-.35,max(y-H*.77,H*.77-y-5.)));
    ink=min(ink,max(big-.9,max(H*.27-y,y-H*.27-10.))); ink=min(ink,max(big-.9,max(y-H*.77,H*.77-y-10.)));
    // Under the lower line a row of short waves, closer and closer: the pitch of the stations.
    float wave=abs(y-H*.875-2.6*sin(at*at*1.15+at*3.))-.4; ink=min(ink,wave*.75);
    float size=uNum/k; vec2 q=vec2(off,y-H*.525)/size;
    float w=.062,nd=no<10?digit(q,no):min(digit(q+vec2(.30,0),1),digit(q-vec2(.25,0),no-10));
    ink=min(ink,(nd-w)*size);
    float print=smoothstep(fine,-fine,ink)*inScale;
    float shadow=smoothstep(3.6,-1.,ink-.4)*inScale;
    // It is cut out of the dark side of the pane: the light comes through.
    pane=pane*(1.-.50*shadow)*.66;
    float lift=1.05+1.5*l+.25*halo+1.0*spot*lamp; if(no==12) lift*=mix(1.,.16,smoothstep(26.,10.,big)*step(.3,y01)*step(y01,.74));
    float haze=exp(-max(ink,0.)/4.5)*smoothstep(-.60,-.2,at)*smoothstep(12.6,12.3,at)*(no==12?1.-.9*spot:1.);
    pane+=amber(.16*haze*lift)*(.2+.8*uPower);
    pane=mix(pane,vec3(1.,.66,.28)*lift*(.30+.70*uPower+.6*uFire.y),print);
    // The needle, behind the pane, before the scale.
    pane*=1.-.55*exp(-pow((nx+3.2)/3.,2.));
    float rod=smoothstep(1.7,.7,abs(nx));
    pane=mix(pane,vec3(1.,.13,.03)*(1.25+.5*uPower)+vec3(.5,.3,.12)*smoothstep(.8,.0,abs(nx+.5)),rod);
    pane+=vec3(1.,.16,.03)*exp(-abs(nx)/7.)*.22;
    // The pane itself: dust, and the fire mirrored in it.
    pane=pane*(1.-.30*dust)+vec3(1.,.60,.30)*dust*.030*(.4+back);
    vec3 seen=still(vec2(uStillAt.x+(.39+.30*(1.-x01))*uStillAt.z,uStillAt.y+(.10+.45*y01)*uStillAt.w),22.*k);
    pane+=seen*(.05+.12*pow(1.-y01,3.))+vec3(1.,.82,.62)*.05*smoothstep(.30,.0,abs(y01+.0009*(p.x-g.x)/k-.42))*smoothstep(-2.,-9.,d);
    pane*=1.+hiss*.16;
    c=mix(c,pane,smoothstep(1.,-.6,d));
  }

  // --- the knob ----------------------------------------------------------------------------------------------------
  if(uKnob.z>1.){
    vec2 o=p-uKnob.xy; float r=length(o)/uKnob.z,a=atan(o.y,o.x);
    vec2 so=o-vec2(-.20,.26)*uKnob.z; c*=1.-.72*smoothstep(1.28,.82,length(so)/uKnob.z);
    if(r<1.06){
      float rib=cos((a-uKnob.w)*34.),edge=smoothstep(.76,.82,r); vec2 ra=o/max(length(o),.01),ta=vec2(-ra.y,ra.x);
      vec2 sl=ra*(2.2*smoothstep(.90,1.,r)+.9*smoothstep(.70,.80,r)*smoothstep(.88,.80,r)-1.1*smoothstep(.55,.62,r)*smoothstep(.70,.64,r))+ta*sin((a-uKnob.w)*34.)*1.25*edge;
      vec3 kn=normalize(vec3(sl,1.));
      vec3 body=vec3(.034,.014,.008)*(1.-.45*edge*(.5-.5*rib));
      float cap=smoothstep(.60,.57,r);
      vec3 key=normalize(vec3(.70,-.45,.55)),lampK=normalize(vec3(-.25,-.8,.5));
      vec3 kc=body*(.5+4.*max(0.,dot(kn,key)))+vec3(1.,.46,.15)*(pow(max(0.,dot(kn,normalize(key+vec3(0,0,1.)))),34.)*.55+pow(max(0.,dot(kn,normalize(lampK+vec3(0,0,1.)))),30.)*.40*glowAt);
      // A turned brass cap with a line that points at the station.
      float spin=pow(abs(cos(a-.75)),10.)+.6*pow(abs(cos(a+.55)),18.);
      vec3 bc=vec3(.55,.30,.10)*(.14+.55*spin*(.6+.4*noise(vec2(r*60.,3.)))+.10*sin(r*uKnob.z*2.4/k))+vec3(1.,.7,.4)*spin*spin*.12;
      vec2 lo=vec2(cos(uKnob.w)*o.x+sin(uKnob.w)*o.y,-sin(uKnob.w)*o.x+cos(uKnob.w)*o.y)/uKnob.z;
      bc=mix(bc,vec3(.012,.006,.003),smoothstep(.030,.018,abs(lo.x))*step(lo.y,-.16)*step(-.50,lo.y));
      kc=mix(kc,bc,cap); c=mix(c,kc,smoothstep(1.+(.5*rib-.5)*.030+.8/uKnob.z,1.+(.5*rib-.5)*.030-.8/uKnob.z,r));
    }
  }

  // --- its edge: rounded wood, close to the fire -------------------------------------------------------------------
  {
    float u=clamp(1.-side/17.,0.,1.); vec3 en=normalize(vec3(u*1.5,0.,1.));
    float veins=noise(vec2(p.x/(2.4*k),p.y/(120.*k)))*.6+noise(vec2(p.x/(1.1*k),p.y/(60.*k)))*.4;
    vec3 w=mix(vec3(.040,.013,.005),vec3(.13,.045,.014),veins);
    float heat=.55+.45*noise(vec2(p.y/(70.*k),uBurn*2.));
    w*=vec3(.30,.26,.25)+vec3(1.,.42,.10)*(.8+5.*u*u)*heat;
    w+=vec3(1.,.50,.16)*pow(max(0.,dot(en,normalize(vec3(.62,-.1,.78)))),40.)*.42*heat;
    float seam=smoothstep(1.6,.4,abs(side-24.)); c*=1.-.6*smoothstep(34.,24.,side);
    c=mix(c,w,smoothstep(24.,23.,side)); c*=1.-.8*seam;
  }
  if(up_<9.){float u=clamp(1.-up_/9.,0.,1.); c=mix(c,vec3(.10,.034,.011)*(.5+3.6*u*u)*(.7+.6*noise(vec2(p.x/(60.*k),p.y/(1.6*k)))),smoothstep(9.,7.,up_));}
  // The flames of the picture lick over it.
  vec3 lick=still(p,1.); c+=lick*smoothstep(.10,.55,max(lick.r,lick.g))*max(smoothstep(44.,-6.,side),smoothstep(16.,-2.,up_));

  // --- the title ---------------------------------------------------------------------------------------------------
  vec2 lp=vec2(p.x+shift*.27,p.y)+away*1.4*k; vec4 word=logoAt(lp);
  float shade=smoothstep(8.*k,-2.*k,inkAt(lp-vec2(-1.5,6.)*k)); c*=1.-.62*shade*step(g.w,p.y);
  if(uNoise>.004){vec4 ghost=logoAt(lp-vec2(shift*.6+6.*k*uNoise,0.)); c+=ghost.rgb*vec3(.55,.30,.20)*uNoise*.5;}
  vec3 let_=word.rgb/max(word.a,.02); let_*=(1.10+.35*uFire.y+.25*ripple)*mix(.72,1.,uPower)*(1.+hiss*.7);
  c=mix(c,let_,word.a);
  c*=1.+hiss*.18;

  // --- the picture, torn by a bad station --------------------------------------------------------------------------
  float bad=smoothstep(.02,.20,max(uNoise,uCold*.9)); vec3 view=still(p,1.);
  if(bad>0.){
    float e=shift*1.15; view=vec3(still(p+vec2(e*1.25+3.*k*uNoise,0.),1.).r,still(p+vec2(e,0.),1.).g,still(p+vec2(e*.75-3.*k*uNoise,0.),1.).b);
    float grey=dot(view,vec3(.30,.55,.15));
    // What the other districts have to watch: the same picture, grey and cold.
    view=mix(view,grey*vec3(.62,.86,1.10)*.95,clamp(uCold+.35*uNoise,0.,1.));
    view+=hiss*(.10+.8*grey); view*=.92+.08*sin(p.y*3.14159/(1.5*k))*uNoise;
  }
  float calm=smoothstep(2.*k,46.*k,s.text);
  c*=mix(.40,1.,calm)*smoothstep(uSize.y,uSize.y-64.*k,p.y); c=mix(c,let_,word.a);
  vec3 all=mix(view,c,max(end_,word.a));
  float cover=max(max(end_,word.a),bad*mix(1.,smoothstep(uSize.y,uSize.y-90.*k,p.y),1.));
  return vec4(all,cover*max(end_,smoothstep(0.,7.,s.people)));
}`.replace("fineTurn(s.stroke)", "normalize(vec3(-s.stroke.y,s.stroke.x,.8))");
