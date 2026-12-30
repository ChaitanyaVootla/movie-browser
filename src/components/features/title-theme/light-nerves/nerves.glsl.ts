/**
 * Nerve cells of light in the dark beside her head. Every thread is a chain of pieces from nerves.ts, bent by noise; the
 * fine twigs with their small end knobs grow out of the pieces here. Signals are gold like her eye, the threads are cool.
 */
export const MOST_THREADS = 92;
export const CELLS = 6;

export const NERVES_MATERIAL = `
const vec3 COOL=vec3(.46,.68,1.),HOT=vec3(1.,.56,.15);
/** Px to the nearest of the winding lines where a smooth noise is just in the middle; size is that of its bends. */
float farLine(vec2 p,float size){
  vec2 q=p/size; float e=.06,n=noise(q),x=noise(q+vec2(e,0.))-n,y=noise(q+vec2(0.,e))-n;
  return abs(n-.5)/max(length(vec2(x,y))/e,.12)*size;
}
float thread(float d,float wide){return wide*wide/(d*d+wide*wide);}
vec4 material(Surface s){
  vec2 p=s.p; float k=uPlace.z,px=1./uView.z;
  vec4 a1=relief(p*.55+vec2(40.,210.),900.*k),a3=relief(p+vec2(300.,13.),270.*k); vec2 bent=p+vec2(noise(p/(90.*k)),noise(p/(90.*k)+31.))*46.*k;
  float f1=farLine(bent*vec2(.55,1.)+vec2(11.,90.*k),96.*k),f2=farLine(bent*vec2(.8,1.)+vec2(700.,400.),62.*k),f3=farLine(bent.yx*vec2(1.,.6)+vec2(90.,1300.),44.*k),f4=farLine(bent*vec2(.7,1.)+vec2(2100.,30.),27.*k);
  float away=length(p-uFull.xy),full=smoothstep(0.,150.*k,uFull.z-away+a3.x*50.*k)*uFull.w;
  float deep=max(0.,-s.press),hand=smoothstep(.2,7.,deep);
  float near_=exp(-dot(p-uHand.xy,p-uHand.xy)/(9000.*k*k))*smoothstep(0.,60.,uHand.x+uHand.y);
  // Signals: one that runs along the threads from her head, one that spreads from a touch.
  float ring=exp(-pow((length(p-uSignal.xy)-uSignal.z)/(46.*k),2.))*uSignal.w;

  vec3 threads=vec3(0),glow=vec3(0); float gold=0.,meet=0.;
  for(int i=ZERO;i<${MOST_THREADS};i++){
    if(float(i)>=uMany) break;
    vec4 a=uThread[i],m=uThreadB[i]; vec2 ab=a.zw-a.xy; float L=length(ab); if(L<1.||m.x<=.01) continue;
    vec2 t=ab/L,r=p-a.xy; float u=dot(r,t),d=r.y*t.x-r.x*t.y;
    if(u<-58.*k||u>L+58.*k||abs(d)>62.*k) continue;
    float joint=smoothstep(0.,.34*L,u)*smoothstep(L,.66*L,u),seed=m.w;
    d+=((noise(vec2(u/(44.*k),seed))-.5)*17.*k+(noise(vec2(u/(12.*k),seed+4.))-.5)*2.6*k)*joint;
    float w=mix(m.x,m.y,smoothstep(0.,1.,u/L)),dist=length(vec2(u-clamp(u,0.,L),d)),way=m.z+u,thin=smoothstep(2.4*k,1.1*k,w),live=min(1.,w/(.55*k));
    float pulse=exp(-pow((way-uThought.x)/(way<uThought.x?120.*k:16.*k),2.))*uThought.y+ring,fire=min(1.6,pulse+full*.8+near_*.35+hand*.3);
    float bead=smoothstep(.60,.82,noise(vec2(u/(8.*k),seed+8.))),much=(.30+.70*noise(vec2(u/(70.*k),seed+2.)))*live*(float(i)<uOld?smoothstep(0.,150.*k,way):1.),x=clamp(dist/w,0.,1.);
    float body=clamp((w-dist)/px+.5,0.,1.)*mix(.16+.95*x*x*x,1.,thin),wire=exp(-dist*dist/(px*px*1.6))*.5;
    float core=max(body,wire)*much*(.72+.7*bead+1.5*fire);
    // Twigs.
    for(int c=ZERO;c<3;c++){
      float sp=19.*k,id=floor(u/sp)-float(c)+.0,h=hash(vec2(id,seed+1.)),h2=hash(vec2(id+7.,seed+2.)),u0=(id+.15+.7*h)*sp; if(u0<0.||u0>L||h2<.22) continue;
      float len=(6.+36.*h*h2)*k*(1.+.7*full)*live,an=.45+.75*hash(vec2(id,seed+5.)); vec2 dir=vec2(cos(an),sin(an)),q=vec2(u-u0,d*(h2>.61?1.:-1.));
      float tt=dot(q,dir),dd=q.y*dir.x-q.x*dir.y+(h-.5)*.8*tt*tt/len+(noise(vec2(tt/(7.*k),id+seed))-.5)*2.2*k*min(1.,tt/(6.*k));
      if(tt<0.||tt>len+3.*k) continue;
      float line=exp(-dd*dd/(px*px*.8+.10*k*k))*step(tt,len)*(1.-.5*tt/len),knob=smoothstep(1.7*k,.7*k,length(vec2(tt-len,dd)));
      core=max(core,(line*.42+knob*.8)*live*much*(.7+1.6*fire));
    }
    float young=exp(-way/(330.*k))*(1.-step(uOld,float(i)));
    vec3 hue=mix(mix(COOL,vec3(.86,.92,1.),.30+.4*thin),HOT,clamp(pulse*1.3+bead*.40+full*.35+young*1.15,0.,1.)); hue=mix(hue,vec3(1.,.93,.82),clamp(fire-.75,0.,.8));
    threads=max(threads,hue*core);
    float halo=exp(-dist/(3.5*k+w*1.6))*much; vec3 g=mix(vec3(.022,.058,.235),vec3(.42,.165,.03),clamp(pulse+full*.45+young*.9,0.,1.))*halo*(.75+2.1*fire); glow+=g*g; gold=max(gold,halo*(.55+fire)); meet=max(meet,exp(-dist/(26.*k))*live*(.8+fire));
  }
  glow=sqrt(glow);
  // The cells: a clear skin, and in it a kernel of gold.
  vec3 cells=vec3(0); float cut=1.;
  for(int i=ZERO;i<${CELLS};i++){
    vec4 z=uCell[i]; if(z.z<=.5) continue; vec2 q=p-z.xy; float r=length(q),R=z.z*(1.+.34*(noise(q/r*1.6+z.xy)-.5)),x=r/R; if(r>R*14.) continue; float reach=smoothstep(14.,5.,x);
    float in_=clamp((R-r)/px+.5,0.,1.),fire=min(1.5,z.w+ring+full+near_*.4),grain=noise(q/(z.z*.13)+z.xy);
    vec2 c=q-vec2(.10,-.06)*R; float n=length(c)/(R*.46),kern=smoothstep(1.05,.93,n),spokes=.62+.55*noise(vec2(atan(c.y,c.x)*3.4,n*1.4+z.x));
    vec3 skin=vec3(.010,.022,.085)*(.6+.8*grain)+COOL*pow(x,5.)*.62+vec3(.30,.44,.72)*smoothstep(.95,.2,length(q/R-vec2(-.34,-.40))/.5)*.16;
    skin=mix(skin,vec3(1.,.43,.045)*(.72+.95*fire)*spokes*(.35+.65*smoothstep(.18,.75,n))+vec3(1.,.74,.30)*smoothstep(.30,.12,n)*(.35+fire),kern);
    cells=mix(cells,skin*(1.+.9*fire),in_); cut=min(cut,1.-in_*smoothstep(1.02,.84,x));
    glow+=reach*(HOT*(.030+.10*fire)*exp(-max(r-R*.5,0.)/(R*1.15))*(1.-in_)+vec3(.010,.024,.095)*exp(-r/(R*3.2)));
  }

  // The dark: her own, and far threads out of focus in it.
  vec3 c=vec3(.0007,.0007,.0048); float room=.5+.5*a1.x;
  float far=thread(f1,8.*k)*smoothstep(.42,.75,noise(p/(210.*k)+3.))+.6*thread(f2,5.*k)*smoothstep(.45,.8,noise(p/(160.*k)+9.));
  vec3 light=vec3(.0016,.0034,.0145)*room+vec3(.0040,.0090,.036)*far;
  float sharp=thread(f1,1.1*k)+thread(f2,.9*k)+.8*thread(f3,.8*k)+.6*thread(f4,.7*k),front=exp(-pow((uFull.z-away)/(70.*k),2.))*uFull.w;
  float beads=smoothstep(.55,.85,noise(p/(9.*k)));
  light+=full*(mix(vec3(.16,.27,.60),vec3(1.,.60,.22),clamp(front+beads*.45,0.,1.))*sharp*(.42+.5*beads)+vec3(.012,.020,.070)*(thread(f1,20.*k)+thread(f3,12.*k)))+front*vec3(.075,.036,.012);
  light+=(threads*cut+glow)*1.;
  light+=hand*vec3(.008,.017,.060)*(.6+.8*s.fresh);
  // Light runs home.
  float home=mix(uHome.y,1.,smoothstep(uHome.x-170.*k,uHome.x,p.x+a3.x*60.*k)); light=light*home+cells*mix(.35,1.,home);
  // Behind her, and never on her.
  vec3 pic=still(p,1.); float inPic=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w*.62,p.y):smoothstep(uStillAt.x,uStillAt.x+60.*k,p.x)*smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-70.*k,p.y);
  c=mix(c,pic,inPic); c+=light*mix(1.,smoothstep(-4.*k,uPlace.w,s.people),uPhone>.5?inPic:1.);
  c*=mix(.20,1.,smoothstep(-8.*k,70.*k,s.text));
  // The letters take the light in where a thread meets them.
  vec4 logo=logoAt(p); float touch=clamp(uGlow+hand*1.1+gold*.85+ring*.8+full*.9,0.,1.),out_=max(s.ink,0.);
  c+=(mix(vec3(.05,.11,.36),vec3(.62,.30,.08),clamp(uGlow*.9+ring+full*.5,0.,1.))*exp(-out_/(11.*k))*(.26+1.15*touch)+vec3(.030,.045,.12)*exp(-out_/(46.*k))*(.25+uGlow+full))*smoothstep(uInk.z*.074,0.,out_)*smoothstep(-8.*k,40.*k,s.text+30.*k);
  vec3 face=mix(vec3(.46,.55,.77),vec3(1.,.975,.93),max(touch,min(1.,meet*1.15))); face*=1.-.30*clamp(threads.b*1.2,0.,1.)*(1.-touch*.7); face+=HOT*ring*.12;
  // Fine nerves in the letters' glass.
  float vein=max(thread(f3,.8*k),.7*thread(f4,.6*k)); face*=mix(vec3(1.),mix(vec3(.62,.74,1.),vec3(1.,.80,.50),clamp(uGlow+ring+full,0.,1.)),vein*.62);
  c=mix(c,face,logo.a);
  if(uPhone<.5) c*=smoothstep(uSize.y,uSize.y-50.*k,p.y); else c*=smoothstep(uSize.y,uSize.y-90.*k,p.y);
  return vec4(c,1.);
}`;
