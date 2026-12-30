import { GOES_ON } from "../night-shutters/wide-land.glsl";

/** A big hide drum in torchlight, the title standing on its skin; the jungle behind it, what runs past there, vines. */
export const DRUM_MATERIAL = `${GOES_ON}
vec2 turned(vec2 v,float a){float c=cos(a),n=sin(a);return vec2(c*v.x+n*v.y,-n*v.x+c*v.y);}
/** Css px to an ellipse with half axes r. */
float oval(vec2 p,vec2 r){float k=length(p/r);return k*(k-1.)/max(1e-4,length(p/(r*r)));}
/** How far the skin is up at u (unit disc), css px. */
float skin(vec2 u){
  float h=0.,r2=dot(u,u);
  for(int i=ZERO;i<4;i++){
    vec4 q=uHit[i]; float d=length(u-q.xy),t=q.z,front=smoothstep(0.,.16,t*2.7-d);
    h+=q.w*front*(exp(-t*3.1)*9.*sin(d*21.-t*52.)*exp(-d*1.1)-exp(-t*4.4)*13.*cos(t*27.)*exp(-d*d*2.2));
  }
  h-=uHand.w*9.*exp(-dot((u-uPalm.xy)*vec2(1.,.6),(u-uPalm.xy)*vec2(1.,.6))*34.)*step(dot(uPalm.xy,uPalm.xy),1.);
  return h*(1.-r2*r2);
}
/** Twisted rope: a along it, v across in radii. x light, y there. */
vec2 rope(float a,float v,float r){float st=fract(a/(r*2.3)+v*.42)*2.-1.,round_=sqrt(max(0.,1.-v*v)); return vec2(round_*(.38+.62*sqrt(max(0.,1.-st*st))),smoothstep(1.,.8,abs(v)));}
/** A palm leaf: x there, y towards which side. */
vec2 frond(vec2 p,vec2 root,float way,float L,float bend,float W){
  vec2 q=turned(p-root,way); q.y-=bend*q.x*q.x/L; float t=q.x/L,ay=abs(q.y),gap=L*.052,k=(q.x-ay*.8)/gap,w=W*pow(max(0.,sin(3.1416*clamp(t*.93+.07,0.,1.))),.7)*(.78+.3*hash(vec2(floor(k),sign(q.y)+7.)));
  float f=abs(fract(k)-.5)*gap-gap*.44*(1.-ay/max(1.,w)),on=step(0.,t)*step(t,1.);
  return vec2(max(smoothstep(.8,-.8,f)*step(ay,w),smoothstep(1.,-1.,ay-L*.008*(1.1-t)))*on,sign(q.y));
}
/** The mass that runs by behind the drum: belly and legs, the rest is above the picture. */
float beast(vec2 p,float S){
  float x=(p.x-uBeast.x)/S,y=p.y/S,ph=uBeast.z,belly=y-104.-15.*sin(x*.013+ph)-20.*exp(-pow((x-190.)/90.,2.))+pow(max(0.,abs(x)-240.)*.055,2.),d=max(belly,abs(x)-330.);
  for(int i=ZERO;i<4;i++){float f=float(i),sw=sin(ph+f*1.9),c=-235.+f*62.+step(1.5,f)*205.+sw*.24*max(0.,y-40.); d=min(d,max(abs(x-c)-mix(47.,33.,smoothstep(80.,230.,y))-6.*smoothstep(250.,300.,y),y-330.+26.*max(0.,sw)));}
  return d*S;
}
/** One vine: a along it, its side; x there, y light, z leaf. */
vec3 vine(vec2 p,vec2 root,float way,float L,float amp,float seed,float S){
  vec2 q=turned(p-root,way); float tip=uVine.x*L,a=q.x,f=.0145/S,wob=amp*(1.-.45*uVine.y);
  float mid_=wob*sin(a*f+seed*6.)+wob*.3*sin(a*f*2.7+seed*11.),r=(3.2+5.2*smoothstep(0.,190.*S,tip-a))*S*step(a,tip),v=(q.y-mid_)/max(r,.01);
  float on=smoothstep(1.,.75,abs(v))*step(a,tip)*step(0.,a),light=.35+.65*sqrt(max(0.,1.-v*v))*(.75+.25*sin(a*.6/S+v*2.)); float G=44.*S,id=floor(a/G),leaf=0.,ll=0.;
  float lc=(id+.5)*G,h=hash(vec2(id,seed*31.)),side=h<.5?-1.:1.,size=(12.+9.*fract(h*7.))*S*smoothstep(0.,110.*S,tip-lc); vec2 w=turned(vec2(a-lc,(q.y-wob*sin(lc*f+seed*6.)-wob*.3*sin(lc*f*2.7+seed*11.))*side),.95+.4*fract(h*13.)); w.x-=2.*S;
  float tt=w.x/max(1.,size*2.),lw=size*.62*sin(3.1416*clamp(tt,0.,1.))*(1.-.35*tt); leaf=smoothstep(.7,-.7,abs(w.y)-lw)*step(0.,tt)*step(tt,1.)*step(2.*S,size); leaf*=step(0.,lc); ll=.62+.38*step(0.,w.y)-.3*smoothstep(1.4,.2,abs(w.y))-.12*step(.7,fract((w.x-abs(w.y))/(4.5*S)));
  return leaf>on?vec3(leaf,ll,1.):vec3(on,light,0.);
}
/** What lies on the skin: dry leaves, seeds. */
vec4 thing(vec2 p,vec4 g,int i,float S){
  float air=smoothstep(0.,14.*S,g.z); vec2 v=p-g.xy+vec2(0.,g.z); v.y/=mix(.42,.85,air); v=turned(v,g.w)/(S*1.4); float h=hash(vec2(float(i),3.));
  if(i<8){
    float l=11.+5.*h,t=v.x/l,w=l*.42*(1.-t*t)*(1.+.25*t)+.6*sin(v.x*1.3)*step(abs(t),.8); vec3 c=mix(vec3(.36,.11,.02),mix(vec3(.50,.26,.035),vec3(.15,.22,.03),step(.7,h)),fract(h*9.)); c*=.65+.5*step(0.,v.y); c*=1.-.45*smoothstep(1.,.2,abs(v.y)); c*=1.-.2*step(.65,fract((v.x-abs(v.y))*.42));
    return vec4(c,smoothstep(.7,-.4,abs(v.y)-w)*step(abs(t),1.02));
  }
  float d=length(v)-3.6-1.6*h; return vec4(mix(vec3(.10,.045,.02),vec3(.32,.05,.025),step(.5,h))*(.5+.9*smoothstep(3.,-3.,length(v-vec2(1.6,-2.)))),smoothstep(.7,-.5,d));
}
vec4 material(Surface s){
  float S=uScale; vec2 q=s.p-uShake,C=uDrum.xy,R=uDrum.zw,torch=uTorch.xy; vec3 fire=vec3(1.,.55,.205);
  vec4 r1=relief(s.p,330.*S),r2=relief(s.p*vec2(1.,1.)+77.,88.*S),wrap=relief(vec2(s.p.x,s.p.y)*.8+31.,210.*S);
  // The jungle: the still itself, and left of it its own leaves go on into the dark.
  float past=max(0.,uStillAt.x-s.p.x),fold=past/(uStillAt.z*.085),tri=1.-abs(fract(fold*.5*.72)*2.-1.); vec2 at=vec2(uStillAt.x+3.+tri*uStillAt.z*.075,clamp(s.p.y+floor(fold*.36)*17.*S,uStillAt.y+2.,uStillAt.y+uStillAt.w-3.)); if(past<=0.) at=s.p;
  vec3 on=vec3(0); float soft=past*.022+.01; if(uGoes.y>0.){on=goesOn(s.p,uGoes);at=vec2(on.x,s.p.y);soft=min(5.5,past*.035)+.01;}
  vec3 back=still(at,soft); if(on.z>0.) back=mix(back,still(vec2(on.y,s.p.y),soft),on.z); float reach=length((s.p-torch)*vec2(1.,1.15)); back=mix(back,vec3(dot(back,vec3(.3,.55,.15)))*vec3(.95,1.05,.72),.55*smoothstep(0.,120.,past)); back*=mix(1.,.58+.55*exp(-reach/(340.*S)),smoothstep(0.,60.,past)); back+=fire*uTorch.z*(.050*exp(-reach/(210.*S))+.012*exp(-reach/(560.*S)))*smoothstep(-90.*S,120.*S,past+60.*S);
  float low=smoothstep(uStillAt.y+uStillAt.w*.62,uStillAt.y+uStillAt.w-4.,s.p.y)*uLow; back*=1.-low;
  // Something enormous runs by, between the torch and us only its dark.
  float bd=beast(s.p,S),body_=smoothstep(5.*S,-5.*S,bd)*uBeast.y*smoothstep(0.,40.,s.people),edge_=exp(-abs(bd+7.*S)/(7.*S));
  vec2 bp=(s.p-vec2(uBeast.x,0.))/S; float crease=noise(vec2(bp.x*.035+noise(bp*.03)*2.,bp.y*.17+noise(bp*.05)*3.)),fold2=noise(vec2(bp.x*.11,bp.y*.42)+crease*2.);
  float round2=clamp((beast(s.p-vec2(9.*S,-2.*S),S)-bd)/(9.*S),-1.,1.); vec3 hide_=vec3(.021,.021,.017)*(.45+.9*crease)*(.6+.7*fold2)*(1.+.3*wrap.x)+fire*uTorch.z*exp(-reach/(380.*S))*(.55*edge_*max(0.,-round2)*(.4+crease)+.05*crease*fold2); back=mix(back,hide_,body_*.97*(1.-smoothstep(.22,.6,dot(back,vec3(.4,.5,.1))))*(1.-.75*smoothstep(torch.x+20.*S,torch.x+110.*S,s.p.x)));
  // Palms behind the drum, dark, their edges in the torchlight.
  float sway=uShake.x*.004+uShake.y*.003; vec3 c=back;
  for(int i=ZERO;i<4;i++){
    float f=float(i); vec2 root=i==0?vec2(-24.,58.)*S:i==1?vec2(70.,-34.)*S:i==2?vec2(-40.,262.)*S:vec2(330.,-46.)*S; float way=i==0?.30:i==1?1.02:i==2?-.62:.62,L=(i==0?300.:i==1?230.:i==2?290.:215.)*S;
    vec2 fr=frond(s.p,root,way+sway*(1.+f*.3),L,(i==2?.24:.30),62.*S); vec3 k=vec3(.010,.014,.007)+vec3(.030,.040,.014)*exp(-reach/(420.*S))*(fr.y<0.?1.3:.45)+fire*.06*exp(-reach/(260.*S))*step(fr.y,0.)*uTorch.z; c=mix(c,k,fr.x*.94*(1.-uLow*step(uStillAt.x-10.,s.p.x)));
  }
  // The drum's side: below the front of its rim.
  vec2 d=q-C; float X=d.x/R.x,front=C.y+R.y*sqrt(max(0.,1.-X*X)),v=q.y-front,slim=1.-.055*smoothstep(0.,170.*S,v)-.03*sin(clamp(v/(170.*S),0.,1.)*3.1416); X/=slim;
  float inX=smoothstep(1.,1.-1.6/R.x,abs(X)),ang=asin(clamp(X,-.9999,.9999)),along=ang*R.x,cosA=cos(ang); vec3 N=vec3(X,0.,cosA),L=normalize(vec3(.86,-.22,.40));
  float near_=uTorch.z/(1.+pow(length((s.p-torch)*vec2(1.,.8))/(330.*S),2.)); float side=max(0.,dot(N,L)); float P=62.*S,v0=17.*S,v1=126.*S;
  float grain=noise(vec2(along*.34/S,v*.020/S))*.6+noise(vec2(along*.9/S,v*.05/S)+5.)*.4,H=(v1-v0)*.5; vec2 cell=vec2(abs(mod(along,P)-P*.5)/(P*.5),abs(mod(v-v0,H)-H*.5)/(H*.5)); float loz=cell.x+cell.y,cut=smoothstep(.25,.7,cos(loz*10.5))*step(v0,v)*step(v,v1);
  float belt=(v-v1)/(17.*S),teeth=abs(mod(along,24.*S)-12.*S)/(12.*S); cut=mix(cut,step(teeth,fract(belt*.5)*1.2),step(1.2,belt));
  vec3 wood=mix(vec3(.050,.021,.0085),vec3(.165,.072,.026),grain)*(1.-.62*cut)*(1.-.35*smoothstep(.1,-.4,r1.x)); vec3 sideC=wood*(fire*near_*(1.9*side+.05)+vec3(.12,.16,.115)*(.35+.4*cosA))+fire*near_*pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),22.)*.20*(1.-cut)*(.4+grain);
  // The lacing, and its shadow.
  vec3 hemp=vec3(.40,.265,.125); float m=P*.5/(v1-v0);
  for(int i=ZERO;i<2;i++){
    float g=i==0?1.:-1.,w=mod(along-g*(v-v0)*m+P*.5,P)-P*.5,rr=3.5*S; float sh=smoothstep(3.1,.6,abs(w*cosA+4.*S)/rr)*step(v0,v)*step(v,v1); sideC*=1.-.6*sh; vec2 rp=rope(v,w*cosA/rr,rr); sideC=mix(sideC,hemp*rp.x*(fire*near_*(1.75*side+.14)+vec3(.12,.15,.11)*.55),rp.y*step(v0-3.*S,v)*step(v,v1+3.*S));
  }
  // The hide is drawn over the rim and hangs down, ragged; two ropes hold it.
  float rag=(27.+13.*r2.x+7.*noise(vec2(along*.06/S,2.)))*S,over_=smoothstep(1.,-1.,v-rag); vec3 pelt=mix(vec3(.60,.43,.25),vec3(.36,.205,.095),smoothstep(-.2,.6,r1.x+.4*r2.x)); sideC*=mix(1.,.38,smoothstep(rag+13.*S,rag,v)); vec3 hang=pelt*(.68+.5*noise(vec2(along*.16/S,v*.03/S)))*(fire*near_*(1.7*side+.12)+vec3(.12,.15,.11)*.6)*(1.-.3*smoothstep(0.,rag,v)); sideC=mix(sideC,hang,over_);
  for(int i=ZERO;i<3;i++){float y=(i==0?11.:i==1?v1/S-3.:v1/S+5.)*S,rr=(i==0?5.4:4.4)*S; vec2 rp=rope(along,(v-y)/rr,rr); sideC*=1.-.55*smoothstep(2.6,.8,abs(v-y-4.*S)/rr)*(1.-rp.y); sideC=mix(sideC,hemp*rp.x*(fire*near_*(1.85*side+.14)+vec3(.12,.15,.11)*.55),rp.y);}
  float hole=mod(along+P*.25,P*.5)-P*.25; vec2 sti=rope(v,hole*cosA/(3.1*S),3.1*S); sideC*=1.-.5*smoothstep(3.,.8,abs(hole*cosA+3.*S)/(3.1*S))*step(v,9.*S)*(1.-sti.y); sideC=mix(sideC,hemp*1.15*sti.x*(fire*near_*(1.6*side+.35)+vec3(.12,.15,.11)*.6),sti.y*step(v,8.*S));
  float onSide=inX*step(0.,v)*step(C.y,q.y); c*=mix(1.,.35,smoothstep(34.*S,0.,(abs(d.x)-R.x))*smoothstep(C.y-R.y*.4,C.y+R.y,q.y)); c=mix(c,sideC,onSide);
  // The skin, in perspective; it moves up and down, rings run over it.
  vec2 u=d/R; u=(d+vec2(0.,skin(u)))/R; float h0=skin(u),hx=skin(u+vec2(.012,0.))-h0,hy=skin(u+vec2(0.,.03))-h0; float ang2=atan(u.y,u.x),rad=length(u),taut=(noise(vec2(ang2*21.,rad*2.))-.5)*smoothstep(.62,1.,rad); float od=oval(d,R),onTop=smoothstep(.8,-.8,od),lip=smoothstep(7.*S,2.*S,abs(od+1.*S));
  vec4 spot=relief(u*vec2(240.,150.)*S+vec2(60.,20.),620.*S),fineS=relief(u*vec2(240.,120.)*S,190.*S); float edge2=smoothstep(.72,1.,length(u)),hands=smoothstep(.62,.1,length(u-vec2(.1,.05)));
  vec3 top=mix(vec3(.80,.62,.40),vec3(.50,.31,.155),smoothstep(.0,.75,spot.x+.12*fineS.x+.40*edge2+.5*taut)); top*=mix(1.,.62,hands*smoothstep(-.3,.4,-spot.x)); top*=1.-.22*exp(-abs(u.x*.9+u.y*.25+.05*fineS.x)*26.); top*=.95+.08*fineS.x; top*=1.+.5*taut; top=mix(top,top*vec3(1.12,.93,.75),edge2);
  vec3 nt=normalize(vec3(-hx*.62-(spot.y+fineS.y*.2)*1.1,1.,-hy*.5-(spot.z+fineS.z*.2)*1.1)),lt=normalize(vec3(.62,.50,-.40)); float grazing=max(0.,dot(nt,lt));
  // Shadows on it: the title's falls to the front left; what lies there has its own.
  float base=uTitle.z,down=(q.y-base),lift=uTitle.x; vec2 foot=vec2(q.x+max(0.,down)*1.15+lift*.55,base-max(0.,down)/.30); float shT=smoothstep(6.*S,-3.*S,inkAt(vec2(foot.x,min(foot.y,base-1.))))*step(-2.*S,down)*mix(1.,.45,clamp(lift/(50.*S),0.,1.));
  float seat=smoothstep(15.*S+lift*.5,0.,abs(down-lift*.1+2.*S))*smoothstep(12.*S,-6.*S,inkAt(vec2(q.x+lift*.3,base-7.*S)))*mix(1.,.4,clamp(lift/(50.*S),0.,1.)); float sh=1.-.70*max(shT,seat);
  for(int i=ZERO;i<12;i++){vec4 g=uThing[i]; vec2 w=(q-g.xy+vec2(g.z*.35,-g.z*.10))/vec2(1.,.42); sh*=1.-.5/(1.+g.z*.06/S)*smoothstep((i<8?14.:7.)*S+g.z*.2,2.*S,length(w));}
  vec3 topC=top*(fire*near_*(.30+2.35*grazing)*sh+vec3(.10,.135,.10)*.75*(.5+.5*sh))+fire*near_*pow(max(0.,dot(nt,normalize(lt+vec3(0.,.55,.85)))),30.)*.22*sh;
  float inner=(1.-rad)*mix(R.y,R.x,X*X),st2=smoothstep(3.6*S,2.2*S,abs(hole*cosA))*step(inner,8.*S)*step(0.,d.y); topC*=1.-.45*smoothstep(3.*S,0.,abs(inner-9.*S))*smoothstep(5.*S,2.*S,abs(hole*cosA))*step(0.,d.y); topC=mix(topC,hemp*1.2*(fire*near_*1.5+vec3(.12,.15,.11)*.6)*(.7+.3*sin(inner*2.2/S)),st2); topC+=fire*near_*.12*smoothstep(3.*S,0.,inner)*step(0.,d.y);
  topC*=mix(1.,.72,lip*step(0.,-d.y)); c=mix(c,topC,onTop); float far_=smoothstep(4.2*S,2.6*S,abs(od-1.*S))*step(d.y,R.y*.15); vec2 rf=rope(ang*R.x,(od-1.*S)/(4.*S),4.*S); c=mix(c,hemp*rf.x*(fire*near_*1.25+vec3(.12,.15,.11)*.5),far_*(1.-onTop*.4)*step(abs(d.x),R.x));
  // What lies behind the title, the title, what lies before it.
  for(int i=ZERO;i<12;i++){vec4 g=uThing[i]; if(g.y<base){vec4 t=thing(q,g,i,S); c=mix(c,t.rgb*(fire*near_*2.3+vec3(.11,.14,.10)),t.a);}}
  vec2 piv=vec2(uInk.x+uInk.z*.5,base),lp=turned(q-piv+vec2(0.,lift),-uTitle.y)+piv; vec4 logo=texture(uLogo,clamp((lp-uInk.xy)/uInk.zw,0.,1.))*step(uInk.x,lp.x)*step(lp.x,uInk.x+uInk.z)*step(uInk.y,lp.y)*step(lp.y,uInk.y+uInk.w);
  c*=1.-.42*smoothstep(26.*S,0.,inkAt(lp))*(1.-logo.a)*(1.-onTop*.75); float lit_=.92+.55*near_+.12*(1.-smoothstep(uInk.y,uInk.y+uInk.w,lp.y)); c=c*(1.-logo.a)+logo.rgb*lit_*mix(vec3(1.),vec3(1.12,.98,.82),near_*.6);
  for(int i=ZERO;i<12;i++){vec4 g=uThing[i]; if(g.y>=base){vec4 t=thing(q,g,i,S); c=mix(c,t.rgb*(fire*near_*2.3+vec3(.11,.14,.10)),t.a);}}
  // Dark leaves stand before its right foot and lead over to the palms of the still.
  for(int i=ZERO;i<3;i++){float f=float(i); vec2 root=vec2(C.x+R.x*(.97-.10*f),uSize.y+26.*S+f*8.*S); vec2 fr=frond(s.p,root,-1.02-.42*f+sway*2.,(250.-34.*f)*S,.30-.34*step(1.5,f),58.*S); c=mix(c,vec3(.0045,.0055,.003)+fire*.022*near_*step(fr.y,0.),fr.x*(1.-uPhone));}
  // Vines over everything.
  if(uVine.x>.001) for(int i=ZERO;i<5;i++){
    vec2 root=i==0?vec2(uInk.x-70.*S,uInk.y+uInk.w*.30):i==1?vec2(uInk.x-60.*S,uInk.y+uInk.w*.80):i==2?vec2(uInk.x+uInk.z*.24,mix(uInk.y-190.*S,C.y+R.y*.93,uLow)):i==3?vec2(uInk.x+uInk.z*.80,mix(uInk.y-190.*S,C.y+R.y*.80,uLow)):vec2(C.x+R.x*.975,C.y+R.y*.12);
    float way=i==0?.05:i==1?-.13:i==2?mix(1.24,-1.2,uLow):i==3?mix(1.86,-1.9,uLow):3.36,Lv=(i<2?uInk.z+96.*S:i<4?uInk.w+mix(178.,-6.,uLow)*S:uInk.z*.86); vec3 sh3=vine(s.p+vec2(7.,-9.)*S,root,way,Lv,(i<2?24.:15.)*S,.13+.21*float(i),S); c*=1.-.5*sh3.x; vec3 k=vine(s.p,root,way,Lv,(i<2?24.:15.)*S,.13+.21*float(i),S);
    vec3 green=mix(vec3(.085,.075,.030),mix(vec3(.060,.150,.022),vec3(.13,.20,.03),hash(vec2(float(i),9.))),k.z); c=mix(c,green*k.y*(fire*near_*2.2+vec3(.42,.52,.36)),k.x);
  }
  // The texts lie on the dark wood; the foot goes down into the dark; then the still.
  vec2 w1=max(abs(s.p-uWords[0].xy)-uWords[0].zw,0.),w2=max(abs(s.p-uWords[1].xy)-uWords[1].zw,0.); float words=min(length(w1),length(w2));
  c*=mix(mix(.16,.9,logo.a),1.,smoothstep(0.,mix(96.,30.,logo.a)*S,words)); c*=smoothstep(uSize.y+8.,uSize.y-64.*S,s.p.y);
  float cover=max(1.-smoothstep(uEdge.x,uEdge.y,s.p.x),smoothstep(uEdge.z,uEdge.w,s.p.y)); cover=max(cover,max(onTop,onSide)); cover=max(cover,logo.a);
  return vec4(c,cover);
}`;
