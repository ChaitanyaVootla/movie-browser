import { MARBLE } from "./marble.glsl";

/** How many other marbles lie about when the view is far away. */
export const OTHERS = 9;

/**
 * The still's stars go on behind the title; before them, beside the big letters, stands the marble. Space bends round it and
 * round the hand. `uOut` draws the view back until all of it, picture and title too, is itself inside a marble among others.
 */
export const MATERIAL = `${MARBLE}
float swing(float x,float w){return abs(mod(x+w,2.*w)-w);}

/** Stars and the two men; left of the picture (and outside it) its own free sky goes on, mirrored. */
vec3 space(vec2 p,float blur){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  float own=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
  // The picture has a dark joint in its sky: it is filled with the stars beside it.
  float joint=smoothstep(.405,.42,u.x)*smoothstep(.475,.458,u.x);
  vec2 v=own>.5?u:vec2(swing(u.x,.40),swing(u.y,.92)); v.y=clamp(v.y,.004,.996);
  vec3 c=still(uStillAt.xy+v*uStillAt.zw,blur);
  return mix(c,max(c,still(uStillAt.xy+vec2(v.x-.10,v.y)*uStillAt.zw,blur)),joint*own);
}

/** Which way a letter has been knocked, at p. */
float shove(vec2 p){float x=(p.x-uInk.x)/uInk.z,big=smoothstep(.765,.755,(p.y-uInk.y)/uInk.w);return big*(x<.457?uJolt.x:x<.647?uJolt.y:uJolt.z);}

vec4 material(Surface s){
  float px=1./uView.z;
  // --- the view: near, or drawn back out of a marble
  vec2 mid=uFar.xy,off=s.p-mid; float R=uFar.z,z=uFar.w,ro=length(off)/R;
  float in_=z>0.?clamp((1.-ro)*R*uView.z+.5,0.,1.):1.;
  float swell=mix(1.,.62+.55*asin(min(ro,.999))/max(ro,.01),smoothstep(0.,.5,z));
  vec2 p=uWorld+off*uZoom*swell;
  float pxs=px*uZoom;
  vec4 mist=relief(p,700.),grit=relief(p+50.,90.);

  // --- which marble: ours (or its picture in the black floor), or one of the others outside
  float fl=uFloor.x,down=step(fl,p.y); vec2 at=vec2(p.x,down>.5?2.*fl-p.y:p.y);
  vec2 q=(at-uBall.xy)/uBall.z; float qr=dot(q,q),glass=0.,rpx=pxs/uBall.z; vec3 arm=vec3(.36,.46,1.),core=vec3(1.,.66,.30); vec4 star=uStar; vec2 blast=uBlast;
  mat3 roll=mat3(uTurn[0],uTurn[1],uTurn[2]); float spin=uSpin.x; vec2 ground=vec2(1e3); vec3 pool=vec3(0.); float far_=0.; vec2 centre=uBall.xy; float rad=uBall.z;
  if(in_<.5){
    q=vec2(9.);
    for(int i=ZERO;i<${OTHERS};i++){
      vec4 m=uOther[i]; vec2 d=(s.p-m.xy)/m.z; float f=float(i),k=fract(f*.37);
      vec3 hue=k<.25?vec3(.25,.85,.70):k<.5?vec3(1.,.38,.45):k<.75?vec3(.62,.40,1.):vec3(.35,.6,1.);
      vec2 g=(s.p-m.xy-vec2(-.5,.92)*m.z)/m.z; if(dot(g*vec2(.8,2.2),g*vec2(.8,2.2))<dot(ground,ground)){ground=g*vec2(.8,2.2);pool=hue*hue;}
      if(dot(d,d)<1.){q=d;rad=m.z;centre=m.xy;rpx=px/m.z;far_=m.w;
        float c=cos(f*2.1+uFar.w*.6),n=sin(f*2.1+uFar.w*.6),c2=cos(f*1.3),n2=sin(f*1.3);
        roll=mat3(c,n,0.,-n,c,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,c2,n2,0.,-n2,c2); spin=f*1.7;
        arm=hue; core=k<.5?vec3(1.,.80,.5):vec3(1.,.58,.32); star=vec4(9.,9.,9.,0.); blast=vec2(0.);}
    }
    qr=dot(q,q); down=0.;
  }
  float r=sqrt(qr); glass=clamp((1.-r)/rpx+.5,0.,1.);

  // --- the sky, bent by the ball and by the hand
  vec2 to=p-uBall.xy; float len=length(to)/uBall.z,ring=(length(p-uWave.xy)-uWave.z)/(26.+uWave.z*.12);
  vec2 bend=-to*.42/(len*len*len+.35)*step(1.,len)+s.slope*24.*(1.-step(.001,z))+normalize(p-uWave.xy+.01)*uWave.w*38.*exp(-ring*ring)*ring;
  vec3 sky=space(p+bend,0.); float lum=max(sky.r,max(sky.g,sky.b));
  float calm=smoothstep(-24.,70.,s.text);
  sky=mix(sky*vec3(.8,.85,1.),sky,.5)+vec3(.006,.007,.026)*smoothstep(-.4,.9,mist.x)*smoothstep(uStillAt.x+260.,uStillAt.x,p.x);
  sky+=vec3(.05,.07,.22)*(.8*exp(-ring*ring)*uWave.w+.05*min(3.,length(s.slope)*2.))*(1.-step(.001,z));
  sky*=mix(.30,1.,max(calm,step(.5,z)));
  // What the galaxy sends out: blue haze in the air round the ball, more when a star dies.
  float lamp=1.+uGlow; vec3 haze=(vec3(.014,.022,.095)+vec3(.030,.017,.004)*exp(-max(0.,len-1.)*4.))*exp(-max(0.,len-1.)*1.7)*lamp+vec3(.35,.5,1.)*uGlow*.035*exp(-len*.42);
  haze*=max(step(.001,z),1.-smoothstep(uEdge.x-90.,uEdge.y-10.,p.x));
  vec3 c=sky+haze*step(1.,len);
  float a=(1.-smoothstep(uEdge.x,uEdge.y,p.x));

  // --- black floor: only what stands on it shows in it
  float d2=max(0.,p.y-fl); vec2 up=vec2(p.x,2.*fl-p.y);
  float lod=1.+d2*.045; vec2 lu=(up-uInk.xy)/uInk.zw; float mir=textureLod(uLogo,clamp(lu,0.,1.),lod).a*step(0.,lu.x)*step(lu.x,1.)*step(0.,lu.y)*step(.0,d2-.01);
  c+=vec3(.42,.46,.60)*mir*.20*exp(-d2/(uInk.w*.085))*mix(.2,1.,calm);
  c*=1.-.8*uOnFloor*exp(-dot((p-vec2(uBall.x,fl))/vec2(uBall.z*.62,uBall.z*.11),(p-vec2(uBall.x,fl))/vec2(uBall.z*.62,uBall.z*.11)));
  c+=(vec3(.10,.14,.42)*lamp+vec3(.26,.15,.05))*uOnFloor*.45*exp(-pow((p.x-uBall.x)/(uBall.z*.85),2.)-pow((p.y-fl-uBall.z*.13)/(uBall.z*.16),2.))*(.6+.5*grit.x);

  // --- the letters: heavy white blocks, lit from the side by the galaxy
  vec2 t=p-vec2(shove(p),0.); vec4 logo=logoAt(t); float ink=inkAt(t),b=max(2.,uInk.w*.022);
  vec2 g=vec2(inkAt(t+vec2(1.5,0.))-inkAt(t-vec2(1.5,0.)),inkAt(t+vec2(0.,1.5))-inkAt(t-vec2(0.,1.5)))/3.;
  vec3 n=normalize(vec3(g*smoothstep(-b,-b*.15,ink)*1.1,1.)),l=normalize(vec3(uBall.xy-t,uBall.z*.55)); float near=1./(1.+pow(max(0.,length(uBall.xy-t)/uBall.z-1.),2.)*1.6);
  vec3 white=vec3(.74,.77,.84)*(.90+.16*dot(n,normalize(vec3(-.45,-.8,.9))))+.05*grit.x*vec3(1.,1.,1.1)*smoothstep(-b,0.,ink);
  white+=(vec3(.24,.32,1.)*.55*lamp+vec3(.55,.32,.10)*.5)*near*(max(0.,dot(n,l))*.75)+vec3(.5,.65,1.)*uGlow*.18*near;
  white*=mix(vec3(1.),vec3(.84,.88,1.02),smoothstep(uInk.y,uInk.y+uInk.w,p.y)*.7);
  float sh=smoothstep(uInk.w*.05,0.,inkAt(t-vec2(-uInk.w*.012,uInk.w*.018)));
  c=mix(c*(1.-.55*sh),white,logo.a); a=max(a,max(logo.a,sh*.55));

  // --- glass
  if(glass>.001){
    float zz=sqrt(max(.0001,1.-min(qr,.9999))); vec3 nn=vec3(q,zz),d=refract(vec3(0.,0.,-1.),nn,.70);
    mat3 tilt=mat3(uTilt[0],uTilt[1],uTilt[2]);
    vec3 deep=depths(roll*nn,roll*d,tilt,spin,arm,core,star,blast);
    deep=1.-exp(-deep*1.75);
    // Towards the rim one looks past it, through the thick glass at what is behind, upside down.
    float rim=smoothstep(.70,.99,r); vec2 pe=centre-q*rad*(.7+1.9*rim*rim); pe=mix(pe,centre+q*rad*(1.35+.5*rim),smoothstep(.90,.99,r));
    vec3 through=(in_>.5?space(pe,2.)+vec3(.70,.74,.85)*textureLod(uLogo,clamp((pe-uInk.xy)/uInk.zw,0.,1.),1.5).a*step(0.,(pe.x-uInk.x)/uInk.z)*step((pe.x-uInk.x)/uInk.z,1.)*step(0.,(pe.y-uInk.y)/uInk.w)*step((pe.y-uInk.y)/uInk.w,1.):vec3(.02,.025,.04));
    vec3 body=vec3(.003,.004,.012)+deep*(1.-.45*rim);
    body=mix(body,through*vec3(.62,.80,.86)*.8+vec3(.008,.016,.024),rim*.72);
    // Green-blue thickness, a dark band and a thin bright one.
    body+=vec3(.05,.12,.15)*smoothstep(.80,.97,r)*.55; body*=1.-.60*smoothstep(.045,.0,abs(r-.955));
    body+=(vec3(.42,.55,.95)*smoothstep(-.2,1.,q.x*.8+q.y*.35)+vec3(.45,.48,.55)*smoothstep(.1,1.,-q.x*.5-q.y*.8))*smoothstep(.018,.0,abs(r-.982))*.8;
    // Mirrored: a tall soft window above left, a low one, the white letters on its left cheek, blue light from the men's side.
    vec3 re=reflect(vec3(0.,0.,-1.),nn); float fr=.045+.85*pow(1.-zz,4.);
    vec2 w=q-vec2(-.40,-.54); w=vec2(.80*w.x-.60*w.y,.60*w.x+.80*w.y); float pane=smoothstep(.235,.195,abs(w.x))*smoothstep(.095,.065,abs(w.y+w.x*w.x*.9));
    float bar=smoothstep(.010,.020,abs(w.x-.02))*smoothstep(.006,.014,abs(w.y+w.x*w.x*.9)); body+=vec3(.62,.74,1.)*pane*bar*(.10+.42*pow(clamp(.5-w.x*1.6-w.y*2.,0.,1.),1.5))*(1.-.35*grit.x*step(.5,in_));
    vec2 w2=q-vec2(.50,.62); w2=vec2(.77*w2.x-.63*w2.y,.63*w2.x+.77*w2.y); body+=vec3(.30,.42,.95)*smoothstep(.30,.10,abs(w2.x))*smoothstep(.045,.0,abs(w2.y+w2.x*w2.x*.75))*.55;
    vec2 pr=vec2(uInk.x+uInk.z*(1.+(re.x+.30)*1.35),uInk.y+uInk.w*(.5+re.y*1.1)); float lr=in_>.5?textureLod(uLogo,clamp((pr-uInk.xy)/uInk.zw,0.,1.),2.5).a*step(uInk.x,pr.x)*step(pr.x,uInk.x+uInk.z)*step(uInk.y,pr.y)*step(pr.y,uInk.y+uInk.w):0.;
    body+=vec3(.75,.80,.95)*lr*(.10+.55*fr);
    body+=vec3(.05,.07,.20)*fr*1.2;
    // Scratches light up where the light grazes them.
    float sc=scars(roll*nn,rpx); body+=vec3(.75,.82,1.)*sc*(.045+.42*pow(max(0.,dot(nn,normalize(vec3(-.45,-.62,.62)))),3.)+.12*rim);
    float smear=smoothstep(.55,.85,noise((roll*nn).xy*5.+3.))*smoothstep(.45,.9,-q.x*.4-q.y*.75); body+=vec3(.10,.11,.13)*smear*.55;
    float show=down>.5?.40*uOnFloor*exp(-d2/(rad*.55))*mix(.35,1.,calm):1.;
    c=mix(c,down>.5?c+body*show:body,glass); a=max(a,glass*(down>.5?show:1.));
  }
  // In front of the picture the bent sky needs the canvas; the men stay the photo's own.
  float close=smoothstep(2.6,1.5,len)*smoothstep(0.,26.,s.people)*(1.-smoothstep(uEdge.y-140.,uEdge.y,p.x)); a=max(a,close);

  // --- outside: a dark ground, other marbles, their light on it
  if(z>0.){
    vec3 o=vec3(.0035,.004,.009)*(1.+.8*mist.x)+vec3(.010,.012,.026)*exp(-dot(off/uSize,off/uSize)*6.);
    o+=pool*exp(-dot(ground,ground)*1.9)*.10; o*=1.-.75*exp(-dot(ground-vec2(.15,-.1),ground-vec2(.15,-.1))*4.);
    vec2 gs=(off-vec2(-.4,.95)*R)/R*vec2(.8,2.4); o+=vec3(.05,.06,.19)*exp(-dot(gs,gs)*2.)*smoothstep(.2,1.,z);
    if(in_<.5) o=mix(o,c*mix(1.,.55,far_),glass);
    // The glass round our own world.
    vec2 k=off/R; float zz=sqrt(max(.0001,1.-min(ro*ro,.9999))),fr=.05+.9*pow(1.-zz,3.5);
    vec3 v=c*mix(1.,.35+.65*smoothstep(1.,.75,ro),z)+z*(vec3(.12,.17,.30)*fr+vec3(.4,.5,.85)*smoothstep(.02,.0,abs(ro-.985))*.7);
    vec2 w=k-vec2(-.42,-.60); w=vec2(.82*w.x-.57*w.y,.57*w.x+.82*w.y); v+=z*vec3(.7,.78,1.)*.30*smoothstep(.27,.22,abs(w.x))*smoothstep(.07,.045,abs(w.y+w.x*w.x*.8));
    c=mix(o,v,in_)*mix(1.,mix(.20,1.,calm),z); a=1.;
  }
  return vec4(c,a*smoothstep(uSize.y+1.,uSize.y-26.,s.p.y));
}`;
