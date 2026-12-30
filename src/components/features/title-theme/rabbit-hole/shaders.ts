/** What the rabbit hole looks like: two baked maps (earth, lamp light), the wall, the things, its edge in the still, the title. */
import { FRAG, OWN_UNIT, VERT } from "../ring-mail/gl";

export const EARTH_UNIT = OWN_UNIT;
export const GLOW_UNIT = OWN_UNIT + 1;
export const LAMPS = 13;
export const SHELVES = 27;

/** The earth, repeating: height, slope, stones. */
export const EARTH_FRAG = `${FRAG}
float ph(vec2 i,float n){return hash(mod(i,n)+n*.37);}
float pn(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(ph(i,n),ph(i+vec2(1.,0.),n),f.x),mix(ph(i+vec2(0.,1.),n),ph(i+vec2(1.,1.),n),f.x),f.y);}
vec2 stones(vec2 p,float n){p*=n;vec2 i=floor(p);vec2 best=vec2(0.);
  for(int k=ZERO;k<9;k++){vec2 c=i+vec2(float(k%3)-1.,float(k/3)-1.);float a=ph(c,n),b=ph(c+31.,n),r=ph(c+77.,n);
    vec2 d=p-c-vec2(.2+.6*a,.2+.6*b);float s=(.16+.34*r)*step(.68,ph(c+13.,n));float g=a*6.;d=vec2(d.x*cos(g)-d.y*sin(g),(d.x*sin(g)+d.y*cos(g))*1.35);
    float h=max(0.,1.-dot(d,d)/max(s*s,.0001));h=sqrt(h)*s*1.7;if(h>best.x)best=vec2(h,.25+.7*r);}
  return best;}
vec2 earth(vec2 p){
  float a=pn(p,3.)*.5+pn(p,7.)*.27+pn(p,17.)*.13+pn(p,41.)*.07+pn(p,97.)*.045;
  float clod=1.-abs(pn(p+.13,11.)*2.-1.);clod*=clod;
  vec2 big=stones(p+vec2(pn(p,9.),pn(p+.5,9.))*.03,5.),small=stones(p+.37,17.);
  vec2 s=vec2(big.x*.75+small.x*.16,big.x>.02?big.y:(small.x>.05?small.y*.9:0.));
  return vec2(a*.62+clod*.12+s.x*(.8+.3*pn(p,61.)),s.y);}
void main(){vec2 p=gl_FragCoord.xy/1024.;float e=1.2/1024.;vec2 h=earth(p);float x=earth(p+vec2(e,0.)).x-h.x,y=earth(p+vec2(0.,e)).x-h.x;
  outColor=vec4(clamp(h.x,0.,1.),clamp(.5+x/e*.035,0.,1.),clamp(.5+y/e*.035,0.,1.),h.y);}`;

/** Lamp light on the wall and the shade of the shelves, once round (x) and once down (y). */
export const GLOW_FRAG = `${FRAG}
uniform vec3 uLamps[${LAMPS}]; uniform vec3 uShelves[${SHELVES}]; uniform float uPeriod;
float round1(float a){return mod(a+3.14159,6.28318)-3.14159;}
float down1(float z){return mod(z+uPeriod*.5,uPeriod)-uPeriod*.5;}
void main(){vec2 u=gl_FragCoord.xy/1024.;float a=u.x*6.28318,z=u.y*uPeriod;vec3 at=vec3(cos(a),sin(a),0.),n=-at;float sum=0.,ao=1.;
  for(int i=ZERO;i<${LAMPS};i++){vec3 l=uLamps[i];vec3 d=vec3(l.xy-at.xy,down1(l.z-z));float r2=dot(d,d);float lit=max(0.,dot(n,d)/sqrt(r2)*.8+.2)/(.05+r2)*exp(-r2*.8);
    float la=atan(l.y,l.x);
    for(int j=ZERO;j<${SHELVES};j++){vec3 s=uShelves[j];float t=down1(s.y-z)/(abs(d.z)<.001?.001:d.z);
      float r=mix(1.,length(l.xy),t);float off=abs(round1(a+round1(la-a)*t-s.x));
      lit*=1.-.86*smoothstep(-.02,.05,t)*smoothstep(1.02,.95,t)*smoothstep(s.z+.05,s.z-.03,off)*smoothstep(.76,.8,r);}
    sum+=lit;}
  for(int j=ZERO;j<${SHELVES};j++){vec3 s=uShelves[j];float o=max(0.,abs(round1(a-s.x))-s.z),v=down1(z-s.y);
    ao*=1.-.75*exp(-o*o*90.)*(v>0.?exp(-v*v*26.):exp(-v*v*60.));}
  outColor=vec4(clamp(sum*.085,0.,1.),ao,0.,1.);}`;

/** How far the edge is bitten into the oval, by direction. */
const BITE = "float bite(vec2 d){return noise(d*2.6+3.)*.12+noise(d*7.+9.)*.06+noise(d*21.)*.022;}";
const WELL = `
uniform vec4 uWell;  // css px of the well's half width at the depth of its edge, how deep we are, its turn, device px per css px
uniform vec4 uEye;   // where its middle is on the hero, and our eye beside it
uniform vec4 uMouth; // the edge: middle, half width, half height
uniform vec3 uDay;   // daylight from above, light from below, the lamps
`;
const LOOK = `${WELL}
vec4 look(vec3 P,out vec2 q){vec2 a=(uEye.xy+uEye.zw*uWell.x)*P.z+(P.xy-uEye.zw)*uWell.x;q=a/max(P.z,.05);vec2 c=(a-uArea.xy*P.z)/uArea.zw*2.-P.z;return vec4(c.x,-c.y,(P.z*16.2-2.*16.*.2)/15.8,P.z);}
vec2 roll(vec2 p){float c=cos(uWell.z),s=sin(uWell.z);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
`;

const LIT = `${WELL}${BITE}
uniform vec3 uLamps[${LAMPS}];
uniform sampler2D uEarth,uGlow;
const vec3 WARM=vec3(1.,.5,.17);
/** Css px beyond the edge of the hole, negative in it. */
float lipAt(vec2 p){vec2 q=(p-uMouth.xy)/uMouth.zw;float r=length(q);vec2 d=q/max(r,.001);return (r-1.02+bite(d))*min(uMouth.z,uMouth.w)*mix(1.,r,.2);}
/** Darker where the page's texts stand: one soft area. */
float calm(vec2 p){return mix(.17,1.,smoothstep(-10.,uPhone>.5?90.:170.,roomAt(p).x));}
float behind(vec2 p){return mix(.55,1.,smoothstep(4.,uInk.z*.1,inkAt(p)));}
float dayAt(float d){return exp(-max(0.,d-.75)*.95);}
vec3 deepFog(vec3 c,float d){vec3 far=vec3(.0035,.005,.0055)+vec3(.75,.5,.2)*uDay.y*smoothstep(4.,13.,d);return mix(far,c,exp(-max(0.,d-1.)*(.2-.1*uDay.y)));}
vec3 lightOn(vec3 P,vec3 n,vec3 v,vec3 c,float gloss,float shine){
  vec3 L=normalize(vec3(.5,-.45,-.74));vec3 day=vec3(.8,.92,.86)*dayAt(P.z)*uDay.x;
  vec3 sum=day*(max(0.,dot(n,L))*1.12+.2*(.6-.4*n.z))+vec3(.012,.016,.018);
  vec3 h=normalize(L+v);vec3 glint=day*pow(max(0.,dot(n,h)),shine)*gloss*1.5;
  sum+=vec3(1.,.8,.42)*uDay.y*(max(0.,n.z)*2.2+.3)*exp(-abs(P.z-5.)*.12);
  for(int i=ZERO;i<${LAMPS};i++){vec3 d=uLamps[i]-P;float r2=dot(d,d);vec3 l=d/sqrt(r2);float f=uDay.z/(.045+r2)*exp(-r2*.9)*.2;
    sum+=WARM*f*max(0.,dot(n,l)*.82+.18);glint+=WARM*f*pow(max(0.,dot(n,normalize(l+v))),shine)*gloss*2.;}
  return c*sum+glint;}
`;

export const WALL_VERT = `${VERT}${LOOK}
layout(location=0) in vec2 aAt; // once round, rows of the well
uniform sampler2D uEarth; uniform float uRow;
out vec3 vP; out vec2 vUv; out vec2 vQ; flat out vec3 vBase;
void main(){
  float first=floor(uWell.y/uRow);float z=(first+aAt.y)*uRow;float d=z-uWell.y+.3;float a=aAt.x*6.283185;
  vUv=vec2(aAt.x*3.,z/2.094395);
  float h=textureLod(uEarth,vUv,2.).r;
  float r=1.05-.17*(h-.35)+.05*sin(a*3.+z*1.5)+.04*sin(a*2.-z*2.5);
  vec2 n=vec2(cos(a),sin(a));vP=vec3(roll(n*r),d);
  gl_Position=look(vP,vQ);
}`;

export const WALL_FRAG = `${FRAG}${LIT}
in vec3 vP; in vec2 vUv; in vec2 vQ;
void main(){
  float lip=lipAt(vQ);
  vec4 e=texture(uEarth,vUv),f=texture(uEarth,vUv*3.7+.31);
  vec2 l=texture(uGlow,vec2(vUv.x/3.,vUv.y/6.)).rg;
  if(lip>2.)discard;
  vec3 out1=vec3(normalize(vP.xy),0.),t=vec3(-out1.y,out1.x,0.);
  vec2 s=(e.gb-.5)*3.2+(f.gb-.5)*.9;
  vec3 n=normalize(-out1+t*s.x*.8*-1.+vec3(0.,0.,1.)*s.y*-.8);
  vec3 v=normalize(vec3(uEye.zw,0.)-vP);
  float stone=smoothstep(.1,.3,e.a);
  vec3 c=mix(vec3(.075,.043,.022),vec3(.19,.115,.058),e.r*.9+f.r*.35-.2);
  c=mix(c,c*vec3(.55,.75,.4)*1.2,smoothstep(.45,.8,noise(vUv*4.+2.)+.2*e.r)*.7);
  c=mix(c,mix(vec3(.07,.06,.05),vec3(.15,.125,.1),e.a)*(.6+.7*f.r),stone*.8);
  float hole=smoothstep(.12,.42,e.r);
  vec3 o=lightOn(vP,n,v,c*2.4*mix(.35,1.,hole),.05+.05*stone,18.);
  o+=(c+.012)*WARM*l.r*17.*uDay.z*(.55+.6*max(0.,dot(n,-out1)))*mix(.5,1.,hole);
  o*=mix(.4,1.,l.g);
  o*=mix(.16,1.,smoothstep(-4.,-120.,lip))*smoothstep(.25,.8,vP.z);
  o=deepFog(o,vP.z)*calm(vQ)*behind(vQ);
  outColor=show(o,smoothstep(1.,-1.,lip));
}`;

export const THING_VERT = `${VERT}${LOOK}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU;
layout(location=3) in vec4 iAt; layout(location=4) in vec4 iQ; layout(location=5) in vec3 iSize;
uniform float uFixed,uPeriod;
out vec3 vP; centroid out vec3 vN; out vec3 vL; out vec2 vQ; out vec2 vU; flat out float vM; flat out float vSeed; flat out vec3 vSize; flat out float vFixed; flat out float vIn;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  vec3 at=iAt.xyz;if(uFixed>.5)at.z=mod(at.z-uWell.y,uPeriod)+.3;
  vec3 p=at+turn(iQ,aP*iSize),n=turn(iQ,aN/iSize);
  if(uFixed>.5){p.xy=roll(p.xy);n.xy=roll(n.xy);}
  vP=p;vN=n;vL=aP;vU=aU.xy;vM=aU.z;vSeed=iAt.w;vSize=iSize;vFixed=uFixed;vIn=max(uFixed,step(.98,iAt.z));
  gl_Position=look(p,vQ);
}`;

export const THING_FRAG = `${FRAG}${LIT}
in vec3 vP; centroid in vec3 vN; in vec3 vL; in vec2 vQ; in vec2 vU; flat in float vM; flat in float vSeed; flat in vec3 vSize; flat in float vFixed; flat in float vIn;
float heart(vec2 p){p.y=-p.y;p.x=abs(p.x);p.y-=p.x*.62;return length(p*vec2(1.,1.1))-.52;}
void main(){
  float lip=lipAt(vQ);
  vec3 n=normalize(vN),v=normalize(vec3(uEye.zw,0.)-vP);if(dot(n,v)<0.)n=-n;
  vec4 g=texture(uEarth,vL.xy*.8+vL.zx*.63+vSeed*7.),w=texture(uEarth,vec2(vL.x*.9+vSeed,vL.y*.12+vL.z*.7));
  vec2 e=min(vU,1.-vU);
  if(lip>1.&&vIn>.5)discard;
  float k=fract(vSeed*13.7);vec3 c=vec3(.1);float gloss=.1,shine=20.;vec3 own=vec3(0.);
  int m=int(vM+.5);
  if(m==0){float grain=noise(vec2(vL.x*5.+w.r*2.,(vL.y+vL.z)*46.));c=mix(vec3(.07,.03,.012),vec3(.21,.1,.04),grain*.7+w.r*.5);c*=.75+.5*smoothstep(.0,.05,min(e.x,e.y));gloss=.22;shine=26.;}
  else if(m==1){vec3 a=k<.22?vec3(.19,.018,.016):k<.42?vec3(.018,.075,.05):k<.6?vec3(.02,.04,.12):k<.75?vec3(.17,.1,.03):k<.88?vec3(.07,.03,.015):vec3(.09,.025,.07);
    c=a*(.6+.8*g.r)*1.25;float band=smoothstep(.012,.0,abs(abs(vL.y)-.36))+smoothstep(.008,.0,abs(abs(vL.y)-.31));band*=step(.4,vL.z*sign(vSize.y))+step(.43,abs(vL.x));c=mix(c,vec3(.55,.33,.09),clamp(band,0.,1.)*.8);
    c=mix(c,vec3(.32,.22,.13),smoothstep(.05,.0,min(e.x,e.y)+g.r*.05-.02)*.6);gloss=.16;shine=16.;}
  else if(m==2){float line=.75+.25*sin(vL.x*210.+g.r*4.);c=vec3(.62,.51,.33)*(.7+.4*g.r)*line;vec2 q=vL.xz;if(vSize.x>.3){float t=step(.5,fract(q.y*17.))*step(.1,noise(vec2(q.x*30.,floor(q.y*17.))))*step(.07,abs(q.x))*step(abs(q.x),.43)*step(abs(q.y),.29);c=vec3(.66,.56,.39)*(.8+.3*g.r)*(1.-.55*t);}gloss=.02;}
  else if(m==3){vec3 a=k<.5?vec3(.05,.1,.26):k<.8?vec3(.34,.05,.07):vec3(.05,.17,.13);c=vec3(.72,.7,.63);
    float r=length(vL.xz),y=vL.y;float th=atan(vL.z,vL.x);float leaf=smoothstep(.1,.02,abs(sin(th*4.)*.05+.0-(y-.02)))*smoothstep(.2,.24,r);
    float dots=smoothstep(.55,.35,length(vec2(fract(th*3.183)-.5,(y-.0)*7.)));c=mix(c,a,clamp(leaf+dots*.9*step(.2,r),0.,1.)*.9);
    c=mix(c,vec3(.6,.38,.12),smoothstep(.02,.005,abs(y-.236))*.9);c*=.82+.2*g.r;c=mix(c,vec3(.25,.16,.08),smoothstep(.62,.9,g.r)*.35);gloss=1.;shine=70.;}
  else if(m==4){c=mix(vec3(.34,.2,.06),vec3(.62,.41,.14),g.r);c=mix(c,vec3(.06,.05,.03),smoothstep(.35,.1,g.r)*.8);gloss=1.1;shine=34.;}
  else if(m==5){float y=(vL.y-.08)/.6;own=mix(vec3(3.4,1.75,.55),vec3(1.1,.42,.09),smoothstep(.1,.95,y))*uDay.z*(.75+.6*smoothstep(.35,.0,abs(y-.22)));c=vec3(.1);gloss=.7;shine=50.;}
  else if(m==6){vec2 q=vL.xz*2.35;float r=length(q),a=atan(q.x,-q.y);float tick=smoothstep(.03,.012,abs(fract(a*1.90986+.5)-.5)/1.90986*r)*step(.72,r)*step(r,.9);tick=max(tick,smoothstep(.012,.004,abs(fract(a*9.5493+.5)-.5)/9.5493*r)*step(.84,r)*step(r,.9));
    float h1=k*6.283,h2=k*75.4;vec2 d1=vec2(sin(h1),-cos(h1)),d2=vec2(sin(h2),-cos(h2));
    float hand=step(length(q-d1*clamp(dot(q,d1),-.1,.48)),.035)+step(length(q-d2*clamp(dot(q,d2),-.14,.74)),.022)+step(r,.06);
    c=mix(vec3(.74,.68,.52)*(.75+.35*g.r),vec3(.02,.018,.016),clamp(tick+hand,0.,1.));c*=1.-.35*smoothstep(.75,1.,r);gloss=.5;shine=60.;}
  else if(m==7){c=vec3(.24,.02,.025)*(.6+.8*noise(vL.xz*120.));gloss=.05;}
  else if(m==8){c=mix(vec3(.05,.032,.018),vec3(.17,.11,.06),noise(vec2(vU.x*9.,vU.y*30.))*.7+g.r*.4);gloss=.05;}
  else if(m==9){vec2 q=(vU-.5)*vec2(1.,1.5);bool face=dot(normalize(vN),v)>0.;c=vec3(.78,.74,.64)*(.8+.25*g.r);
    if(face){float s=k<.5?1.:-1.;float d=min(heart((q-vec2(0.,.0))*3.),min(heart((q-vec2(-.33,.55))*10.),heart((q+vec2(-.33,.55))*-10.)));c=mix(c,s>0.?vec3(.5,.015,.02):vec3(.02),smoothstep(.04,-.04,d));}
    else{vec2 z=abs(fract(vec2(q.x+q.y,q.x-q.y)*7.)-.5);float in1=step(max(abs(q.x)/.5,abs(q.y)/.75),.87);c=mix(c,mix(vec3(.3,.02,.03),vec3(.7,.6,.45),smoothstep(.42,.46,max(z.x,z.y))),in1);}gloss=.25;shine=30.;}
  else if(m==10){vec3 a=k<.5?vec3(.16,.05,.012):vec3(.05,.13,.09);c=a*.9;own=stillAt(vQ+n.xy*60.,6.)*.25*uDay.x;gloss=1.4;shine=90.;}
  else{vec2 q=vec2(vU.x,1.-vU.y);c=textureLod(uStill,vec2(.02+.16*k,.0)+q*vec2(.13,.26),2.).rgb*1.3+.01;c*=.7+.5*g.r;gloss=.25;shine=40.;}
  n=normalize(n+vec3(g.gb-.5,0.)*(m==3||m==10?.05:.5));
  vec3 o=lightOn(vP,n,v,c,gloss,shine);
  float f=pow(1.-max(0.,dot(n,v)),4.);
  o+=roomOf(reflect(-v,n)*vec3(1.,1.,-1.),3.)*(gloss>.6?.05+.3*min(f,.6):.02*f)*uDay.x*dayAt(vP.z)*1.6+own;
  o*=mix(.2,1.,max(1.-vIn,smoothstep(-2.,-90.,lip)))*mix(1.,smoothstep(.3,.75,vP.z),vFixed);
  o=deepFog(o,vP.z)*(m==5?mix(.5,1.,calm(vQ)):calm(vQ)*(vFixed>.5?behind(vQ):1.));
  outColor=show(o,mix(smoothstep(.6,.8,vP.z),1.,vFixed));
}`;

/** The edge of the hole in the still's ground: grass on top, soil and roots under it. */
export const LIP_FRAG = `${FRAG}${LIT}
void main(){
  vec2 p=uArea.xy+vec2(gl_FragCoord.x/uWell.w,uArea.w-gl_FragCoord.y/uWell.w);
  float s=uPhone>.5?.55:1.,l=lipAt(p)/s;
  vec2 q=(p-uMouth.xy)/uMouth.zw;vec2 d=normalize(q/uMouth.zw);
  float ang=atan(q.y,q.x);
  vec4 a=relief(p,190.*s),b=relief(p+77.,61.*s),r=relief(vec2(ang*300.,l*2.2)*s,150.*s);
  float deep=clamp(-l/54.,0.,1.);
  float low=54.+22.*a.x+16.*b.x+16.*noise(vec2(ang*26.,1.));
  vec2 grown=p+d*(26.*s+max(0.,-l)*.6);
  vec3 ground=stillAt(p,1.),tone=stillAt(grown+d*36.*s,26.);
  tone=max(tone,vec3(.035,.045,.02));
  // Soil: dark, crumbling, small stones and hair roots in it.
  vec3 n=normalize(vec3(-d*(.25+1.3*deep)-a.yz*7.*s-b.yz*3.*s,.8-.5*deep));
  float hair=smoothstep(.1,.02,abs(r.x+.25*b.x))*smoothstep(.1,.4,deep);
  vec3 soil=mix(vec3(.05,.03,.016),vec3(.15,.094,.05),.5+.6*a.x+.4*b.x);
  soil=mix(soil,vec3(.24,.17,.1),hair*.7);
  soil=mix(soil,vec3(.2,.19,.17)*(.8+.4*b.x),smoothstep(.72,.8,noise(p/(11.*s)))*.8);
  float moss=smoothstep(.5,.0,deep+.3*b.x+.18*a.x);
  soil=mix(soil,tone*(1.1+1.5*b.x+.7*a.x),moss);
  vec3 L=normalize(vec3(.45,-.6,.6));
  vec3 c=soil*(.35+1.5*max(0.,dot(n,L)))*mix(1.15,.32,deep);
  float under=smoothstep(low+1.5,low-1.5,-l);
  // Beyond it the still's own ground goes on, unfaded, up to the hole.
  float beyond=smoothstep(-3.,9.,l+5.*b.x);
  float grown2=uPhone>.5?70.:170.;
  c=mix(c,ground*mix(.72,1.,smoothstep(0.,50.,l)),beyond);
  float cover=under*mix(1.,smoothstep(grown2,grown2*.1,l)*smoothstep(0.,60.,uArea.x+uArea.z-p.x),beyond);
  vec2 w=(p-uStillAt.xy)/uStillAt.zw;float people=smoothstep(4.,40.,roomAt(p).y)*smoothstep(1.,.93,w.y)*step(0.,w.x);
  outColor=show(c*mix(.55,1.,calm(p)),cover*mix(1.,people,beyond));
}`;

/** Blades of grass along the edge: root on it, tip over the hole or up. */
export const GRASS_VERT = `${VERT}${WELL}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
${BITE}
layout(location=0) in vec4 iBlade; // direction, px outside of the edge, long, own number
uniform float uWind;
out vec2 vU; flat out vec4 vG;
void main(){
  float t=float(gl_VertexID/2)/7.,s=float(gl_VertexID%2)*2.-1.,k=iBlade.w;
  vec2 d=vec2(cos(iBlade.x),sin(iBlade.x));
  vec2 root=uMouth.xy+d*uMouth.zw*(1.02-bite(d))+normalize(d)*iBlade.y;
  float sway=sin(uWind+root.y*.03+k*6.)*.16*min(1.,uWind),hang=fract(k*7.3);
  vec2 up=normalize(vec2((fract(k*31.)-.5)*.9+sway,-1.)),to=normalize(vec2(-d.x*1.1+sway,.55+.4*hang));
  vec2 p=root+(up*t*(1.-t*.6)*(1.1-.5*hang)+to*t*t*(.25+.75*hang))*iBlade.z;
  vec2 along=normalize(up*(1.1-.5*hang)*(1.-1.2*t)+to*2.*t*(.25+.75*hang)),side=vec2(-along.y,along.x);
  p+=side*s*(uPhone>.5?.9:1.5)*(1.-t*t)*(.7+.7*fract(k*17.));
  vU=vec2(s,t);vG=vec4(root,k,hang);
  gl_Position=screen(vec3(p,0.),0.);
}`;
export const GRASS_FRAG = `${FRAG}${LIT}
in vec2 vU; flat in vec4 vG;
void main(){vec2 d=normalize(vG.xy-uMouth.xy);vec3 c=min(stillAt(vG.xy+d*50.,20.),vec3(.16,.2,.1));float y=dot(c,vec3(.3,.6,.1));
  c=mix(c,vec3(.7,1.,.32)*y,.6)*1.5+vec3(.006,.011,.003);c*=mix(.35,1.5,vU.y)*(.6+.8*vG.z)*(vU.x>0.?1.:.7);
  outColor=show(c*calm(vG.xy),1.);}`;

/** The title floats over the depth: thick letters, daylight from above, lamp light from below. */
export const TITLE_VERT = `${VERT}
uniform float uTurn;
out vec2 vAt; out vec2 vOn;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec2 m=uInk.xy+uInk.zw*.5,d=(q*2.-1.)*(uInk.zw*.5+uInk.z*.06);
  float c=cos(uTurn),s=sin(uTurn);vAt=m+d;vOn=m+vec2(d.x*c-d.y*s,d.x*s+d.y*c);gl_Position=screen(vec3(vOn,0.),0.);}`;
export const TITLE_FRAG = `${FRAG}${LIT}
uniform float uTurn;
in vec2 vAt; in vec2 vOn;
void main(){
  float co=cos(-uTurn),si=sin(-uTurn);vec2 m=uInk.xy+uInk.zw*.5;
  vec2 to=vOn-uEye.xy-uEye.zw*uWell.x*.6;to=vec2(to.x*co-to.y*si,to.x*si+to.y*co);
  float face=logoAt(vAt).a,side=0.,far=0.;
  for(int i=ZERO;i<14;i++){float t=float(i+1)/14.;vec2 u=(vAt+to*t*.07-uInk.xy)/uInk.zw,b=step(vec2(0.),u)*step(u,vec2(1.));float a=textureLod(uLogo,u,1.).a*b.x*b.y;if(a>side){side=a;far=t;}}
  float px=uInk.z/480.;vec2 g=vec2(0.);
  for(int i=ZERO;i<8;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a));g+=d*textureLod(uLogo,(vAt+d*2.6*px-uInk.xy)/uInk.zw,1.2).a;}
  g*=-.42;g=vec2(g.x*co+g.y*si,-g.x*si+g.y*co);
  vec3 n=normalize(vec3(g,1.));
  float low=smoothstep(-.6,.7,(vOn.y-m.y)/uInk.w);
  float day=max(0.,dot(n,normalize(vec3(.42,-.6,.68)))*1.35);
  vec3 c=vec3(.95,.93,.87)*(vec3(.94,1.,.97)*day*uDay.x+.12+WARM*(low*.2+max(0.,g.y)*.8)*uDay.z)+vec3(.8,.78,.5)*uDay.y*.4;
  vec3 s=mix(vec3(.3,.2,.1),vec3(.02,.012,.006),sqrt(far))*(.5+.5*uDay.x)+WARM*.16*(1.-far)*uDay.z;
  float a=max(face,side);
  outColor=show(mix(s,c,face/max(a,.001)*step(.001,face)),a);
}`;

/** The soft light round each lamp, and dust in the daylight. */
export const HALO_VERT = `${VERT}${LOOK}
layout(location=0) in vec4 iAt;
out vec2 vH; out vec2 vQ; flat out float vD; flat out float vW;
void main(){vW=iAt.w;vec2 h=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vH=h;vD=iAt.z;gl_Position=look(vec3(iAt.xy+h*iAt.w,iAt.z),vQ);}`;
export const HALO_FRAG = `${FRAG}${LIT}
in vec2 vH; in vec2 vQ; flat in float vD; flat in float vW;
void main(){float r=dot(vH,vH);float a=(exp(-r*5.)-.0067)*step(r,1.)*uDay.z*exp(-(vD-1.)*.16)*calm(vQ)*step(lipAt(vQ),0.);vec3 c=vec3(1.,.47,.14)*a*.55;outColor=vec4(sqrt(max(c,0.))*.5*a+c*.3,0.);
  if(vW>1.){float b=min(1.,exp(-r*2.2)*step(r,1.)*(1.-r)*1.5)*uDay.y*mix(.4,1.,calm(vQ));outColor=vec4(vec3(.95,.66,.27)*b,b*.35);}}`;

