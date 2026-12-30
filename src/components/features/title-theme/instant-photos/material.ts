export const MOST_PHOTOS = 9;
/** Pins that the thread runs over. */
export const KNOTS = 6;

/**
 * The wall of a cold motel room, the one of the still, with instant photos on it (the uppermost first in the arrays), pale
 * places where others hung, old tape, pins, and the title scrawled on the paint. `uShots` is the atlas of shots.ts.
 */
export const MATERIAL = `
vec2 spin(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
float card(vec2 d,vec2 h){vec2 q=abs(d)-h;return length(max(q,0.))+min(max(q.x,q.y),0.);}
/** The ridges of a finger that was put there, 0..1. */
float finger(vec2 d,float r){d*=vec2(1.,.74); float l=length(d)/r,w=length(d+vec2(.05*r,.3*r))/r+.34*nz(d/r*1.9+5.); return (.55+.45*sin(w*96.))*smoothstep(1.,.35,l)*smoothstep(.38,.75,nz(d/r*2.4+1.));}
vec4 material(Surface s){
  vec2 p=s.p; vec4 big=relief(p+vec2(140.,60.),620.),fine=relief(p,150.),grit=relief(p,57.),dust=relief(p*1.31+40.,310.);
  vec4 logo=logoAt(p);
  // Which photo, and the shadows of the others.
  vec4 at=vec4(0),film=vec4(0),mood=vec4(0); vec2 l=vec2(0),h=vec2(1); float found=0.,below=0.,shade=1.,edge=0.,pale=0.,rim=0.;
  for(int i=ZERO;i<${MOST_PHOTOS};i++){
    vec4 o=uHome[i],a=uAt[i],f=uFilm[i];
    if(o.w>0.){
      // Where it hangs or hung the paint kept its colour, inside a line of dirt.
      vec2 hh=vec2(.5,.61)*o.w,d=spin(p-o.xy,-o.z); float q=card(d,hh)+big.x*2.; pale=max(pale,smoothstep(1.5,-2.5,q)*(.75+.25*nz(d/21.))); rim=max(rim,exp(-q*q/9.));
      if(a.w>0.&&found<.5){
        d=spin(p-a.xy,-a.z)/a.w; float e=card(d,hh)*a.w;
        if(e<.8){ found=1.; at=a; film=f; mood=uMood[i]; l=d; h=hh; edge=inside(e); }
        else {
          // Fixed at the top only: its foot stands off the wall.
          float off=.25+.75*smoothstep(-hh.y,hh.y,d.y),lift=2.+9.*off+f.z*40.,r=3.+lift*1.3; float k=card(spin(p-a.xy-vec2(-.8,.62)*lift,-a.z)/a.w,hh);
          shade*=1.-.8*smoothstep(r*.7,-r*.6,k)*(1.-.6*min(1.,f.z));
        }
      }
    }
  }
  // Light of the window behind the curtain, far across the room: a tall cold patch with the shadow of a frame in it.
  vec2 w=vec2(p.x-uPatch.x+(p.y-uPatch.y)*.16,p.y-uPatch.y+p.x*.05)/uPatch.zw; float pane=smoothstep(1.12,.72,abs(w.x))*smoothstep(1.15,.55,abs(w.y));
  float frame=smoothstep(.0,.05,abs(w.x+.31)-.008)*smoothstep(.0,.05,abs(w.x-.37)-.008); pane*=mix(.42,1.,frame)*(.86+.28*nz(vec2(p.x*.009,2.)));
  float flash=uFlash.z*exp(-dot(p-uFlash.xy,p-uFlash.xy)/(uFlash.w*uFlash.w));
  vec3 light=vec3(.62,.86,1.12)*(.2+1.05*pane)*(1.-.62*uNight)+vec3(1.05,1.08,1.)*flash*1.5;

  // The wall: the still's dark blue paint, old. Tide marks, runs, flakes, seams of the panels.
  float low=smoothstep(uStillAt.y+uStillAt.w-10.,uStillAt.y+uStillAt.w-105.,p.y+uPhone*12.),inStill=smoothstep(uStillAt.x+6.,uStillAt.x+170.,p.x)*mix(1.,low,uPhone); vec3 own=still(vec2(mix(max(p.x,uStillAt.x+.1*uStillAt.z),uStillAt.x+.1*uStillAt.z,uPhone),min(p.y,uStillAt.y+.5*uStillAt.w)),150.);
  vec3 paint=mix(vec3(.0042,.0105,.019),own,.5-.45*uPhone)*(.85+.5*(big.x+.4)+.35*fine.x);
  float damp=fb(p/vec2(230.,330.)+vec2(9.,21.)),tide=exp(-pow((damp-.52)/.012,2.))+.6*exp(-pow((damp-.6)/.009,2.)); float runs=smoothstep(.55,.85,nz(vec2(p.x/17.,p.y/420.+4.)))*smoothstep(.42,.6,damp);
  vec3 wall=paint*vec3(3.9,3.3,3.)*mix(vec3(1.),vec3(1.05,.86,.6),smoothstep(.5,.66,damp)*.7); wall*=1.-.42*tide-.3*runs;
  wall=mix(wall,wall*1.55+vec3(.004,.006,.007),pale); wall*=1.-.45*rim*(1.-.5*pale);
  float flake=smoothstep(.12,.17,dust.x-.55*smoothstep(.3,.62,damp)-.02)*step(.02,1.-pale); float cut=smoothstep(.09,.13,dust.x-.55*smoothstep(.3,.62,damp)-.02)-flake; 
  flake*=mix(1.,low,uPhone)*smoothstep(0.,70.,min(s.text,s.ink)); wall=mix(wall,vec3(.09,.098,.095)*(.7+.5*grit.x),flake*.8); wall*=1.-.5*cut*mix(1.,low,uPhone);
  float seam=abs(fract((p.x-uStillAt.x-.055*uStillAt.z)/uSeam+.5)-.5)*uSeam; wall*=1.-.7*smoothstep(2.6,.6,seam); wall*=1.+.35*smoothstep(3.6,2.4,seam)*smoothstep(1.4,2.6,seam);
  wall*=1.+dot(big.yz,vec2(1.,-.35))*3.2+dot(fine.yz,vec2(1.,-.4))*1.5+dot(grit.yz,vec2(1.,-.4))*.55;
  float wiped=smoothstep(-.6,-5.,s.press+grit.x*2.); wall*=1.+.75*wiped; wall*=light*mix(.2,1.,shade);

  // The title: scrawled on the wall in white, a little of the paint comes through.
  float worn=smoothstep(-.75,-.35,grit.x+fine.x*.6); vec3 chalk=vec3(.72,.8,.85)*(.9+.14*fine.x)*clamp(light.g,.84,1.12); float ink=logo.a*(.9+.1*worn);
  wall=mix(wall,chalk,ink);
  vec3 c=wall;

  if(found>.5){
    float W=h.x*2.; vec2 q=vec2(l.x/W+.445,(l.y+h.y)/W-.065)/.89,u=abs(q-.5)-.5; float d=max(u.x,u.y)*.89*W,pic=inside(d); vec2 g=l/W;
    float who=mood.x;
    // The picture in the atlas; the emulsion is soft, some are worse.
    vec2 cell=vec2(mod(film.x,uGrid.x),floor(film.x/uGrid.x)),z=clamp(q,.004,.996); vec2 uv=(cell+vec2(z.x,1.-z.y))/uGrid.xy;
    vec3 seen=textureLod(uShots,uv,max(0.,log2(uGrid.z/(.89*W*at.w*uView.z)))+mood.y).rgb; seen*=seen;
    seen=pow(seen*1.35,vec3(1.18)); float grey=dot(seen,vec3(.3,.58,.12)); seen=mix(vec3(grey),seen,.8)*mix(vec3(1.06,1.,.74),vec3(.84,1.,.95),mood.z)+mix(vec3(.022,.018,.006),vec3(.006,.02,.022),mood.z);
    seen*=1.-1.25*dot(q-.5,q-.5);
    // Paste that never reached a corner, a leak of light, scratches, thumbs.
    float bad=fb(q*vec2(5.,9.)+who*9.); vec2 co=q-vec2(step(.5,who),step(.35,fract(who*7.))); float bare=smoothstep(.0,.05,.17+.2*fract(who*13.)-length(co*vec2(1.,1.5))+.22*(bad-.5)-.03*sin(q.x*40.));
    float n=fb(q*2.7+film.x*3.+who),dev=clamp(film.y*1.5-.5*n,0.,1.);
    vec3 blank=mix(vec3(.4,.43,.4),vec3(.3,.34,.35),q.y)*(.86+.26*n); vec3 early=mix(blank,blank*mix(vec3(.34,.46,.52),vec3(1.05,1.,.84),smoothstep(0.,.5,grey)),smoothstep(0.,.5,dev));
    vec3 shown=mix(early,seen,smoothstep(.22,1.,dev)); shown=mix(shown,mix(vec3(.2,.17,.09),vec3(.055,.035,.018),smoothstep(.3,.7,bad)),bare*.9);
    float leak=exp(-pow((q.x+q.y*.25-mood.w)/.05,2.)); shown+=vec3(.36,.14,.035)*leak*step(.5,mood.w)*.6*dev;
    vec2 sc=spin(q-.5,1.1+who*2.); float scratch=smoothstep(.93,.99,nz(vec2(sc.x*95.,sc.y*2.2+who*30.)))*smoothstep(.5,.75,nz(q*4.+who*8.));
    shown=mix(shown,shown+vec3(.2,.21,.2),scratch*.7);
    // The card: yellowed, handled.
    vec3 white=mix(vec3(.4,.385,.325),vec3(.32,.265,.17),smoothstep(.35,.75,fb(g*2.6+who*7.)))*(1.+.09*fine.x+.05*grit.x);
    float worn2=smoothstep(.045,.0,-card(l,h)/W+.03*(nz(g*26.+who*9.)-.5)); white*=mix(vec3(1.),vec3(.52,.44,.33),worn2); white*=1.-.5*smoothstep(.68,.8,nz(g*vec2(7.,9.)+who*31.))*smoothstep(.3,.6,g.y);
    white*=1.-.25*smoothstep(4.,0.,d)*smoothstep(-1.,0.,d);
    vec3 col=mix(white,shown*(1.-.4*smoothstep(-3.,0.,d)),pic);
    float mark=finger(g-vec2(-.3+.5*who,.05+.2*who),.16)*pic; col*=1.-.16*finger(g-vec2(.33-.6*who,.41),.15)*(1.-pic); 
    // Bent, so the light runs over it; glossy where the window lies on it.
    float foot=l.y/h.y,bend=g.x*(who-.5); float lamp=1.+.1*foot-.5*g.x*g.x+.5*bend+dot(s.slope,vec2(-.3,-.2));
    float gl=g.x*.9+.42*g.y-.36+(who-.5)*.5-at.z*4.; float gloss=(exp(-gl*gl*70.)*.1+exp(-(gl+.24)*(gl+.24)*700.)*.05)*(1.-.75*mark)+.03*mark;
    col=col*lamp*(light+vec3(.5,.56,.6)*smoothstep(1.02,1.2,at.w))*1.05+(gloss*light+flash*.5*exp(-dot(g-vec2(.1,-.1),g-vec2(.1,-.1))*9.))*mix(.12,1.,pic); col*=mix(.24,1.,shade);
    // A crease through one corner.
    float cr=dot(g-vec2(.36*sign(who-.5),-.42),normalize(vec2(sign(who-.5),-.8))); col*=1.+.5*(smoothstep(.0,.012,cr)-smoothstep(.012,.03,cr))-.18*smoothstep(-.012,.0,cr)*step(cr,.0);
    c=mix(c*.35,col,edge);
  }
  // What holds it, or held it: a pin, or strips of tape gone brown.
  for(int i=ZERO;i<${MOST_PHOTOS};i++){
    vec4 o=uHome[i];
    if(o.w>0.&&at.w<1.04){
      vec2 d=spin(p-o.xy,-o.z)+vec2(0.,.585*o.w); float who=uMood[i].x;
      if(uFilm[i].w<.5){ float r=length(d),R=max(3.,.028*o.w); c*=1.-.6*smoothstep(R*2.4,R*.6,length(d-vec2(-2.2,2.6))); vec3 iron=mix(vec3(.05,.03,.02),vec3(.32,.33,.34)*light,smoothstep(1.1,.0,length(d/R+vec2(-.35,.4)))); c=mix(c,iron,inside(r-R)); }
      else { d.y-=.01*o.w; d=spin(d,.09-.2*who); vec2 half_=vec2(.2,.062)*o.w; float torn=1.6*(nz(vec2(d.y*.9,who*40.+sign(d.x)*7.))-.5)*4.,e=card(d-vec2(torn*.3,0.),half_); float a=inside(e);
        vec3 tape=vec3(.27,.225,.13)*(.75+.5*nz(vec2(d.x*.07,d.y*.6)+who*9.))*(1.+.5*fine.x); c*=1.-.35*smoothstep(4.,0.,e)*(1.-a); c=mix(c,mix(c,tape*light*mix(.3,1.,shade),.8)+.02*light*smoothstep(.6,.9,nz(vec2(d.x*.2,3.)))*a,a); }
    }
  }
  // Thread from pin to pin.
  float thread=1e3,cord=1e3;
  for(int i=ZERO;i<${KNOTS - 1};i++){
    vec4 k=uThread[i]; vec2 a=k.xy,b=k.zw; float t=(p.x-a.x)/(b.x-a.x);
    if(b.x>a.x&&t>-.03&&t<1.03){ float sag=(b.x-a.x)*uSag; t=clamp(t,0.,1.); float y=mix(a.y,b.y,t)+4.*sag*t*(1.-t),m=(b.y-a.y+4.*sag*(1.-2.*t))/(b.x-a.x),f=1./sqrt(1.+m*m); thread=min(thread,abs(p.y-y)*f); cord=min(cord,abs(p.y-y-5.)*f); }
  }
  c*=1.-.4*smoothstep(3.4,.4,cord)*(1.-uPhone); float lay=smoothstep(1.15,.35,thread); c=mix(c,vec3(.34,.3,.24)*light*(.7+.5*nz(vec2(p.x*.7+p.y*.5,1.))),lay*.85);

  // Under the texts, and at the far left, it is dark in this room.
  c*=mix(.3,1.,smoothstep(0.,120.,s.text+34.*(big.x+.3)))*mix(1.,.62,smoothstep(230.,-60.,p.x)*(1.-uPhone));
  // From here on it is the still's own wall; the page's shade over it goes.
  vec3 real=still(p,0.); vec3 onto=mix(c,real,inStill*(1.-found)*(1.-min(1.,lay+pale*.5+rim*.4))*mix(1.,.0,clamp((1.-shade)*1.2,0.,.8)));
  // He stands before the wall; nothing of ours lies on him.
  // The wall is blue, he is not: that finds his hair.
  float him=max(smoothstep(0.,-5.,s.people),smoothstep(.0,.012,real.r-real.b*.62)*smoothstep(26.,8.,s.people)*step(p.y,uStillAt.y+.47*uStillAt.w));
  c=mix(onto,real,him*mix(1.,mix(low,smoothstep(.86,1.,low),found),uPhone));
  // Where there is no room beside him the title is in front.
  c=mix(c,chalk,ink*max(him,inStill*(1.-found)));
  float a=mix(1.-smoothstep(uStillAt.x+.42*uStillAt.z,uStillAt.x+.62*uStillAt.z,p.x),1.,uPhone);
  return vec4(c,max(a,ink));
}`;
