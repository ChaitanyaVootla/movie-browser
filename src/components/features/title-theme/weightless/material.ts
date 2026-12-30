import { WRECKS } from "./orbit";

/**
 * Three things: the Earth as a ball (day near its edge from the still itself, then the terminator, then night with the lights
 * of its cities), solid letters that stand free in the room, and flat pieces of wreckage. One hard sun, where the still has it.
 */
export const MATERIAL = `
const vec3 EYE=vec3(.34,-.12,1.);
vec2 turned(vec2 a){return vec2(a.x*.36-a.y*.93,a.x*.93+a.y*.36);}
/** The same seas and lands by day and by night: above .5 is land. */
float lands(vec2 q){ vec2 w=q+(vec2(noise(q/46.),noise(q/46.+19.))-.5)*46.; return noise(w/230.+3.7)*.58+noise(w/83.+11.)*.3+noise(w/29.+5.)*.12+(noise(w/11.)-.5)*.045+(noise(w/4.6)-.5)*.022; }
/** Weather, 0..1: long torn bands. */
float weather(vec2 q){
  vec2 w=turned(q)*vec2(1.,.55); w+=(vec2(noise(q/120.+2.),noise(q/120.+33.))-.5)*110.;
  return noise(w/150.+4.)*.46+noise(turned(w)/61.)*.28+noise(w/27.+8.)*.16+noise(turned(w)/12.)*.1;
}
/** Lights along coasts and in towns; q in units on the ground, sharp 0..1 how well one can still tell them apart. */
vec3 cities(vec2 q,float land,float sharp){
  float coast=exp(-abs(land-.505)*58.),in_=smoothstep(.495,.55,land),people=smoothstep(.42,.8,noise(q/135.+40.)*.7+noise(q/48.+3.)*.3);
  float road=exp(-abs(noise(q/58.+71.)-.5)*60.)*smoothstep(.45,.7,noise(q/95.+7.));
  float much=coast*people*people*1.1+in_*(road*.5+people*.05);
  vec2 g=q/64.,c=floor(g),o=vec2(hash(c+3.),hash(c+9.))*.6+.2; float town=hash(c+51.);
  float d=length((g-c-o)*64.),size=max(town-.5,0.)*30.; much+=in_*smoothstep(0.,4.,size)*1.1*exp(-d/max(size*.62,.1));
  much=min(much,1.3);
  vec2 k=q/2.3,j=floor(k); float h=hash(j+17.),b=hash(j+5.),r=length(k-j-.3-.4*vec2(hash(j+2.),hash(j+4.)));
  float dot_=exp(-r*r*7.)*step(1.-min(much,.96)*.72,h)*(.3+2.6*b*b*b*b);
  return mix(vec3(1.,.55,.22),vec3(1.,.82,.58),b*much)*(mix(much*much*.2,dot_,sharp)+much*much*much*.07);
}
/** Ground by day: the still's own near the edge, further off its deserts laid on again, with seas and weather of ours. */
vec3 day(vec2 p,vec2 q,float land,float sky){
  float u=(p.x-uStillAt.x)/uStillAt.z,v=(p.y-uStillAt.y)/uStillAt.w;
  vec3 own=still(p,1.);
  vec2 r=turned(q/uStillAt.w*uK*.7)+(noise(q/70.)-.5)*.02;
  vec2 m=vec2(.02+.17*abs(fract(r.x*2.1)*2.-1.),.04+.92*abs(fract(r.y*.52)*2.-1.));
  vec3 more=still(uStillAt.xy+m*uStillAt.zw,1.5)*vec3(.72,.68,.64);
  more=mix(vec3(.009,.034,.088)+vec3(.012,.05,.06)*smoothstep(.478,.503,land),more,smoothstep(.498,.512,land));
  more=mix(more,vec3(.74,.78,.82),smoothstep(.5,.74,sky)*.9);
  float in_=max(uPhone,smoothstep(.01,.09,u))*(uStillAt.w>uSize.y-2.?1.:max(uPhone,smoothstep(0.,.05,v))*smoothstep(1.,.93,v));
  return mix(more,own,in_);
}
/** Pieces that come round again: fast, all one way, without a sound. */
vec3 swarm(vec2 p){
  vec2 f=vec2(.975,.222),s=vec2(dot(p,f),dot(p,vec2(-f.y,f.x)))/uK; vec3 c=vec3(0.);
  for(int i=ZERO;i<3;i++){
    float n=float(i),quick=1.+.28*n; vec2 g=vec2((s.x-uSwarm.x*quick)/(210.-40.*n),s.y/(34.-8.*n)+n*3.7),j=floor(g),r=g-j;
    float h=hash(j+n*31.); if(h>.34) continue;
    float a=hash(j+5.),b=hash(j+8.),len=mix(5.,30.,a*a)*(.8+.4*n),x=(r.x-.5)*(210.-40.*n),y=(r.y-.5-.3*(b-.5))*(34.-8.*n);
    float back=s.x-uSwarm.x*quick,in_=smoothstep(-1150.,-760.,back)*smoothstep(0.,-90.,back);
    float body=smoothstep(len,len*.2,abs(x))*smoothstep(mix(.7,2.1,b*a)+.6,.2,abs(y)*(1.+.6*x/len));
    c+=mix(vec3(.72,.86,1.),vec3(1.,.82,.55),step(.6,b))*body*in_*(.45+1.1*a);
  }
  return c;
}

vec4 material(Surface s){
  float K=uK; vec2 p=s.p,to=p-uEarth.xy; float r=length(to),D=uEarth.z-r;
  float night=smoothstep(150.*K,24.*K,s.text),calm=max(night*.8,smoothstep(58.*K,2.*K,s.ink)*.6);
  vec3 c=vec3(0.); float A=0.;
  if(D>-90.*K&&uGround>.5){
    float a=acos(clamp(r/uEarth.z,0.,1.)); vec2 q=vec2(-a,atan(to.y,to.x))*uEarth.z/K; q.x+=uRoll;
    float flat_=clamp(sqrt(max(1.-r*r/(uEarth.z*uEarth.z),0.)),0.,1.);
    // Where day ends: a soft, ragged line that runs along with the edge.
    float line=uTerm.x+(noise(q/150.+5.)-.5)*uTerm.y*.8+uDay*(uSize.x*1.15),wide=uTerm.y*(1.+4.*uDay);
    float light=smoothstep(line+wide,line-wide*.35,D);
    if(uPhone>.5) light=max(light,smoothstep(uTerm.w,uTerm.z,p.y+(noise(p/40.)-.5)*30.*K));
    float land=lands(q),cloud=weather(q); vec3 ground=day(p,q,land,cloud)*mix(1.,.62,uDay*smoothstep(60.*K,360.*K,D));
    ground*=mix(vec3(1.1,.6,.36),vec3(1.),smoothstep(.02,.6,light))*light;
    vec3 dark=vec3(.0028,.0052,.0115)+vec3(.0015,.0025,.004)*smoothstep(.49,.52,land)+vec3(.012,.019,.032)*smoothstep(.44,.8,cloud);
    dark+=cities(q,land,smoothstep(.3,.6,flat_)*clamp(K*1.4,0.,1.))*(1.-.7*smoothstep(.52,.72,cloud))*smoothstep(.55,0.,light)*(1.-calm);
    c=(dark*(1.-light)+ground)*(1.-calm*mix(.35,.9,light));
    // The thin blue edge: air lit from behind.
    float edge=exp(-max(D,0.)/(5.*K)),haze=exp(-max(D,0.)/(34.*K)),lit_=max(light,.5+.5*uDay)*(1.-.75*calm*(1.-edge));
    float own=uPhone>.5?smoothstep(uStillAt.y+uStillAt.w*.9,uStillAt.y+uStillAt.w*.7,p.y):1.;
    c+=(vec3(.42,.68,1.)*edge*.75+vec3(.05,.13,.3)*haze*.55)*lit_*(1.-.85*own*light);
    float earth=clamp(D*uView.z+.5,0.,1.);
    float air=exp(-max(-D,0.)/(9.*K))*(1.-earth);
    A=earth; c=mix(vec3(.3,.56,1.)*.9,c,earth); A=max(A,air*mix(.62,.3,own));
    A*=smoothstep(uSize.y,uSize.y-46.*K,p.y)*mix(1.,smoothstep(uSize.x-2.,uSize.x-90.*K,p.x),uPhone);
  }
  if(uPhone>.5&&D<=0.){ float under=smoothstep(uStillAt.y+uStillAt.w*.74,uStillAt.y+uStillAt.w*.98,p.y); vec2 st=floor(p/7.); float h=hash(st+2.),star=step(.965,h)*smoothstep(1.1,.2,length(p-(st+.5)*7.))*.35*(1.-calm); vec3 sky=vec3(.0025,.003,.005)+star; c=mix(sky,c,A); A=max(A,under*smoothstep(uSize.y,uSize.y-46.*K,p.y)); }
  // The sun swells when the day comes.
  float glow=uDay*.42*exp(-length(p-uSunAt)/(120.*K))*smoothstep(0.,30.*K,s.people); c=mix(c,vec3(1.,.93,.8),glow/max(glow+A,.001)*(1.-A)+glow*A); A=max(A,glow);
  if(uSwarm.y>.5){ vec3 w=swarm(p)*smoothstep(0.,14.*K,s.people)*(1.-.6*night); float a=min(1.,max(w.r,w.b)); c=mix(c,w/max(a,.001),a); A=max(A,a); }

  for(int i=ZERO;i<${WRECKS.length};i++){
    vec4 at=uWreckAt[i],z=uWreckSize[i]; vec2 d=p-at.xy; if(at.w<.5||dot(d,d)>z.w*z.w) continue;
    vec3 X=uWreckX[i].xyz,Y=uWreckY[i].xyz,Z=cross(X,Y),o=vec3(d,0.),h=z.xyz;
    vec3 oo=vec3(dot(X,o),dot(Y,o),dot(Z,o)),v=vec3(dot(X,EYE),dot(Y,EYE),dot(Z,EYE)); v+=step(abs(v),vec3(.0001))*.0002;
    vec3 t1=(-h-oo)/v,t2=(h-oo)/v,lo=min(t1,t2),hi=max(t1,t2); float in_=max(lo.x,max(lo.y,lo.z)),out_=min(hi.x,min(hi.y,hi.z));
    if(out_<=in_) continue;
    vec3 q=oo+v*out_,n=out_==hi.z?Z*sign(v.z):out_==hi.x?X*sign(v.x):Y*sign(v.y); float seed=uWreckX[i].w,kind=at.z;
    float torn=1.;
    // Torn off: no straight edges on three sides.
    if(kind<2.5){ vec2 e=(h.xy-abs(q.xy)); float bite=(noise(q.xy/h.y*2.6+seed)*.5+noise(q.xy/h.y*7.+seed)*.22)*h.y*.75; float side=q.x<0.&&kind>.5?e.y:min(e.x,e.y); torn=clamp((side-bite*(kind<.5?.8:kind<1.5?1.:.45))*uView.z+.5,0.,1.); }
    vec3 base=vec3(.5,.52,.55); float gloss=30.,spec=.9; vec2 f=q.xy/h.y;
    if(kind<.5){ vec2 b=vec2(noise(f*3.+seed),noise(f*3.+seed+9.))-.5,b2=vec2(noise(f*8.+seed),noise(f*8.+seed+9.))-.5; n=normalize(n+(X*b.x+Y*b.y)*1.7+(X*b2.x+Y*b2.y)*.9); base=vec3(.86,.5,.15); gloss=16.; spec=1.15; }
    else if(kind<1.5){ vec2 cell=abs(fract(q.xy/h.y*2.2)-.5); base=mix(vec3(.05,.1,.3),vec3(.55,.57,.6),smoothstep(.44,.48,max(cell.x,cell.y))); vec2 id=floor(q.xy/h.y*2.2)+seed; n=normalize(n+(X*(hash(id)-.5)+Y*(hash(id+7.)-.5))*.34); spec=.55; gloss=34.; }
    else if(kind<2.5){ vec2 rib=abs(fract(f*vec2(1.3,1.)+.5)-.5); base=vec3(.42,.43,.45)*(.55+.6*noise(f*3.+seed))*(1.-.55*smoothstep(.06,.02,min(rib.x,rib.y))); vec2 riv=fract(q.xy/h.y*3.)-.5; base*=1.-.6*smoothstep(.16,.1,length(riv))*step(h.y*.62,abs(q.y)); spec=.22; }
    vec3 L=normalize(vec3(uSunAt-at.xy,120.*K)),H=normalize(L+normalize(EYE));
    float lam=max(dot(n,L),0.); vec3 w=base*(lam*vec3(1.35,1.25,1.1)+vec3(.13,.17,.23)*max(.4,-n.x+.45))+vec3(1.,.93,.82)*pow(max(dot(n,H),0.),gloss)*spec*step(.001,lam);
    float a=clamp((out_-in_)*uView.z*.9,0.,1.)*torn; c=mix(c,w,a); A=max(A,a);
  }

  for(int i=ZERO;i<7;i++){
    vec4 at=uLetAt[i],b=uBox[i]; vec2 d=p-at.xy,h=vec2((b.y-b.x)*uInk.z,(b.w-b.z)*uInk.w)*.5; float deep=5.2*K,R=length(h)+deep*1.6; if(dot(d,d)>R*R) continue;
    vec3 X=uLetX[i].xyz,Y=uLetY[i].xyz,Z=cross(X,Y); float zv=dot(Z,EYE),f=zv<0.?-1.:1.; zv=f*max(abs(zv),.16);
    vec3 L=normalize(vec3(uSunAt-at.xy,0.)),col=vec3(0.); float cov=0.; vec3 N=Z*f;
    for(int j=ZERO;j<10;j++){
      if(cov>.985) break;
      float z=f*deep*(1.-2.*float(j)/9.),t=(z-dot(Z.xy,d))/zv; vec3 P=vec3(d,0.)+EYE*t; vec2 l=vec2(dot(X,P),dot(Y,P))/h;
      if(max(abs(l.x),abs(l.y))>1.) continue;
      vec2 uv=vec2(mix(b.x,b.y,l.x*.5+.5),mix(b.z,b.w,l.y*.5+.5)); float al=textureLod(uLogo,uv,0.).a; if(al<.02) continue;
      vec3 w;
      if(j==0){
        float face=dot(N,normalize(vec3(.46,-.16,.87))); w=vec3(.9,.95,1.)*mix(.2,.94,smoothstep(-.35,.8,face));
        w+=vec3(1.,.9,.72)*pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),18.)*.7;
      } else {
        vec2 e=1.6/uInk.zw*max(uInk.w/53.,.6); vec2 g=vec2(textureLod(uLogo,uv+vec2(e.x,0.),0.).a-textureLod(uLogo,uv-vec2(e.x,0.),0.).a,textureLod(uLogo,uv+vec2(0.,e.y),0.).a-textureLod(uLogo,uv-vec2(0.,e.y),0.).a);
        vec3 m=-(X*g.x+Y*g.y); m/=max(length(m),.001); float sun=max(dot(m,L),0.);
        w=mix(vec3(.035,.06,.11),vec3(1.5,1.32,1.05),sun*sqrt(sun));
      }
      float k=al*(1.-cov); col+=w*k; cov+=k;
    }
    c=mix(c,col/max(cov,.001),cov); A=max(A,cov);
  }
  return vec4(c,A);
}`;
