/**
 * The picture's orange haze goes on over the whole hero. In it stand colossal slabs, each with one slit of light, like the
 * cut through the title's letters; behind it lies a clear, cold evening, seen only where the dust has been pushed aside.
 * The title stands dark on the crest of a dune, as the man does on the plain.
 */
export const SLABS = 7;

export const HAZE_MATERIAL = `
/** The kit's relief without its sharp grain. */
vec3 soft(vec2 p,float size,float lod){vec3 t=textureLod(uRelief,p/size,lod).rgb;return vec3((t.r*2.-1.)/1.3,t.gb*2.-1.);}
/** The picture's sky carried on to the left: its own colours, a little deeper with every step away from the light. */
vec3 skyAt(vec2 p){
  float d=max(0.,uGeo.x+uGeo.w*.26-p.x),y=min(p.y,uGeo.y-mix(.035,.16,uPhone)*uStillAt.w);
  vec3 c=still(vec2(p.x+d*.86,y),110.*uGeo.z);
  return c*mix(vec3(1.),vec3(.80,.62,.50),smoothstep(0.,uGeo.x+uGeo.w*.26,d));
}
/** Upper edge of the near dune. */
float crestAt(float x){
  float k=uGeo.z,away=max(0.,x-uDune.y)/k;
  return uDune.x+k*(5.*sin(x/(170.*k)+.6)+2.2*sin(x/(61.*k)))*smoothstep(0.,80.,abs(x-uDune.z)/k)+(1.-uPhone)*k*(away*away*.0007+away*.22)+uPhone*k*4.*sin(x/50.);
}
/** One colossal slab. x: distance to its outline (css px, negative inside); y: to its slit; zw: place on it (-1..1 across, 0..1 up). */
vec4 slabAt(int i,vec2 p,float sway){
  vec4 g=uSlabs[i]; vec4 m=uSlabsB[i]; float k=uGeo.z,up=uGeo.y+m.w*k-p.y,x=p.x-g.x-sway*m.x-up*m.y;
  float w=g.y*(1.-.16*clamp(up/g.z,0.,1.)),low=max(abs(x)-w,up-g.z*m.z),high=max(abs(x-w*.30)-w*.70,up-g.z);
  float d=max(min(low,high),-up),slit=g.w>0.?max(abs(up-g.z*.60)-g.w,-(x+w*.55)):length(vec2(x-w*.16,up-g.z*.66))+g.w;
  return vec4(max(d,-slit),slit,x/w,up/g.z);
}
/** How much of the light from \`from\` the letters keep away from p. */
float shadowOf(vec2 p,vec2 from,float far,float grain){
  vec2 to=from-p; float len=length(to); to/=max(len,1.); float reach=min(far,len),sum=0.,all=0.;
  for(int i=ZERO;i<15;i++){float t=(float(i)+grain)/15.,w=1.-t*.75; sum+=w*clamp(.5-inkAt(p+to*reach*t)/(1.5+t*9.),0.,1.); all+=w;}
  return sum/all;
}
/** uTight: 1 where the hero is so narrow that the title or the dune meets the man. He then stands before all of it. */
vec4 material(Surface s){
  vec2 p=s.p; float k=uGeo.z,x0=uGeo.x,yh=uGeo.y,W=uGeo.w;
  vec3 a=soft(p*vec2(.85,1.35)+vec2(uAir*22.,0.),640.*k,2.),b=soft(p*vec2(.9,1.25)+a.yz*24.*k+vec2(uAir*41.,uAir*3.),250.*k,1.5),e=soft(p+b.yz*13.*k+vec2(uAir*66.,uAir*5.),92.*k,.6);
  vec4 fine=relief(p+vec2(uAir*90.,0.),46.*k),sand=relief(vec2(p.x*.55+(p.y)*.35,p.y*1.55),84.*k),sand2=relief(p*vec2(.7,1.6)+40.,300.*k);
  float grain=hash(gl_FragCoord.xy+17.);

  // Where the air is clear: under the hand, round a click, and for a moment everywhere.
  // It tears where it is thin: the push is read through the billows, and three sizes of them decide where it gives way.
  float torn=0.,skirt=0.,rag=b.x*.66+e.x*.46+fine.x*.13;
  if(uFieldAt.y>.5){
    vec2 pull=vec2(b.x*30.+e.x*19.+fine.x*3.,e.x*17.-b.x*24.-fine.x*4.)*k; torn=clamp(-fieldAt(p+pull).x/4.,0.,1.);
    skirt=clamp(-min(fieldAt(p+pull*.6+vec2(0.,20.*k)).x,fieldAt(p+pull*.6-vec2(0.,14.*k)).x)/4.,0.,1.);
  }
  float open_=smoothstep(.22,.80,torn*1.16+rag*.62*smoothstep(0.,.35,torn)*(1.-.45*torn));
  // Thin veils go on drifting through the hole.
  vec3 v1=soft(vec2(p.x*.55+uAir*120.,p.y*1.7+p.x*.16)+b.yz*40.*k,210.*k,.8),v2=soft(vec2(p.x*.7+uAir*170.,p.y*2.3-p.x*.10)+e.yz*22.*k,96.*k,.3);
  float veils=smoothstep(-.10,.75,v1.x*.8+v2.x*.45)*(.55+.45*smoothstep(-.4,.5,e.x)); float bare=open_; open_*=1.-.52*veils;
  // The letters hold on to the dust, so that they stay dark on light whatever the hand does.
  open_*=smoothstep(1.*k,17.*k,s.ink+(b.x*7.+e.x*4.)*k);
  float R=uClear.z-length((p-uClear.xy)*vec2(1.,1.25)),wide=smoothstep(0.,120.*k,R+(b.x*95.+e.x*50.+a.x*70.)*k);
  float back=smoothstep(-70.*k,70.*k,uClear.w-p.x+(b.x*95.+e.x*60.+a.x*60.)*k);
  // On the phone the picture is above; there the haze begins at the feet of the man and on his left.
  float under=uPhone*smoothstep(uPic.x,uPic.y,p.y+b.x*10.+e.x*5.);
  float left=smoothstep(x0+W*.40,x0+W*.20,p.x+(b.x*52.+e.x*28.)*k);
  left=max(max(left,under),uTight*smoothstep(uSize.x*.96,uSize.x*.72,p.x+b.x*50.*k));
  float all_=wide*(1.-back)*left;
  open_=max(open_,all_);
  // What was pushed aside stands round it in soft billows, more of it above than below.
  float puff=smoothstep(-.35,.75,b.x*.7+e.x*.6+.12*fine.x),heap=smoothstep(.02,.40,skirt)*(1.-smoothstep(.10,.75,bare))*(.25+1.35*puff)*smoothstep(-6.*k,30.*k,s.ink)+(wide*(1.-wide)+back*(1.-back)*wide)*3.*left;

  // The dust between us and them: thick at the ground, billowing.
  float up=yh-p.y,thick=(1.+.55*a.x+.38*b.x+.2*e.x)*(1.+1.5*exp(-max(up,0.)/(62.*k)))*(1.-.94*open_);
  vec3 sky=skyAt(p),haze=sky*(1.+.10*a.x+.075*b.x+.05*e.x);
  haze+=sky*vec3(.8,.9,1.6)*heap*(.05+.34*max(0.,b.x+.55*e.x+.25)); haze*=1.-.20*min(1.,heap)*smoothstep(.1,-.6,b.x+.6*e.x);
  // Behind the dust: evening, cold and clear.
  float h=clamp(up/(yh+1.),0.,1.);
  vec3 cold=mix(vec3(.105,.215,.215),vec3(.0045,.030,.050),pow(h,.62)); cold+=vec3(.62,.24,.06)*exp(-max(up,0.)/(30.*k))*.9+vec3(.30,.13,.045)*exp(-max(0.,x0+W*.30-p.x)/(70.*k));
  cold=mix(cold,vec3(.017,.036,.038)*(1.+.6*sand2.x),smoothstep(0.,26.*k,-up));
  vec2 st=floor(p/(3.4*k)); float star=step(.9965,hash(st+3.)); cold+=vec3(.55,.75,.8)*star*exp(-dot(p/(3.4*k)-st-.5,p/(3.4*k)-st-.5)*9.)*smoothstep(.35,.9,h);
  vec3 c=mix(haze,cold,open_);

  // Below the horizon it thins out over the picture's own plain.
  float plain=smoothstep(4.*k,64.*k,-up)*(1.-uPhone); vec2 gp=vec2(p.x+max(0.,x0+W*.30-p.x)*1.7,p.y);
  c=mix(c,mix(still(gp,3.*k),vec3(.017,.036,.038),open_)*smoothstep(uSize.y,uSize.y-140.*k,p.y),plain);

  // The giants, far ones first.
  float sway=(uHand.x/uSize.x-.35)*k; float lights=0.;
  for(int i=ZERO;i<${SLABS};i++){
    vec4 m=uSlabsB[i],q=slabAt(i,p,sway); float z=float(i)/${SLABS}.;
    float seen=exp(-thick*mix(2.3,.80,z)),blur=mix(1.,9.*k,clamp(thick*.7,0.,1.));
    float on=smoothstep(blur*.5,-blur*.5,q.x); if(on<=0.&&q.y>40.*k) continue;
    vec3 body=mix(vec3(.080,.023,.006),mix(vec3(.040,.095,.105),vec3(.0045,.017,.022),z),open_);
    // Between the near and the far ones there is air: evening mist, thickest at their feet.
    float mist=clamp(mix(.72,.02,z)*(1.+.30*a.x+.20*b.x)+mix(.50,.26,z)*exp(-max(up-(18.+22.*b.x)*k,0.)/(74.*k)),0.,.94)*open_;
    // One side catches the light of the plain, floors run across it.
    float side=smoothstep(.30,.36,q.z); body*=.75+.8*side; body+=open_*vec3(.34,.13,.035)*(.25+side)*exp(-max(q.w,0.)*(3.+3.*z))*.45;
    float lines=.5+.5*sin(q.w*uSlabs[i].z/k*.9); body*=1.-.22*open_*lines;
    vec2 cell=vec2(q.z*uSlabs[i].y,q.w*uSlabs[i].z)/(k*vec2(4.6,7.4)),id=floor(cell); float lamp=step(mix(.95,.90,z)-.07*uGust.z-.05*step(.6,hash(vec2(id.y,float(i)))),hash(id+float(i)*31.));
    vec2 f=abs(fract(cell)-.5); lamp*=step(f.x,.27)*step(f.y,.20)*step(q.w,.97)*step(abs(q.z),.93);
    vec3 glow=mix(vec3(1.4,.62,.18),vec3(.42,.95,.92),step(.8,hash(id+float(i)*7.+.5)))*(.15+.85*hash(id+9.)*hash(id+4.));
    body+=glow*lamp*(open_*.95+uGust.z*.25);
    body=mix(body,cold*mix(1.12,.95,z)+vec3(.010,.020,.022),mist); c=mix(c,mix(haze,body,seen),on);
    // Its slit: light from the other side.
    float slit=smoothstep(blur*.35,-blur*.35,q.y)*smoothstep(1.06,.9,abs(q.z));
    c=mix(c,mix(haze*1.05,mix(vec3(1.5,.62,.15),vec3(1.9,1.25,.55),uGust.z*.6)*(.42+.75*exp(-max(up-uSlabs[i].z*.5,0.)/(26.*k)))*(.9+.25*b.x),.10+.90*max(open_,bare*.9)),slit*mix(seen,1.,bare*.55));
    c+=(vec3(1.2,.50,.13)*open_*.16+haze*.10*(1.-open_))*(exp(-max(q.y,0.)/(9.*k))+.45*exp(-max(q.y,0.)/(34.*k))*uGust.z)*z*(1.-slit)*on;
  }

  // The light stands to the right: the letters cut shafts of shade into the dust.
  vec2 sun=vec2(x0+W*.42,uStillAt.y+uStillAt.w*.20);
  float veil=1.-open_*.86,shade=shadowOf(p,sun,230.*k,grain);
  c*=1.-.55*smoothstep(.05,.8,shade)*veil;
  // A lamp turns behind the round hole: it gets darker, and its beam goes through the dust.
  c*=1.-.60*uBeam.w*veil*smoothstep(x0+W*.36,x0-W*.02,p.x+b.x*40.*k);
  if(uBeam.w>.003){
    vec2 to=p-uBeam.xy; float r=length(to),ang=atan(to.y,to.x)-uBeam.z; ang=mod(ang+3.14159,6.28318)-3.14159;
    float cone=exp(-pow(ang*(4.1+64.*k/(r+16.*k)),2.)),body=cone*(.55+.75*max(0.,b.x+.6*e.x+.4))/(1.+r/(760.*k)),dark=shadowOf(p,uBeam.xy,150.*k,grain);
    c+=vec3(1.7,1.0,.40)*body*uBeam.w*veil*(1.-.85*smoothstep(.05,.7,dark))*smoothstep(0.,30.*k,r);
    c+=vec3(2.4,1.5,.65)*uBeam.w*(exp(-pow(r/(29.*k),4.))*.9+exp(-r/(30.*k))*.35);
  }

  // The dune we stand behind: dark, only its edge takes the light.
  float crest=crestAt(p.x),line=p.y-crest+clamp(s.press,-2.,1.)*.8; float dune=clamp(line*uView.z+.5,0.,1.);
  // Where it would run into the man its end lies in dust.
  dune*=smoothstep(0.,46.*k,uDune.w-p.x+(b.x*16.+e.x*9.)*k);
  vec2 g=sand.yz*2.1+sand2.yz*7.+s.slope*1.2; float to_=clamp((g.x*.55-g.y*.9)*.55+.32,0.,1.3);
  vec3 light=mix(sky,cold*1.4,all_); float deep=exp(-max(line,0.)/(26.*k)),far_=exp(-max(line,0.)/(120.*k));
  vec3 ground=vec3(.0135,.0042,.0016)*(1.+.5*sand2.x)+light*vec3(.30,.20,.16)*to_*(deep*.75+far_*.17)+light*vec3(.55,.42,.3)*exp(-max(line,0.)/(2.6*k))*(.16+.55*clamp(sand2.x+.45,0.,1.))*mix(1.,.3,smoothstep(0.,160.*k,p.x-uDune.y));
  ground+=light*vec3(.5,.4,.3)*(s.fresh*.07+smoothstep(.2,3.,s.press)*.05)*(.4+to_);
  c=mix(c,ground,dune);
  // Wind takes sand off the crest: thin streaks, and single grains in them.
  float air=-line; if(uGust.x>.01&&air>-6.*k&&air<92.*k){
    float run=uAir*190.*k; vec3 s1=soft(vec2(p.x+run+air*1.7,air*3.2),230.*k,.5),s2=soft(vec2(p.x+run*1.4+air*1.2,air*5.5),120.*k,0.);
    float plume=(1.-.8*all_)*smoothstep(-.35,.75,s1.x+.55*s2.x-air/(58.*k)*(1.35-uGust.x*.55)+uGust.x*.28)*smoothstep(-6.*k,3.*k,air)*min(1.,uGust.x);
    vec2 gc=vec2((p.x+run*2.2)/(5.*k),p.y/(1.25*k)); float bit=step(.955,hash(floor(gc)));
    vec3 hot=mix(sky*vec3(1.25,1.35,2.2)+.03,vec3(.30,.34,.30),all_);
    c=mix(c,hot,plume*.50*mix(.35,1.,smoothstep(0.,14.*k,s.text))); c=mix(c,hot*1.35,bit*plume*.8);
  }
  // Into the picture.
  float mine=max(max(under,smoothstep(x0+W*.46,x0+W*.30,p.x+b.x*26.*k)),uTight*smoothstep(uSize.x*.94,uSize.x*.66,p.x+b.x*40.*k)),person=mix(smoothstep(7.*k,46.*k,s.people),smoothstep(-.5,1.2,s.people),uTight);
  vec3 pic=still(p,1.); c=mix(c,pic*(1.+.5*heap*max(0.,b.x+.3)),(1.-mine)*(1.-max(open_,dune)));
  float cover=max(mine*mix(1.,max(under,person),max(uPhone,uTight)),max(max(open_,min(1.,heap*.6)),dune)*person);

  // The letters: as dark as the man, with the glow eating at their edges. In clear air the haze shines in them instead.
  vec4 logo=logoAt(p); float low=clamp((p.y-uInk.y)/uInk.w,0.,1.);
  vec3 dark=vec3(.0065,.0019,.0009)+sky*vec3(.10,.085,.07)*(low*low*.30+.06*(1.+b.x))+sky*.03*exp(min(s.ink,0.)/(.6*k));
  vec3 fire=skyAt(vec2(p.x*.4+x0+W*.10,p.y*.8))*vec3(1.05,1.02,1.)*(1.+.25*b.x+.16*e.x);
  vec3 face=mix(dark,fire,max(smoothstep(.25,.75,all_),smoothstep(1.,-1.,s.people))); 
  c+=vec3(.75,.30,.06)*exp(-max(s.ink,0.)/(13.*k))*all_*.34*(1.-dune);
  c=mix(c,face,logo.a*(1.-dune*smoothstep(-1.,3.*k,line)));
  // Words: one large soft shade.
  float words=smoothstep(-8.*k,64.*k,s.text); c*=mix(1.,mix(.42,1.,words),dune);
  float foot=smoothstep(uSize.y,uSize.y-70.*k,p.y); c*=mix(.35,1.,foot);
  float top=smoothstep(0.,74.*k,p.y); c*=mix(.62,1.,mix(top,1.,uPhone));
  return vec4(c,max(cover,logo.a));
}`;
