/** As many beats can run outwards through the grooves at once. */
export const MOST_BEATS = 4;

/**
 * Red, half clear vinyl from a hand's breadth above: every groove cut by its sound, so its walls swing to and fro. The light
 * lies on it as on a real record, only where a groove runs square to it, and far away it mirrors the still's blue night.
 * In the grooves lie the trails of lights, as on a long exposed picture of a road.
 */
export const MATERIAL = `
const float CUT=.031,TURN=6.2831853;
/** How the sound swings groove n at the angle a: -1..1. */
float sound(float n,float a,float R){
  float h=hash(vec2(n,3.)),along=a*R;
  float loud=.35+.9*noise(vec2(along*1.7+h*50.,n*.06));
  return loud*((noise(vec2(along*21.,n*7.3))-.5)*1.3+(noise(vec2(along*52.,n*3.1))-.5)*.6);
}
/** What the beats that run outwards do at R. */
float beats(float R){
  float b=0.; for(int i=ZERO;i<${MOST_BEATS};i++){vec2 w=uBeat[i]; if(w.y>0.){float x=(R-w.x)/.2; b+=w.y*exp(-x*x*(x>0.?3.:.8));}} return b;
}
vec3 colorOf(float h){return h<.42?vec3(1.,.05,.03):h<.8?vec3(1.,.7,.34):vec3(.1,.62,1.);}

vec4 material(Surface s){
  float w=max(s.p.y-uView3.y,1.),K=uInk.z/500.;
  vec2 q=vec2((s.p.x-uView3.x)/w,uView3.z/w)-uAt.xy;
  float R=length(q),phi=atan(q.x,q.y);
  vec2 out_=q/max(R,1e-4),round_=vec2(out_.y,-out_.x);
  // One css px, in units of the record, across the grooves and at all.
  float pxR=(abs(out_.x)*1.+abs(out_.y)*uView3.z/w)/w/uView.z;
  float beat=beats(R);

  // Each groove can lag a little when the record is torn round.
  float n=floor(R/CUT),lag=((noise(vec2(n*.31,11.))-.5)*1.5+(hash(vec2(n,11.))-.5)*.3)*uShear,a=phi-uTurn-lag;
  float wide=pxR/CUT,near_=smoothstep(1.1,.28,wide);

  // Where it is not cut: between the songs, at the edge, round the label.
  float bare=smoothstep(.02,.0,abs(R-uAt.z*.42)-.022)+smoothstep(.02,.0,abs(R-uAt.z*.735)-.018)+smoothstep(uAt.z-.1,uAt.z-.08,R)+smoothstep(uAt.w+.11,uAt.w+.09,R);
  bare=min(bare,1.);

  // The groove: two walls and a floor between flat lands.
  float f=R/CUT-n,o=sound(n,a,R)*(.3+.34*beat),x=f-.5-o;
  float half_=.27+.07*noise(vec2(a*R*9.,n*5.)),wall=smoothstep(half_+wide*.5,half_-wide*.5,abs(x))*(1.-bare);
  float tilt=clamp(x*12.,-1.,1.)*wall;

  // Light: towards the eye, and two lamps far behind the record.
  vec3 V=normalize(vec3(-(q.x+uAt.x),1.,-(q.y+uAt.y))),P=vec3(q.x+uAt.x,0.,q.y+uAt.y),up=vec3(0,1,0);
  vec3 T=vec3(round_.x,0.,round_.y),N=normalize(up-vec3(out_.x,0.,out_.y)*tilt*1.05*near_);
  float shaky=(noise(vec2(R*90.,a*2.))-.5)*.05+(noise(vec2(R*14.,a*1.3+4.))-.5)*.07;
  vec3 c=vec3(.052,.0012,.0045)*(1.+.5*noise(q*5.));
  float back=pow(1.-V.y,3.);
  vec3 sum=vec3(0);
  for(int i=ZERO;i<2;i++){
    vec3 L=normalize(uLamp[i]-P),H=normalize(V+L);
    float t=dot(H,T)+shaky,fan=exp(-t*t/(i==0?.0055:.02)),facing=pow(max(dot(N,H),0.),14.);
    vec3 color=i==0?vec3(1.,.5,.33):vec3(.2,.2,.62);
    float each=mix(.55,mix(.18,1.9,facing),near_);
    sum+=color*fan*each*(i==0?.6:.2);
    // Through the red: the walls away from the lamp glow.
    c+=vec3(.5,.004,.01)*(i==0?1.:.3)*(fan+.22*exp(-t*t/.12))*(.35+.65*smoothstep(-.4,.9,-tilt*sign(dot(L.xz,out_))));
  }
  c+=vec3(.3,.004,.01)*wall*near_*(.16+.3*smoothstep(.12,.0,abs(x)))*(.5+.5*noise(vec2(a*R*3.,n)));
  c*=mix(1.,.62,wall*near_*step(0.,tilt));
  c+=sum*mix(1.,.55,bare);
  // The lands are smooth: they mirror the night above, more the flatter we look.
  vec3 night=still(vec2(s.p.x,max(8.,uView3.y+uView3.z*.18)),60.)+vec3(.004,.012,.03);
  c+=night*vec3(.55,.5,.8)*back*back*(.9-.7*wall*near_);
  c+=vec3(.9,.2,.16)*beat*(.05+.35*wall*near_*smoothstep(.3,.0,abs(x)));

  // The trails of light, each in its groove; those next door shine over.
  float ink=s.ink,quiet=mix(.12,1.,smoothstep(4.*K,46.*K,ink));
  vec3 lights=vec3(0);
  for(int i=ZERO;i<5;i++){
    float m=n+float(i)-2.,h=hash(vec2(m,21.)); if(h>.5) continue;
    float h2=hash(vec2(m,31.)),h3=hash(vec2(m,41.)),h4=hash(vec2(m,51.));
    float gap=fract(h2*7.+uRun*(.55+.9*h3)/TURN-phi/TURN),len=mix(.05,.3,h4*h4)*(1.+.5*uFire);
    float tail=gap<len?pow(1.-gap/len,1.5):0.,head=exp(-gap*R*40.)*step(gap,.2);
    tail*=smoothstep(0.,.0012,gap);
    float y=R/CUT-m-.5-sound(m,phi-uTurn,R)*(.3+.34*beat);
    float thin=max(.13,wide*.75);
    lights+=colorOf(h3)*(tail+.9*head)*(exp(-y*y/(thin*thin))*1.7*min(1.,.13/thin+.35)+exp(-abs(y)*1.5)*.16);
  }
  lights*=(.95+1.1*uFire)*step(uAt.w+.1,R)*step(R,uAt.z-.09);
  // Round the title the record is darker, so the title is the brightest thing.
  c*=mix(.4,1.,smoothstep(0.,70.*K,ink));
  c+=lights*quiet;

  // The label: rough paper, a ring, rows of small print nobody can read.
  float paper=smoothstep(uAt.w+pxR,uAt.w-pxR,R),l=R/uAt.w; vec4 fibre=relief(s.p,90.);
  float b=phi-uTurn,row=floor(l*34.),print_=smoothstep(.3,.42,noise(vec2(b*l*95.,row*9.)))*smoothstep(.34,.22,abs(fract(l*34.)-.5))*step(.42,hash(vec2(row,5.)))*step(.45,l)*step(l,.8)*smoothstep(1.25,1.2,abs(fract(b/TURN+.5)*TURN-3.1416));
  vec3 card=vec3(.62,.46,.25)*(.9+.35*fibre.x);
  card=mix(card,vec3(.025,.05,.09),max(print_*.8,smoothstep(.02,.0,min(abs(l-.93)-.008,abs(l-.885)-.022))));
  card*=.16+.55*smoothstep(-.6,.6,q.y)+1.2*sum;
  c=mix(c,card,paper);
  c*=1.-.6*smoothstep(.05,.0,R-uAt.w)*(1.-paper);

  // The turned up edge, and the light that runs along it.
  float edge=(R-uAt.z)/max(pxR,1e-5);
  c+=(vec3(1.,.22,.16)*.35+night*2.+sum)*smoothstep(.045,.0,abs(R-uAt.z+.018));

  // The title was printed on the record: turned back into its place it is the logo itself.
  float cs=cos(uTurn+lag),sn=sin(uTurn+lag); vec2 q0=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs)+uAt.xy;
  vec2 p0=vec2(uView3.x+uView3.z*q0.x/max(q0.y,.05),uView3.y+uView3.z/max(q0.y,.05));
  bool rests=uTurn==0.&&uShear==0.; if(rests) p0=s.p;
  vec4 print=logoAt(p0); float word=q0.y>.35?print.a:0.;
  vec4 mark=uFieldAt.y>.5?fieldAt(p0):vec4(0);
  float worn=smoothstep(.72,.95,noise(vec2(a*R*8.,n*2.7)))*wall*near_;
  vec3 paint=vec3(.9,.76,.5)*(.88+.14*smoothstep(-.8,.8,-tilt*near_))*(1.-.1*wall*near_*smoothstep(.2,.0,abs(x)))+sum*.1;
  paint=mix(paint,paint*.45,worn*.5);

  // Where a finger went over it the grooves are scraped bright, square through the sound.
  float cut=smoothstep(.5,6.,-mark.x),fresh=mark.y;
  float grain=noise(vec2(dot(p0,vec2(-mark.w,mark.z)/max(length(mark.zw),.05))*1.3,dot(p0,mark.zw)*.02));
  vec3 scrape=mix(vec3(1.,.16,.07),vec3(1.,.78,.5),fresh)*(.3+1.1*smoothstep(.35,.8,grain))*(.55+.8*wall);
  c=mix(c,scrape,cut*.85);
  c=mix(c,paint*mix(1.,.55+.6*grain,cut),word);

  // Rubber: two black tracks where the title came to a halt.
  float track=smoothstep(.062,.045,abs(abs(R-uSkid.x)-.19))*(.72+.28*step(.35,fract(phi*R*13.+R*9.)))*smoothstep(uSkid.y,uSkid.y+.12,phi)*smoothstep(uSkid.z,uSkid.z-.04,phi);
  c*=1.-.93*track*uSkid.w*(.6+.6*noise(vec2(phi*R*6.,R*70.)))*(1.-word);

  // Texts lie in one large shade; the record sinks into the night before it gets to him.
  float calm=smoothstep(uCalm.x,uCalm.y,s.p.y)*smoothstep(uCalm.w,uCalm.z,s.p.x);
  c*=mix(1.,.16,calm)*mix(.35,1.,smoothstep(0.,60.,s.text+20.));
  float gone=uEnd.x-uEnd.y*smoothstep(uSize.y*.55,uSize.y,s.p.y)-s.p.x;
  float fade=smoothstep(0.,uEnd.z,gone)*smoothstep(uSize.y,uSize.y-60.*K,s.p.y);
  float body=clamp(.5-edge,0.,1.);
  // The title may drive off into the dark, but in its own place it is always whole.
  float lies=word*body*max(smoothstep(-10.,30.,gone+uEnd.w),smoothstep(24.,4.,s.p.x-uInk.x-uInk.z));
  float A=max(body*fade,lies);
  return vec4(c*mix(fade,1.,max(word,fade)),A);
}`;
