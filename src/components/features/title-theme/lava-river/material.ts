import { MOST_LUMPS } from "./lumps";

/**
 * The river: a plane that runs away from us to a horizon hidden in the still's red smoke. On it lie crust plates that drift
 * towards us and to the left, with lava in the gaps between them; in the current the gaps are wide, under the texts nearly shut.
 */
export const MATERIAL = `
/** The colour of lava, 0 dead .. 1 white-hot. */
vec3 lava(float t){t=clamp(t,0.,1.34);return vec3(1.4*pow(t,1.25),.54*pow(t,2.9),.13*pow(t,5.6));}
vec2 two(vec2 p){float a=hash(p);return vec2(a,hash(p+a*17.3+3.1))*.84+.08;}

/** Plates: x how far to the nearest gap (cells), yz which way it lies, w the plate's own number. */
vec4 plates(vec2 q){
  vec2 n=floor(q),f=q-n,mine=vec2(0.),cell=vec2(0.),way=vec2(0.,1.); float best=9.,edge=9.;
  for(int i=ZERO;i<9;i++){
    vec2 g=vec2(float(i%3)-1.,float(i/3)-1.),r=g+two(n+g)-f; float d=dot(r,r);
    if(d<best){best=d;mine=r;cell=g;}
  }
  for(int i=ZERO;i<25;i++){
    vec2 g=cell+vec2(float(i%5)-2.,float(i/5)-2.),r=g+two(n+g)-f,o=r-mine;
    if(dot(o,o)>1e-4){float d=dot(.5*(mine+r),normalize(o)); if(d<edge){edge=d;way=normalize(o);}}
  }
  return vec4(edge,way,hash(n+cell+5.3));
}

/** The still's red smoke; left of the still it goes on, mirrored and without its things. */
vec3 sky(vec2 p){
  float left=uStillAt.x,out_=max(0.,left-p.x);
  vec3 c=still(vec2(left+(p.x<left?out_*.62:p.x-left),p.y),2.+min(90.,out_*.9));
  return c*exp(-out_/(330.*uK));
}

vec4 material(Surface s){
  float k=uK; vec2 p=s.p;
  float off=p.y-uHor.x,safe=max(off,5.*k),t=clamp(off/uHor.y,0.,1.4);
  vec2 q=vec2((p.x-uHor.z)/safe*uGrid.x,uGrid.y/safe)+vec2(.5,1.)*uFlow;
  float foot=max(uGrid.y/(safe*safe),uGrid.x/safe)/uView.z;      // cells a device pixel
  vec4 rope=relief(q*vec2(120.,96.),300.),coarse=relief(q*vec2(120.,96.)+77.,980.);
  vec2 bent=q+(vec2(noise(q*1.6),noise(q*1.6+9.))-.5)*.62+(vec2(noise(q*4.9+4.),noise(q*4.9+21.))-.5)*.2;
  vec4 pl=plates(bent);

  // Where it runs: out of the smoke at the right towards us, and along the far shore under the title.
  float mid=mix(uRiver.x,uRiver.y,pow(min(t,1.),.62)),wide=mix(26.,uRiver.z,min(t,1.))*k;
  float cur=exp(-pow((p.x-mid+(noise(vec2(p.y/(26.*k),3.))-.5)*wide*.9)/wide,2.));
  cur=max(cur,.72*exp(-pow((off-uRiver.w)/(13.*k),2.)));
  float calm=smoothstep(2.,120.*k,s.text+22.*coarse.x*k);
  float d=(uHor.w-p.x)/(1.+.0*k),surge=uSurge.y*exp(-pow((d-uSurge.x)/(105.*k),2.));
  float hand=clamp(-s.press/9.,0.,1.);

  float gap=(.035+.15*cur+.085*surge+.13*uBlaze)*mix(.2,1.,calm);
  float e=pl.x+rope.x*.035;
  float soft=foot*1.9+.012;
  float crust=smoothstep(gap-soft,gap+soft,e);
  // The hand has broken it; it closes again from the middle of each plate.
  crust*=1.-smoothstep(.06,.34,hand*1.45-pl.x*.7-rope.x*.3-coarse.x*.12);
  float fil=noise(vec2(dot(bent,vec2(.89,-.45))*8.,dot(bent,vec2(.45,.89))*1.7));
  float skins=noise(bent*vec2(5.,3.4)+vec2(noise(bent*3.1),noise(bent*3.1+7.))*1.6);
  float veins=smoothstep(.0,.16,abs(skins-.5))*.75+.25*fil;
  float heat=(.4+.24*cur+.3*surge+.3*uBlaze+.2*clamp(1.-e/max(gap,.01),0.,1.))*(.6+.34*fil+.3*(1.-veins)+.1*cur);
  vec2 way=normalize(s.stroke+vec2(1e-4,0.));
  float swirl=noise(vec2(dot(p,way)/(44.*k),dot(p,vec2(-way.y,way.x))/(5.*k))+rope.x);
  heat=max(heat,(.3*smoothstep(0.,.12,hand)+.5*hand+.24*s.fresh*hand)*(.58+.42*swirl+.34*(1.-veins)));
  heat*=mix(.56,1.,calm);
  heat=heat*mix(1.,.93,step(heat,.9));

  // Black crust, ropy; the gaps light its edges, the red sky its back.
  vec3 n=normalOf(rope.yz*(26.*k)+coarse.yz*30.*k);
  float rim=exp(-max(e-gap,0.)/.055),facing=.5+.5*dot(n.xy,pl.yz);
  vec3 rock=vec3(.0085,.0068,.0066)*(.5+.9*rope.w)*(.7+.6*pl.w);
  rock+=vec3(.16,.02,.012)*pow(max(0.,dot(n,normalize(vec3(.35,-.75,.55)))),3.)*.32*mix(.45,1.,calm);
  rock+=lava(.5+.16*uBlaze+.2*surge)*rim*facing*facing*.55*mix(.5,1.,calm);
  float bank=smoothstep(gap+.075,gap,e)*smoothstep(-.1,.7,pl.z);
  rock=mix(rock,lava(.4+.3*cur+.2*uBlaze)*.5,bank*mix(.25,1.,calm)*smoothstep(.0,.25,t));
  rock+=lava(.24+.5*uBlaze*pl.w+.4*hand)*(.06+.5*uBlaze+.9*hand)*(1.-rope.w*.5)*mix(.3,1.,calm);
  vec3 c=mix(lava(min(heat,1.1))*1.12,rock,crust);

  // The jet and the lumps: one thick mass.
  float mass=0.,hot=0.,near=0.; vec2 up=vec2(0.);
  if(uMany>.5&&p.x>uBox.x&&p.y>uBox.y&&p.x<uBox.z&&p.y<uBox.w){
    float torn=noise(p/(5.2*k)+uFlow*5.);
    for(int i=ZERO;i<${MOST_LUMPS};i++){
      vec4 b=uLumps[i]; vec2 v=uFling[i];
      if(b.z>.1){vec2 o=(p-b.xy)/b.z;float al=dot(o,v)/max(length(v),.01);o-=v*al*(al<0.?1.12:.7);float dd=dot(o,o),w=exp(-dd*(1.05+1.1*torn));mass+=w;hot+=w*b.w;up+=o*w;near+=exp(-dd*.3)*b.w;}
    }
  }
  float jt=(uJet.y-p.y)/max(uJet.z,1.),body=0.,stands=1.; vec3 stem=vec3(0.);
  if(uJet.z>2.&&jt>-.14&&jt<1.25){
    // A fan of torn clots that shoot up, slow down and spread.
    float h=max(jt,0.),x=(p.x-uJet.x)/(uJet.w*(.42+1.75*pow(h,1.25)+.9*smoothstep(.1,-.14,jt)));
    float rise=uFlow*15.,slow=sqrt(max(0.,1.04-h*.8))*7.;
    float n1=noise(vec2(x*2.3+3.,slow+rise)),n2=noise(vec2(x*6.1+9.,slow*2.3+rise*1.7)),n3=noise(vec2(x*13.,slow*5.+rise*2.6));
    float thick=1.3-1.05*pow(h,1.3)-.7*x*x,clot=n1*.6+n2*.42+n3*.1;
    body=smoothstep(-.12,.3,thick-clot*1.18)*smoothstep(-.14,-.02,jt);
    float core=exp(-x*x*3.4)*(1.-.6*h);
    float th0=clamp(.5+.78*core+.7*(.5-n2)+.5*(.5-n3)-.2*h,.5,1.3)*mix(.7,1.,smoothstep(0.,.5,thick-clot*1.18));
    stem=lava(th0)*1.05;
    stands=smoothstep(-.03,.13,jt+.09*(1.-min(1.,x*x)));
    mass+=body; hot+=body*th0; up+=vec2(x,-.3)*body*.4; near+=max(0.,thick)*.55;
  }
  float glowAir=0.;
  if(uJet.z>2.)glowAir=exp(-length((p-vec2(uJet.x,uJet.y-uJet.z*.4))*vec2(1.,.62))/(95.*k))*min(1.,uJet.z/(90.*k));
  float solid=smoothstep(.3,.42,mass)*mix(1.,stands,body/max(mass,1e-3));
  float th=hot/max(mass,1e-3);
  vec3 nb=normalize(vec3(up/max(mass,1e-3),.55));
  float skin=noise(p/(7.*k)+uFlow*3.)*.5+noise(p/(3.*k))*.25;
  vec3 blob=lava(th*(.26+.92*nb.z)-(.12+.9*max(0.,1.-th))*smoothstep(.3,.62,skin)*.8)+vec3(.5,.3,.14)*pow(max(0.,dot(nb,normalize(vec3(.3,-.6,.75)))),24.)*.12;

  blob=mix(blob,stem,smoothstep(.2,.7,body/max(mass,1e-3)));

  // The plane fades into smoke with distance, and at the right into the still.
  vec3 far_=sky(p);
  vec3 smoke=far_*.8+lava(.37+.12*uBlaze)*.42*exp(-abs(off-uRiver.w*.5)/(40.*k));
  float haze=exp(-max(0.,off-10.*k)/(24.*k));
  c=mix(c,smoke,haze*.86);
  c*=mix(.55,1.,calm);
  float edge=uHor.w-p.x+(noise(vec2(p.y/(38.*k),8.))-.5)*70.*k+(noise(vec2(p.y/(13.*k),p.x/(40.*k)))-.5)*26.*k;
  float shut=smoothstep(-6.*k,uFade.x,edge),land=smoothstep(0.,mix(120.,26.,sqrt(shut))*k,off)*shut;

  // Above it: the smoke that goes on to the left, lit from below.
  float gone=1.-smoothstep(uStillAt.x+30.,uStillAt.x+210.*k,p.x);
  vec3 air=far_*.82; float a=gone*uFade.y;
  float under=exp(-max(0.,-off)/((46.+60.*uBlaze)*k))*(1.-smoothstep(0.,.9,uHor.w<p.x?1.:0.))*smoothstep(-6.*k,uFade.x,edge);
  float lift=under*smoothstep(-4.*k,190.*k,uHor.w-p.x)*(.4+.26*uBlaze+.12*surge),both=1.-(1.-a)*(1.-lift);
  air=(air*a*(1.-lift)+lava(.36+.13*uBlaze)*lift)/max(both,1e-3); a=both;
  c=mix(air,c,land); a=mix(a,1.,land);
  float ends=smoothstep(-4.*k,150.*k,uHor.w-p.x);
  glowAir*=ends;
  c+=lava(.55)*glowAir*.5; a=max(a,glowAir*.62);
  float halo=min(1.,near*.24)*ends;
  c+=lava(.5)*halo*.55; a=max(a,halo*.6);

  // The title: its own gold, lit by the river; the heat makes its lower rows swim.
  float low=clamp((p.y-uInk.y)/uInk.w,0.,1.);
  float swim=.55*uHeat*k*low*low;
  vec4 logo=logoAt(p+vec2(sin(p.y/(4.6*k)-uFlow*38.)*1.5+sin(p.y/(11.*k)-uFlow*23.)*1.2,0.)*swim);
  float dark=.62*exp(-max(s.ink,0.)/(15.*k));
  c*=1.-dark; a=a+dark*(1.-a);
  vec3 gold=logo.rgb*(.96+.3*uBlaze)+logo.a*lava(.46+.2*uBlaze+.16*uFade.z*uBlaze)*pow(low,3.-1.7*uFade.z*uBlaze)*(.3+(.75+.7*uFade.z)*uBlaze+.3*surge);
  // Where the hand went over the letters they are hot and cool down again.
  gold=mix(gold,logo.a*lava(.36+.6*hand+.3*s.fresh*hand)*(.75+.35*logo.g/max(logo.a,.01)),.86*smoothstep(.08,.6,hand));
  c=c*(1.-logo.a)+gold; a=a+logo.a*(1.-a);

  // What flies passes behind the letters.
  solid*=1.-logo.a;
  c=mix(c,blob*1.08,solid); a=max(a,solid);
  a*=smoothstep(uSize.y,uSize.y-58.,p.y)*max(smoothstep(4.,mix(40.,130.,uFade.z)*k,s.people),max(logo.a,step(s.ink,0.)));
  return vec4(c,a);
}`;
