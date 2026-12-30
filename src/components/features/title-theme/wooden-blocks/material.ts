/**
 * The porch of the picture going on to the left, and nine worn painted blocks on it, each traced as a real solid.
 * World: one block = 1, y up from the boards, z towards us; the eye sits at (0, uCam.w, DEEP).
 */
export const BLOCKS = 9;
/** From the eye to the row, in blocks. */
export const DEEP = 9;

const GLYPHS = `
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
/** Part of a circle: its middle points to angle m, it opens h to both sides. */
float bow(vec2 p,vec2 c,float r,float m,float h){p-=c;p=vec2(sin(m)*p.x-cos(m)*p.y,cos(m)*p.x+sin(m)*p.y);p.x=abs(p.x);
  vec2 e=vec2(sin(h),cos(h));return e.y*p.x>e.x*p.y?length(p-e*r):abs(length(p)-r);}
/** Distance to sign g on a face, p from -.5 to .5, up is up. 0 T 1 O 2 Y 3 S 4 R 5 three 6 L 7 N 8 G 9 star 10 heart 11 sun */
float sign_(vec2 p,int g){
  const float W=.074;
  if(g==0)return min(min(seg(p,vec2(-.2,.2),vec2(.2,.2)),seg(p,vec2(0.,.2),vec2(0.,-.21))),min(min(seg(p,vec2(-.215,.2),vec2(-.215,.13)),seg(p,vec2(.215,.2),vec2(.215,.13))),seg(p,vec2(-.075,-.22),vec2(.075,-.22))))-W;
  if(g==1)return abs(length(p*vec2(1.,.94))-.182)-W-.004;
  if(g==2)return min(min(seg(p,vec2(-.2,.215),vec2(0.,-.02)),seg(p,vec2(.2,.215),vec2(0.,-.02))),min(seg(p,vec2(0.,-.02),vec2(0.,-.21)),seg(p,vec2(-.07,-.22),vec2(.07,-.22))))-W;
  if(g==3)return min(bow(p,vec2(0.,.108),.113,2.45,2.15),bow(p,vec2(0.,-.113),.12,-.69,2.15))-W;
  if(g==4)return min(min(seg(p,vec2(-.145,.215),vec2(-.145,-.22)),min(seg(p,vec2(-.145,.215),vec2(.03,.215)),seg(p,vec2(-.145,-.012),vec2(.03,-.012)))),min(bow(p,vec2(.03,.1015),.1135,0.,1.571),seg(p,vec2(.02,-.02),vec2(.165,-.22))))-W;
  if(g==5)return min(bow(p,vec2(-.01,.108),.11,.45,2.1),bow(p,vec2(-.01,-.115),.125,-.45,2.1))-W;
  if(g==6)return min(seg(p,vec2(-.12,.215),vec2(-.12,-.215)),seg(p,vec2(-.12,-.215),vec2(.16,-.215)))-W;
  if(g==7)return min(min(seg(p,vec2(-.165,-.215),vec2(-.165,.215)),seg(p,vec2(.165,-.215),vec2(.165,.215))),seg(p,vec2(-.165,.215),vec2(.165,-.215)))-W;
  if(g==8)return min(bow(p,vec2(0.),.19,3.3,2.45),min(seg(p,vec2(.185,-.03),vec2(.05,-.03)),seg(p,vec2(.185,-.03),vec2(.16,-.12))))-W;
  if(g==9){float a=atan(p.x,p.y),k=1.2566;a=mod(a+k*.5,k)-k*.5;vec2 q=length(p)*vec2(abs(sin(a)),cos(a));vec2 d=vec2(sin(.628),cos(.628))*.128-vec2(0.,.31);return dot(q-vec2(0.,.31),normalize(vec2(-d.y,d.x)))-.018;}
  if(g==10){p.x=abs(p.x);p=(p+vec2(0.,.25))/.53;float d=p.y+p.x>1.?length(p-vec2(.25,.75))-.3536:sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);return d*.53;}
  float a=atan(p.y,p.x);float r=length(p);return min(r-.14,max(abs(r-.235)-.045,abs(sin(a*5.))*r-.05));
}
`;

const SOLIDS = `
vec3 into(vec4 q,vec3 v){vec3 w=2.*cross(-q.xyz,v);return v+q.w*w+cross(-q.xyz,w);}
vec3 outOf(vec4 q,vec3 v){vec3 w=2.*cross(q.xyz,v);return v+q.w*w+cross(q.xyz,w);}
/** The worn cube: round edges, with bites out of them that differ along every edge. */
float cube(vec3 p,float id){
  vec3 a=abs(p);vec3 q=a-.452;
  float d=length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.048;
  float near=a.x+a.y+a.z-min(a.x,min(a.y,a.z));
  if(near>.84){
    float n=textureLod(uRelief,vec2(dot(p,vec3(.33,.19,-.27)),dot(p,vec3(-.16,.31,.24)))+id*vec2(.137,.31),1.).r;
    d+=smoothstep(.84,.95,near)*(smoothstep(.55,.78,n)*.052+(n-.4)*.016);
  }
  return d;
}
vec3 cubeNormal(vec3 p,float id){
  vec3 n=vec3(0.);
  for(int i=ZERO;i<4;i++){vec3 e=.5773*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.);n+=e*cube(p+e*.007,id);}
  return normalize(n);
}
/** How much sun reaches q (soft at the edges, softer farther off) and how open it lies. */
vec2 lightAt(vec3 q,int self){
  float sun=1.,open=1.;
  for(int i=ZERO;i<${BLOCKS};i++){
    if(i==self)continue;
    vec3 c=uBox[i].xyz-q;
    float along=dot(c,SUN);
    if(length(c)<1.5){vec3 b=abs(into(uTurn[i],-c))-.5;open*=1.-.62*exp(-6.5*max(0.,length(max(b,0.))));}
    if(along<-.6||length(c-SUN*along)>1.25)continue;
    vec3 ro=into(uTurn[i],-c),m=1./into(uTurn[i],SUN),k=abs(m)*.485,t1=-m*ro-k,t2=-m*ro+k;
    float tn=max(t1.x,max(t1.y,t1.z)),tf=min(t2.x,min(t2.y,t2.z));
    if(tf<0.)continue;
    float w=.05+.13*max(0.,tn);
    sun*=1.-smoothstep(-w,w,tf-max(tn,0.));
  }
  return vec2(sun,open);
}
int faceSign(int id,int f){
  if(f==0)return id<3?id:id==3?3:id==4?0:id==5?1:id==6?4:id==7?2:5;
  if(f==1)return id==0?9:id==1?10:id==2?9:id==3?3:id==4?1:id==5?6:id==6?1:id==7?7:8;
  return 9+(id+f)%3;
}
vec3 paintOf(int id,int part){
  // Body and sign, linear.
  if(id==8)return part==0?vec3(.80,.40,.018):vec3(.012,.085,.42);
  if(id<3)return part==0?vec3(.013,.10,.46):vec3(.93,.56,.035);
  return part==0?vec3(.52,.018,.012):vec3(.95,.62,.06);
}
/** One block at the point where the ray meets it. */
vec3 block(int i,vec3 w,vec3 rd){
  float id=float(i);
  vec3 l=into(uTurn[i],w-uBox[i].xyz),n=cubeNormal(l,id),a=abs(l);
  int f; vec2 u; vec3 right,up;
  if(a.z>=a.x&&a.z>=a.y){f=l.z>0.?0:2;right=vec3(l.z>0.?1.:-1.,0.,0.);up=vec3(0.,1.,0.);}
  else if(a.y>=a.x){f=l.y>0.?1:3;right=vec3(1.,0.,0.);up=vec3(0.,0.,l.y>0.?-1.:1.);}
  else{f=l.x>0.?4:5;right=vec3(0.,0.,l.x>0.?-1.:1.);up=vec3(0.,1.,0.);}
  u=vec2(dot(l,right),dot(l,up));
  float edge=.5-max(abs(u.x),abs(u.y)),flatness=smoothstep(.80,.985,max(abs(n.x),max(abs(n.y),abs(n.z))));
  vec4 rough=textureLod(uRelief,u*.36+vec2(id*.37+float(f)*.21,id*.19),0.),fine=textureLod(uRelief,u*1.35+vec2(id*.71,float(f)*.43),0.);
  int g=faceSign(i,f);
  // A raised frame, a sunk panel, a raised sign.
  vec2 h=vec2(.006,0.);
  vec3 s=into(uTurn[i],SUN);vec2 su=vec2(dot(s,right),dot(s,up));
  // The sign here, a step to the right, a step up, and towards the sun.
  vec4 four=vec4(0.);
  for(int j=ZERO;j<4;j++){vec4 on=vec4(j==0,j==1,j==2,j==3);four+=on*sign_(u+vec2(on.y,on.z)*h.x+su*on.w*.045,g);}
  float d=four.x,dx=four.y-d,dy=four.z-d;
  float rise=smoothstep(.022,-.012,d),ramp=rise*(1.-rise)*4.;
  float rim=smoothstep(.098,.078,edge),rimRamp=rim*(1.-rim)*4.;
  vec2 lean=vec2(dx,dy)/h.x*ramp*.95;
  vec2 to=abs(u.x)>abs(u.y)?vec2(sign(u.x),0.):vec2(0.,sign(u.y));
  lean-=to*rimRamp*.8;
  vec3 grain=l.zxy;
  float ring=noise(vec2(l.y*9.+l.z*4.+rough.r*2.,l.x*1.3+id*7.)),fibre=noise(vec2((l.y*31.+l.z*17.)*2.2,l.x*5.+id*3.));
  vec2 bump=(fine.gb-.5)*.22;
  vec3 nl=normalize(n+(right*(lean.x+bump.x)+up*(lean.y+bump.y))*flatness);
  vec3 wn=outOf(uTurn[i],nl),sm=outOf(uTurn[i],n);
  // Paint, worn off where hands and floors rub.
  float inFace=rim>.5||rise>.5?1.:0.;
  float rub=smoothstep(.07,.01,edge)*.34+smoothstep(.95,.78,max(abs(n.x),max(abs(n.y),abs(n.z))))*.34+ramp*.16+rimRamp*.12;
  float wear=smoothstep(.50,.64,rub+(rough.r-.5)*1.25+(fine.r-.5)*.75-(i==8?.22*rise:0.));
  float scratch=smoothstep(.045,.0,abs(fract((u.x*.8+u.y*.33+rough.r*.09)*2.3+id*.31)-.5))*smoothstep(.55,.7,textureLod(uRelief,u*.21+id*.17,0.).r)*step(.5,inFace);
  wear=max(wear,scratch*.8);
  vec3 wood=mix(vec3(.50,.27,.105),vec3(.70,.44,.20),ring)*(.78+.32*fibre);
  vec3 body=paintOf(i,0),mark=paintOf(i,1);
  vec3 c=mix(body,mark,smoothstep(.012,-.004,d));
  c*=.86+.26*rough.r+.10*fine.r;
  c=mix(c,wood*mix(.8,1.08,fine.r),wear);
  // Years of dirt lie in the corners of the sunk panel.
  c*=1.-.5*smoothstep(.07,.0,d)*(1.-rise)*(1.-.4*wear)-.42*smoothstep(.13,.095,edge)*(1.-rim);
  // The raised sign throws its own small shadow.
  float shady=smoothstep(.0,.016,four.w)+rise;
  vec2 li=lightAt(w+sm*.02,i);
  float sun=max(0.,dot(wn,SUN))*li.x*mix(.45,1.,clamp(shady,0.,1.));
  float floor_=mix(.55,1.,smoothstep(0.,.55,w.y));
  vec3 sky=mix(vec3(.24,.18,.12),vec3(.42,.46,.56),wn.y*.5+.5)*li.y*floor_;
  vec3 half_=normalize(SUN-rd);
  float gloss=(1.-wear)*(.6+.5*fine.r);
  float shine=pow(max(0.,dot(wn,half_)),46.)*.55*gloss*li.x;
  float veil=pow(1.-max(0.,dot(wn,-rd)),4.)*.16*gloss;
  return c*(sky+vec3(1.55,1.27,.88)*sun*1.28)+vec3(1.,.88,.66)*shine+vec3(.5,.42,.3)*veil*li.y;
}
`;

const PORCH = `
/** The roof keeps the sun from the upper left; leaves hang into its edge. 1 in the light. */
float leaves(vec2 p){
  float a=textureLod(uRelief,p/900.+uSway*vec2(.012,.004),3.).r-.5,b=textureLod(uRelief,p/330.+uSway*vec2(-.02,.01),2.).r-.5;
  return smoothstep(-120.,150.,p.x*.62+p.y*.78-250.+a*520.+b*190.);
}
vec3 srgb(vec3 c){return pow(c/255.,vec3(2.2));}
vec3 siding(vec2 p,float y){
  float k=(y-62.)/68.,f=fract(k),row=floor(k);
  float g=textureLod(uRelief,vec2(p.x/900.+row*.37,p.y/90.),0.).r,blot=textureLod(uRelief,vec2(p.x/420.+row*.21,p.y/300.),1.).r;
  vec3 c=mix(srgb(vec3(196.,128.,40.)),srgb(vec3(253.,201.,86.)),smoothstep(-.05,.8,f));
  c*=1.-.62*smoothstep(.075,.0,f)-.12*smoothstep(.22,.05,f);
  c*=1.+.25*smoothstep(.955,.985,f);
  return c*vec3(1.,.86,.72)*(.84+.24*g+.2*blot);
}
vec3 boards(vec3 q){
  float across=q.x/1.32,id=floor(across),f=fract(across);
  float g=noise(vec2(q.x*26.+sin(q.z*1.7+id)*1.2,q.z*1.1+id*9.)),g2=noise(vec2(q.x*70.,q.z*2.6+id*5.));
  vec3 c=mix(srgb(vec3(150.,120.,88.)),srgb(vec3(206.,174.,134.)),g*.7+.3*g2)*(.86+.22*hash(vec2(id,3.)));
  return c*(1.-.72*smoothstep(.03,.0,min(f,1.-f)));
}
vec3 plank(vec2 p,float seed,vec3 a,vec3 b){
  float bend=textureLod(uRelief,vec2(p.x/640.+seed,p.y/330.),1.).r*22.;
  float g=noise(vec2(p.x/190.+seed*9.,(p.y+bend)/3.6)),g2=noise(vec2(p.x/60.,(p.y+bend)/1.5));
  return mix(a,b,g*.72+.28*g2);
}
`;

export const MATERIAL = `
const vec3 SUN=normalize(vec3(.46,.86,.62));
${GLYPHS}${SOLIDS}${PORCH}
vec4 material(Surface s){
  vec2 p=s.p;
  float f=uCam.z,high=uCam.w;
  vec3 ro=vec3(0.,high,${DEEP}.),rd=vec3((p.x-uCam.x)/f,-(p.y-uCam.y)/f,-1.);
  // Down the picture, counted as in its 720 lines; on a phone the porch has one more step, and the blocks stand on it.
  float y=uDeck.x+(p.y-uMap.x)*uMap.y;
  // What is seen of the picture itself begins at uSeam.x.
  float skirt=smoothstep(446.,456.,y)*smoothstep(520.,512.,y);
  float seam=uSeam.x-skirt*uSeam.w;
  // On the wall it comes in slowly, below at once: there a block stands before the edge.
  bool cased=uSeam.w<=0.;
  float soft=cased?(y<uDeck.x?2.:70.):uSeam.y+70.*smoothstep(250.,150.,y)+95.*smoothstep(526.,552.,y);
  float pic=smoothstep(seam-(cased?0.:(soft-uSeam.y)*.4),seam+soft,p.x);
  if(uPhone>.5)pic=1.-smoothstep(uMap.x-1.,uMap.x+1.,p.y);
  // The light goes down to the left and towards the texts.
  float dim=mix(.34,1.,smoothstep(uSeam.x-uSeam.z,uSeam.x-40.,p.x));
  vec3 c;
  float spots=leaves(p);
  vec2 li=vec2(1.);
  if(y<uDeck.x){
    c=siding(p,y);
    float base=smoothstep(uDeck.x-46.,uDeck.x,y);
    // Where the still begins in the middle of the door, the door gets its white frame.
    float e=uSeam.x-p.x;
    if(cased&&e>-1.&&e<44.){
      float inFrame=smoothstep(40.,38.,e);
      vec3 white=srgb(vec3(246,232,190))*(.80+.22*textureLod(uRelief,p/vec2(120.,700.),0.).r)*(1.-.45*smoothstep(5.,0.,e)-.30*smoothstep(33.,38.,e)-.25*smoothstep(3.,0.,abs(e-14.)));
      c=mix(c*(1.-.45*smoothstep(44.,39.,e)),white,inFrame);
    }
    c*=1.-.5*base*base;
  } else if(y<uDeck.y){
    float t=high*f/max(1.,p.y-uCam.y);
    vec3 q=ro+rd*t;
    li=lightAt(vec3(q.x,.002,q.z),-1);
    float nose=smoothstep(uDeck.y-37.,uDeck.y-35.,y);
    c=mix(boards(vec3((p.x-uStillAt.x-uStillAt.z*.5)*t/f,0.,q.z)),plank(p,.3,srgb(vec3(150.,122.,92.)),srgb(vec3(204.,176.,138.))),nose);
    c*=1.-.6*smoothstep(3.,0.,abs(y-uDeck.y+36.));
    c*=1.-.55*smoothstep(uDeck.x+14.,uDeck.x,y);
    c*=mix(vec3(.40,.44,.56),vec3(1.),li.x)*li.y;
  } else if(y<uDeck.z){
    c=plank(p,.7,srgb(vec3(214.,150.,62.)),srgb(vec3(252.,203.,112.)))*(1.-.35*smoothstep(uDeck.z-10.,uDeck.z,y));
  } else {
    c=plank(p,.1,srgb(vec3(126.,72.,20.)),srgb(vec3(196.,128.,54.)))*(1.-.62*smoothstep(uDeck.z+34.,uDeck.z,y));
  }
  float lightHere=mix(dim*.62,mix(dim,1.,.38),spots);
  c*=mix(lightHere,1.,smoothstep(uSeam.x-150.,uSeam.x,p.x));
  c*=1.-.40*smoothstep(130.,20.,p.y)*(1.-pic);
  if(pic>.001)c=mix(c,still(p,0.)*mix(1.,min(li.x*.45+.55,li.y),step(uDeck.x,y)*step(y,uDeck.y)),pic);
  // One large shade under the texts.
  c*=mix(uShade,1.,smoothstep(8.,150.,s.text));
  // The blocks: the two nearest at this pixel, the edge of the first lets the second through.
  int i1=-1,i2=-1; float t1=1e3,t2=1e3,a1=0.,a2=0.;
  for(int i=ZERO;i<${BLOCKS};i++){
    vec4 r=uRect[i];
    if(p.x<r.x||p.y<r.y||p.x>r.z||p.y>r.w)continue;
    vec3 o=into(uTurn[i],ro-uBox[i].xyz),d=into(uTurn[i],rd);
    vec3 m=1./d,k=abs(m)*.515,n=m*o;
    float tn=max(-n.x-k.x,max(-n.y-k.y,-n.z-k.z)),tf=min(-n.x+k.x,min(-n.y+k.y,-n.z+k.z));
    if(tn>tf)continue;
    float t=tn,least=1e3,at=tn,id=float(i),size=length(d),px=uView.z*f;
    for(int j=ZERO;j<22;j++){
      float e=cube(o+d*t,id);
      if(e*px/t<least){least=e*px/t;at=t;}
      if(e<.0012||t>tf)break;
      t+=e*.92/size;
    }
    float cover=clamp(1.05-least,0.,1.);
    if(cover<=0.)continue;
    if(at<t1){t2=t1;i2=i1;a2=a1;t1=at;i1=i;a1=cover;}
    else if(at<t2){t2=at;i2=i;a2=cover;}
  }
  float solid=0.;
  if(i1>=0){
    vec3 ray=normalize(rd);
    for(int k=a1<.999&&i2>=0?0:1;k<2;k++){float a=k==0?a2:a1;c=mix(c,block(k==0?i2:i1,ro+rd*(k==0?t2:t1),ray),a);solid=max(solid,a);}
  }
  float out_=1.-smoothstep(uEnd.x,uEnd.y,p.x);
  // On a phone the picture stays the page's own at the top.
  float low=(1.-smoothstep(uEnd.z,uEnd.w,p.y))*mix(1.,smoothstep(40.,100.,p.y),uPhone);
  return vec4(c,max(out_*low,solid));
}`;

export const UNIFORMS = {
  uBox: `vec4[${BLOCKS}]`, uTurn: `vec4[${BLOCKS}]`, uRect: `vec4[${BLOCKS}]`,
  uCam: "vec4", uSeam: "vec4", uDeck: "vec3", uMap: "vec2", uEnd: "vec4", uSway: "float", uShade: "float",
} as const;
