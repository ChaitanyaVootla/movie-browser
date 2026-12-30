import { GLSL_COMMON } from "../kit";
import { BALL, CAM, ZOOM } from "./space";

/**
 * The glass ball: closed form (no march to find it), then 16 steps through the mist inside.
 * uFlow = how far the mist has turned · uGather = where it presses against the glass (ball space, length = strength)
 * · uShape = how much of a face it has found · uCrack = how far the hairlines have run.
 */
export const ORB_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uBall; uniform float uFlow; uniform vec3 uGather; uniform float uLight; uniform float uShape; uniform float uCrack; uniform float uSpeak;
uniform vec3 uKeyDir; uniform vec3 uKey; uniform vec3 uFill;
out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float R=${BALL.r.toFixed(3)}, IN=.925;
float fbm3(vec3 p){float a=.5,s=0.;for(int i=ZERO;i<4;i++){s+=a*vnoise(p);p=p*2.07+11.3;a*=.5;}return s;}
/** A head: skull, jaw, brow, sunk eyes, nose, a mouth that speaks, hair on end; and round glasses. Distance; y = the glasses alone. */
vec2 head(vec3 p){
  p.xz=rot2(-.75*(1.-uShape)-.16)*p.xz; p.y-=.02; p/=1.12; vec3 m=vec3(abs(p.x),p.yz);
  float d=smin(sdEllipsoid(p-vec3(0.,.19,-.02),vec3(.37,.40,.40)),sdEllipsoid(p-vec3(0.,-.17,.07),vec3(.235,.33,.275)),.16);
  d=smin(d,length(m-vec3(.215,-.045,.215))-.095,.09); d=smin(d,sdEllipsoid(p-vec3(0.,.185,.335),vec3(.23,.045,.055)),.07);
  d=smax(d,-(length((m-vec3(.140,.075,.425))*vec3(1.,1.2,1.))-.088),.06);
  d=smin(d,sdCone2(p,vec3(0.,.13,.350),vec3(0.,-.085,.455),.026,.050),.05);
  d=smax(d,-sdEllipsoid(p-vec3(0.,-.245,.370),vec3(.085,.018+.052*uSpeak,.09)),.035);
  d=smin(d,length(p-vec3(0.,-.425,.235))-.085,.10);
  float hair=smoothstep(.26,.44,p.y-.30*max(0.,p.z)+.05*sin(p.x*17.)); d-=hair*(.015+.085*vnoise(p*vec3(13.,5.,13.)+2.));
  vec3 e=m-vec3(.150,.070,.475); float g=length(vec2(length(e.xy)-.118,e.z+.25*max(0.,e.x)))-.011; g=min(g,sdCapsule(m,vec3(0.,.095,.485),vec3(.034,.090,.480),.010));
  return vec2(d,g);
}
/** The face the mist almost finds, lit from below: rgb-free brightness and how solid it is. */
vec2 vision(vec3 ro,vec3 rd,float len){
  float t=0.,k=9.,g=9.; vec3 p=ro; bool hit=false;
  for(int i=ZERO;i<34;i++){ p=ro+rd*t; vec2 h=head(p+.050*(vec3(vnoise(p*4.+uFlow),vnoise(p*4.+7.-uFlow),0.)-.5)); g=min(g,h.y); k=min(k,h.x); if(h.x<.004){hit=true;break;} t+=min(h.x,max(h.y,.02))*.85; if(t>len)break; }
  float rim=smoothstep(.022,.0,g)*(.15+.85*smoothstep(.35,.65,vnoise(p*6.+3.)));
  if(!hit) return vec2(rim*.35,rim*.7);
  vec3 n=vec3(0.); for(int i=ZERO;i<4;i++){ vec3 e=2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.; n+=e*head(p+e*.012).x; } n=normalize(n);
  float low=max(dot(n,normalize(vec3(-.45,-.55,.62))),0.),side=max(dot(n,normalize(vec3(.75,.35,.35))),0.),smoke=fbm3(p*vec3(5.,3.4,5.)+vec3(0.,-uFlow*.5,0.));
  float face=max(dot(n,-rd),0.),b=.02+low*low*.48+side*.16; b*=.35+1.1*smoothstep(.30,.62,smoke); return vec2(b*.62+rim*.20*smoothstep(.36,.66,smoke),smoothstep(.12,.62,face)*(.35+.65*smoothstep(.26,.50,smoke))*smoothstep(-.62,-.30,p.y));
}
/** How thick the mist is at p (the ball's own space, radius 1). */
float mist(vec3 p,out float lit){
  float r2=dot(p,p); vec3 q=p; float a=uFlow+1.1*sin(uFlow*.21)*(1.-r2)+p.y*2.1; q.xz=rot2(a)*q.xz;
  vec3 w=vec3(vnoise(q*1.9+vec3(0.,uFlow*.23,3.)),vnoise(q*1.9+vec3(5.2,-uFlow*.19,1.)),vnoise(q*1.9+vec3(9.,2.,uFlow*.11)))-.5;
  q+=w*1.25; float f=fbm3(q*vec3(2.1,1.45,2.1)+vec3(0.,-uFlow*.16,0.)),wisp=1.-abs(2.*vnoise(q*vec3(4.2,2.2,4.2)+f*2.6)-1.);
  float d=smoothstep(.40,.74,f)*.75+pow(wisp,5.)*.55*smoothstep(.30,.55,f);
  float g=length(uGather); lit=1.;
  if(g>.01){ vec3 c=uGather/g; float at=length(p-c*.80),pool=exp(-at*at*5.2); d=mix(d,d*(.35+2.3*pool)+pool*.55*smoothstep(.28,.6,f),g); lit+=1.1*g*pool; }
  return d*smoothstep(1.,.80,sqrt(r2));
}
/** Hairlines from where it gives: jagged, uneven, some forked. x = the line, y = the light on it, z = the broken plane beside it, seen edge on. w = a pixel. */
vec3 cracks(vec3 n,float w){
  if(uCrack<.005) return vec3(0.);
  vec3 c=normalize(vec3(.40,.34,.85)),t1=normalize(cross(vec3(0.,1.,0.),c)),t2=cross(c,t1); vec2 u=vec2(dot(n,t1),dot(n,t2)); float line=0.,light=0.,plane=0.;
  if(dot(n,c)<.0) return vec3(0.);
  for(int i=ZERO;i<7;i++){
    float fi=float(i),h=hash21(vec2(fi,4.)),h2=hash21(vec2(fi,9.)),th=fi*.8976+(h-.5)*.85,len=(.28+1.05*h2*h2+.25*h)*uCrack; vec2 v=rot2(th)*u;
    if(v.x<=.0) continue;
    float jag=(.17*(vnoise(vec3(v.x*2.6,fi*7.,1.))-.5)+.030*(vnoise(vec3(v.x*9.,fi*7.,5.))-.5)+.008*(vnoise(vec3(v.x*50.,fi*7.,9.))-.5))*min(1.,v.x*4.),y=v.y-jag;
    float wide=max(mix(.0060,.0012,clamp(v.x/len,0.,1.)),w*.50),thin=min(1.,mix(.0060,.0012,clamp(v.x/len,0.,1.))/wide+.18),on=smoothstep(len,len-.16,v.x)*smoothstep(.0,.05,v.x-.05*h2);
    float k=smoothstep(wide*1.5,wide*.3,abs(y))*on*thin,b=v.x-len*(.30+.25*h),side=h2>.5?1.:-1.;
    k=max(k,smoothstep(wide*1.4,wide*.3,abs(y-side*b*.55-.05*(vnoise(vec3(b*11.,fi,3.))-.5)*min(1.,b*9.)))*step(0.,b)*smoothstep(len*.45,len*.30,b)*thin*.75);
    line=max(line,k); light=max(light,k*smoothstep(.35,.75,vnoise(vec3(v.x*5.,fi*3.,2.)))); plane=max(plane,smoothstep(.10+.08*h,.0,y*side)*step(0.,y*side)*on*smoothstep(.02,.12,v.x)*smoothstep(.35,.7,vnoise(vec3(v.x*6.,fi*5.,4.))));
  }
  return vec3(line,light,plane);
}
/** What the ball reflects: a tall window far away on the key side, and the aisles: rows upon rows of other small lights. */
vec3 hall(vec3 d){
  float az=atan(d.x,d.z),el=asin(clamp(d.y,-1.,1.)); vec2 w=vec2((az+1.02)/.21,(el-.62)/.27); vec3 c=uFill*(.35+.5*smoothstep(-.4,.9,d.y));
  float pane=smoothstep(1.1,.80,abs(w.x))*smoothstep(1.1,.85,abs(w.y)+.25*w.x*w.x); pane*=1.-.8*smoothstep(.10,.03,abs(w.x)); pane*=1.-.7*smoothstep(.10,.03,abs(abs(w.y)-.36)); c+=uKey*pane*2.4;
  float col=vnoise(vec3(az*5.,el*.7,2.)); c+=vec3(.10,.24,.36)*col*col*col*smoothstep(1.2,.2,abs(el+.1))*smoothstep(.3,.8,abs(az))*1.1;                  // the aisles: columns of other lights
  return c;
}
vec4 ball(vec2 px){
  vec2 uv=(px-.5*uRes)/min(uRes.x,uRes.y)*2./${ZOOM.toFixed(3)}; vec3 ro=vec3(0.,0.,${CAM.toFixed(1)}),rd=normalize(vec3(uv,-${CAM.toFixed(1)}));
  float pxw=2./(min(uRes.x,uRes.y)*${ZOOM.toFixed(3)}); vec3 oc=ro-uBall; float b=dot(oc,rd),off=sqrt(max(0.,dot(oc,oc)-b*b)),cov=clamp((R-off)/pxw+.5,0.,1.);
  if(cov<=0.) return vec4(0.);
  vec3 p=oc+rd*(-b-sqrt(max(0.,R*R-off*off))),n=normalize(p/R); float nv=max(dot(n,-rd),0.),edge=off/R;
  vec3 c=vec3(.006,.013,.018); float al=.62;
  // The mist. Light comes from its own heart; thick places shade what is behind them.
  if(edge<IN){
    vec3 rr=refract(rd,n,.94),i0=n*IN; float bi=dot(i0,rr),len=max(0.,-2.*bi)*.995,st=len/24.,j=.25+.5*fract(52.9829*fract(dot(floor(px),vec2(.06711,.00584)))),T=1.; vec3 sum=vec3(0.);
    for(int i=ZERO;i<24;i++){ vec3 q=(i0+rr*(float(i)+j)*st)/IN; float lit,d=mist(q,lit),heart=.15+1.75*exp(-dot(q,q)*4.2),s=1.-exp(-d*st*4.6);
      vec3 e=mix(vec3(.018,.085,.17),vec3(.50,.78,1.),clamp(d*.95*heart,0.,1.))*heart*lit; sum+=T*s*e; T*=1.-s*.82; }
    if(uShape>.01){ vec2 f=vision(i0/IN,rr,len/IN); float on=uShape*f.y; sum=mix(sum*(1.-.55*uShape),mix(vec3(.02,.09,.18),vec3(.62,.86,1.),clamp(f.x,0.,1.))*(.07+f.x*.62),on); T*=1.-on*.8; }
    c=sum*uLight*1.8+c*T; al=max(al,1.-T*.55);
  }
  // The wall of the glass: dark where it turns away, one bright line where the light runs round inside it.
  float wall=smoothstep(IN-.05,IN+.02,edge); c*=1.-.62*wall; al=max(al,.55+.45*wall);
  float round=.5+.5*sin(atan(n.y,n.x)*2.+2.4)*cos(atan(n.y,n.x)*3.-.6); c+=vec3(.07,.18,.25)*uLight*exp(-pow((edge-IN-.012)/.011,2.))*(.10+.9*round*round)*(.4+.6*smoothstep(.5,-.7,n.y))+vec3(.12,.20,.24)*exp(-pow((edge-.985)/.012,2.))*(.25+.75*smoothstep(-.2,.9,dot(n,uKeyDir)));
  c=mix(c,vec3(.012,.010,.007)+vec3(.05,.036,.016)*smoothstep(.45,.7,fbm(n*9.)),smoothstep(-.66,-.88,n.y+.05*sin(atan(n.x,n.z)*4.))*.85);         // the brass under it, seen through the bottom
  // Two bubbles and a seed in the glass.
  float seeds=0.; for(int i=ZERO;i<5;i++){ vec2 s=vec2(hash21(vec2(float(i),2.))-.5,hash21(vec2(float(i),6.))-.5)*1.3; float d=length(n.xy-s)-.010; seeds+=smoothstep(.008,.0,abs(d))*.6; } c+=vec3(.20,.32,.38)*seeds*.5;
  vec3 k=cracks(n,pxw/R); c=mix(c,c*.40,k.x*.5); c+=(vec3(.50,.80,1.)*(k.x*(.08+.26*uLight)+k.z*.085)+vec3(.80,.92,1.)*k.y*.42)*smoothstep(0.,.25,nv);
  float fres=.035+.90*pow(1.-nv,4.); vec3 rf=reflect(rd,n); vec3 env=hall(rf);
  // Dust: thick on the crown, a film on the rest, and where a hand once took hold of it.
  float fine=fbm(n*21.),cloud=fbm(n*4.2+3.),crown=smoothstep(.34,.86,n.y+.34*(cloud-.5)+.10*(fine-.5)),film=.16+.34*smoothstep(.42,.68,cloud);
  vec2 g=vec2(n.x*1.2+.30,n.y-.10+.35*n.x); float wipe=smoothstep(.30,.16,abs(g.y+.10*sin(n.x*5.)))*smoothstep(.75,.35,abs(g.x))*step(0.,n.z); film*=1.-.85*wipe*smoothstep(.25,.6,fbm(vec3(n.x*3.,n.y*26.,4.)));
  float dust=clamp(crown*(.50+.55*smoothstep(.35,.62,fine))+film*smoothstep(.40,.66,fine)*.62,0.,.92); dust+=smoothstep(.70,.78,vnoise(n*34.))*.22*smoothstep(-.3,.5,n.y);
  float nl=max(dot(n,uKeyDir),0.); vec3 dirt=vec3(.33,.345,.34)*(uKey*nl*.62+uFill*(.8+.6*n.y))+vec3(.10,.20,.28)*uLight*.16*film;
  c=mix(c,dirt,clamp(dust,0.,1.)*.86); al=max(al,dust);
  c+=env*fres*(1.-.8*dust)*1.25; al=max(al,clamp(dot(env,vec3(.4))*fres*2.,0.,1.));
  c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),al*cov);
}
void main(){ vec4 s=ball(gl_FragCoord.xy); outColor=vec4(s.rgb*s.a,s.a); }`;
