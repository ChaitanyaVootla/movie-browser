/**
 * A photograph in the fog that radiation spoils. `uTick` is the ash's own clock (it can stand still), `uDose` how much is
 * struck into the film, `uTracks` x, y, age, seed of a burst, `uVeil` how far a burn has come in from the edge, `uBlue` the light at the end.
 */
export const HOT_GRAIN = `
void lay(inout vec4 o,vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
/** Ash: thin torn flakes that sink, sway and turn over. x cover, y how light this one is. */
vec2 ash(vec2 p,float cell,float r,float fall,float soft,float seed){
  p.y-=uTick*fall; p.x-=uTick*fall*.16+cell*.35*sin(p.y/(cell*2.3)+seed*7.);
  vec2 g=p/cell,i=floor(g); float h=hash(i+seed),h2=hash(i+seed+11.),h3=hash(i+seed+23.);
  vec2 d=(g-i-.5-(vec2(h2,h3)-.5)*.55)*cell; float turn=h*6.3+uTick*(h2-.5)*1.7,cs=cos(turn),sn=sin(turn); d=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y);
  float R=r*(.45+.75*h3*h3); d.y/=.3+.6*abs(cos(uTick*(.6+h)+h2*9.));
  float e=R*(.62+.95*noise(d/(R*.62)+h*50.));
  return vec2(smoothstep(soft,-soft,length(d)-e)*step(h,uAsh),h2);
}
/** Struck grains: points and short, bent tracks; each one flares up once and fades. */
float struck(vec2 p,float cell,float many,float seed){
  vec2 g=p/cell,i=floor(g); float h=hash(i+seed),ph=uTick*(.35+.3*h)+h*7.,n=floor(ph),t=fract(ph),h2=hash(i+n*3.1+seed),h3=hash(i-n*1.7+seed+5.);
  vec2 d=(g-i-.5-(vec2(hash(i+n+2.),h3)-.5)*.6)*cell; float an=h2*6.3; d=vec2(cos(an)*d.x+sin(an)*d.y,-sin(an)*d.x+cos(an)*d.y);
  float long_=h3>.62?cell*.3*h3:.4*uK; d.y+=d.x*d.x*.018*(h2-.5)/uK; float q=length(vec2(max(abs(d.x)-long_,0.),d.y));
  return smoothstep(1.25*uK,.25*uK,q)*step(hash(i+n*5.+seed+9.),many)*smoothstep(0.,.03,t)*exp(-t*3.2);
}
/** Tracks as in a cloud chamber: they lie anyhow, each one comes at its own moment, short thick ones and long bent thin ones. */
float tracks(vec2 p,float cell,float wide,float bend,float seed){
  float cr=cos(seed*1.3),sr=sin(seed*1.3); p=p-uTracks.xy; vec2 g=vec2(cr*p.x+sr*p.y,-sr*p.x+cr*p.y)/cell+seed*vec2(.37,.61),i=floor(g);
  float s0=seed+uTracks.w,h=hash(i+s0),h2=hash(i+s0+7.),h3=hash(i+s0+19.),h4=hash(i+s0+31.);
  vec2 c=i+.5+(vec2(h2,h4)-.5)*.56; float r=length(c-seed*vec2(.37,.61))*cell/uK,an=h*6.3,own=uTracks.z-h3*.6-r/900.;
  vec2 d=(g-c)*cell; d=vec2(cos(an)*d.x+sin(an)*d.y,-sin(an)*d.x+cos(an)*d.y); float L=cell*(.07+.17*h2*h2),run=(d.x+L)/(2.*L);
  d.y+=bend*(h4-.5)*(d.x*d.x/L*.7+L*.12*sin(d.x/L*4.+h*9.)); float w=wide*uK*(.6+.7*noise(p/(4.*uK))),R=uDose.z*230.;
  return step(h3,.9*exp(-r*r/(2.*R*R)))*step(0.,own)*smoothstep(w+.6,w*.1,abs(d.y))*smoothstep(0.,.12,run)*smoothstep(1.,.75,run)*step(run,max(0.,own)*6.)*(.3+.7*noise(p/(2.4*uK)+9.))*(.4+.6*h4)*smoothstep(4.,1.1,own);
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK; vec4 o=vec4(0.);
  vec4 wide=relief(p,520.*k),mid=relief(p+140.,150.*k),fine=relief(p+60.,34.*k);
  float al=smoothstep(.15,.8,logoAt(p).a),people=smoothstep(0.,4.,s.people),text=smoothstep(-6.*k,30.*k,s.text);
  float low=smoothstep(uSize.y,uSize.y-110.*k,p.y),grain=(hash(floor(p*uView.z*.8))-.5);
  // The fog of the still goes on: its towers once more, nearer and fainter, darker towards the texts.
  float edge=uStillAt.x; vec3 fog=vec3(.27,.37,.325)*(1.+.22*wide.x+.07*mid.x);
  if(uMode<.5){
    vec3 far=still(vec2(p.x<edge?edge+(edge-p.x)*.74:p.x,p.y),1.+clamp((edge-p.x)*.004,0.,2.));
    float away=smoothstep(edge+230.*k,edge-430.*k,p.x);
    vec3 c=mix(far,fog,.32*away)*mix(1.,.27,away)*mix(1.,.46,smoothstep(uInk.y,uInk.y+uInk.w*2.6,p.y)*away)*(1.+.16*wide.x*away);
    lay(o,c*(1.+.14*grain)*low,smoothstep(edge+440.*k,edge+240.*k,p.x)*people);
  }else if(uMode<1.5){
    float y=uStillAt.y+uStillAt.w; vec3 c=mix(still(p,0.),fog*mix(.46,.1,smoothstep(y-40.*k,y+110.*k,p.y)),smoothstep(y-85.*k,y-14.*k,p.y+wide.x*16.*k));
    lay(o,c*(1.+.14*grain)*low,smoothstep(y*.36,y*.52,p.y));
  }else lay(o,fog*.13*low,.74*smoothstep(uSize.x*.74,uSize.x*.2,p.x)*smoothstep(uInk.y-90.*k,uInk.y+uInk.w,p.y)*people);
  // How much light the film has had here: the hand's band, the veil from the edge.
  float torn=wide.x*.5+mid.x*.45+fine.x*.2,soft=noise(p/(5.*k)),coarse=noise(p/(17.*k)+30.);
  vec2 away2=vec2(coarse+.5*soft-.75,noise(p/(17.*k)+70.)+.5*noise(p/(5.*k)+50.)-.75)*17.*k; float hand=smoothstep(.08,1.05,-fieldAt(p+away2).x/9.*(.7+.55*coarse));
  float down=uVeil*(1.-.86*(uMode>.5&&uMode<1.5?smoothstep(uSize.x*.2,uSize.x*.6,p.x):smoothstep(uInk.x+uInk.z+10.*k,uInk.x+uInk.z+420.*k,p.x))),veil=uVeil>1.?smoothstep(34.*k,-88.*k,p.y-down+(torn*34.+(coarse+.5*soft-.75)*22.)*k):0.;
  float keep=s.people+(coarse+.5*soft-.75)*22.*k,e=max(hand*mix(.35,1.,text)*smoothstep(0.,16.*k,keep),veil*smoothstep(-2.*k,34.*k,s.text)*smoothstep(6.*k,46.*k,keep))*people,rim=smoothstep(.02,.24,e)*smoothstep(.72,.3,e);
  float pale=smoothstep(.36,.95,e),stain=noise(p/(46.*k)+vec2(coarse,soft)*.7);
  lay(o,mix(vec3(.032,.012,.005),vec3(.23,.085,.02),smoothstep(.3,.75,soft+.25*coarse)),rim*.85);
  vec3 veilC=mix(vec3(.42,.2,.06),mix(vec3(.62,.545,.41),vec3(.75,.72,.62),stain),pale); veilC*=1.-.16*smoothstep(.62,.8,soft)*(1.-pale*.6)-.1*(coarse-.5);
  lay(o,veilC*(1.+.12*grain),smoothstep(.3,.6,e)*.94);
  // The light at the end: it stands over the horizon of the still, thin, pale and blue.
  if(uBlue>0.){
    float round_=smoothstep(0.,170.*k,s.people)*people,bx=uStillAt.x+.588*uStillAt.z,by=uStillAt.y+.6*uStillAt.w,x=abs(p.x-bx-wide.x*3.*k),up=smoothstep(by+26.*k,by-50.*k,p.y),w=(6.+.022*max(0.,by-p.y))*k;
    lay(o,vec3(.006,.013,.017),uBlue*.56*round_*mix(.4,1.,text)*(1.-al)); float top=mix(.35,1.,smoothstep(uStillAt.y-60.*k,by,p.y)),halo=(exp(-x/(120.*k))*.3+exp(-x/(30.*k))*.26)*top;
    lay(o,vec3(.12,.32,.52),uBlue*up*halo*mix(round_,people,exp(-x/(20.*k)))); lay(o,vec3(.56,.79,.93),uBlue*up*(exp(-x*x/(w*w))*.5+exp(-x*x/(w*w*7.))*.16)*top*(.85+.3*noise(vec2(p.x*.05,p.y*.011)))*people);
    lay(o,vec3(.24,.46,.6),uBlue*.42*exp(-length((p-vec2(bx,by))*vec2(.36,1.))/(48.*k))*mix(round_,people,.4));
  }
  // The title: light that has come through the film; it draws thin veils up from every letter.
  float rise=0.; for(int m=ZERO;m<7;m++){float t=(float(m)+hash(floor(p)+float(m)))*uInk.w*.24; rise+=logoAt(p+vec2(2.4*sin(p.y*.045+float(m)+uTick*.5)*t/uInk.w,t)).a*(1.-float(m)/7.);}
  float strand=.35+.65*noise(vec2(p.x/(5.*k),p.y/(90.*k)+uTick*.12)); lay(o,mix(vec3(.62,.7,.66),vec3(.55,.78,.95),uBlue),rise*.085*strand*(1.-al)*(1.-smoothstep(.2,.6,e))*people);
  float dark=smoothstep(.36,.6,e); vec3 lc=vec3(.83,.86,.82)*(1.-.1*smoothstep(-2.2,0.,s.ink)+.08*mid.x+.1*grain); lc=mix(lc,vec3(.045,.024,.014)*(1.+.6*fine.x),dark);
  // Specks eaten out of the letters, few and fine.
  lc*=1.-.6*(1.-dark)*smoothstep(.52,.66,fine.x+.4*mid.x);
  lay(o,vec3(.004,.008,.007),(1.-al)*.5*smoothstep(7.*k,0.,s.ink)*(1.-smoothstep(.1,.5,e))); lay(o,lc,al);
  // Ash lies on them like snow.
  float heap=0.; for(int m=ZERO;m<4;m++){float y=(float(m)+.6)*1.25*k; heap=max(heap,logoAt(p+vec2(0.,y)).a*step(y,(1.1+4.6*noise(vec2(p.x/(8.*k),3.)))*k*uLie));}
  float lies=smoothstep(.45,.75,heap)*(1.-al); lay(o,mix(vec3(.2,.21,.205),vec3(.42,.44,.425),hash(floor(p/(1.6*k))))*mix(1.,.5,dark),lies);
  // What is struck into the film: by itself, about the hand, out of the click.
  float near=exp(-dot(p-uHand.xy,p-uHand.xy)/(2.*85.*85.*k*k))*uDose.y,much=uDose.x+near*.85+.5*rim;
  float hot=max(struck(p,12.*k,much*.34,1.),struck(p+7.,31.*k,much*.62,4.))*.95; if(uTracks.z<4.2) hot=max(hot,max(max(max(tracks(p,170.*k,.6,1.5,2.),tracks(p,110.*k,.55,1.2,5.)),max(tracks(p,58.*k,1.25,.1,7.),tracks(p,240.*k,.45,1.,11.))),max(tracks(p,74.*k,.35,1.2,3.4),tracks(p,46.*k,.35,.8,9.2))));
  lay(o,mix(vec3(.93,.95,.88),vec3(.12,.05,.02),smoothstep(.4,.7,e)),hot*people*mix(.3,1.,text)*(1.-al*.7)*low);
  // The air at the end: what cannot be seen, seen for one breath.
  if(uBlue>0.){vec2 g=p/(8.5*k),i=floor(g); float h=hash(i+61.),d=length(g-i-.5-(vec2(hash(i+3.),hash(i+8.))-.5)*.7)*8.5*k; lay(o,vec3(.62,.82,.95),uBlue*smoothstep(1.15*k,.2*k,d)*h*h*.62*(.5+.5*smoothstep(-.3,.5,wide.x+mid.x*.4))*people*text*(1.-al));}
  // Ash, far to near: pale before the dark, dark before the light.
  float lit_=uMode<.5?smoothstep(edge-60.*k,edge+260.*k,p.x):uMode<1.5?smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-70.*k,p.y):.6; lit_=mix(max(lit_,smoothstep(.3,.7,e)),0.,uBlue*.8);
  for(int m=ZERO;m<4;m++){
    float f=float(m); vec2 f1=ash(p+f*37.,(19.+17.*f*f*.62+8.*f)*k,(1.1+.7*f+.55*f*f)*k,(15.+11.*f+5.*f*f)*k,(.6+.5*step(2.5,f)*2.4)*max(1.,k),f*3.+1.);
    vec3 c=mix(mix(vec3(.36,.4,.38),vec3(.7,.74,.71),f1.y),mix(vec3(.05,.062,.058),vec3(.17,.2,.185),f1.y),lit_); c=mix(c,vec3(.56,.76,.88),uBlue*.6);
    lay(o,c,f1.x*(.85-.16*f)*mix(.35,1.,text)*people*(1.-.75*al)*low);
  }
  return vec4(o.rgb/max(o.a,.001),o.a);
}`;
