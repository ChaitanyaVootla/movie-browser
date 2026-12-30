import { litSurface } from "../kit";
import { BALL, SHELF_Y } from "./space";

/** Our own last step instead of the kit's: nothing where the glass covers the stand, and the shelf runs out into the dark. */
const OUT = `
uniform vec3 uBall;
vec4 stand(vec2 px){
  vec2 uv=(px-.5*uRes)/min(uRes.x,uRes.y)*2./uZoom; vec3 ro=vec3(0,0,uCam),rd=normalize(vec3(uv,-uCam));
  float t=uCam-1.7,d=0.,near=9.,pxw=2./(min(uRes.x,uRes.y)*uZoom); bool hit=false;
  for(int i=ZERO;i<96;i++){ d=map(uRot*(ro+rd*t)); near=min(near,d); if(d<.0008){hit=true;break;} t+=d*.8; if(t>uCam+2.4)break; }
  vec3 oc=ro-uBall; float b=dot(oc,rd),h=b*b-dot(oc,oc)+${(BALL.r * BALL.r).toFixed(4)};
  float glass=h>0.&&t>-b-sqrt(max(h,0.))-.02?smoothstep(0.,.02,h):0.;                 // behind the glass: the ball paints what shows through it
  float ragged=.30*(fbm(vec3(uv*3.,4.))-.5),ends=smoothstep(-1.42,-.70,uv.x+ragged)*smoothstep(3.40,2.80,uv.x+ragged*.4);
  if(!hit) return vec4(vec3(0),(1.-smoothstep(0.,pxw,near))*.3*(1.-glass)*ends);
  vec3 c=lit(ro+rd*t,rd)*uExposure; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  return vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),(1.-glass)*ends);
}
void main(){ vec4 c=vec4(0); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec4 s=stand(gl_FragCoord.xy+(vec2(x,y)-.5)*.5); c+=vec4(s.rgb*s.a,s.a); } outColor=c*.25; }`;

/** An old brass stand with four talons that grip the ball, on a dusty shelf, with a yellowed slip of paper on its edge. Lit by the ball as much as by the room. */
export const STAND_FRAGMENT =
  litSurface(`
uniform float uGlow;
const vec3 BALL=vec3(0.,${BALL.y.toFixed(3)},0.);
float foot(vec3 p){
  float r=length(p.xz); r-=.0035*sin(atan(p.z,p.x)*18.)*smoothstep(-.86,-.98,p.y);
  float d=length(max(abs(vec2(r,p.y+.965))-vec2(.375,.016),0.))-.016;                  // the foot, stepped
  d=smin(d,length(max(abs(vec2(r,p.y+.905))-vec2(.285,.018),0.))-.020,.03);
  d=smin(d,length(max(abs(vec2(r-mix(.20,.075,smoothstep(-.88,-.76,p.y)),p.y+.82))-vec2(0.,.07),0.))-.012,.05);
  d=smin(d,length(vec2(r,p.y+.80)/vec2(1.,1.))-.115,.06);
  return smin(d,length(vec2(r-.105,(p.y+.665)*1.15))-.052,.05);                         // the knop under the talons
}
float talons(vec3 p){
  float a=atan(p.z,p.x),k=floor(a/1.5708+.5),r=length(p.xz); a-=k*1.5708; k=mod(k+4.,4.); a-=.05*sin(k*2.3); vec3 q=vec3(r*cos(a),p.y,r*sin(a));
  q.y-=.018*sin(k*4.1);
  float d=sdCone2(q,vec3(.06,-.655,0.),vec3(.40,-.455,0.),.062,.048);
  d=smin(d,sdCone2(q,vec3(.40,-.455,0.),vec3(.655,-.165,0.),.048,.046),.03);
  d=smin(d,length((q-vec3(.415,-.440,0.))*vec3(1.,1.,.9))-.066,.035);                  // knuckles
  d=smin(d,length(q-vec3(.655,-.150,0.))-.058,.03);
  d=smin(d,sdCone2(q,vec3(.670,-.130,0.),vec3(.742,.080,0.),.046,.027),.03);
  d=smin(d,sdCone2(q,vec3(.742,.080,0.),vec3(.722,.235,0.),.027,.006),.03);             // the claw hooks in over the glass
  float ring=length(vec2(r-.462,p.y+.318))-.026-.008*sin(atan(p.z,p.x)*22.);           // the ring it sits in, beaded
  return min(smin(d,ring,.02),r*sin(max(0.,.785-abs(a)))+.07);                          // never step past the next sector's claw
}
float shelf(vec3 p){
  float edge=.012*vnoise(vec3(p.x*5.,2.,1.))+.030*smoothstep(.72,.86,vnoise(vec3(p.x*3.1,7.,3.)));
  float d=sdRoundBox(p-vec3(0.,${(SHELF_Y - 0.07).toFixed(3)},-.20+edge*-.5),vec3(5.2,.07,.70),.016);
  return d+.010*smoothstep(.62,.8,vnoise(vec3(p.x*1.6,p.y*6.,p.z*26.)));                  // grain worn into it
}
float paper(vec3 p){
  p.z-=.045*pow(max(0.,-(p.y+1.06))*4.,2.)+.012*sin(p.x*9.+1.); p.x-=.10+(p.y+1.1)*.05;
  return sdBox(p-vec3(0.,-1.082,.516),vec3(.180,.074,.003))-.002;
}
float map(vec3 p){
  vec3 s=p; s.xz=mat2(.978,-.210,.210,.978)*s.xz;                                       // the shelf runs back to the right; the stand is turned on it
  float d=min(shelf(s),paper(s));
  return min(d,min(foot(p),talons(p))*.9);
}
Mat material(vec3 p,vec3 n){
  vec3 s=p; s.xz=mat2(.978,-.210,.210,.978)*s.xz; vec3 sn=n; sn.xz=mat2(.978,-.210,.210,.978)*sn.xz;
  float wood=shelf(s),slip=paper(s),brass=min(foot(p),talons(p)); Mat m;
  float up=smoothstep(.45,.95,n.y),fine=fbm(p*23.),dust;
  if(slip<min(wood,brass)){
    vec2 q=vec2(s.x-.10,s.y+1.082); float age=fbm(vec3(q*9.,3.)),rim=smoothstep(.06,.0,min(.180-abs(q.x),.074-abs(q.y)));
    vec3 c=mix(vec3(.40,.31,.18),vec3(.20,.135,.065),clamp(smoothstep(.35,.75,age)*.7+rim*.7,0.,1.));
    float ink=0.; for(int i=ZERO;i<3;i++){ float fi=float(i),y=q.y-.042+.037*fi,w=.013*sin(q.x*95.+fi*3.)*vnoise(vec3(q.x*38.,fi,2.))+.006*sin(q.x*41.+fi);     // our own scrawl: a name nobody can read
      ink=max(ink,smoothstep(.0062,.0022,abs(y+w))*step(abs(q.x+.02*fi),.165-.035*fi)*step(.22,vnoise(vec3(q.x*17.,fi*5.,8.)))); }
    m=Mat(mix(c,vec3(.03,.018,.012),ink*.85),.85,0.,vec3(0)); dust=.15*age;
  } else if(wood<brass){
    float g=fbm(vec3(s.x*1.7,s.y*9.,s.z*17.)),ring=.5+.5*sin((s.z*21.+3.*fbm(vec3(s.x*1.1,2.,s.z*3.)))*1.9);
    vec3 c=mix(vec3(.050,.034,.024),vec3(.105,.070,.044),g*.8+.2*ring); c*=.55+.6*smoothstep(.2,.6,fbm(vec3(s.x*5.,s.y*5.,s.z*46.)));
    c=mix(c,vec3(.15,.115,.082),smoothstep(.03,.0,abs(s.y+1.))*smoothstep(.35,.7,fbm(vec3(s.x*8.,1.,s.z*3.)))*.7*step(.35,s.z));        // the front edge, rubbed pale
    float r=length(p.xz); dust=up*(.36+.55*smoothstep(.38,.62,fbm(vec3(s.xz*4.,5.))+.18*vnoise(vec3(s.xz*46.,2.))))*smoothstep(.36,.52,r+.10*fine);
    dust*=1.-.75*smoothstep(.10,.03,abs(length(p.xz-vec2(-.10,.10))-.50))*smoothstep(.3,.6,fbm(vec3(p.xz*3.,8.)));       // where it stood before somebody moved it
    m=Mat(c,.78,0.,vec3(0));
  } else {
    float low=clamp(-(brass*0.)+smoothstep(.42,.66,fbm(p*7.)),0.,1.),wear=smoothstep(.50,.72,fbm(p*vec3(15.,9.,15.)+3.));
    vec3 c=mix(vec3(.25,.155,.062),vec3(.050,.034,.021),low); c=mix(c,vec3(.50,.335,.15),wear*.50);
    float verd=smoothstep(.56,.74,fbm(p*9.+21.))*smoothstep(.4,-.4,n.y); c=mix(c,vec3(.060,.125,.100),verd*.75);
    m=Mat(c,mix(.30,.62,max(low*.8,verd)),mix(.92,.25,verd),vec3(0)); dust=up*(.30+.6*smoothstep(.35,.7,fbm(p*vec3(13.,5.,13.)+7.)));
  }
  m.albedo=mix(m.albedo,vec3(.158,.160,.154)*(.7+.6*fine),dust); m.metal*=1.-dust; m.rough=mix(m.rough,.95,dust);
  // The ball is the lamp of this shelf: light from it on everything near, and its own round reflection in the brass.
  vec3 L=BALL-p; float d2=dot(L,L); L/=sqrt(d2); float nl=max(dot(n,L),0.),far=max(sqrt(d2)-${BALL.r.toFixed(2)},.0);
  vec3 blue=vec3(.30,.56,.80); float under=wood<min(brass,slip)?smoothstep(.20,.62,length(p.xz))*.85+.15:1.;
  m.emit+=blue*uGlow*(m.albedo*(1.-m.metal*.7)*(nl*1.05+.08)/(.35+far*far*2.1))*under;
  vec3 v=uRot*vec3(0.,0.,1.),rf=reflect(-v,n); m.emit+=blue*uGlow*m.metal*m.albedo*smoothstep(.45,1.,dot(rf,L))*1.9*(1.-m.rough);
  return m;
}`) + OUT;
