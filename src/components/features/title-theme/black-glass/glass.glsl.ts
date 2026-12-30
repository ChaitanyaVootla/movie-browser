/**
 * A screen that is switched off. Its glass shows the room behind us, far out of focus and a little doubled, and somebody who stands
 * much too close.
 * Cracks are line pieces from cracks.ts: each one is a ribbon of broken glass, and tilts the glass on both of its sides,
 * so that the reflection and the letters jump across it. Under a finger the pixels wake up.
 */
export const MOST_PIECES = 84;

export const GLASS_MATERIAL = `
// Everything in the room is far out of focus: edges with the long tails of a lens, never a line.
float blur(float d,float w){return .5-.5*tanh(d/w);}
float haze(vec2 q,vec2 c,vec2 h,float w){vec2 d=abs(q-c)-h;return blur(d.x,w)*blur(d.y,w);}
float melt(float a,float b,float r){float h=clamp(.5+.5*(b-a)/r,0.,1.);return mix(b,a,h)-r*h*(1.-h);}
/** Head and shoulders in real proportions: distance to the outline, in heads. The head's middle is 0, its height 1. */
float somebody(vec2 q,float tilt){
  vec2 h=q-vec2(0.,.52); float c=cos(tilt),s=sin(tilt); h=vec2(c*h.x-s*h.y,s*h.x+c*h.y)+vec2(-.015,.52);
  // A skull is rounder than an egg on top and narrows only below the cheeks.
  vec2 e=max(abs(h)/vec2(.372-.13*smoothstep(.05,.5,h.y),h.y<0.?.485:.5),vec2(1e-3)); e=pow(e,vec2(2.35));
  float head=(pow(e.x+e.y,.4255)-1.)*.39;
  // Neck, the slope of the shoulders, their round ends; one hangs lower.
  float y=q.y-.055*q.x,t=clamp((y-.43)/.68,0.,1.),w=.262+.76*t*t*(3.-2.*t)+.07*smoothstep(1.1,2.4,y),steep=6.7*t*(1.-t);
  float body=max((abs(q.x)-w)/sqrt(1.+steep*steep),.30-y);
  return melt(head,body,.07);
}
/** The room as the switched-off screen shows it, with somebody in it, or not. */
vec3 roomAt(vec2 p,float mott){
  float k=uGlass.z; vec2 q=(p-uGlass.xy)/k,hand=(uHand.xy/uSize-.5)*smoothstep(0.,60.,uHand.x+uHand.y);
  vec2 r=q-hand*vec2(16.,7.);
  // Walls, hardly there.
  vec3 c=vec3(.0040,.0056,.0074)*(.45+.55*blur(r.y-150.,150.))*(.65+.7*mott)*blur(abs(r.x+20.)-330.,150.);
  // A door stands open behind us, half of it; behind it a corridor that runs away to a cold light.
  vec2 d=r-vec2(34.+.035*r.y,124.); float open=haze(d,vec2(0.),vec2(88.-.03*d.y,214.),21.);
  vec2 end=d-vec2(20.,-46.); float away=max(abs(end.x)/30.,abs(end.y)/74.);
  vec3 way=vec3(.046,.074,.092)*(.30+.85*exp(-max(away-1.,0.)*.62))*(.75+.5*mott)*(.45+.55*blur(d.y-40.,130.));
  way+=vec3(.105,.150,.170)*haze(end,vec2(0.),vec2(26.,66.),13.)+vec3(.120,.155,.165)*haze(end,vec2(-6.,-98.),vec2(30.,5.),11.);
  way*=mix(1.,.36,blur(d.x+48.,13.));
  c+=way*open*uRoomLight*1.28;
  c+=uRoomLight*(vec3(.0125,.0200,.0250)*exp(-length(max(abs(d)-vec2(80.,206.),0.))/80.)+vec3(.016,.024,.028)*haze(r,vec2(30.,392.),vec2(120.,34.),30.));
  // A lamp, as a lens draws it that is set to something else.
  vec2 l=r-vec2(-196.,-46.); float disc=blur(length(l)-31.,5.5);
  c+=uRoomLight*(vec3(.078,.034,.0105)*disc*(.70+.42*smoothstep(10.,31.,length(l)))+vec3(.022,.0092,.0028)*exp(-length(l)/78.));
  // The pane itself lights up: cold, uneven, a little brighter behind whoever stands there.
  vec2 at=(p-uSomebody.xy)/uSomebody.z; float lit=exp(-dot(at*vec2(.52,.46),at*vec2(.52,.46))),row=.94+.06*sin(p.x*1.9/k);
  vec3 cold=(vec3(.150,.250,.300)*lit*lit+vec3(.030,.062,.086)*exp(-length(at*vec2(.55,.8))*.95))*row*(.93+.14*mott);
  // The hole in the picture's glass stays black.
  cold*=1.-.8*(1.-uPhone)*smoothstep(.36,.62,(p.x-uStillAt.x)/uStillAt.z); c=mix(c,cold,uCold);
  // Somebody. No face, nothing sharp, one weak edge of cold light.
  float o=0.,side=0.,soft_=mix(.074,.058,uCold);
  for(int i=ZERO;i<2;i++){o=somebody(at-vec2(.035,-.022)*float(1-i),uTilt); side+=i==0?o:-o;} side/=.041;
  vec3 him=vec3(.0010,.0013,.0017)+cold*.02*uCold;
  him+=mix(vec3(.030,.049,.060)*uRoomLight,vec3(.034,.058,.072),uCold)*exp(-abs(o+.035)/.045)*smoothstep(-.15,-.95,side)*smoothstep(1.7,.5,at.y);
  return mix(c,him,blur(o,soft_)*uHere);
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uGlass.z;
  vec4 plates=relief(p+31.,58.*k),fine=relief(p*1.3+7.,150.*k);
  vec2 off=vec2(0),torn=vec2(0); vec3 crack=vec3(0); float dark=0.;
  for(int i=ZERO;i<${MOST_PIECES};i++){
    if(float(i)>=uMany) break;
    vec4 a=uPiece[i],m=uPieceB[i]; if(m.x<=0.) continue;
    vec2 ab=a.zw-a.xy; float L=length(ab); vec2 t=ab/L,r=p-a.xy; float u=dot(r,t),d=r.y*t.x-r.x*t.y;
    if(u<-2.||u>L*m.x+2.||abs(d)>64.*k) continue;
    float joint=clamp(min(u,L-u)/(9.*k),0.,1.),seed=m.z,tip=m.w>.5?smoothstep(0.,L*.75,L*m.x-u):1.;
    float bend=(noise(vec2(u/(13.*k),seed))-.5)*3.4*k*joint+(noise(vec2(u/(3.4*k),seed+9.))-.5)*1.1*k*joint; d+=bend;
    float side=hash(vec2(seed,2.))>.5?1.:-1.,much=.35+.65*hash(vec2(seed,4.));
    vec2 jump=vec2(-t.y,t.x)*sign(d)*much*tip*min(1.,m.y*.8)*13.*k*exp(-abs(d)/(24.*k))*smoothstep(64.*k,40.*k,abs(d)); off+=jump; if(seed>=10.) torn+=jump;
    float w=m.y*k*(.25+1.5*noise(vec2(u/(24.*k),seed+3.)))*tip+.35,e=d*side,px=1./uView.z;
    float glint=pow(noise(vec2(u/(19.*k),seed+5.)),3.)*2.6,streak=.35+.9*noise(vec2(u/(2.6*k)+d*.8,d*1.6+seed));
    float ribbon=clamp((e+px*.5)/px,0.,1.)*clamp((w-e)/px+.5,0.,1.)*(.05+.62*glint*streak);
    float line=exp(-d*d*1.9/(px*px))*(.14+1.0*pow(noise(vec2(u/(8.*k),seed+7.)),2.)+.35*glint);
    float gap=m.y<.9?smoothstep(.22,.50,noise(vec2(u/(34.*k),seed+11.))):1.;
    vec3 tint=mix(vec3(.84,.95,1.),.62+.6*cos(6.283*(vec3(0.,.33,.67)+e*.13+u*.004)),smoothstep(.72,.9,noise(vec2(u/(15.*k),seed+13.)))*.8);
    crack+=tint*(ribbon+line)*gap*tip*min(1.,.3+m.y*.62);
    // Next to a break the glass shows nothing: the dark side of its edge.
    dark=max(dark,smoothstep(-w*1.8-1.,0.,e)*step(e,0.)*tip*min(1.,m.y*.7)*.6);
    // The light that runs out with a new crack.
    vec2 end=a.xy+t*L*m.x; crack+=vec3(.75,.92,1.)*uRun*step(m.x,.995)*exp(-dot(p-end,p-end)/(60.*k*k))*1.6;
  }
  vec2 seen=p,flat_=p;
  float deep=max(0.,-s.press); seen+=off*1.5+fine.yz*.35+s.slope*16.*k; flat_+=torn*.42;
  // Two faces of the glass: the room twice.
  // In a loop, not twice: Windows compiles it once (relief may not be read in there).
  float mott=relief(p*.8+60.,520.*k).x; vec3 c=vec3(0);
  for(int i=ZERO;i<2;i++) c+=roomAt(seen+vec2(8.,4.5)*k*float(i),mott)*(i==0?.86:.22);
  // The sheen of the pane.
  float slant=(p.x-uGlass.x+(p.y-uGlass.y)*.62)/k; c+=vec3(.0030,.0042,.0056)*(smoothstep(-215.,-212.,slant)*smoothstep(-96.,-240.,slant)+smoothstep(150.,153.,slant)*smoothstep(420.,150.,slant))*smoothstep(uGlass.y+330.*k,uGlass.y-80.*k,p.y);
  // The hand, as a small cold light in the glass.
  vec2 g=(seen-uHand.xy)/k; c+=smoothstep(0.,60.,uHand.x+uHand.y)*(1.-uCold)*vec3(.0120,.0170,.0220)*exp(-dot(g,g)/2300.);
  // Calm behind the title.
  c*=mix(mix(.30,.62,uCold),1.,smoothstep(-10.*k,70.*k,s.ink));
  // Pixels wake under the finger: bands of colour that run round the pressed place.
  float on=smoothstep(.1,4.5,deep),big=relief(p+90.,560.*k).x;
  if(on>0.){
    float band=deep*.095+big*.55+.04*fine.x; vec3 hue=.5+.5*cos(6.28318*(band+vec3(.0,.33,.67))); hue=mix(hue,vec3(.55,.72,.95),.42);
    float bar=mod(gl_FragCoord.x,3.); vec3 cell=vec3(step(bar,1.),step(1.,bar)*step(bar,2.),step(2.,bar))*1.5+.5; cell*=mix(.6,1.1,step(1.,mod(gl_FragCoord.y,4.)));
    float core=smoothstep(1.,11.,deep); c+=hue*cell*(.030*on+.26*core*core*(.35+.65*s.fresh));
  }
  // Dead lines of the screen behind a break.
  if(uDead.y>.002){
    float x=floor((p.x-uDead.x)/(1.6*k)),pick=hash(vec2(x,3.)),near_=exp(-abs(p.x-uDead.x)/(74.*k)); float bar_=step(.90-.12*near_,pick)*near_;
    vec3 hue=mix(mix(vec3(.05,.9,.45),vec3(.95,.06,.6),step(.4,hash(vec2(x,7.)))),vec3(.7,.85,1.),step(.75,hash(vec2(x,9.))));
    c+=hue*bar_*uDead.y*.36*(.6+.4*step(.3,hash(vec2(x,floor(uTime*9.)))));
  }
  // The picture lies in the same glass.
  vec3 pic=still(flat_,1.); float pictured=smoothstep(uStillAt.x,uStillAt.x+26.*k,flat_.x)*(1.-uPhone)+uPhone; pic*=pictured*step(flat_.y,uStillAt.y+uStillAt.w);
  pic*=mix(1.,smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w*.80,p.y),1.);
  c*=1.-smoothstep(.02,.35,max(pic.r,max(pic.g,pic.b)))*.8; c+=pic;
  c*=1.-dark;
  // Crushed in the middle of a blow.
  for(int i=ZERO;i<2;i++){
    vec4 b=uBlow[i]; if(b.w<=0.) continue; float r=length(p-b.xy)/b.z,in_=smoothstep(1.15,.35,r+fine.x*.45+plates.x*.25)*b.w;
    float facet=clamp(.5+plates.y*2.4*k+plates.z*1.8*k,0.,1.),splint=smoothstep(.02,.22,plates.w);
    c=mix(c,vec3(.72,.84,.92)*(facet*facet*facet*.95+.012)*(.25+.75*splint)+(1.-splint)*vec3(.55,.66,.74)*.7,in_*.92);
    c+=vec3(.020,.028,.034)*exp(-r*.9)*b.w;
  }
  c+=crack*.82;
  // Words.
  c*=mix(.34,1.,smoothstep(-6.*k,58.*k,s.text));
  // The letters are printed on the glass, and break with it.
  vec4 logo=logoAt(flat_); c=mix(c,logo.rgb/max(logo.a,.001)*.93*(1.-.55*dark),logo.a); c+=crack*logo.a*-.55;
  // Grain, as in every picture taken in a room this dark.
  c+=(hash(gl_FragCoord.xy)-.5)*(.0011+.045*min(c,.05));
  c*=smoothstep(uSize.y,uSize.y-40.*k,p.y);
  return vec4(max(c,0.),1.);
}`;
