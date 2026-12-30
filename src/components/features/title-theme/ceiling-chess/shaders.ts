/** Old turned chess pieces hanging from a dark ceiling, the title below them is their lamp. World: right, down, away; one unit = one square. */
import { FRAG, VERT } from "../ring-mail/gl";

export const MEN_COUNT = 32;

const CAMERA = `
uniform vec3 uEye, uRight, uDown, uAway; // where we stand and how we look
uniform vec3 uLens;                      // px per slope, the px where uAway points to
uniform vec4 uLamp;                      // place and power
`;

/** Shadows of all men, soft with distance: their turned outline swept against the ray to the lamp. */
const SHADE = `
uniform vec4 uMen[${MEN_COUNT}];   // right, away, kind, height
uniform float uLift[${MEN_COUNT}]; // off the ceiling
uniform sampler2D uProfile;
float shade(vec3 p,int own){
  float s=1.;vec3 d=uLamp.xyz-p;float dd=max(dot(d.xz,d.xz),1e-4),l=sqrt(dd);
  for(int i=ZERO;i<${MEN_COUNT};i++){
    vec4 m=uMen[i];
    float on=step(.02,m.w)*(i==own?0.:1.);
    vec2 b=m.xy-p.xz;float t=clamp(dot(b,d.xz)/dd,0.,1.);
    float y=p.y+d.y*t-uLift[i],w=.018+t*l*.05;
    float r=textureLod(uProfile,vec2(clamp(y/max(m.w,.02),0.,1.),(m.z+.5)/6.),0.).r;
    float e=length(b-d.xz*t);
    s*=1.-on*smoothstep(r+w,r-w,e)*smoothstep(m.w+w,m.w-w*.7,y)*smoothstep(-w,w*.5,y+.02)*smoothstep(0.,.06,t*l)*.93;
  }
  return s;
}`;

export const CEILING_FRAG = `${FRAG}${CAMERA}${SHADE}
uniform vec2 uPx;  // the canvas in device px
uniform vec4 uRim; // where it ends on the right: from, over; the far end of the board; how bright the squares are
void main(){
  vec2 u=gl_FragCoord.xy/uPx,p=uArea.xy+vec2(u.x,1.-u.y)*uArea.zw;
  vec3 ray=uRight*(p.x-uLens.y)/uLens.x+uDown*(p.y-uLens.z)/uLens.x+uAway;
  float up=step(ray.y,-.012);
  vec3 w=uEye+ray*(-uEye.y/min(ray.y,-.012));
  vec2 b=w.xz+4.,cell=floor(b);
  float px=length(w-uEye)/uLens.x*(1.+1.2/max(.05,-normalize(ray).y));
  vec4 big=relief(w.xz*150.,640.),fine=relief(w.zx*150.+77.,170.);
  // Eight by eight squares of light and shade on old plaster, not painted: their edges are a little soft.
  vec2 q=abs(fract(b)-.5);float line=.5-max(q.x,q.y);
  float light=mod(cell.x+cell.y+1.,2.);
  light=mix(.5,light,smoothstep(0.,.03+px*1.4,line));
  vec2 out2=max(abs(w.xz)-4.,0.);float off=length(out2);
  float on=1.-smoothstep(.0,.05+px,off);
  float frame=smoothstep(.0,.04+px,off)*(1.-smoothstep(.2,.26+px,off));
  vec3 plaster=vec3(.46,.36,.25)*(.86+.3*big.x+.12*fine.x);
  // A fine crack, a damp stain.
  float crack=smoothstep(.05+px*.8,0.,abs(big.x-.12-.1*fine.x))*smoothstep(.1,.5,big.w)*.55;
  plaster*=1.-crack;plaster=mix(plaster,plaster*vec3(.62,.5,.38),smoothstep(.15,.75,-big.x)*.6);
  vec3 dark=vec3(.042,.026,.017)*(1.+.5*big.x);
  vec3 c=mix(plaster*.1,mix(dark,plaster,light),on);
  c=mix(c,vec3(.03,.018,.011),frame*.8);
  vec3 l=uLamp.xyz-w;float d=length(l);l/=d;
  vec3 n=normalize(vec3(-big.y*2.2-fine.y*.7,1.,-big.z*2.2-fine.z*.7));
  float fall=uLamp.w/(1.+d*d*.035);
  float sh=shade(w,-1);
  float foot=1.;
  for(int i=ZERO;i<${MEN_COUNT};i++){vec4 m=uMen[i];float e=length(m.xy-w.xz);foot*=1.-.75*step(.02,m.w)*exp(-max(0.,e-.27)*9.)*exp(-uLift[i]*5.);}
  c*=(vec3(1.,.82,.6)*max(0.,dot(n,l))*fall*(.05+.95*sh)*uRim.w+vec3(.035,.03,.028))*foot;
  vec2 rm=roomAt(p);
  float a=up*(1.-smoothstep(uRim.x,uRim.x+uRim.y,p.x))*smoothstep(uRim.z+9.,uRim.z,w.z)*smoothstep(0.,46.,rm.y);
  a*=smoothstep(.012,.1,-ray.y);
  c*=mix(.25,1.,smoothstep(0.,90.,rm.x));
  // The letters give the light: a little of it hangs in the air round them.
  float ink=inkAt(p);
  vec2 box=max(vec2(0.),max(uInk.xy-p,p-uInk.xy-uInk.zw));
  float air=exp(-dot(box,box)/9000.)*.012*uLamp.w;
  float under=exp(-dot(box,box)/5200.);
  c*=mix(1.,.1,under);
  vec3 glow=vec3(1.,.8,.56)*air*smoothstep(0.,60.,rm.y);
  a=clamp(a*.97,0.,1.);
  float a2=a+(1.-a)*clamp(air,0.,.3);
  outColor=show((c*a+glow)/max(a2,1e-3),a2);
}`;

export const MAN_VERT = `${VERT}${CAMERA}
layout(location=0) in vec3 aPlace; layout(location=1) in vec4 aFace; // normal, groove
layout(location=2) in vec4 iAt;   // right, off the ceiling, away, turned
layout(location=3) in vec4 iMore; // leaning right, away, gone, seed
layout(location=4) in vec3 iWhat; // number, 1 = white, kind
out vec3 vW, vN, vO; out float vCave; flat out vec4 vMore; flat out vec3 vWhat;
vec3 lean(vec3 v){
  // Over the rim of its foot: first to the right, then away.
  float l=length(iMore.xy);if(l<1e-4)return v;
  vec2 a=iMore.xy/l;float c=cos(l),s=sin(l);
  float along=dot(v.xz,a);vec2 side=v.xz-a*along;
  return vec3(a.x*(along*c+v.y*s)+side.x,v.y*c-along*s,a.y*(along*c+v.y*s)+side.y);
}
void main(){
  float c=cos(iAt.w),s=sin(iAt.w);
  vec3 o=vec3(c*aPlace.x-s*aPlace.z,aPlace.y,s*aPlace.x+c*aPlace.z),n=vec3(c*aFace.x-s*aFace.z,aFace.y,s*aFace.x+c*aFace.z);
  float l=length(iMore.xy);
  vec3 rim=vec3(l>1e-4?iMore.xy/l*.3:vec2(0.),0.).xzy;
  vec3 w=lean(o-rim)+rim+vec3(iAt.x,iAt.y,iAt.z);
  vW=w;vN=lean(n);vO=aPlace;vCave=aFace.w;vMore=iMore;vWhat=iWhat;
  vec3 d=w-uEye;float z=dot(uAway,d);
  vec2 p=uLens.yz+uLens.x*vec2(dot(uRight,d),dot(uDown,d))/z,q=(p-uArea.xy)/uArea.zw*2.-1.;
  gl_Position=vec4(q.x*z,-q.y*z,1.02*z-2.04,z);
}`;

export const MAN_FRAG = `${FRAG}${CAMERA}${SHADE}
uniform vec2 uPx;
in vec3 vW, vN, vO; in float vCave; flat in vec4 vMore; flat in vec3 vWhat;
void main(){
  vec2 u=gl_FragCoord.xy/uPx,p=uArea.xy+vec2(u.x,1.-u.y)*uArea.zw;
  float seed=vMore.w,white=vWhat.y,kind=vWhat.z;
  float a=atan(vO.z,vO.x),r=length(vO.xz);
  // The cut in a bishop's hat.
  float cut=kind>1.5&&kind<2.5?smoothstep(.016,.011,abs(dot(vO-vec3(.05,1.045,0.),normalize(vec3(.62,.78,0.)))))*step(.0,vO.x+.02)*step(.95,vO.y):0.;
  float worn=noise(vec2(a*3.+seed*9.,vO.y*7.))*.6+noise(vec2(a*9.-seed,vO.y*23.))*.4;
  // What dissolves goes grain by grain.
  float grains=noise(vO.xy*34.+seed*7.+vO.z*21.)*.6+noise(vO.zy*13.-seed)*.4;
  if(vMore.z>.001&&grains<vMore.z*1.15-.05)discard;
  // Turned wood: the grain stands upright and is cut into bows by every round.
  vec2 heart=vO.xz-vec2(.16+.1*sin(seed*5.),.12*cos(seed*3.));
  float rings=length(heart)*70.+noise(vec2(vO.y*1.6+seed*3.,a))*3.2+vO.y*2.2;
  float grain=.5+.5*sin(rings*3.1);grain=grain*grain;
  float fibre=mix(.5,noise(vec2(a*r*90.,vO.y*7.+seed))*.6+noise(vec2(a*r*170.,vO.y*16.))*.4,clamp(1.6-length(vW-uEye)/uLens.x*110.,0.,1.));
  vec3 pale=mix(vec3(.6,.37,.16),vec3(.36,.19,.068),grain*.26+fibre*.42+.18*worn);
  vec3 deep=mix(vec3(.19,.058,.024),vec3(.045,.013,.007),grain*.35+fibre*.4);
  vec3 wood=mix(deep,pale,white);
  float dirt=clamp(vCave*(.75+.5*worn),0.,1.);
  wood*=mix(1.,.16,dirt);
  // Edges that hands have rubbed bare, and small knocks.
  float knock=smoothstep(.74,.8,noise(vec2(a*r*24.+seed*11.,vO.y*24.)))*smoothstep(.55,.7,noise(vec2(a*2.,vO.y*3.+seed)));
  wood=mix(wood,mix(vec3(.3,.13,.06),vec3(.3,.17,.07),white),knock*.75);
  vec3 n=normalize(vN);
  float close=clamp(1.6-length(vW-uEye)/uLens.x*130.,0.,1.);
  vec3 bend=close*vec3(noise(vec2(a*r*60.,vO.y*50.))-.5,noise(vec2(a*r*50.+9.,vO.y*60.))-.5,0.)*.07;
  n=normalize(n+bend*(.4+knock*3.));
  vec3 v=normalize(uEye-vW);
  if(dot(n,v)<0.)n=normalize(n-2.*dot(n,v)*v*.98);
  vec3 l=uLamp.xyz-vW;float d=length(l);l/=d;
  float fall=uLamp.w/(1.+d*d*.035);
  float sh=shade(vW+n*.03,int(vWhat.x+.5));
  float roof=mix(.28,1.,smoothstep(-.05,.75,vW.y));
  float nl=dot(n,l),diff=max(0.,(nl+.12)/1.12);diff*=diff;
  vec3 warm=vec3(1.,.83,.6);
  vec3 c=wood*(warm*diff*fall*3.05*(.06+.94*sh)+vec3(.05,.044,.045)*roof);
  // Old polish: a long soft light of the letters, a sharp one in it, the room in the dark sides.
  float polish=(1.-dirt*.8)*(1.-knock*.7)*(.65+.5*worn);
  vec3 h=normalize(l+v);float nh=max(0.,dot(n,h)),f=.045+.955*pow(1.-max(.16,dot(n,v)),5.);
  c+=warm*fall*sh*polish*(pow(nh,26.)*.16+pow(nh,190.)*.9)*step(0.,nl+.1);
  vec3 rf=reflect(-v,n);
  vec3 room=roomOf(vec3(dot(rf,uRight),dot(rf,uDown),-dot(rf,uAway)),4.);
  c+=room*(f*.9+.02)*polish*roof;
  // Her side: the light on her hair and dress comes back from the right.
  c+=wood*vec3(.62,.36,.26)*.34*max(0.,dot(n,normalize(vec3(.86,.28,-.42))))*roof;
  c*=mix(1.,.05,cut);
  c*=1.-smoothstep(0.,1.,vMore.z)*.8;
  vec2 rm=roomAt(p);
  // Those behind the title stay in its dark.
  float ink=inkAt(p);
  c*=mix(.07,1.,smoothstep(-2.,70.,ink))*mix(.16,1.,smoothstep(0.,80.,rm.x));
  // She stands before them: what comes near her goes into the dark behind her.
  outColor=show(c,smoothstep(2.,30.,rm.y));
}`;
