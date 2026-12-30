/** How I Met Your Mother: a yellow umbrella that glows in the light of a street lamp, a wet street with the city out of focus, rain (GLSL). */
import { FRAG, OWN_UNIT, VERT } from "../ring-mail/gl";
import { STAFF } from "./umbrella";

/** The umbrella as the wet ground sees it. */
export const MIRROR = OWN_UNIT;
export const LIGHTS = 22;

/** The same ribs as umbrella.ts. */
const BONES = `
uniform vec3 uGrip; uniform vec4 uPose; uniform float uLong,uRain,uGust;   // uPose: roll, pitch, spin, open
vec2 rib(float s){
  float o=clamp(uPose.w,0.,1.),t=clamp(uPose.w-1.,0.,1.2),a=.11+1.426*o+.124*t,b=-.03-.703*o+1.518*t; if(abs(b)<.01) b=.01;
  return vec2((cos(a)-cos(a+b*s))/b,(sin(a+b*s)-sin(a))/b);
}
vec3 world(vec3 p){
  p.y+=${STAFF.toFixed(3)}; p*=uLong; float cr=cos(uPose.x),sr=sin(uPose.x),cp=cos(uPose.y),sp=sin(uPose.y),up=p.y*cp+p.z*sp;
  return vec3(uGrip.x+p.x*cr+up*sr,uGrip.y-(up*cr-p.x*sr),uGrip.z+p.z*cp-p.y*sp);
}
vec3 cloth(float k,float a,float s){
  float dip=4.*a*(1.-a); s*=1.-.085*dip; vec2 q=rib(s);
  float p0=uPose.z+k*.785398,p1=p0+.785398,pm=p0+.392699; vec3 m=vec3(cos(pm),0.,sin(pm)),t=vec3(-sin(pm),0.,cos(pm));
  vec3 e=mix(vec3(cos(p0),0.,sin(p0)),vec3(cos(p1),0.,sin(p1)),a),p=vec3(e.x*q.x,-q.y,e.z*q.x);
  // Folded, the cloth is wider than the room between two ribs: it hangs in a pleat.
  float w=.7654*(cos(1.536)-cos(1.536-.733*s))/-.733,c=.7654*q.x,more=.5*sqrt(max(0.,w*w-c*c))*smoothstep(1.,.75,uPose.w);
  p+=(m*.15+t*.70)*more*sin(3.1416*a)+m*(-.012*dip*s);
  return p+m*uGust*.05*s*s*dip*sin(uRain*11.+k*2.1+s*5.);
}`;

export const CLOTH_VERT = `${VERT}
layout(location=0) in vec3 aAt;   // panel, across, along
${BONES}
out vec3 vAt; out vec3 vPos; out vec3 vN; out vec3 vOut; out float vWide;
void main(){
  vec3 q=aAt; float e=.02; vec3 l=cloth(q.x,q.y,q.z),p=world(l);
  float a=q.y<.5?e:-e,s=q.z<.5?e:-e;
  vec3 da=(world(cloth(q.x,q.y+a,q.z))-p)/a,ds=(world(cloth(q.x,q.y,q.z+s))-p)/s;
  vN=cross(da,ds); vOut=p-world(vec3(0.,l.y-.55,0.)); vAt=q; vPos=p; vWide=length(da); gl_Position=screen(p,1./1500.);
}`;

const LAMP = "normalize(vec3(-.42,-.74,-.52))";
export const CLOTH_FRAG = `${FRAG}
in vec3 vAt; in vec3 vPos; in vec3 vN; in vec3 vOut; in float vWide;
uniform float uLong,uRain; uniform vec4 uPose; uniform vec4 uRoof;
/** One drop in a cell: where in it (-1..1) and how much of it is here. */
vec3 bead(vec2 m,float size,float many,float seed){
  float c=floor(m.x/size); m.y-=uRain*(6.+34.*hash(vec2(c,seed)))*step(8.,size); vec2 id=vec2(c,floor(m.y/size)),h=vec2(hash(id+seed),hash(id*1.7+seed+9.));
  float r=size*(.10+.20*h.y),on=step(h.x,many); vec2 d=(fract(m/size)-.32-.36*vec2(h.y,fract(h.x*7.)))*size/r; d.y*=mix(1.,.72,step(8.,size));
  return vec3(d,on*smoothstep(1.,.75,length(d)));
}
void main(){
  float s=vAt.z,a=vAt.y,side=min(a,1.-a)*vWide; vec3 n=normalize(vN); n*=dot(n,vOut)<0.?-1.:1.;
  vec2 m=vec2((a-.5)*vWide+vAt.x*300.,s*uLong);
  // Pulled between ribs: fine lines from the tips and the top.
  vec4 pull=relief(vec2((a-.5)*150.*(1.+.6*s)+vAt.x*61.,s*46.),150.),weave=relief(m,44.);
  n=normalize(n+vec3(pull.y*.16+weave.y*.03,pull.z*.10,0.));
  vec3 lamp=${LAMP}; float at=dot(n,lamp),in_=step(n.z,0.);
  // The lamp hangs behind it, up on the left: at once through the far side, from within through the near side.
  vec3 through=vec3(1.08,.60,.004),skin=vec3(.95,.60,.008);
  vec3 to=(vec3(uRoof.x-uLong*.34,uRoof.y-uLong*.62,-uLong*1.05)-vPos)/uLong; float near=1./(.42+dot(to,to)*.78); vec3 ray=normalize(to); float hit=max(0.,dot(n,ray));
  float fold_=1.+.20*pull.x+.10*pull.z;
  float inner=(.42+1.30*near*smoothstep(1.15,.10,s))*(1.-.30*smoothstep(.55,1.,s))*fold_*(1.+.35*n.x*-1.);
  vec3 out_=through*inner+skin*(hit*near*1.0+.02)+skin*max(0.,dot(n,normalize(vec3(.85,-.05,.52))))*vec3(.26,.20,.15);
  // Inside: ribs and struts throw soft shadows, the middle hides from the lamp.
  float strut=exp(-pow((s-.5)*13.,2.))*smoothstep(26.,4.,side)*.35;
  vec3 under=through*(.055+1.75*hit*near*fold_)*mix(1.,.42,smoothstep(.42,.02,s))*(1.-strut); under=mix(under,under*vec3(1.05,.80,.6),smoothstep(.55,.05,hit*near));
  vec3 col=mix(out_,under,in_);
  // Ribs and seams show as shadow, the hem is sewn.
  float seam=smoothstep(3.4,.8,side); col*=1.-mix(.42,.66,in_)*seam; col+=skin*.16*smoothstep(1.6,0.,abs(side-4.))*(1.-in_);
  float hem=(1.-s)*uLong; col*=1.-.34*smoothstep(1.3,.4,abs(hem-6.)); col*=1.-.25*smoothstep(1.6,0.,hem);
  col*=mix(.45,1.,smoothstep(.028,.045,s));
  // Wet: beads that hold the light, some run down.
  float wet=1.-in_; vec3 b=bead(m,5.,.55,3.),c=bead(m+31.,11.,.42,17.),d=bead(m+77.,17.,.26,5.); vec3 z=b.z>c.z?b:c; z=d.z>z.z?d:z; z.z*=mix(.38,1.,wet);
  vec3 lens=col*(.50+1.25*smoothstep(-.4,1.,z.y))+vec3(.62,.55,.42)*smoothstep(.36,.05,length(z.xy-vec2(-.30,-.42)))*wet;
  col=mix(col,lens,z.z*.9);
  vec3 r=reflect(vec3(0.,0.,-1.),n); float edge=pow(1.-abs(n.z),3.);
  // Bright cloth stays yellow: it does not run into lemon.
  float full=max(col.r,col.g*1.6); col*=1./(1.+.42*full*full/(1.+.55*full)); col+=vec3(.04,.07,.03)*smoothstep(.75,1.6,full);
  col+=wet*(vec3(.95,.80,.58)*pow(max(0.,dot(r,lamp)),14.)*.30+vec3(.05,.07,.11)*edge*.7+vec3(.42,.20,.12)*pow(max(0.,dot(r,normalize(vec3(.9,.05,.35)))),10.)*.35);
  outColor=show(col,1.);
}`;

export const STEEL_VERT = `${VERT}
layout(location=0) in vec4 aAt;   // what, which, along, around
${BONES}
out vec3 vN; out float vWhat; out vec3 vPos; out float vAlong;
float runner(){vec2 q=rib(.5);return q.y+sqrt(max(0.,.2704-q.x*q.x));}
vec3 line(float w,float k,float t){
  if(w<.5) return vec3(0.,-t*.97,0.);
  if(w<1.5) return vec3(0.,t*.115,0.);
  if(w<2.5){float bow=max(0.,t-.42)/.58*3.5;return vec3(-.052*(1.-cos(bow)),-.86-.13*min(t/.42,1.)-.052*sin(bow),0.);}
  if(w<3.5){vec3 p=cloth(k,0.,t);return p-vec3(p.x,.02,p.z)*.022;}
  float a=uPose.z+k*.785398; vec2 q=rib(.5),e=rib(1.);
  if(w<4.5) return mix(vec3(0.,-runner(),0.),vec3(cos(a)*q.x,-q.y-.012,sin(a)*q.x),t);
  if(w<5.5) return vec3(0.,-runner()-.03+.06*t,0.);
  vec2 g=rib(1.+.032*t);return vec3(cos(a)*g.x,-g.y,sin(a)*g.x);
}
void main(){
  float w=aAt.x,t=aAt.z,e=.01; vec3 l=line(w,aAt.y,t),p=world(l),q=world(line(w,aAt.y,t<.5?t+e:t-e)); vec3 d=normalize((q-p)*(t<.5?1.:-1.)+vec3(0.,1e-5,0.));
  float r=w<.5?.0105:w<1.5?mix(.013,.0055,t):w<2.5?mix(.020,.017,t)*(t>.985?.6:1.):w<3.5?.0052:w<4.5?.0048:w<5.5?.021:.0105;
  vec3 u=normalize(cross(d,vec3(.31,.22,.92))),v=cross(d,u); vN=cos(aAt.w)*u+sin(aAt.w)*v; vWhat=w; vAlong=t;
  p+=vN*max(r*uLong,.55); vPos=p; gl_Position=screen(p,1./1500.);
}`;
export const STEEL_FRAG = `${FRAG}
in vec3 vN; in float vWhat; in vec3 vPos; in float vAlong;
void main(){
  vec3 n=normalize(vN),r=reflect(vec3(0.,0.,-1.),n),lamp=${LAMP}; float side=pow(max(0.,dot(r,normalize(vec3(-.75,-.35,.35)))),9.),bar=pow(max(0.,dot(r,normalize(vec3(.92,-.05,.3)))),7.);
  vec3 steel=vec3(.030,.034,.040)+vec3(.80,.74,.62)*side*.75+vec3(.62,.30,.18)*bar*.55+vec3(.34,.18,.012)*max(0.,-n.y)*.8;
  float grain=noise(vec2(vAlong*7.,vPos.x*.35))*.5+noise(vec2(vAlong*30.,vPos.y*.6))*.5;
  vec3 wood=vec3(.20,.068,.018)*(.55+.7*grain)*(.22+.9*max(0.,dot(n,normalize(vec3(-.5,-.55,.6))))+.35*max(0.,n.x))+vec3(.9,.72,.5)*pow(max(0.,dot(r,normalize(vec3(-.45,-.5,.72)))),26.)*.5;
  float isWood=step(1.5,vWhat)*step(vWhat,2.5); vec3 c=mix(steel,wood,isWood);
  if(vWhat>4.6) c=c*.8+vec3(.02);
  outColor=show(c,1.);
}`;

/** Rain in cells of its own: how much of a streak is here. */
const RAIN = `
uniform float uRain,uBead,uSlant,uUnder; uniform vec4 uRoof; uniform vec4 uLand;
float rain(vec2 p,vec2 size,float seed,float fast,float wide){
  p.x+=p.y*uSlant; float c=floor(p.x/size.x),h=hash(vec2(c,seed)),y=p.y/size.y-uRain*fast*(.85+.3*h)+h*17.,id=floor(y),g=hash(vec2(id,c+seed)),f=fract(y);
  float x=(fract(p.x/size.x)-.15-.7*hash(vec2(c+seed,id)))*size.x,most=mix(.34+.34*g,2.6*wide/size.y,uBead);
  float line=smoothstep(wide*mix(1.,1.7,uBead),wide*.25,abs(x)),in_=smoothstep(0.,most*mix(.7,.35,uBead),f)*smoothstep(most*1.05,most*.8,f);
  return line*in_*step(.42,g)*(.45+.55*h);
}
/** Dry under it. */
float roof(vec2 p){float x=p.x-uRoof.x+(p.y-uRoof.y)*uSlant;return smoothstep(uRoof.z,uRoof.z-26.,abs(x))*smoothstep(uRoof.y-12.,uRoof.y+26.,p.y)*uRoof.w;}
/** It rains on our side of the picture only. */
float outside(vec2 p){float x=(p.x-uStillAt.x)/uStillAt.z,y=smoothstep(uStillAt.y+uStillAt.w-20.,uStillAt.y+uStillAt.w+50.,p.y)*uUnder;return max(1.-smoothstep(.16,.36,x),y);}
`;

export const ROOM_FRAG = `${FRAG}
uniform vec4 uLight[${LIGHTS}]; uniform vec3 uTint[${LIGHTS}]; uniform sampler2D uMirror; uniform float uPxl,uLong,uGround,uGlow; uniform vec3 uGrip;
${RAIN}
float fold(float t,float w){return w-abs(mod(t,2.*w)-w);}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl),q=(p-uStillAt.xy)/uStillAt.zw; float hor=uLand.w,down=p.y-hor,wet=smoothstep(-3.,5.,down);
  float here=smoothstep(.0,.30,q.x)*smoothstep(1.,mix(1.001,.93,uUnder),q.y),sx=q.x>0.?q.x:.02+fold(-q.x,.28),sy=q.y>1.?1.-fold(q.y-1.,.22):q.y;
  vec3 pic=stillAt(p,.5),far_=stillAt(uStillAt.xy+uStillAt.zw*vec2(sx*.9+.02,sy),54.);
  float away=clamp((uLand.x-p.x)/uLand.x,0.,1.);
  // Night air: the wall of the picture opens into mist over a street.
  vec4 mist=relief(p*vec2(.6,1.)+vec2(uRain*7.,0.),640.);
  vec3 air=(far_*vec3(.55,.86,1.30)+vec3(.002,.006,.014))*mix(.95,.50,away)*(1.+.34*mist.x);
  // A few dark house fronts, far out of focus.
  float roofs=.10+.62*noise(vec2(p.x/uLand.x*6.5+3.,1.)); air*=mix(1.,.66,smoothstep(roofs-.22,roofs+.30,p.y/hor)*(1.-here));
  // The street: wet, so it is mostly what it mirrors.
  vec4 a=relief(vec2(p.x*.55,down*2.3),210.),b=relief(vec2(p.x*.9+uRain*3.,down*3.4+40.),74.); float shake=(a.y*.65+b.y*.35)*(2.5+.075*max(0.,down));
  vec3 ground=(far_*vec3(.34,.46,.62)+vec3(.001,.004,.009))*(.75+.35*a.x); float x=p.x+shake*1.6,glint=.55+.55*a.x+.50*b.x;
  vec3 glow=vec3(0.),line=vec3(0.);
  for(int i=ZERO;i<${LIGHTS};i++){
    vec4 l=uLight[i]; vec2 d=(p-l.xy)/l.z; float r=length(d); glow+=uTint[i]*l.w*(smoothstep(1.06,.84,r)*(.62+.38*r*r)*1.25+.045*exp(-r*r*.20));
    float h=hor-l.y,e=(p.y-hor-h*.42)/(h*.62+34.),w=(x-l.x)/(l.z*.72+.05*max(0.,down)); line+=uTint[i]*l.w*exp(-w*w-e*e);
  }
  vec3 night=air+glow*(1.-.94*here),street=ground+line*.95*max(0.,glint)*(1.-here);
  vec3 c=mix(night,street,wet); c=mix(c,pic+mix(vec3(0.),line*.10*max(0.,glint),wet)+glow*.05,here);
  float ours=1.-smoothstep(.30,.42,q.x)*step(q.y,1.);
  // Its light in the mist and on the ground.
  vec2 g=(p-vec2(uRoof.x,uRoof.y))/(uLong*vec2(1.35,.95)); c+=vec3(.42,.21,.018)*.055*exp(-dot(g,g)*2.1)*uGlow*ours;
  vec2 f=(p-vec2(uRoof.x,uGround))/(uLong*vec2(.98,.20)); c+=vec3(.62,.32,.02)*exp(-dot(f,f)*1.5)*uGlow*wet*(.035+.22*max(0.,glint-.25))*ours;
  // The umbrella upside down in the wet, longer the farther it is.
  float e=p.y-uGround+3.; vec4 m=vec4(0.);
  if(e>0.){for(int i=ZERO;i<5;i++){float k=1.+float(i)*1.5;vec2 u=vec2(x,uGround-e*k)/uSize;u.y=1.-u.y;m+=textureLod(uMirror,u,1.2+log2(1.+e*.05*k))*.2*step(0.,u.y)*step(u.y,1.);}}
  vec3 seen=m.rgb/max(.05,m.a); c=mix(c,seen*seen*1.25,clamp(m.a*1.5*(.50+.55*max(0.,glint))*exp(-e/170.),0.,.82)*wet*ours);
  // And the title.
  float t=p.y-uInk.y-uInk.w*.97; if(t>0.){vec4 l=logoAt(vec2(p.x+shake*1.3,uInk.y+uInk.w*.97-t*1.25));c+=vec3(.80,.78,.70)*l.a*.17*exp(-t/34.)*max(0.,.5+glint*.6);}
  // Rings where it rains into the wet.
  if(down>4.){
    float dry=1.-exp(-dot(f*.95,f*.95)*1.1)*uRoof.w,ring=0.;
    for(int i=ZERO;i<3;i++){float j=float(i);vec2 z=vec2(34.,12.)*(1.+j*.85),o=p/z+vec2(j*3.7,j*1.3),id=floor(o);float h=hash(id+j*19.),w=fract(uRain*1.35+h*9.);vec2 d=(fract(o)-.5-.22*(vec2(h,fract(h*13.))-.5))*z*vec2(1.,2.9);
      float band=exp(-pow((down-14.-j*52.)/(18.+j*30.),2.)); ring+=exp(-pow((length(d)-w*z.x*.46)/(1.05+.5*j),2.))*(1.-w)*step(.45,fract(h*31.))*band;}
    c+=ring*dry*outside(p)*(c*1.7+vec3(.018,.022,.028))*(1.-.7*uBead);
  }
  // Rain behind the umbrella.
  float fall=(rain(p,vec2(9.,120.),3.,4.2,.55)*.5+rain(p,vec2(15.,190.),8.,3.8,.75))*outside(p)*(1.-.92*roof(p));
  c+=fall*(vec3(.035,.042,.052)+c*.9+(glow+line*.2)*.45)*mix(1.,4.6,uBead);
  vec2 near=roomAt(p); c*=mix(.36,1.,smoothstep(-14.,100.,near.x));
  float alpha=1.-smoothstep(uLand.x,uLand.y,p.x);
  if(uUnder>.5) alpha=max(alpha,smoothstep(uLand.z,uLand.z+24.,p.y));
  outColor=show(c,alpha);
}`;

/** In front of everything: big drops close to us, out of focus. */
export const AIR_FRAG = `${FRAG}
uniform float uPxl;
${RAIN}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl);
  float a=(rain(p,vec2(46.,330.),21.,3.3,1.05)*.42+rain(p,vec2(110.,520.),33.,2.9,1.9)*.24)*outside(p)*(1.-.55*roof(p));
  vec2 near=roomAt(p); a*=mix(.25,1.,smoothstep(-6.,60.,near.x))*smoothstep(-4.,40.,near.y);
  if(a<.004) discard;
  outColor=show(vec3(.62,.66,.70),a);
}`;

export const DROP_VERT = `${VERT}
layout(location=0) in vec4 aDrop; layout(location=1) in vec3 aGo; uniform float uBead; uniform vec4 uRoof;
out vec2 vQ; out vec2 vSize; out float vWarm;
void main(){
  vec2 c=vec2(gl_VertexID==1||gl_VertexID>=4?1.:-1.,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5?1.:-1.); if(gl_VertexID==4) c=vec2(1.,-1.);
  float v=length(aGo.xy); vec2 d=v>1.?aGo.xy/v:vec2(0.,1.); float r=aDrop.w,l=r+min(17.,v*.0125)*(1.-.94*uBead); vSize=vec2(r,l); vQ=c*(vSize+1.);
  vec2 g=(aDrop.xy-uRoof.xy)/vec2(uRoof.z*1.5+1.,uRoof.z*1.3+1.); vWarm=exp(-dot(g,g));
  gl_Position=screen(vec3(aDrop.xy+vec2(d.y,-d.x)*vQ.x+d*vQ.y,aDrop.z),0.);
}`;
export const DROP_FRAG = `${FRAG}
in vec2 vQ; in vec2 vSize; in float vWarm; uniform float uPxl;
void main(){
  vec2 q=vec2(vQ.x,vQ.y-clamp(vQ.y,vSize.x-vSize.y,vSize.y-vSize.x)); float tail=clamp(vQ.y/vSize.y*.5+.5,0.,1.),d=length(q)-vSize.x*mix(.35,1.,tail),a=smoothstep(.5,-.5,d)*mix(.18,1.,tail);
  // Never over the five.
  a*=smoothstep(4.,46.,roomAt(vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl)).y); if(a<.01) discard;
  float light=.42+.75*smoothstep(vSize.y,-vSize.y,vQ.y)*smoothstep(vSize.x,-vSize.x*.6,vQ.x);
  outColor=show(mix(vec3(.50,.58,.68),vec3(1.05,.76,.34),vWarm*.75)*light,a*.8);
}`;
