/** As many rings of the second click run at once as the uniform holds. */
export const MOST_RINGS = 3;

/**
 * A comic page printed in four inks. The picture's upside-down city goes on to the left, drawn by us, and everything is
 * screened: each ink has its own plate with its own angle, its own dots and its own place. The dots lie on rays and
 * circles round the point where the towers run together, so they grow towards us and the whole page seems to fall.
 */
export const MATERIAL = `
#define TAU 6.2831853
/** Angle round the towers' far point (0 = straight down) and the logarithm of the way to it: a square there is a square on the page. */
vec2 polar(vec2 p){vec2 d=p-uFar.xy;return vec2(atan(d.x,d.y),log(length(d)/uFar.z));}
vec3 screen_(vec3 c){return pow(max(c,0.),vec3(1./2.2));}

/** The hanging city, colours as on the screen. Rows of towers without an end; the nearer row hides the one behind it. */
vec3 city(vec2 q,vec2 p){
  vec3 sky=mix(vec3(.1,.2,.55),vec3(.36,.68,.95),clamp(uGlow.z*(p.x-uGlow.x)+uGlow.w*(p.y-uGlow.y)+.35,0.,1.));
  float G=.31,W=.105; float row0=floor(q.y/G)-5.;
  for(int m=ZERO;m<6;m++){
    float row=row0+float(m),a=q.x/W+hash(vec2(row,3.))*7.,i=floor(a),f=fract(a);
    float h=hash(vec2(i,row)),h2=hash(vec2(i+31.,row+7.)),gap=.05+.16*h2;
    if(f<gap||f>1.-gap*.4) continue;
    float from=row*G,tip=from+.34+1.15*h*h,y=q.y;
    if(y<from||y>tip+.085) continue;
    f=(f-gap)/(1.-gap*1.4);
    float deep=clamp((y-from)/(tip-from),0.,1.);
    vec3 wall=mix(vec3(.02,.04,.17),mix(vec3(.05,.2,.66),vec3(.46,.05,.52),step(.62,h2)),deep*(.35+.65*h));
    if(y>tip){ // the roof, towards us
      float e=min(min(f,1.-f)*W,min(y-tip,tip+.085-y));
      return mix(vec3(.02,.03,.1),mix(wall*1.5+.1,vec3(.5,.82,.98),.38),smoothstep(.004,.008,e));
    }
    // Floors come closer together the further away they are.
    float fl=(1.-exp(from-y))*(30.+22.*h2),cols=4.+floor(h2*4.);
    vec2 w=vec2(fract(f*cols),fract(fl)),id=vec2(floor(f*cols)+i*9.,floor(fl)+row*50.);
    float pane=step(.2,w.x)*step(w.x,.84)*step(.24,w.y)*step(w.y,.8),lampAt=hash(id);
    vec3 lamp=lampAt>.968?vec3(1.,.84,.1):lampAt>.94?vec3(1.,.1,.42):lampAt>.915?vec3(.15,.9,1.):wall*1.7+vec3(.02,.03,.07);
    wall=mix(wall,lamp,pane*(lampAt>.915?1.:.5));
    wall=mix(wall,vec3(.25,.85,1.),smoothstep(.07,.03,f)*(.35+.6*deep));
    wall*=mix(1.,.45,smoothstep(.93,.97,f));
    return mix(wall,sky,.42*(1.-deep)*uGlow.z*200.);
  }
  return sky;
}
/** One plate: \`turn\` its angle (cos, sin), \`much\` ink 0..1, \`px\` device px a dot. */
float dots(vec2 q,vec2 turn,float much,float px){
  vec2 g=vec2(q.x*turn.x-q.y*turn.y,q.x*turn.y+q.y*turn.x)/uPitch;
  float high=.5+.25*(cos(TAU*g.x)+cos(TAU*g.y)),aa=clamp(2./px,.03,.3);
  return smoothstep(-aa,aa,high-(1.03-1.06*much));
}
/** Where a comic bang ends, in shares of its size: uneven teeth with straight sides. */
float teeth(float a,float n,float seed){
  float t=a/TAU*n*2.,i=floor(t),step1=TAU/n*.5,at=(t-i)*step1;
  vec2 far=vec2(hash(vec2(i,seed)),hash(vec2(mod(i+1.,n*2.),seed)));
  vec2 r=mod(i,2.)<.5?vec2(.56+.08*far.x,.86+.42*far.y):vec2(.86+.42*far.x,.56+.08*far.y);
  return r.x*r.y*sin(step1)/(r.x*sin(at)+r.y*sin(step1-at));
}
vec4 material(Surface s){
  vec2 p=s.p; vec4 big=relief(p,430.),fine=relief(p+57.,95.);
  float mark=clamp(-s.press/9.,0.,1.);
  // Since the hand was here, s: what it pushed out of place swings back like a spring.
  float ago=-.8*log(max(s.fresh,.02)),swing=mix(.35+.65*cos(ago*11.)*exp(-ago*1.7),1.,exp(-ago*9.));
  vec2 away=p-uHand.xy; float near=exp(-dot(away,away)/(uLens*uLens));
  vec2 D=s.stroke*mark*uK*26.*swing+away/uLens*near*uHand.z*uK*22.;
  // The four plates: cyan, magenta, yellow, black.
  vec2 at[4]; at[0]=p+uSlip[0]+D; at[1]=p+uSlip[1]-D*.8; at[2]=p+uSlip[2]+vec2(-D.y,D.x)*.7; at[3]=p+uSlip[3];
  float quiet=smoothstep(0.,110.,s.text+big.x*20.);
  float tone=mix(1.,mix(.4,1.,mark),smoothstep(64.,8.,s.ink+big.x*14.))*mix(.22,1.,quiet);
  float solid=max(smoothstep(20.,5.,s.ink)*.95,smoothstep(uSize.y-90.,uSize.y-4.,p.y));
  // The second click's rings, one ink after the other.
  vec3 ring=vec3(0);
  for(int i=ZERO;i<${MOST_RINGS};i++){vec4 r=uRing[i]; if(r.w<=0.) continue; vec3 d=(length(p-r.xy)-r.z+vec3(0.,1.,2.)*46.*uK)/(17.*uK); ring+=r.w*exp(-d*d);}
  // The first click's bang.
  vec2 b=p-uBang.xy; float ba=atan(b.y,b.x)+3.14159265,bd=length(b)/max(uBang.z,.01),inner=teeth(ba,13.,uBang.w),outer=teeth(mod(ba+.17,TAU),13.,uBang.w+9.)*1.34;
  float px=length(p-uFar.xy)*uPitch,edge2=(bd-outer)*uBang.z,edge1=(bd-inner)*uBang.z,bang=step(1.,uBang.z);
  vec3 col=vec3(.97,.955,.91)*(1.+.035*fine.x+.02*big.x);
  vec2 turns[4]; turns[0]=vec2(.966,.259); turns[1]=vec2(.259,.966); turns[2]=vec2(1.,0.); turns[3]=vec2(.707,.707);
  float ownStill=smoothstep(uJoin.x,uJoin.y,uJoin.z*p.x+uJoin.w*p.y+big.x*26.);
  for(int i=ZERO;i<4;i++){
    vec2 a=at[i],q=polar(a); q.y-=uFall[i];
    vec3 c=mix(city(q,a),screen_(still(a,px*.7))*vec3(.74,.8,.88),ownStill);
    c=mix(c*tone,vec3(.012,.016,.05),solid);
    vec3 pop=mix(vec3(1.,.93,.12),vec3(1.,.32,.1),smoothstep(.1,.95,bd/inner)); pop=mix(vec3(.93,.06,.16),pop,step(edge1,0.)); 
    pop=mix(vec3(.02),pop,smoothstep(1.4,2.8,abs(edge1))*smoothstep(-1.5,-3.2,edge2));
    c=mix(c,mix(pop*mix(.35,1.,smoothstep(-4.,60.,s.text)),vec3(.02),solid*smoothstep(12.,5.,s.ink)),bang*inside(edge2));
    c=clamp(c,0.,1.);
    float k=1.-max(c.r,max(c.g,c.b)); k*=smoothstep(.12,.7,k)*.97; float free=1.-k; // black only in the shadows
    vec3 cmy=clamp((1.-c-k)/max(free,.04),0.,1.);
    float lift=clamp(max(max(ring.x,ring.y),ring.z)+mark*.85,0.,1.)*mix(.4,1.,smoothstep(0.,60.,s.text))*(1.-solid);
    float much=i==0?max(cmy.x,ring.x):i==1?max(cmy.y,ring.y):i==2?max(cmy.z,ring.z):k*(1.-.85*lift)*(1.-uApart*mix(.25,.8,quiet));
    if(i==1) much=max(much*(1.-.7*ring.x),mark*.6*(1.-solid)); if(i==2) much=max(much,mark*.3*(1.-solid));
    much+=(.05*fine.x+.04*big.x)*much*(1.-much)*4.;
    much=mix(much,smoothstep(.06,.9,much),.75); // flat colour, dots where it changes
    float ink=dots(q,turns[i],much,px*uView.z)*(.97+.05*fine.x);
    vec3 dye=i==0?vec3(.0,.5,.84):i==1?vec3(.83,.0,.32):i==2?vec3(1.,.82,.0):vec3(.012,.013,.03);
    col*=mix(vec3(1),dye,ink);
  }
  // The title: one drawing on three plates, each in its own place.
  vec4 lr=logoAt(at[0]+uRest),lg=logoAt(at[1]-uRest),lb=logoAt(at[2]+vec2(-uRest.y,uRest.x)*.6);
  vec3 print=col;
  col=vec3(lr.r+col.r*(1.-lr.a),lg.g+col.g*(1.-lg.a),lb.b+col.b*(1.-lb.a));
  // Far apart one sees what each plate really prints: a cyan, a magenta and a yellow title, over one another.
  float any=max(lr.a,max(lg.a,lb.a));
  vec3 face=vec3(lr.a,lg.a,lb.a)*mix(vec3(.12),vec3(1),smoothstep(vec3(.06),vec3(.3),vec3(lr.r,lg.r,lb.r)));
  vec3 bare=mix(vec3(1),vec3(0.,.55,.9),face.x)*mix(vec3(1),vec3(.9,.0,.3),face.y)*mix(vec3(1),vec3(1.,.8,.0),face.z);
  bare=mix(vec3(.02,.02,.06),bare,smoothstep(.1,.7,max(face.x,max(face.y,face.z))));
  col=mix(col,mix(print,bare,any),uApart);
  // To the right the page thins out into single dots, and the picture stands behind them.
  float there=1.-smoothstep(uEdge.x,uEdge.y,uJoin.z*p.x+uJoin.w*p.y+big.x*30.);
  // What the hand and the clicks do is also printed where the page has ended.
  there=max(there,max(.75*mark,.85*max(ring.x,max(ring.y,ring.z)))*uSpill);
  vec2 q=polar(p); q.y-=uFall[3];
  float a=max(dots(q,turns[3],there*1.02,px*uView.z)*smoothstep(.0,.05,there),bang*inside(edge2));
  a*=mix(smoothstep(3.,26.,s.people),1.,uPhone);
  return vec4(col,max(a,any));
}`;
