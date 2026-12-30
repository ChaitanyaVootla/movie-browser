import { BOXES, FLOOR, TABLE_BOXES } from "./room";

/** Distances from the eye, units: the pane, the lamp, the back wall. */
export const PANE_Z = 800;
export const LAMP_Z = 1250;
const BACK_Z = 1700;

/**
 * A police mirror: a pane with a breath of silver on it, in a steel frame, in the still's own plaster. What one sees in it is only a
 * question of light: where our side is brighter it mirrors the picture, where the red lamp behind it stands one looks through into a
 * room. The title is sandblasted into the silver, so it is white by our light and red by that of the other side.
 */
export const MATERIAL = `
const float PZ=${PANE_Z}.,LZ=${LAMP_Z}.,BZ=${BACK_Z}.,FL=${FLOOR}.;
const vec3 RED=vec3(1.,.042,.03),HOT=vec3(1.,.36,.16);
vec4 rough(vec2 u){return textureLod(uRelief,u,1.5);}
/** One box: how far along the ray, 1e5 = missed. */
float slab(vec3 o,vec3 d,vec3 c,vec3 h,out vec3 n){
  vec3 m=1./d,a=m*(o-c),k=abs(m)*h,t1=-a-k,t2=-a+k; float tn=max(max(t1.x,t1.y),t1.z),tf=min(min(t2.x,t2.y),t2.z);
  n=-sign(d)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz); return tn>tf||tn<0.?1e5:tn;
}
vec3 turned(vec3 v,vec2 cs){return vec3(cs.x*v.x-cs.y*v.z,v.y,cs.y*v.x+cs.x*v.z);}
/** Nearest piece of furniture on the ray; table and chair each stand in their own turn. */
float things(vec3 o,vec3 d,out vec3 n){
  float t=1e5; n=vec3(0.);
  vec3 o1=turned(o-uStand[0],uTurned.xy),d1=turned(d,uTurned.xy)+1e-5,o2=turned(o-uStand[1],uTurned.zw),d2=turned(d,uTurned.zw)+1e-5;
  for(int i=ZERO;i<${BOXES.length};i++){
    bool b=i>=${TABLE_BOXES}; vec3 m; float a=slab(b?o2:o1,b?d2:d1,uBox[2*i],uBox[2*i+1],m);
    if(a<t){t=a; n=turned(m,b?vec2(uTurned.z,-uTurned.w):vec2(uTurned.x,-uTurned.y));}
  } return t;
}
/** How bright the lamp makes the air at q (units on the pane). */
float haze(vec2 q,float power){
  vec2 l=q-(uEye.xy+(uLamp.xy-uEye.xy)*PZ/LZ); float c=cos(uLamp.z),s=sin(uLamp.z); l=vec2(c*l.x-s*l.y,s*l.x+c*l.y);
  float a=abs(atan(l.x,l.y+26.)),r=length(l),fan=smoothstep(1.12,.35,a)*smoothstep(-14.,20.,l.y);
  vec2 w=vec2(uSmoke*9.,-uSmoke*4.);
  float smoke=.45+.75*noise((q+w)*.021)+.35*noise((q-w*1.7)*.055);
  return power*(fan*smoke*(.03+.8*exp(-r/64.))+.75*exp(-r/16.));
}
/** The other side. */
vec3 room(vec2 q,float power){
  vec3 o=vec3(uEye.xy,0.),d=vec3(q-uEye.xy,PZ)+1e-4,n,lamp=vec3(uLamp.xy,LZ),A;
  float wall=(d.x>0.?520.-o.x:-700.-o.x)/d.x,level=(d.y>0.?FL-o.y:-230.-o.y)/d.y,back=BZ/d.z,t=min(wall,min(level,back)),f=things(o,d,n);
  vec3 h=o+d*min(t,f); bool thing=f<t; vec2 u;
  if(!thing){
    if(t==back){n=vec3(0.,0.,-1.);u=h.xy;} else if(t==level){n=vec3(0.,-sign(d.y),0.);u=h.xz;} else {n=vec3(-sign(d.x),0.,0.);u=h.zy;}
  } else u=h.xz+h.yy*.3;
  vec4 a=rough(u/410.),b=rough(u/96.+.3);
  if(thing) A=vec3(.42+.2*b.r)*(n.y<-.5?1.5:1.);
  else if(t==level) A=vec3(.3+.16*a.r+.1*b.r)*(.6+.4*smoothstep(0.,2.5,abs(mod(u.x+800.,130.)-65.)-1.));
  else {
    // Tiles up to the shoulder, old paint above.
    vec2 g=abs(mod(u+vec2(900.),vec2(64.,44.))-vec2(32.,22.)); float joint=smoothstep(30.4,31.6,g.x)+smoothstep(20.4,21.6,g.y),low=step(130.,h.y);
    A=mix(vec3(.36+.3*a.r),vec3(.5+.16*hash(floor((u+900.)/vec2(64.,44.))))*(1.-.6*min(joint,1.)),low)*(1.-.75*smoothstep(4.,1.,abs(h.y-130.)));
  }
  vec3 L=lamp-h; float r=length(L); L/=r;
  float spot=smoothstep(.3,.8,dot(-L,vec3(-sin(uLamp.z),cos(uLamp.z),0.))),fall=1./(1.+r*r/52000.),shade=1.;
  vec3 m; if(spot>0.&&things(h+n*1.5+L,L,m)<r-60.) shade=.06;
  vec3 V=normalize(-d); float gloss=pow(max(dot(n,normalize(L+V)),0.),thing?26.:46.)*(thing?1.2:.7);
  float lit_=spot*fall*shade*power;
  return RED*A*(lit_*max(dot(n,L),0.)*7.5+.05*power+.012)+HOT*gloss*lit_*1.6;
}

vec4 material(Surface s){
  float K=uPane.w; vec2 q=(s.p-uFrom)/K; float ink=s.ink/K;
  vec4 big=relief(s.p,430.*K),fine=relief(s.p+61.,120.*K);
  vec2 lens=vec2(0);
  // A knock: the pane shivers, and what it mirrors with it.
  float far=length(s.p-uKnock.xy)/K,wave=uKnock.w*exp(-pow((far-uKnock.z)/34.,2.));
  lens=(s.p-uKnock.xy)/max(far*K,1.)*sin((far-uKnock.z)*.13)*wave*13.;

  // How much light there is behind the glass here.
  vec2 at=uEye.xy+(uLamp.xy-uEye.xy)*PZ/LZ; float dx=q.x-at.x-(q.y-at.y)*tan(-uLamp.z)*.8;
  float mine=uLamp.w*exp(-dx*dx/(128.*128.)),swept=smoothstep(.4,4.6,-s.press+big.x*1.4+fine.x*.8);
  float b=max(max(mine,uFlood),swept*.95),see=smoothstep(.1,.62,b);

  float word=inside(s.ink);
  vec3 letters=vec3(0);
  {
    float e=1.6; vec2 g=vec2(inkAt(s.p+vec2(e,0))-inkAt(s.p-vec2(e,0)),inkAt(s.p+vec2(0,e))-inkAt(s.p-vec2(0,e)))/(2.*e);
    float lip=smoothstep(-2.2,-.3,ink),grain=hash(floor(s.p*2.))-.5;
    vec3 white=vec3(.8,.83,.77)*uFront.x*(1.-.2*smoothstep(uInk.y,uInk.y+uInk.w,s.p.y)+.1*big.x+.05*grain);
    float hot=exp(-pow(length((q-at)*vec2(1.,.8))/86.,2.))*uLamp.w;
    vec3 red=mix(vec3(1.,.017+.012*uFlood,.012+.008*uFlood),vec3(1.,.2,.07),min(1.,hot*.8))*(.5+.5*see)*(.94+.1*fine.x+.08*grain);
    letters=mix(white,red,see*(1.-.03*uFront.x));
    letters*=1.+lip*.16*dot(g,normalize(uSun.xy));
    letters+=vec3(1.,.93,.82)*uCross.z*.6;
  }
  if(uPane.x<.5) return vec4(letters,word);

  // The steel round the pane.
  vec2 lo=vec2(-60.,uHangs.x),hi=uHangs.zy; vec2 c=(lo+hi)*.5,half_=(hi-lo)*.5,off=abs(s.p-c)-half_;
  float rim=(length(max(off,0.))+min(max(off.x,off.y),0.))/K,FW=15.;
  vec3 col; float A=1.;

  if(rim<0.){
    vec2 p=s.p+lens*K;
    vec3 seen=vec3(0.);
    float inner=haze(q,uLamp.w);
    if(b>.03||uLamp.w>.02) seen=room(q,mix(uLamp.w,max(uLamp.w,1.),swept)*(1.+.7*swept)+uFlood*.1);
    // What the lamp does not reach stays dark, but the hand's own light finds it.
    seen+=RED*swept*(.05+.09*big.x);
    seen=seen*mix(.5,1.25,see)+mix(RED,HOT,min(1.,inner*.75))*inner*.8;

    // The mirrored picture: whoever stands before the glass.
    vec2 f=vec2(uFace.x-p.x,p.y-uFace.y),a1=uMan.xy+f/uMan.z,a2=uMan2.xy+f/uMan2.z,two=vec2(4.6,1.6)*K;
    vec3 m1=still(a1,.8)*.86+still(a1-two,2.)*.2,m2=still(a2,.8)*.86+still(a2-two,2.)*.2,m=mix(m1,m2,uFront.y);
    vec3 none=still(uStillAt.xy+uStillAt.zw*vec2(.37,.4)+f*.5,26.)*.5;
    m=mix(m,none,uFront.z);
    float l=dot(m,vec3(.25,.65,.1)); m=mix(vec3(l),m,.5)*vec3(.74,.95,.84);
    float reach=smoothstep(uFace.x-uFace.z*1.15,uFace.x-uFace.z*.55,s.p.x)*step(uPane.x,1.5);
    vec3 far_=vec3(.026,.034,.029)*(1.+.7*big.x)+still(vec2(uStillAt.x+uStillAt.z*.42,s.p.y),60.)*.05;
    m=mix(far_,m*.74+.004,reach)*uFront.x;
    // The sandblasted letters are doubled in the back of the glass.
    float ghost=inside(inkAt(s.p-vec2(4.,3.)*K));
    m+=vec3(.05,.058,.052)*ghost*uFront.x*(1.-see);
    seen*=1.-.35*ghost*(1.-word);
    col=m*(1.-.95*see)*(1.-.5*min(1.,inner*2.))+seen;
    // The lamp itself: an enamelled bell on its cord.
    vec2 g=(q-at)*LZ/PZ; float cs=cos(uLamp.z),sn=sin(uLamp.z); g=vec2(cs*g.x-sn*g.y,sn*g.x+cs*g.y);
    float px=LZ/PZ/K/uView.z,y=clamp((g.y+42.)/42.,0.,1.),wide=mix(9.,45.,y*y*(.45+.55*y));
    float bell=smoothstep(px,-px,max(abs(g.x)-wide,max(g.y,-42.-g.y)))+smoothstep(px,-px,max(abs(g.x)-1.4,g.y+40.));
    float mouth=length(g/vec2(45.,9.)); 
    vec3 enamel=vec3(.035,.006,.005)+HOT*.16*uLamp.w*smoothstep(-9.,0.,g.y)+vec3(.05,.055,.05)*smoothstep(.75,.3,abs(g.x/wide+.45))*uFront.x;
    float there=smoothstep(.02,.25,max(uLamp.w,uFlood));
    col=mix(col,enamel,min(bell,1.)*there);
    col=mix(col,vec3(1.,.62,.36)*(.25+1.5*uLamp.w*smoothstep(1.1,.2,mouth)),smoothstep(1.+px/9.,1.-px/9.,mouth)*there);
    // Two beams cross in the smoke.
    vec2 x=(s.p-uCross.xy)/K; float smoke=.62+.6*noise(q*.03+uSmoke*.3)+.25*noise(q*.09);
    for(int i=ZERO;i<2;i++){
      vec2 n_=i==0?vec2(.77,-.64):vec2(.77,.64); float dd=abs(dot(x,n_)),along=x.y,go=i==0?uCross.z:uCross.w;
      float head=smoothstep(0.,60.,go*420.-190.-along);
      col+=vec3(1.,.93,.78)*(exp(-dd*dd/210.)*.5+smoothstep(13.,8.,dd)*.16)*head*step(.01,go)*smoke*mix(1.25,.7,clamp(along/240.+.5,0.,1.))*min(1.,go*3.);
    }
    // Old glass: a slanting sheen, wiping marks, dust in the corner.
    float sheen=smoothstep(.0,.5,sin((s.p.x*.8+s.p.y)/K*.0155+1.2)-.55);
    col+=vec3(.016,.021,.018)*sheen*uFront.x+vec3(.02)*smoothstep(.55,1.,fine.x+big.x*.4)*uFront.x*(1.-word);
    col*=1.-.55*smoothstep(-13.,0.,rim);
    // Round the letters it stays calm.
    float shade=max(smoothstep(24.,2.,ink)*.45,smoothstep(70.,0.,ink)*.62*see)*(1.-word);
    col*=1.-shade*(1.-.4*uCross.z);
    // No room for the frame's end: the pane fades out before it reaches anybody.
    if(uPane.x>1.5) A=smoothstep(8.*K,64.*K,s.people+big.x*14.*K)*smoothstep(uHangs.w,uHangs.w-190.*K,s.p.x);
    col=mix(col,letters,word); A=max(A,word);
  } else {
    // Plaster of the still's own wall, further to the left than the still goes.
    vec3 wall=still(vec2(max(s.p.x,uStillAt.x+uStillAt.z*.03),s.p.y),34.);
    float worn=noise(s.p/K*.013+4.),crack=smoothstep(.22,.0,fine.w)*smoothstep(.5,.72,worn);
    wall=wall*(.94+.16*big.x+.13*fine.x+.1*(hash(floor(s.p))-.5))*(1.-.24*crack*smoothstep(uHangs.w-420.*K,uHangs.w-120.*K,s.p.x));
    float left=smoothstep(uHangs.z+30.*K,uInk.x,s.p.x);
    wall*=mix(1.,.42,left);
    wall*=1.-.62*exp(-max(rim-FW,0.)/15.)*(s.p.y>c.y?1.:.7);
    wall+=RED*b*.075*exp(-(rim-FW)/42.)*step(c.y,s.p.y);
    wall*=mix(.3,1.,smoothstep(0.,80.*K,s.text+14.*K));
    // Painted steel, worn to the metal on its edges; screws.
    float side=off.x>off.y?1.:0.; vec2 along=side>.5?s.p.yx:s.p.xy; float brushed=noise(vec2(along.x*.03,along.y*2.3)/K);
    vec3 steel=vec3(.075,.088,.078)*(.8+.4*brushed+.3*fine.x);
    float outer=smoothstep(FW-3.2,FW-1.4,rim),in_=smoothstep(3.4,2.,rim);
    float up=side>.5?.65:(s.p.y<c.y?1.:.12),down=side>.5?.25:(s.p.y<c.y?.08:1.);
    steel+=vec3(.36,.36,.31)*outer*up*(.4+.8*brushed)*smoothstep(FW+.3,FW-.5,rim);
    steel=mix(steel,vec3(.008),in_*smoothstep(0.,.8,rim));
    steel+=(vec3(.2,.21,.19)*uFront.x*.5+RED*b*.9)*smoothstep(3.,4.4,rim)*smoothstep(7.5,4.4,rim)*down;
    float step_=112.*K,k=along.x-(side>.5?uHangs.x+34.*K:uHangs.z-40.*K),near_=mod(k+step_*.5,step_)-step_*.5; 
    vec2 sc=vec2(near_/K,rim-FW*.56); float sr=length(sc);
    vec3 screw=vec3(.2,.21,.19)*(.7-.9*dot(sc/3.4,normalize(vec2(-.4,.8)))*(side>.5?1.:s.p.y<c.y?1.:-1.));
    screw*=1.-.85*smoothstep(1.,.5,abs(dot(sc,vec2(.8,.6))));
    steel=mix(steel,vec3(.01),smoothstep(5.,3.6,sr)*.7); steel=mix(steel,screw,smoothstep(3.7,3.1,sr));
    float body=smoothstep(FW+.35,FW-.35,rim);
    col=mix(wall,steel,body);
    // Where the picture's own wall is strong enough it takes over; nothing of ours reaches the people.
    A=smoothstep(uHangs.w,uHangs.w-74.*K,s.p.x+big.x*24.*K)*smoothstep(6.*K,44.*K,s.people+big.x*10.*K);
    if(uPhone>.5) A=smoothstep(uSize.y,uSize.y-60.,s.p.y)*mix(1.,body,step(s.p.y,uHangs.x));
    if(uPane.x>1.5) A=smoothstep(8.*K,64.*K,s.people+big.x*14.*K)*smoothstep(uHangs.w,uHangs.w-190.*K,s.p.x);
    else A=max(A,body*step(s.p.x,uHangs.z+FW*K+1.));
    A*=smoothstep(uSize.y,uSize.y-90.*K,s.p.y);
    col=mix(col,letters,word); A=max(A,word);
  }
  return vec4(col,A);
}`;
