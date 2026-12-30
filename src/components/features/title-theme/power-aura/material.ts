import { BACK, STONES, TONGUES } from "./aura";

/**
 * The still's own drawing goes on: its red sky with black strokes, groups of thin lines and white spatter, and round the title the
 * same fire he burns with: slim tongues in four flat layers, white where it leaves the letters, pale cyan, strong blue, a thin dark
 * edge. Stones are true solids with an ink line, two hard tones and a line of the fire's light. All linear.
 * Hard, not jagged: every border is a distance in px that goes over in about one device px, and a line thinner than that fades.
 */
export const MATERIAL = `
float slope_(float v){return length(vec2(dFdx(v),dFdy(v)));}
/** Over a the one tone, under it the other; never narrower than a px. Not in loops or branches. */
float cel(float v,float a,float w){float g=max(w,slope_(v)*.8);return smoothstep(a-g,a+g,v);}
/** 0 .. 1 where a distance (css px) goes from below 0 to above it, over 1.6 device px. */
float ramp(float d){return smoothstep(-.8,.8,d*uView.z);}
vec4 ramp4(vec4 d){return smoothstep(vec4(-.8),vec4(.8),d*uView.z);}
/** A line x px beside its middle, w half its width: under 1.2 device px it fades instead of getting thinner. */
float band(float x,float w){float o=max(w,.6/uView.z);return (ramp(x+o)-ramp(x-o))*clamp(w*uView.z/.6,0.,1.);}
vec4 band4(vec4 x,vec4 w){vec4 o=max(w,vec4(.6/uView.z));return (ramp4(x+o)-ramp4(x-o))*clamp(w*uView.z/.6,0.,1.);}
/** Half the width of a tongue, 0 at its foot .. 1 at its tip: hollow sides, a point like a needle. */
float slim(float u){float q=clamp(1.-u,0.,1.);return q*(.5+.5*q*q);}
/** The drawn fire: how much of dark edge, blue, cyan and white is here; 'back' edge, blue and lighter blue of the tongues behind. */
vec4 tongues(vec2 p,out vec3 back){
  vec4 m=vec4(0.); back=vec3(0.);
  float line=uUnit*.011+.7;
  for(int i=ZERO;i<${TONGUES};i++){
    vec4 t=uTongue[i],h=uHow[i]; float l=length(t.zw);
    if(l<8.) continue;
    vec2 e=t.zw/l,q=p-t.xy; float y=dot(q,e)/l,x=q.x*-e.y+q.y*e.x;
    float bow=e.x*l*.8; // out first, then up
    if(y<-.1||y>1.||abs(x)>h.x*1.3+abs(h.y)+abs(bow)*.25+2.) continue;
    float u=max(y,0.),a=h.z+u*5.4; x-=h.y*u*sin(a)+bow*u*(1.-u);
    float way=h.y/l*(sin(a)+u*5.4*cos(a))+e.x*.8*(1.-2.*u); x/=sqrt(1.+way*way);
    float foot=smoothstep(-.1,i<${BACK}?.32:0.,y); // those behind are round at the foot: it can be seen beside the title
    float neck=mix(1.,smoothstep(0.,.24,abs(u-.5)-.15*h.w),smoothstep(0.,.35,h.w)),w=(i<${BACK}?(1.-u)*(1.3-.3*u):slim(u))*h.x*neck*foot,lee=x+w*.3*sign(h.y);
    vec4 n=vec4(w,w-line,vec2(slim(u*1.3+.05)*.52,slim(u*2.1+.05)*.3)*h.x*neck*foot);
    n=band4(vec4(x,x,lee,lee),n);
    if(i<${BACK}) back=max(back,n.xyz); else m=max(m,n);
  }
  return m;
}
/** One of the 13 planes a broken stone is cut by: its normal, turned, and how far it is from the middle. */
vec4 plane(float k,float R,float seed,vec4 cs){
  float z=1.-(k+.5)/6.5,r=sqrt(1.-z*z),a=k*2.4+seed*20.;
  vec3 m=normalize(vec3(r*cos(a),r*sin(a)*1.25,z)+(vec3(hash(vec2(k,seed*91.)),hash(vec2(k+31.,seed*57.)),hash(vec2(k+7.,seed*73.)))-.5)*.75);
  m=vec3(cs.z*m.x+cs.w*m.z,m.y,-cs.w*m.x+cs.z*m.z); m=vec3(cs.x*m.x-cs.y*m.y,cs.y*m.x+cs.x*m.y,m.z);
  if(abs(m.z)<.02) m.z=.02;
  return vec4(m,R*(.62+.38*hash(vec2(k*3.1,seed*37.))));
}
/** The stone at q: the normal of the face we see. px: true css px on the screen to that face's nearest edge, and to the outline (below 0 outside); 'brim' 0..1 along the outline towards the fire. */
vec3 stone(vec2 q,float R,float seed,float turn,vec2 toF,float wide,out vec2 px,out float brim){
  vec4 cs=vec4(cos(turn),sin(turn),cos(seed*40.+turn*.6),sin(seed*40.+turn*.6)); float near=1e4; vec3 n=vec3(0.,0.,1.);
  for(int j=ZERO;j<13;j++){ vec4 m=plane(float(j),R,seed,cs); float t=(m.w-dot(m.xy,q))/m.z; if(m.z>0.&&t<near){near=t;n=m.xyz;} }
  px=vec2(1e3); brim=0.;
  for(int j=ZERO;j<13;j++){
    vec4 m=plane(float(j),R,seed,cs); vec2 g=m.xy/m.z-n.xy/n.z; float t=(m.w-dot(m.xy,q))/m.z,l=length(g);
    if(l<1e-3) continue;
    if(m.z>0.) px.x=min(px.x,(t-near)/l);
    else { float o=(near-t)/l; px.y=min(px.y,o); brim=max(brim,(1.-ramp(o-wide))*smoothstep(.05,.3,dot(-g/l,toF))); }
  }
  return n;
}
/** The open ground at q (px from the middle, seen flat): how dark, how much light, how much of that white, and the glow beside it. */
vec4 crack(vec2 q){
  float reach=length(q),turn_=atan(q.y,q.x)/6.2832*13.+(noise(q/uUnit*2.6)-.5)*1.5+(noise(q/uUnit*9.)-.5)*.5;
  float arm=hash(vec2(mod(floor(turn_),13.),4.)),far3=uInk.z*(.3+.6*arm)*uCrack,thin=clamp(1.-reach/max(far3,1.),0.,1.);
  float split=abs(fract(turn_)-.5)*.4833*reach,wide_=uUnit*.085*sqrt(thin)*(.45+arm)*min(1.,.4+.6*uCrack)+uPhone*.8*thin,open_=smoothstep(0.,1.6,wide_);
  float light=smoothstep(wide_+.9,wide_*.7-.9,split)*open_;
  return vec4(smoothstep(wide_*2.+.9,wide_-.9,split)*open_,light,light*smoothstep(wide_*.75+.9,wide_*.3-.9,split),exp(-split/(uUnit*.12))*thin);
}
vec4 material(Surface s){
  vec4 big=relief(s.p,640.),mid=relief(s.p+vec2(31.,uFlow*150.),230.),fine=relief(s.p+vec2(57.,uFlow*230.),74.),rough=relief(s.p,150.);
  vec2 v=s.p-uRing.xy; float rr=max(length(v),1.),rw=uUnit*.3,rg=(rr-uRing.z)/rw,wave=min(uRing.w*1.4,1.)*exp(-rg*rg);
  vec2 hand=s.stroke*-min(s.press,0.);
  vec2 p=s.p-v/rr*wave*uUnit*.25-hand*1.5;
  float form=uForm.x,hush=uForm.y;

  // The red sky, painted: strokes that fan out from below him, a black corner, thin lines in groups.
  vec2 F=uStillAt.xy+uStillAt.zw*vec2(.5,2.1),d=p-F; float th=atan(d.x,-d.y),deep=length(d)/uStillAt.w;
  float n1=noise(vec2(th*34.+3.,deep*2.2)),n2=noise(vec2(th*120.,deep*3.4+9.)),n3=noise(vec2(th*11.,deep*1.3+4.));
  float tone=n1*.5+n2*.24+n3*.42;
  float to=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w*1.75,uStillAt.y+uStillAt.w,s.p.y):smoothstep(uStillAt.x-uStillAt.z*.5,uStillAt.x+uStillAt.z*.12,s.p.x);
  vec3 sky=mix(vec3(.05,.0016,.005),vec3(.33,.0045,.016),cel(tone,.47-.1*to,.07));
  sky=mix(sky,vec3(.6,.011,.034),cel(tone,.66-.16*to,.035)*(.3+.7*to));
  sky=mix(sky,vec3(.016,.0008,.002),cel(n2*.55+n1*.5,.7,.03)*.8);
  sky*=.6+.5*to;
  for(int i=ZERO;i<4;i++){
    float k=float(i); vec2 at=uInk.xy+uInk.zw*vec2(hash(vec2(k,3.))*1.5-.2,hash(vec2(k,8.))*2.-.6),e=normalize(at-F),q=p-at;
    float a=dot(q,vec2(-e.y,e.x)),b=dot(q,e)/(uUnit*1.5),cell=floor(a/6.),in_=step(-3.,cell)*step(cell,2.);
    float line=in_*smoothstep(1.8,.4,abs(a-(cell+.5)*6.)+max(0.,abs(b+cell*.11)-.5)*2.6);
    sky=mix(sky,mix(vec3(.14,.002,.004),vec3(.8,.05,.09),step(1.5,k)*.6),line*.85);
  }
  // It all turns to a deep, silent violet for the silver fire.
  float light=dot(sky,vec3(1.,.6,.4)); sky=mix(sky,vec3(.075,.045,.3)*light*1.5+vec3(.004,.003,.02),form); sky*=1.-hush*.75;
  // The fire's light on it, in strokes too.
  float power=uPower,gap=uUnit*(.1+.055*min(power,1.4));
  vec2 far1=(s.p-uInk.xy-uInk.zw*vec2(.5,.4))/(uInk.zw*vec2(.56,.7)); float boxd=max(0.,length(far1)-1.)*uUnit*(s.p.y<uInk.y+uInk.w*.4?.75:1.15),glow=exp(-boxd/(uUnit*(.2+.42*power)));
  sky=mix(sky,mix(vec3(.09,.014,.17),vec3(.1,.09,.36),form),cel(glow*.8+(tone-.5)*1.15,.66,.05)*.6);
  sky=mix(sky,mix(vec3(.07,.05,.42),vec3(.26,.27,.8),form),cel(glow*.8+(tone-.5)*1.15,.92,.04)*.8);

  // The ground: broken rock in the same three tones, cracks that glow when he pulls.
  float gy=uGround.x+big.x*uUnit*.07-abs(noise(vec2(s.p.x/uUnit*2.3,3.))-.5)*uUnit*.2,g=(s.p.y-gy)/uGround.y;
  vec2 mid_=uInk.xy+uInk.zw*.5;
  float near_=exp(-abs(s.p.x-mid_.x)/(uInk.z*.75));
  vec2 gp=vec2((s.p.x-mid_.x)/(.6+max(g,0.)*.4),uUnit*1.5/(.5+max(g,0.)))+vec2(0.,big.x*uUnit*.1);
  vec4 slab=relief(gp,uUnit*2.3),grit=relief(gp+40.,uUnit*.62);
  float facing=.46-(slab.z*22.+grit.z*5.)*.6-(slab.y*22.+grit.y*5.)*.35;
  vec3 fire=mix(vec3(.05,.36,.95),vec3(.5,.45,1.),form),white=mix(vec3(.62,.93,1.),vec3(.93,.9,1.),form);
  float lit_=cel(facing,.5,.04)*.4+cel(facing,.82,.04)*.6;
  vec3 earth=mix(vec3(.008,.0025,.004),vec3(.045,.011,.015),cel(facing,.36,.06))+fire*lit_*near_*(.05+.42*power*power)+vec3(.3,.012,.02)*lit_*.16*to;
  // Cracks burst out from under the title, as far as his strength reaches; four looks a px, because the ground lies so flat.
  vec4 gash=vec4(0.);
  if(uCrack>.02&&g>-.05) for(int i=ZERO;i<4;i++){
    vec2 o=(vec2(i==1||i==2?.25:-.25,float(i)*.25-.375))/uView.z;
    gash+=crack(vec2((s.p.x+o.x-mid_.x)*.8,(g+o.y/uGround.y-.42)*uUnit*2.6))*.25;
  }
  gash*=smoothstep(0.,.12,g);
  earth=earth*(1.-.9*gash.x)+fire*1.3*(gash.y-gash.z)+white*1.5*gash.z+fire*gash.w*.8;
  earth+=fire*smoothstep(3.5,0.,abs(s.p.y-gy-1.))*near_*(.08+.35*power);
  float onGround=ramp(s.p.y-gy);

  vec3 c=mix(sky,earth,onGround);
  // Light stands up out of the open ground.
  float shaft=noise(vec2((s.p.x-(s.p.x-mid_.x)*.12*max(0.,gy-s.p.y)/uUnit)/uUnit*10.,floor(uFlow*7.)*3.1));
  c+=mix(fire,white,.35)*cel(shaft,.7,.05)*exp(-max(0.,gy-s.p.y)/(uUnit*.34*uCrack+1.))*(1.-onGround)*uCrack*near_*near_*.5;

  // White spatter as in the still, more of it near the fire; it rises when he charges.
  vec2 sp=p+vec2(0.,uFlow*uUnit*.55),id=floor(sp/21.),in21=fract(sp/21.)-.5;
  vec2 off=(vec2(hash(id+3.),hash(id+17.))-.5)*.7; float seed=hash(id+41.);
  float dot_=smoothstep(.9,-.7,(length((in21-off)*vec2(1.,.75+.5*hash(id+5.)))*21.-(seed>.975?3.1:seed>.9?1.8:1.1)+rough.x*1.2));
  c=mix(c,vec3(.95,.93,.98),dot_*step(mix(.93,.6,glow),seed)*smoothstep(uUnit*.05,uUnit*.2,s.ink)*(1.-onGround)*.85);

  // The fire. It leans to the hand that comes near.
  vec2 crown=uInk.xy+uInk.zw*vec2(.5,.35);
  float lean=uHand.x+uHand.y<1.?0.:clamp((uHand.x-crown.x)/uInk.z,-1.,1.),above=max(0.,crown.y-p.y)/uUnit; p.x-=lean*uUnit*.11*min(above*above,2.5);
  p.x+=mid.x*uUnit*.03;
  // Its body lies round the letters, deeper under them. (The kit's distance to the letters ends at about .08 of their width.)
  float ink=inkAt(p),under=smoothstep(uInk.y+uInk.w*.45,uInk.y+uInk.w*.9,p.y),edge_=uUnit*.011+.7;
  float lick=(abs(noise(vec2(p.x/uUnit*7.,p.y/uUnit*5.+uFlow*6.))-.5)*2.-.35)*uUnit*.09,body=ink+lick*smoothstep(gap*.1,gap*.8,ink),wrap=min(gap*(1.+.3*under),uInk.z*.062);
  vec3 behind; vec4 m=tongues(p,behind);
  m=max(m,ramp4((vec4(wrap,wrap-edge_,wrap*.56,wrap*.3)-body)/clamp(slope_(body)*uView.z,.8,4.)));
  // Where a hand went it burns as well.
  vec2 fly=s.stroke/max(length(s.stroke),.01); float across=dot(s.p,vec2(-fly.y,fly.x))/uUnit,going=dot(s.p,fly)/uUnit;
  float comb=noise(vec2(across*19.+mid.x*.8,going*1.3))*.7+noise(vec2(across*41.,going*2.7+5.))*.3,trail=-s.press*(2.5*comb-.35),burn=clamp(slope_(trail)*.8,.35,3.);
  m=max(m,smoothstep(vec4(3.6,5.4,10.5,16.)-burn,vec4(3.6,5.4,10.5,16.)+burn,vec4(trail)));
  // It burns behind him; only where the title itself stands before him it shows. On a phone it closes over his fading coat.
  float clear=smoothstep(-2.,uUnit*.12,s.people);
  clear=max(clear,uPhone*max(smoothstep(uUnit*.2,uUnit*.03,s.ink),smoothstep(uStillAt.y+uStillAt.w*.64,uStillAt.y+uStillAt.w*.76,p.y)));
  // Lines that race up through it, and over it when he pulls.
  float lw=uUnit*.05,lx=p.x/lw,col1=floor(lx),own1=hash(vec2(col1,3.)),ly=p.y/uUnit*(.8+own1)+uFlow*(2.4+2.6*own1)+own1*9.,seg=floor(ly),len=fract(ly);
  float race=band((fract(lx)-.5)*lw,(uUnit*.0045+.55)*sin(len*3.1416))*step(.72-.2*power,hash(vec2(col1,seg)));
  vec3 rim=mix(vec3(.003,.06,.27),vec3(.07,.07,.42),form),blue=mix(mix(vec3(.004,.2,.72),vec3(.012,.3,.86),clamp(glow*1.3,0.,1.)),vec3(.3,.32,.92),form),pale=mix(vec3(.16,.66,.96),vec3(.66,.69,1.),form);
  c=mix(c,mix(mix(rim,mix(vec3(.005,.17,.6),vec3(.15,.16,.66),form),behind.y),mix(vec3(.012,.29,.8),vec3(.3,.32,.9),form),max(behind.z,race*behind.y)*.8),behind.x*clear*mix(.92,.75,form));
  c=mix(c,pale,race*smoothstep(.62,1.1,power)*exp(-boxd/uUnit)*smoothstep(uInk.y+uInk.w*.7,uInk.y,p.y)*.7);
  float cut=m.x*mix(.98,.88,form)*clear;
  vec3 flame=mix(rim,blue,m.y); flame=mix(flame,pale,race*m.y*.8); flame=mix(flame,pale,m.z); flame=mix(flame,white,max(m.w,race*m.z*.8));
  // Real light: it blooms out of the white.
  flame=mix(flame,white,pow(clamp(1.-max(ink,0.)/(uUnit*.23),0.,1.),1.6)*.85);
  // The silver one: drops of light that rise, quite slowly.
  vec2 dq=vec2(p.x,p.y+uFlow*uUnit*1.5)/(uUnit*vec2(.11,.23)); float col=floor(dq.x); dq.y+=hash(vec2(col,5.))*7.; vec2 di=vec2(col,floor(dq.y)),df=fract(dq)-.5;
  df.x+=(hash(di)-.5)*.4+.25*df.y*(hash(di+9.)-.5); vec2 dv=vec2(df.x*1.7,df.y); float dl=max(length(dv),.001),drop=(dl-.3*(.45+.75*hash(di+2.))*(1.-df.y*1.1))/length(vec2(dv.x/dl*1.7/.11,dv.y/dl/.23)/uUnit);
  float veil=form*smoothstep(uUnit*(.3+.5*uTall),0.,abs(s.p.x-mid_.x)-uInk.z*.5)*smoothstep(uGround.x,uGround.x-uUnit*.5,s.p.y);
  c+=vec3(.16,.18,.66)*veil*.4*(.6+.5*mid.x);
  c=mix(c,white,veil*ramp(-drop)*step(.42,hash(di+23.))*.9);
  c=mix(c,flame,cut); cut=max(cut,behind.x*clear*.92);
  // Stones hang before the fire. They and the dust are solid up to the light he stands in; there they end behind it.
  vec2 at=vec2(clamp(s.p.x,uStillAt.x+2.,uStillAt.x+uStillAt.z-2.),clamp(s.p.y,2.,uStillAt.y+uStillAt.w-2.));
  float join=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w*1.02,uStillAt.y+uStillAt.w*.62,s.p.y):smoothstep(uStillAt.x+uStillAt.z*.015,uStillAt.x+uStillAt.z*.2,s.p.x);
  vec3 his=still(at,9.); float front_=mix(smoothstep(-3.,3.,s.people),clear,uPhone)*(1.-smoothstep(.45,.7,min(his.r,min(his.g,his.b)))*smoothstep(0.,.3,join));
  float solid=0.,lump=rough.x+fine.x*.6,soot=cel(lump,.12,.01);
  for(int i=ZERO;i<${STONES};i++){
    vec4 a=uStone[i]; vec2 w=uTurn[i]; vec2 q=s.p-a.xy;
    float high=max(0.,uGround.x-a.y),fl=exp(-pow((s.p.x-a.x)/(a.z*(1.1+high/uUnit*.5)),2.)-pow((s.p.y-uGround.x-uUnit*.1)/(uUnit*.05),2.));
    c*=1.-fl*.6*onGround*exp(-high/uUnit);
    if(dot(q,q)>a.z*a.z*1.7+20.) continue;
    vec2 toF=mid_+vec2(0.,uUnit*.1)-a.xy,px; float fd=length(toF)/uInk.z; toF/=max(length(toF),1.);
    float pen=.9+min(1.+uUnit*.009,a.z*.16),brim; vec3 n=stone(q,a.z+pen*.5,w.x,w.y,toF,pen+1.2+uUnit*.012,px,brim);
    float in_=ramp(px.y-.8/uView.z)*front_; if(in_<.004) continue;
    // Two hard tones; the faces to the fire are blue, and along its brim on that side runs a line of light.
    float k=dot(n,normalize(vec3(toF,.25))),sun=dot(n,normalize(vec3(.75,-.6,.45))),near2=(.35+.9*power)/(1.+fd*fd*1.2);
    vec3 st=mix(vec3(.02,.006,.011),mix(vec3(.17,.045,.05),vec3(.1,.085,.2),form),smoothstep(.33,.35,sun));
    st=mix(st,mix(vec3(.012,.1,.34),vec3(.16,.16,.5),form)*(.5+near2),smoothstep(-.01,.01,k-mix(.62,.3,clamp(power-.4,0.,1.))));
    st*=.86+.3*soot;
    st=mix(st,mix(fire,white,.55)*min(1.,.45+near2),brim);
    st=mix(vec3(.003,.001,.002),st,ramp(px.y-pen)*(1.-(1.-ramp(px.x-max(pen*.45,.6/uView.z)))*clamp(a.z/14.,.35,1.)));
    c=mix(c,st,in_); solid=max(solid,in_);
  }
  // Dust that the wind sweeps over the ground: round clouds with an ink line, in two hard tones, a far row and a near one.
  float dust=0.;
  if(uDust.y>.02) for(int j=ZERO;j<2;j++){
    float row=float(j),out_=(s.p.x-mid_.x)*(uPhone>.5?sign(s.p.x-mid_.x):1.),size=uUnit*(.27-.08*row),roll=out_-uDust.x*(.86-.16*row),cell=floor(roll/size),d=1e3,d2=1e3,lit1=0.,lit2=0.,ragged=(noise(s.p/uUnit*13.+row*5.)-.5)*uUnit*.03;
    for(int i=ZERO;i<5;i++){
      float k=cell+float(i)-2.,h=hash(vec2(k,row*7.+3.)),at=(k+.5+.4*(h-.5))*size,on2=smoothstep(uUnit*.1,-uUnit*.2,at-uDust.x*(.14+.16*row))*smoothstep(-uUnit*(1.5+1.2*h),-uUnit*.7,at-uDust.x*(.14+.16*row));
      float R=size*(.5+.65*h)*uDust.y*on2; vec2 q=vec2(roll-at,s.p.y-gy-uGround.y*(.12+.3*row)+R*(.3+.5*hash(vec2(k,row+20.)))); float o=length(q)-R;
      float tone1=smoothstep(-1.1,1.1,(dot(q,vec2(-.45,-.8))+(ragged*.04-.05)*R)*uView.z);
      if(o<d){d2=d;lit2=lit1;d=o;lit1=tone1;} else if(o<d2){d2=o;lit2=tone1;}
    }
    lit1=mix(lit1,lit2,.5*smoothstep(1.8,0.,(d2-d)*uView.z)); d+=ragged;
    vec3 cloud=mix(vec3(.19,.045,.06),vec3(.62,.25,.22),lit1); cloud=mix(cloud,fire*.7,near_*min(power,1.)*.35);
    cloud=mix(cloud,vec3(.014,.003,.006),smoothstep(-1.4-uUnit*.008,-.6-uUnit*.006,d));
    float in3=ramp(-d)*front_; c=mix(c,cloud,in3); dust=max(dust,in3);
  }

  // The way of a hand: lines drawn along it, as when something passes very fast.
  float way=length(s.stroke),lane=dot(s.p,vec2(-s.stroke.y,s.stroke.x)/max(way,.01))/4.5,own=hash(vec2(floor(lane),7.)),press=max(0.,-s.press);
  float dash=smoothstep(.42,.2,abs(fract(lane)-.5))*step(.35,own)*smoothstep(3.+own*9.,6.+own*11.,press)*min(way*1.6,1.);
  c=mix(c,white,dash*.9);
  // The ring of wind: one thick drawn stroke, uneven as by a brush, and torn lines that follow it.
  vec2 dir=v/rr; float thick2=uUnit*(.05+.1*uRing.w)*step(.01,uRing.w),aa_=atan(v.y,v.x),off1=rr-uRing.z-(sin(aa_*3.+uRing.z*.01)+.6*sin(aa_*5.-uRing.z*.014))*uUnit*.07;
  float arc=band(off1,thick2*(.25+1.1*noise(dir*4.+9.)))*step(.01,uRing.w),soft=uRing.w*smoothstep(-uUnit*.95,0.,off1)*ramp(-off1);
  aa_*=4./3.1416;
  if(uRing.w>.01) for(int i=ZERO;i<5;i++){
    float k=float(i),w=aa_*(1.+k*.5)+k*2.3,cell=floor(w),x=abs(fract(w)-.5)*2.;
    arc=max(arc,band(off1+uUnit*(.15+.12*k+.14*hash(vec2(cell,k+2.))),(1.-x*x)*(.6+uUnit*.02*hash(vec2(cell,k+11.))))*step(.25,hash(vec2(cell,k)))*step(.01,uRing.w));
  }
  c=mix(c,mix(fire,white,.3),soft*soft*soft*.34*(1.-onGround*.5));
  c=mix(c,mix(vec3(.93,.98,1.),vec3(1.),form),arc*min(1.,uRing.w*2.4)*.95*mix(.3,1.,smoothstep(0.,uUnit*.12,s.text)));

  // The title, above all of it; its own black rim keeps it apart from the white.
  vec4 logo=logoAt(s.p-uShake);
  c=c*(1.-logo.a)+logo.rgb*(1.+.12*power);

  // The still comes in, over a good way; he is never touched.
  float mine=max(cut,max(arc*min(1.,uRing.w*2.4),dash)*clear)*(1.-onGround*join);
  mine=max(mine,max(solid,dust));
  mine=max(mine,logo.a);
  c=mix(c,still(at,0.),join*(1.-mine));
  float gone=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w*.45,uStillAt.y+uStillAt.w*.7,s.p.y):1.-smoothstep(uStillAt.x+uStillAt.z*.16,uStillAt.x+uStillAt.z*.3,s.p.x);
  float a=max(gone,mine);

  a*=max(logo.a,smoothstep(uEnd,uEnd-uUnit*.45,s.p.x));
  // One soft dark ground under the texts.
  float shade=smoothstep(uUnit*.5,-8.,s.text)*smoothstep(-uUnit*.02,uUnit*.16,s.ink);
  c*=1.-.86*shade*(1.-logo.a);
  a*=smoothstep(uSize.y,uSize.y-46.,s.p.y);
  return vec4(c,a);
}`;
