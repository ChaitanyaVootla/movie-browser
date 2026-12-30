export const MOST_STRANDS = 10;
export const MOST_BUBBLES = 5;

/** Glossy bubble gum: letters, strands and bubbles of one soft mass before the coloured cloth of the picture. */
export const MATERIAL = `
/** The painted cloth behind the singers runs on to the left. */
vec3 cloth(vec2 p){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw; float out_=max(0.,.03-u.x),blur=mix(2.,16.,smoothstep(0.,.12,out_)),dim=mix(1.,.62,smoothstep(0.,.5,out_));
  u.x=max(u.x,.03); u.y=clamp(mix(u.y,.05+.13*clamp(u.y,0.,1.),smoothstep(-.02,.3,out_)),.03,.93);
  // On the phone the singers stand above: only the empty part of the cloth hangs below them.
  if(uPhone>.5){ u=vec2(.03+.17*p.x/uSize.x,.12+.62*clamp((p.y-uEdge.y)/(uSize.y-uEdge.y),0.,1.)); blur=9.; dim=.8; }
  return still(uStillAt.xy+u*uStillAt.zw,blur)*dim;
}
/** Where on a strand: offset from it, how far along (0..1). */
vec3 along(vec2 p,vec4 l,float sag){
  vec2 a=l.xy,b=l.zw,m=(a+b)*.5+vec2(0.,sag*2.),was=a; vec3 best=vec3(1e4,0.,0.);
  for(int i=ZERO+1;i<=9;i++){
    float t=float(i)/9.; vec2 q=mix(mix(a,m,t),mix(m,b,t),t),e=q-was; float h=clamp(dot(p-was,e)/max(dot(e,e),1e-4),0.,1.);
    vec2 o=p-was-e*h; if(dot(o,o)<dot(best.xy,best.xy)) best=vec3(o,t-(1.-h)/9.); was=q;
  }
  return best;
}
/** Css px to the nearest strand in the hand: those lie over the letters. */
float gOver=1e3;
/** The gum: distance to its edge, which way it falls (0 on a ridge), half its width. */
vec4 gum(Surface s){
  vec2 p=s.p; float k=uK,first=smoothstep(uInk.y+uInk.w*.5,uInk.y+uInk.w*.42,p.y),grow=(mix(.75,3.1,first)+4.*uChew.y*exp(-pow((p.x-uChew.x)/(74.*k),2.)))*k+max(0.,uPhone*.35);
  float d=s.ink,e=4.2*k; vec2 g=vec2(0.);
  if(d<34.*k){
    float sum=d*2.; for(int i=ZERO;i<8;i++){ float w=float(i)*.7854; vec2 v=vec2(cos(w),sin(w)); float x=inkAt(p+v*e); sum+=x; g+=v*x; }
    g/=4.*e; d=sum/10.;
  }
  d-=grow+s.press*.55*smoothstep(8.*k,-4.*k,d);
  float R=mix(11.5,9.,first)*k;
  for(int i=ZERO;i<${MOST_STRANDS};i++){
    vec4 l=uLine[i],o=uLineOf[i]; if(o.y<=0.) continue;
    vec2 lo=min(l.xy,l.zw)-60.*k-4.,hi=max(l.xy,l.zw)+60.*k+4.+vec2(0.,o.x); if(p.x<lo.x||p.y<lo.y||p.x>hi.x||p.y>hi.y) continue;
    vec3 q=along(p,l,o.x); float len=distance(l.xy,l.zw),far=length(q.xy);
    float r=o.y*(1.+.16*sin(q.z*len*.05+float(i)))+(o.z-o.y)*exp(-q.z*len/(17.*k))+(o.w-o.y)*exp(-(1.-q.z)*len/(9.*k));
    float x=far-r,K=6.*k,h=clamp(.5+.5*(d-x)/K,0.,1.);
    if(i>=int(uLive)){ gOver=min(gOver,x); float top_=smoothstep(1.6*k,-.6*k,x); h=max(h,top_); K*=1.-top_; }
    d=mix(d,x,h)-K*h*(1.-h); g=mix(g,q.xy/max(r,1.),h); R=mix(R,r,h);
  }
  return vec4(d,g,R);
}
/** A window's light in something round: x its hard part, y the soft one round it. */
vec2 pane(vec3 n,vec2 at,vec2 size){
  vec2 q=n.xy-at; q=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6); vec2 o=abs(q)-size; float d=length(max(o,0.))+min(max(o.x,o.y),0.);
  return vec2(smoothstep(.06,-.03,d),exp(-max(d,0.)*7.));
}
/** Light on gum: soft inside, wet outside. */
vec3 pink(vec3 n,vec2 p,float deep){
  vec3 key=normalize(vec3(-.42,-.62,.66)),warm=normalize(vec3(.9,.1,.35));
  float w=dot(n,key)*.5+.5,side=max(0.,dot(n,warm));
  vec3 c=mix(vec3(.3,.012,.075),vec3(.93,.115,.29),smoothstep(.18,.86,w)); c=mix(c,vec3(1.,.33,.5),smoothstep(.8,1.,w)*.6);
  c*=mix(1.,.72,deep); c*=mix(vec3(.5,.24,.36),vec3(1.),smoothstep(.02,.42,n.z));
  vec3 glow=still(vec2(uEdge.x-.05*uStillAt.z,uStillAt.y+.3*uStillAt.w),40.),sky=still(vec2(uEdge.x,uStillAt.y+.05*uStillAt.w),40.);
  c+=glow*side*side*1.1; float rim=pow(1.-n.z,3.);
  c=mix(c,c*.5+sky*1.2,rim*.55*step(n.y,0.));
  return c;
}
float torn(vec2 p,out float hole){
  vec2 q=p-uSplat.xy; q.y*=mix(1.04,uPhone>.5?3.:2.05,smoothstep(-60.,60.,q.y/uK)); float w=atan(q.y,q.x),r=length(q*vec2(.82,1.));
  float lobes=.8+.12*sin(w*5.+1.3)+.1*sin(w*8.+4.)+.09*sin(w*13.)+.05*sin(w*21.+2.);
  q=p/uK; q.y-=uDrop/uK*(.5+noise(vec2(q.x/30.,3.)));
  hole=noise(q/46.+7.)*.66+noise(q/21.+3.)*.34-uSplat.w;
  return max((r-uSplat.z*lobes)*.8,-hole*58.*uK);
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK;
  vec4 weave=relief(p,360.),fine=relief(p+77.,60.);
  vec3 wall=cloth(p)*(1.+.13*weave.x+.05*fine.x);
  vec4 b=gum(s); float d=b.x;
  // Under the title the cloth is calm; the gum's shadow and its pink light on it.
  wall*=mix(.6,1.,smoothstep(-10.,120.*k,s.ink));
  float under=inkAt(p-vec2(5.,9.)*k)-4.*k;
  vec3 c=wall*(1.-.62*smoothstep(13.*k,-7.*k,under))*(1.-.45*exp(-max(d,0.)/(4.*k)));
  c+=vec3(.5,.03,.12)*.09*exp(-max(d,0.)/(13.*k));
  for(int i=ZERO;i<${MOST_BUBBLES};i++){
    vec4 o=uRound[i]; if(o.z<1.||o.w>0.) continue; float x=length((p-o.xy-vec2(.2,.34)*o.z)*vec2(1.,1.12))/o.z; c*=1.-.42*smoothstep(1.2,.62,x)*(1.-.8*uLook[i].x);
  }
  float on=inside(d);
  if(on>0.){
    float x=clamp(-d/b.w,0.,1.),flat_=1.-x; vec2 g=b.yz; float m=length(g); g/=max(m,1.); g*=mix(1.,flat_,.75);
    g+=s.slope*.35+fine.yz*.25*uK; float gg=min(dot(g,g),.98); vec3 n=vec3(g*sqrt(gg/max(dot(g,g),1e-4)),sqrt(1.-gg)); n=normalize(n);
    float deep=smoothstep(.0,.9,flat_)*step(0.,n.y)*n.y;
    vec3 v=pink(n,p,deep);
    vec2 up=pane(n,vec2(-.2,-.55),vec2(.34,.1)),low=pane(n,vec2(.42,.5),vec2(.2,.04));
    v+=vec3(1.,.95,.95)*(up.x*.95+up.y*.16)+vec3(1.,.72,.5)*(low.x*.2+low.y*.06);
    v*=1.-.5*exp(-max(gOver,0.)/(3.2*k))*step(0.,gOver);
    c=mix(c,v,on);
  }
  // What is left on the letters after the big one.
  if(uSplat.z>2.){
    float h0,h1,h2,t0=torn(p,h0); 
    float clear_=max(0.,20.-s.text)*1.2; t0=max(t0,clear_-10.);
    if(t0<1.){
      float t1=torn(p+vec2(2.,0.),h1),t2=torn(p+vec2(0.,2.),h2); vec2 g=vec2(t1-t0,t2-t0)/2.; float in_=max(0.,-t0),lip=exp(-in_/(3.6*k));
      vec2 fold=(relief(p+vec2(0.,uDrop),300.).yz*12.+relief(p*vec2(1.,.6),110.).yz*.9)*k;
      vec2 let_=b.yz*smoothstep(7.*k,0.,abs(d))*.75;
      vec3 n=normalOf(g*lip*1.5+fold*.5+let_);
      vec3 v=mix(pink(n,p,0.),vec3(1.,.42,.56),.45); vec2 up=pane(n,vec2(-.25,-.38),vec2(.12,.05)); v+=vec3(1.)*(up.x*.6+up.y*.12);
      float thick=mix(.36,.95,lip); c*=mix(1.,.8,on*(1.-lip)); thick*=mix(1.,.3,on*(1.-lip));
      c=mix(c,v,inside(t0)*thick);
    }
  }
  // The bubbles, the big one first.
  float all=0.;
  for(int i=ZERO;i<${MOST_BUBBLES};i++){
    vec4 o=uRound[i]; vec3 l=uLook[i]; if(o.z<1.||o.w>=1.) continue;
    vec2 q=p-o.xy; float w=atan(q.y,q.x),r=o.z*(1.+.022*l.y*sin(w*3.+uTime*9.+l.z)+.018*l.y*sin(w*2.-uTime*13.)),far=length(q);
    r*=1.+.25*o.w; float x=far/r; if(x>1.02) continue;
    float edge=inside(far-r); vec2 u=q/r; float z=sqrt(max(0.,1.-min(dot(u,u),1.))); vec3 n=vec3(u,z);
    // Popped: the skin tears into shreds.
    if(o.w>0.) edge*=smoothstep(o.w*1.15-.1,o.w*1.15,noise(vec2(w*3.+l.z*5.,x*4.))*.75+.25*x)*(1.-o.w);
    float skin=1.-exp(-mix(1.7,.3,l.x)*(1.+.9*smoothstep(.2,1.,u.y)*(1.-l.x))/max(z,.1)),rim=pow(1.-z,2.4);
    vec3 v=mix(vec3(.62,.035,.13),vec3(1.,.2,.38),smoothstep(-.7,.75,-u.y*.8-u.x*.35+z*.4)); v=mix(v,vec3(1.,.42,.56),(1.-l.x)*z*z*.4);
    v+=still(vec2(uEdge.x-.05*uStillAt.z,uStillAt.y+.3*uStillAt.w),40.)*pow(max(0.,dot(n,normalize(vec3(.85,.35,.3)))),3.)*1.1;
    v*=1.-.45*rim*smoothstep(-.1,.5,u.y);
    // The inner far wall, thicker at the mouth below.
    v*=1.-.2*smoothstep(.55,1.,u.y)*(1.-l.x);
    c=mix(c,v,edge*clamp(skin,0.,.96));
    vec2 up=pane(n,vec2(-.42,-.5),vec2(.15,.085)),low=pane(n,vec2(.5,.56),vec2(.13,.018)),bar=pane(n,vec2(-.14,-.74),vec2(.03,.03));
    c+=edge*(vec3(1.,.97,.97)*(up.x*.95+up.y*.2+bar.x*.5)+vec3(1.,.75,.6)*(low.x*.42+low.y*.1)+vec3(1.,.5,.62)*rim*.16);
    all=max(all,edge);
  }
  // Texts on calm ground.
  c*=1.-(.4+.34*max(all,step(2.,uSplat.z)))*smoothstep(54.,3.,s.text);
  // Down to the page's black, and never over the singers.
  float mass=max(on,all),a=smoothstep(-1.,20.,s.people)*(1.-smoothstep(uEdge.x+.02*uStillAt.z,uEdge.x+.1*uStillAt.z,p.x)*step(.0,p.y));
  if(uPhone>.5) a=smoothstep(uEdge.y-34.,uEdge.y+14.,p.y);
  c*=mix(smoothstep(uSize.y,uSize.y-190.,p.y)*mix(.62,1.,smoothstep(uInk.y+uInk.w+90.,uInk.y+uInk.w-20.,p.y)),1.,mass*.8);
  a=max(a,mass)*smoothstep(uSize.y,uSize.y-46.,p.y);
  return vec4(c,a);
}`;
