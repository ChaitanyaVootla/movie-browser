/** A pod's white shell, metal, lit hollow and thick frosted glass, and what they mirror. */
import { FRAG, VERT } from "../ring-mail/gl";
import { HALL } from "./hall.glsl";
import { RINGS } from "./pod";

/** What a pod on the left side of the walkway mirrors: the nebula and the door behind it, the other rank before it. x right, y up, z to us. */
export const ROUND_FRAG = `${FRAG}
uniform vec2 uPixels; uniform float uSurge;
void main(){
  vec2 u=gl_FragCoord.xy/uPixels; float a=(u.x-.5)*6.28318,b=u.y*3.14159; vec3 d=vec3(sin(a)*sin(b),cos(b),cos(a)*sin(b));
  float k=max(-d.z,0.)+.32; vec2 at=vec2(.5+.42*(d.x/k-.55),.60-.42*d.y/k); vec3 back=textureLod(uStill,clamp(at,.02,.98),4.).rgb; back+=back*smoothstep(.55,.95,min(back.g,back.b))*(3.6+5.*uSurge);
  vec3 c=mix(vec3(.010,.009,.014)+vec3(.035,.016,.018)*max(d.y,0.),back,smoothstep(.10,-.45,d.z));
  // The other rank: upright soft lights, one behind the other.
  for(int i=ZERO;i<4;i++){float f=float(i),m=.42+.30*f-.02*f*f,w=.10-.014*f; c+=vec3(.66,.88,1.)*(2.6-.45*f)*smoothstep(w,w*.35,abs(a-m))*smoothstep(-.10,.0,d.y)*smoothstep(.62-.07*f,.50-.07*f,d.y);}
  c+=vec3(.55,.66,.80)*.30*smoothstep(.10,.04,abs(a+.95))*smoothstep(-.1,.05,d.y)*smoothstep(.75,.5,d.y);
  c=mix(c,vec3(.012,.006,.007)+back*.10,smoothstep(.0,-.18,d.y)*.92);
  outColor=vec4(sqrt(c/8.),1.);
}`;

/** Baked once: frost as it grows on cold glass: feathers from the edge inwards, thin in the middle. r how thick, g b its slope. */
export const FROST_FRAG = `${FRAG}
uniform vec2 uPixels;
float turned(vec2 p,vec2 at,float a,float l,float s){vec2 d=p-at,x=vec2(d.x*cos(a)+d.y*sin(a),-d.x*sin(a)+d.y*cos(a)); x.y+=.16*l*sin(x.x/l*2.6+s*6.)*x.x/l; float k=x.x/l,side=abs(x.y),ragged=noise(vec2(x.x*70.,s*50.+sign(x.y)*9.)),reach=l*.30*(1.-k)*smoothstep(-.02,.16,k)*(.35+1.1*ragged);
  float vane=smoothstep(reach,reach*.25,side)*step(0.,k)*step(k,1.),barb=abs(fract((x.x-side*.72)*(42.+22.*s)+ragged*.6)-.5)*2.; return vane*(.50+.42*smoothstep(.9,.1,barb))+smoothstep(.005*(1.-k)+.001,.0,side)*step(0.,k)*step(k,1.)*.35;}
float thick(vec2 u){
  vec2 p=vec2(u.x,u.y*1.96); float edge=pow(pow(abs(u.x-.5)*2.,2.7)+pow(abs(u.y-.5)*2.,2.7),1./2.7),most=0.;
  for(int i=ZERO;i<76;i++){float f=float(i),s=hash(vec2(f,3.1)),t=(f+s*.8)/38.*6.28318; vec2 c=vec2(cos(t),sin(t)),e=.5+.5*sign(c)*pow(abs(c),vec2(.74)); e.y*=1.96; vec2 in_=vec2(.5,.98)-e; float a=atan(in_.y,in_.x)+(hash(vec2(f,7.))-.5)*1.5; float deep=f<38.?.0:.10+.16*hash(vec2(f,5.)); most=max(most,turned(p,e+in_*(deep-.03),a,.09+.30*s*s*s,s)*(.95-.35*s-deep));}
  float n=noise(p*7.)*.5+noise(p*17.)*.3+noise(p*43.)*.2,rime=smoothstep(.34,1.04,edge+(n-.5)*.20); return clamp(rime*(.52+.34*n)+most*(.20+.55*rime)*(.6+.6*n)+.12*n,0.,1.);
}
void main(){vec2 u=gl_FragCoord.xy/uPixels,e=1./uPixels; float h=thick(u),x=thick(u+vec2(e.x,0.)),y=thick(u+vec2(0.,e.y)); outColor=vec4(h,clamp(.5+(x-h)*2.,0.,1.),clamp(.5+(y-h)*2.,0.,1.),1.);}`;

export const POD_VERT = `${VERT}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aNormal; layout(location=2) in vec2 aOwn; layout(location=3) in vec2 aWhat;
layout(location=4) in vec4 iAt; layout(location=5) in vec4 iState; layout(location=6) in vec4 iMore; // x, z, turned, side | glow, warm, climb, lid | seed, near, frost, size
uniform vec4 uView; uniform float uFlip;
centroid out vec3 vAt,vN; centroid out vec2 vOwn,vWhat; flat out vec4 vState,vMore; flat out float vSide;
void main(){
  vec3 p=aAt,n=aNormal; float lid=step(9.5,aWhat.x); vec2 a=vec2(cos(iState.w*lid),sin(iState.w*lid)),d=p.xz-vec2(-.43,.03);
  p.xz=vec2(-.43,.03)+vec2(d.x*a.x-d.y*a.y,d.x*a.y+d.y*a.x); n.xz=vec2(n.x*a.x-n.z*a.y,n.x*a.y+n.z*a.x);
  // The left rank is hung on its other side, so that all lids open away from the title.
  p.x*=iAt.w;n.x*=iAt.w; const vec2 l=vec2(.99500,.09983); p.yz=vec2(p.y*l.x+p.z*l.y,p.z*l.x-p.y*l.y); n.yz=vec2(n.y*l.x+n.z*l.y,n.z*l.x-n.y*l.y);
  vec2 t=vec2(cos(iAt.z),sin(iAt.z)); p*=iMore.w; p.xz=vec2(p.x*t.x+p.z*t.y,p.z*t.x-p.x*t.y); n.xz=vec2(n.x*t.x+n.z*t.y,n.z*t.x-n.x*t.y);
  vec3 w=vec3(iAt.x+p.x,p.y*uFlip,p.z-iAt.y); vAt=w;vN=vec3(n.x,n.y*uFlip,n.z);vOwn=aOwn;vWhat=vec2(aWhat.x-10.*lid,aWhat.y);vState=iState;vMore=iMore;vSide=iAt.w;
  float z=max(-w.z,.2); vec2 q=vec2(uView.x+uView.z*w.x/z,uView.y-uView.z*(w.y-uView.w)/z),r=(q-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(r.x*z,-r.y*z,(z-12.)/12.*z,z);
}`;

const POD = `${HALL}
uniform sampler2D uRound;
centroid in vec3 vAt,vN; centroid in vec2 vOwn,vWhat; flat in vec4 vState,vMore; flat in float vSide;
vec3 roundAt(vec3 d,float rough){d.x*=-vSide; vec3 c=textureLod(uRound,vec2(atan(d.x,d.z)/6.28318+.5,acos(clamp(d.y,-1.,1.))/3.14159),rough*6.5).rgb;return c*c*8.;}
/** The light of the rings at a height: the rings themselves (x) and what they throw (y). They climb. */
vec2 ringsAt(float y,float soft){
  vec2 s=vec2(0.); float at[5]=float[5](${RINGS.map((r) => r.toFixed(3)).join(",")});
  for(int i=ZERO;i<5;i++){float f=float(i),on=vState.z<0.?0.:smoothstep(f*.18,f*.18+.14,vState.z); float lit=max(vState.x*(vState.z<0.?1.:on),.10+.07*sin(vMore.x*40.+f*2.)),d=abs(y-at[i]); s+=vec2(exp(-pow(d/(.011+soft),2.)),exp(-d/(.13+soft)))*lit;}
  return s;
}
vec3 door(vec3 P){return vec3(0.,1.9,-max(9.,-P.z+2.2))-P;}
`;

export const POD_FRAG = `${FRAG}${POD}
uniform float uFlip;
void main(){
  vec2 p=here(); vec3 V=normalize(vec3(0.,uView.w,0.)-vAt),N=normalize(vN),T=door(vAt),D=normalize(T); if(dot(N,V)<0.) N=-N;
  float nv=max(dot(N,V),.02),kind=floor(vWhat.x+.5),open=vWhat.y,z=-vAt.z,y=vOwn.y; vec3 L=mix(COLD,WARM,vState.y); float glow=vState.x;
  float hollow=step(1.5,kind)*step(kind,2.5),metal=step(.5,kind)*step(kind,1.5),lamp=step(2.5,kind)*step(kind,3.5),dark=step(3.5,kind)*step(kind,4.5),rim=step(4.5,kind),shell=step(kind,.5);
  vec4 grain=texture(uRelief,vOwn*vec2(9.,1.7)),wear=texture(uRelief,vOwn*vec2(2.1,.6)+vMore.x); N=normalize(N+vec3(grain.gb-.5,0.)*.05*(shell+rim));
  // Seams of the shell, pads of the hollow.
  float seam=shell*(smoothstep(.010,.003,abs(y-.68))+smoothstep(.010,.003,abs(y-1.42))+smoothstep(.010,.003,abs(y-2.12))),pad=hollow*abs(sin((y-.12)*3.14159/.113)); N=normalize(N+hollow*vec3(0.,cos((y-.12)*3.14159/.113)*sign(sin((y-.12)*3.14159/.113))*.55*(1.-pad*.6),0.));
  vec3 alb=vec3(.66,.655,.65)*(shell+rim)*(.90+.14*wear.r)*(1.-.75*seam)+vec3(.46,.45,.45)*hollow*(.35+.65*pad)+vec3(.030,.030,.034)*dark; alb*=mix(1.,.50+.50*smoothstep(.0,.42,y),shell); alb*=mix(1.,.66+.34*smoothstep(.3,1.9,vAt.y*uFlip),shell+rim);
  vec3 dn=fwidth(vN); float rough=mix(.30,.62,hollow)+(wear.r-.5)*.16+.04*metal; rough=sqrt(rough*rough+min(dot(dn,dn)*.35,.16)); vec3 f0=mix(vec3(.045),vec3(.93,.77,.58),metal);
  float dl=max(dot(N,D)*.82+.18,0.)*mix(1.,.05,hollow),fall=1./(1.+dot(T,T)*.02); vec3 sun=vec3(1.,.86,.72)*(2.3+3.4*uSurge)*fall;
  vec3 R=reflect(-V,N),F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough*.7); float under=smoothstep(-.02,.35,vAt.y*uFlip);
  vec3 over=vec3(.80,.90,1.)*.16*pow(max(dot(N,normalize(vec3(-vSide*.45,.70,.55))),0.),2.2); vec3 c=alb*(roundAt(N,.95)*1.15+vec3(.020,.026,.034)+over)*open*(.4+.6*under)*(1.-hollow*.75)+alb*sun*dl*open*.55; c+=roundAt(R,rough)*F*mix(open,1.,.3)*(1.-hollow*.8)*mix(1.,.45,dark);
  c+=sun*pow(1.-nv,3.5)*max(dot(D,-V),0.)*(shell+rim+metal*.6)*.75;
  // Its own light: rings in the hollow and warmth where somebody sleeps; a little of it on rim and foot.
  vec2 rings=ringsAt(vAt.y*uFlip,.0); float held=mix(1.,.50,glow); c+=hollow*held*(alb*L*rings.y*.95+L*rings.x*1.7+L*L*rings.x*.8); c+=hollow*alb*vec3(1.,.55,.27)*(.62+.45*glow)*exp(-pow((y-1.2)/.62,2.)-pow(vOwn.x/.30,2.));
  c+=L*alb*(rim*step(0.,vOwn.y)+metal)*(.04+.30*glow)*rings.y*.4; float foot=exp(-abs(y-.088)/.05); c+=lamp*L*(.50+2.4*glow)+(dark+shell*step(y,.3))*L*foot*(.05+.26*glow)*.8;
  c+=shell*L*glow*(1.-.0)*exp(-pow(abs(y-1.42)/.006,2.))*1.3;
  // Tiny lamps and a small dark screen on the rim.
  vec2 s=vec2((vOwn.x-.052)*4.7,(1.-smoothstep(.0,1.,vOwn.y))*.052); float dots=0.,sleep=.65+.35*sin(uSea*1.3+vMore.x*30.); for(int i=ZERO;i<4;i++) dots+=smoothstep(.0085,.004,length(s-vec2(float(i)*.036,.0)))*(i==0?1.:.45+.4*step(.5,fract(vMore.x*(7.+float(i)*3.))));
  float screen_=rim*step(.55,vOwn.y)*smoothstep(.036,.033,abs(s.x-.20)); c=mix(c,vec3(.004,.006,.008)+L*(.12+.25*glow)*step(.55,fract(s.x*95.))*step(fract(vMore.x*9.+floor(s.x*95.)*.37),.6),screen_); c+=rim*step(.1,vOwn.y)*dots*L*(2.2*sleep+2.5*glow);
  c+=rim*L*exp(-dot(s,s)/.0022)*.10*step(-.2,vOwn.y);
  float deep=1.-exp(-max(z-4.4,0.)/9.5); c=mix(film(c),hazeAt(p)*.72,clamp(deep,0.,.8));
  c*=quiet(p); float me=smoothstep(1.,7.,themAt(p));
  // Under the floor: its mirror image, soon lost.
  float a=uFlip>0.?1.:.40*exp(-max(-vAt.y,0.)/.55)*step(vAt.y,.0)*(1.-deep*.7);
  outColor=show(c,a*me);
}`;

export const GLASS_FRAG = `${FRAG}${POD}
uniform sampler2D uFrost,uWiped;
void main(){
  vec2 p=here(); vec3 V=normalize(vec3(0.,uView.w,0.)-vAt),N=normalize(vN),T=door(vAt),D=normalize(T); float back=step(dot(N,V),0.); N*=1.-2.*back;
  float nv=max(dot(N,V),.02),far=vWhat.y,z=-vAt.z; vec3 L=mix(COLD,WARM,vState.y); float glow=vState.x; vec2 u=vec2(vOwn.x/.89+.5,(vOwn.y-.30)/1.92);
  vec4 f=texture(uFrost,vec2(fract(vMore.x*5.)>.5?u.x:1.-u.x,u.y)); float wiped=textureLod(uWiped,vec2(u.x,u.y),0.).r*vMore.y,low=mix(.62,.10,vMore.z)+wiped*1.15+min(vState.w*.5,.42),cover=smoothstep(low-.10,low+.52,f.r+.05)*(1.-wiped*.85),wet=wiped*(1.-wiped)*4.;
  vec3 Nf=normalize(N+vec3((f.gb-.5)*vec2(-vSide,1.)*1.6,0.)*cover);
  // Frost: it takes the light of the rings from inside, the hall's from outside, and glitters where the door shines along it.
  vec2 rings=ringsAt(vOwn.y,.035); float inner=exp(-pow((vOwn.y-1.2)/.56,2.)-pow(vOwn.x/.30,2.)); vec3 sun=vec3(1.,.86,.72)*(2.3+3.4*uSurge)/(1.+dot(T,T)*.02);
  vec3 ice=L*(rings.x*.62+rings.y*.36)*mix(1.,.62,glow)+vec3(1.,.55,.26)*inner*(.26+.30*glow)+roundAt(Nf,.9)*.62+vec3(.018,.026,.034)+sun*max(dot(Nf,D)*.7+.18,0.)*.26; ice*=.62+.62*f.r;
  ice+=sun*pow(max(dot(reflect(-V,Nf),D),0.),10.)*.35*f.r;
  // Two faces of thick glass, each with its own mirror image.
  vec3 R=reflect(-V,N),n2=normalize(N+vec3(.055*vSide,.030,.0)); float F=.05+.95*pow(1.-nv,4.6); vec3 r=roundAt(R,.03+.35*cover)*F*1.7+roundAt(reflect(-V,n2),.10+.3*cover)*vec3(.80,.96,1.)*F*.85; r+=wet*roundAt(normalize(R+vec3((f.gb-.5)*1.5,0.)),.1)*.25;
  float lip=smoothstep(.935,.985,far),line=smoothstep(.972,.984,far)*smoothstep(.998,.988,far); vec3 edge=(vec3(.30,.62,.66)*(.10+roundAt(N,.8)*.8)+L*(.05+.5*glow)+sun*vec3(.7,.95,1.)*max(dot(normalize(vN*vec3(1.,1.,0.)+1e-4),D),0.)*.30)*lip+(L*.35*(.25+glow)+vec3(.35,.5,.5)*.25)*line;
  float A=cover*mix(.90,.72,glow)+.10*lip+.035; vec3 c=film((ice*cover*.95+vec3(.004,.010,.012))); r=film(r+edge); float lum=clamp(max(r.r,max(r.g,r.b)),0.,1.),a=1.-(1.-A)*(1.-lum); c=(c*(A>0.?cover*.95+.05:0.)*(1.-lum)+r)/max(a,.001);
  float deep=1.-exp(-max(z-4.4,0.)/9.5); c=mix(c,hazeAt(p)*.72,clamp(deep,0.,.8)); c*=quiet(p);
  outColor=show(c,a*smoothstep(1.,7.,themAt(p)));
}`;
