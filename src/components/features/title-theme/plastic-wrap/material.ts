/** The foil: clear, pulled tight from his face over the dark side. Its folds are lines of slope; three lamps lie in them. */

export const MOST_STARS = 7;

export const FOIL = `
/** 1 between two slopes, sharp as a lamp's edge in a clean foil, never sharper than the screen. */
float lamp(float a,float lo,float hi,float w){return smoothstep(lo-w,lo+w,a)*(1.-smoothstep(hi-w,hi+w,a));}
float wave(vec2 p){return noise(p)*2.-1.;}

/** Where it was tapped the foil is gathered: folds run out from the point, some short, some far. \`held\`: how much it is theirs there. */
vec2 star(vec2 p,vec4 at,out float held){
  vec2 q=p-at.xy;float R=length(q)+.001,reach=mix(170.,330.,fract(at.w))*mix(1.,.66,uPhone);
  vec2 g=vec2(0);held=0.;
  if(at.z>.004&&R<reach){
    vec2 e=q/R,side=vec2(-e.y,e.x),from=vec2(at.w*3.1,at.w*1.7);
    float out1=1.+.16*log(R/20.+1.),far=noise(e*3.4*out1+from+9.);
    float thin=pow(smoothstep(reach*mix(.45,1.,far),reach*.02,R),.62);
    float S=wave(e*4.2*out1+from)*1.5+wave(e*11.*out1+from+3.)*1.25*smoothstep(-6.,26.,R)+wave(e*27.*out1+from+5.)*.9*smoothstep(.3,.65,far)*smoothstep(8.,60.,R);
    g=side*S*thin+e*(wave(e*7.*out1+vec2(R/21.,at.w))*.55*thin+exp(-R/13.)*1.2);
    held=smoothstep(reach*.8,reach*.1,R);
  }
  return g*at.z;
}

vec4 material(Surface s){
  vec2 u=(s.p-uStillAt.xy)/uStillAt.zw,d=s.p-uFace.xy;
  float r=length(d)+1.,px=1./uView.z,k=uFace.z;
  vec2 along=d/r,over=vec2(-along.y,along.x);
  // The folds run towards his face, as they do in the picture.
  float ro=log(r/(180.*k)),th=atan(d.y,-d.x)+.07*wave(vec2(ro*.9,3.));
  float taut=uTaut;
  // The slit: how far this point is from its lips.
  vec2 way=uSlit.zw-uSlit.xy;float len=length(way)+.001;way/=len;
  vec2 q=s.p-uSlit.xy,out_=vec2(-way.y,way.x);
  float t=dot(q,way)/len,n=dot(q,out_)+5.*sin(t*9.)*uOpen.y+2.*sin(t*23.+1.)*uOpen.y;
  float gape=uOpen.y*uOpen.z*smoothstep(-.02,.2,t)*smoothstep(0.,.34,uOpen.x-t);
  float lip=t<uOpen.x?abs(n)-gape:1e3,side=n<0.?-1.:1.,cutting=step(.001,uOpen.x);
  float loose=cutting*uOpen.y*exp(-max(lip,0.)/(110.*k));

  float bundle=smoothstep(.46,.7,noise(vec2(th*8.+4.,ro*.6+8.)));
  float S=wave(vec2(th*6.2+2.3,ro*.55+1.+uBreath*.05))*1.15;
  S+=wave(vec2(th*17.+uBreath*.3,ro*.8+5.))*.75*mix(1.,.7,bundle);
  S+=wave(vec2(th*44.,ro*1.+2.))*.24;
  S+=wave(vec2(th*104.,ro*1.3))*bundle*.95;
  // A crinkle that only shows where a bright lamp lies.
  vec4 rough=relief(vec2(th*r,r*.22)*1.2,130.);
  S=S*mix(1.,.45,loose)*taut+rough.x*.035;
  vec2 g=over*S;

  // Drawn on to the letters: it lies on their faces and falls off at their edges.
  float e=4.,ink=s.ink;
  vec2 up=vec2(inkAt(s.p+vec2(e,0.))-inkAt(s.p-vec2(e,0.)),inkAt(s.p+vec2(0.,e))-inkAt(s.p-vec2(0.,e)))/(2.*e);
  float near=clamp(uCling+smoothstep(-2.,-14.,s.press)*.7-loose,0.,1.25),wide=mix(17.,5.5,min(near,1.))*max(.7,uInk.z/520.);
  float fall=ink>0.?exp(-ink/wide):smoothstep(-3.,0.,ink)*.12;
  g*=1.-.55*exp(-max(ink,0.)/12.)*near;
  g-=up*fall*mix(.12,.8,near);
  // Where it bends over an edge the lamps draw one unbroken line.
  float bow=dot(up,normalize(vec2(-.42,-.9))),lit_=smoothstep(.25,.95,bow),dull=smoothstep(.2,.9,-bow);
  float brim=ink>0.?exp(-ink/2.6)+.10*exp(-ink/9.):smoothstep(-2.,0.,ink);
  float edge=(lit_*.46+dull*.05)*brim*mix(.5,1.5,near)*(.25+1.1*smoothstep(.3,.75,noise(vec2(th*26.,ro*2.))));

  // The hand: a trough, drawn white, with folds along the way it went.
  vec2 h=normalize(s.stroke+vec2(1e-4,0.)),acrossH=vec2(-h.y,h.x);
  float deep=smoothstep(-1.,-20.,s.press),went=min(1.,length(s.stroke)*1.4);
  float fold=wave(vec2(dot(s.p,acrossH)/7.5,dot(s.p,h)/120.))+.6*wave(vec2(dot(s.p,acrossH)/3.4,dot(s.p,h)/90.));
  g+=s.slope*1.15+acrossH*fold*went*(deep*1.05+.4*smoothstep(.2,3.,abs(s.press)));

  vec2 pinch=vec2(0);float core=0.;
  for(int i=ZERO;i<${MOST_STARS};i++){float w;vec2 v=star(s.p,uStar[i],w);pinch+=v;w*=uStar[i].z;g*=1.-.8*w;core=max(core,w*w);}
  g+=pinch;

  // The lips stand up and roll back.
  float curl=cutting*uOpen.y*exp(-max(lip,0.)/(9.*k));
  g+=out_*side*curl*1.7*step(0.,lip)+out_*side*cutting*uOpen.y*.5*wave(vec2(max(lip,0.)/(17.*k),t*5.))*exp(-max(lip,0.)/(60.*k));

  // The three lamps: a wide dim one with a hard edge, a narrow bright one, a cold one from below.
  float a=dot(g,vec2(.34,.94))+(uHand.x-uInk.x)*.00012+uBreath*.06,b=dot(g,vec2(-.94,.34));
  float w=min(.12,fwidth(a)*.8+.006);
  float shape=noise(vec2(th*9.+1.,ro*2.4+6.));
  float dim=lamp(a,.16,.62,w)*(.3+.8*noise(vec2(th*3.,ro*.9+3.)))*smoothstep(2.2,.5,abs(b))*mix(.35,1.25,smoothstep(.16,.66,a))*(.72+.5*noise(vec2(th*150.,ro*1.6)));
  float bright=lamp(a,.80,1.02+.16*shape,w)*smoothstep(.28,.6,shape+.3*uSweep+curl+.4*went*deep+.45*core)*(.5+.75*smoothstep(-.35,.4,rough.x));
  float fine=lamp(a,1.32,1.5,w*1.3)*.5+lamp(-a,1.02,1.2,w*1.3)*.3;
  float cold=lamp(-a,.4,.82,w)*.5;
  vec3 foil=vec3(.042,.044,.050)*dim+vec3(.60,.63,.68)*(bright+fine)+vec3(.010,.011,.016)*cold;
  foil+=vec3(.62,.64,.70)*edge*(1.-loose);
  // Stretched or broken it goes white.
  float white=deep*(.45+.55*smoothstep(-.2,.9,fold))*went+deep*(1.-went)*.35;
  foil+=vec3(.27,.278,.30)*white;

  float open=1.-smoothstep(-px,px,lip);
  float mist=uFace.w*exp(-dot(s.p-uFog.xy,s.p-uFog.xy)/(uFog.z*uFog.z))*(.6+.5*noise(s.p/23.));
  foil=foil*(1.-.7*mist)+vec3(.055,.058,.066)*mist;

  // What lies under it: the dark, and the title in its red.
  vec2 bend=g*(1.-open)*2.4;
  vec4 name=logoAt(s.p+bend);
  float here=inside(ink+dot(up,bend));
  vec3 dark=vec3(.0026,.0026,.0036)+vec3(.006,.006,.0075)*smoothstep(.3,.9,noise(vec2(th*3.2,ro*.6+4.)));
  dark*=1.-.65*smoothstep(26.,0.,ink)*step(0.,ink);
  float top=clamp((s.p.y-uInk.y)/uInk.w,0.,1.);
  vec3 red=name.rgb*mix(1.32,.92,top)*(1.-.16*min(1.,dim+cold));
  red*=1.+.45*open;
  red+=vec3(.55,.09,.07)*open*smoothstep(-4.,-1.,ink)*smoothstep(.1,.8,-up.y)*.5;
  vec3 under=mix(dark,red,clamp(name.a,0.,1.));
  under*=1.-open*.75*smoothstep(-22.*k,0.,lip)*(n<0.?1.:.35);

  // Its own picture goes on into it: the same folds, the same light.
  float own=mix(1.-smoothstep(.015,.17,u.x),smoothstep(uInk.y-70.,uInk.y-8.,s.p.y),uPhone);
  own=max(own,smoothstep(20.,3.,ink));
  float quiet=mix(.16,1.,smoothstep(-6.,58.,s.text));
  float low=1.-smoothstep(uSize.y-120.,uSize.y-14.,s.p.y);
  foil*=mix(1.,.62,smoothstep(0.,-3.,ink))*quiet*mix(.25,1.,low);
  vec3 c=under+foil*(1.-open);
  c=mix(still(s.p,1.)*mix(.1,1.,low)*mix(.3,1.,quiet),c,own);
  c=mix(vec3(.0022,.0022,.0032),c,low);

  // One drop.
  vec2 p=s.p-vec2(uDrop.x+1.6*sin(s.p.y*.045)+.8*sin(s.p.y*.13),uDrop.y);
  float R=uDrop.z,tear=length(vec2(p.x,p.y>0.?p.y:p.y*mix(.30,1.,step(-.1,p.y))))-R*(p.y<0.?1.+p.y/(R*3.4):1.);
  float trail=(abs(p.x)-R*.34*mix(.55,1.,noise(vec2(s.p.y*.05,2.))))+1e3*step(0.,p.y)+1e3*step(s.p.y,uDrop.w);
  float wet=uWet.x*inside(trail),bead=uWet.y*step(.5,R)*inside(tear);
  vec3 blood=vec3(.27,.004,.006);
  c=mix(c,blood*(.55+.9*smoothstep(R*.34,-R*.3,p.x)),wet*.92);
  vec2 m=p/max(R,.5);
  c=mix(c,blood*(.35+.9*smoothstep(-.7,.9,m.y))+vec3(.6)*smoothstep(.24,.08,length(m-vec2(-.3,-.3)))+vec3(.35,.02,.02)*smoothstep(.5,.95,length(m))*step(0.,m.y),bead);

  float clear=smoothstep(8.,86.*k,s.people);
  float alpha=max(mix(clear,smoothstep(uInk.y-74.,uInk.y-22.,s.p.y),uPhone),smoothstep(16.,4.,ink));
  return vec4(c,alpha);
}`;
