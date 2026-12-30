/** The case's skin: rubbed orange-brown leather with sewn corners, brass, a quilted cream inside with a golden light in it. */
import { PARTS } from "./case-shape";
import { BUMP, DAY, NOISE, TONE, VIEW } from "./view.glsl";

export const CASE_VS = `${VIEW}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aM;
uniform vec4 uPart[${PARTS * 3}]; uniform float uMirror;
out vec3 vP; out vec3 vN; out vec3 vO; out vec3 vG; out vec4 vM; out vec2 vL;
void main(){int k=int(aM.y+.5)*3;vec4 a=uPart[k],b=uPart[k+1],c=uPart[k+2],p=vec4(aP,1);
 vP=vec3(dot(a,p),dot(b,p),dot(c,p));vN=vec3(dot(a.xyz,aN),dot(b.xyz,aN),dot(c.xyz,aN));vO=aP;vG=aN;vM=aM;
 // In the wet road it hangs upside down.
 if(uMirror>.5)vP.y=2.*uFoot.y-vP.y;
 gl_Position=place(vP,vL);}`;

export const CASE_FS = `${VIEW}
in vec3 vP; in vec3 vN; in vec3 vO; in vec3 vG; in vec4 vM; in vec2 vL; out vec4 o;
uniform float uMirror; uniform float uOpen; uniform float uLeak;
${DAY}${TONE}${BUMP}${NOISE}
float dash(float t){return smoothstep(.06,.2,t)*smoothstep(.86,.72,t);}
void main(){
 float kind=vM.x,part=vM.y;vec3 g=normalize(vG),N=normalize(vN),V=eyeWay(vP);if(uMirror>.5)N.y=-N.y;
 bool lid=part>.5&&part<3.5;float h=0.,rough=.55,metal=0.,open=1.;vec3 c;vec3 self=vec3(0);
 vec3 a=abs(g);vec2 q,s;float mid=lid?2.25:.86,half_=lid?.51:.86,face;
 if(a.y>.72){q=vO.xz;s=vec2(5.,3.3);face=0.;}else if(a.x>a.z){q=vec2(vO.z,vO.y-mid);s=vec2(3.3,half_);face=3.;}else{q=vec2(vO.x,vO.y-mid);s=vec2(5.,half_);face=6.;}
 float side=sign(vO.x)+2.*sign(vO.z);
 if(kind<1.5){
  float big=fbm(q*1.1+face*7.+side),mott=fbm(q*4.3+face*3.),grain=noise(q*23.+face),wear=noise(q*vec2(2.2,2.2)+side*5.);
  // Thick hide: tan where hands have polished it, near black where rain and dirt sit.
  c=mix(vec3(.135,.047,.017),vec3(.30,.118,.042),smoothstep(.34,.68,big));
  c=mix(c,vec3(.052,.021,.012),smoothstep(.56,.80,mott)*.55);
  c*=.86+.28*grain;
  vec2 e2=s-abs(q);float e=min(e2.x,e2.y),along=e2.x<e2.y?q.y:q.x;
  float corner=length(vec3(5.-abs(vO.x),lid?2.78-vO.y:vO.y,3.3-abs(vO.z)));
  float patch_=smoothstep(1.32,1.27,corner);
  c=mix(c,vec3(.040,.016,.010),smoothstep(.95,.02,e)*(.42+.5*mott)*(1.-patch_));
  // Long scratches, some deep.
  float sc=noise(vec2(q.x*1.3+q.y*2.1,q.y*31.-q.x*17.)+face*9.);float sc2=noise(vec2(q.x*24.+q.y*9.,q.y*1.2)+31.+face);
  float cut=smoothstep(.90,.97,sc)*smoothstep(.45,.75,wear)+smoothstep(.93,.98,sc2)*.8*smoothstep(.55,.35,wear);
  c=mix(c,vec3(.36,.19,.095),clamp(cut,0.,1.)*.55);h-=cut*.014;
  // A tide line where it once stood in water.
  float tide=abs(vO.y+.16*fbm(q*2.7)-.52);if(!lid)c*=1.-.35*smoothstep(.055,.0,tide)*step(.5,face)-.14*step(vO.y,.5);
  h+=grain*.012+mott*.030;
  // Sewn seam along the edges.
  float seam=1.-patch_;if(half_<.7&&face>1.)seam*=0.;
  float line=abs(e-.27);h-=.034*smoothstep(.085,.03,line)*seam;c*=1.-.45*smoothstep(.10,.03,line)*seam;
  float st=smoothstep(.034,.014,line)*dash(fract(along*4.2))*seam;c=mix(c,vec3(.40,.27,.14),st*.8);h+=st*.03;
  // Corner pieces of a second hide, sewn on.
  if(corner<1.6){vec3 pc=mix(vec3(.090,.032,.016),vec3(.175,.066,.028),smoothstep(.35,.7,noise(q*3.+side)))*(.84+.3*grain);
   pc=mix(pc,vec3(.33,.17,.085),smoothstep(.40,.05,corner)*.7*smoothstep(.2,.6,mott));
   c=mix(c*(1.-.5*smoothstep(1.45,1.3,corner)),pc,patch_);h+=.055*patch_;
   vec3 d=vec3(5.-abs(vO.x),lid?2.78-vO.y:vO.y,3.3-abs(vO.z));float turn=face<1.?atan(d.z,d.x):face<4.?atan(d.y,d.z):atan(d.y,d.x);
   float ps=smoothstep(.036,.014,abs(corner-1.14))*dash(fract(turn*4.6));c=mix(c,vec3(.44,.30,.16),ps*.85);h+=ps*.03-.02*smoothstep(.09,.03,abs(corner-1.14));
   float riv=length(vec2(corner-.62,(turn-.785)*.62));if(riv<.13){float k=smoothstep(.125,.095,riv);c=mix(c,vec3(.42,.27,.11),k);h+=k*.06*(1.-riv*riv*50.);metal=k*.8;rough=mix(rough,.38,k);}
  }
  // Bald edges.
  float bald=smoothstep(.93,.72,max(a.x,max(a.y,a.z)))*smoothstep(.30,.62,mott+wear*.25);
  c=mix(c,vec3(.34,.185,.095),bald*.7);
  rough=.50+.22*mott;
  if(kind>.5){c=mix(vec3(.028,.012,.008),vec3(.10,.045,.022),noise(vO.xz*6.+vO.y*3.));h=grain*.02;rough=.55;}
  if(!lid){open*=mix(.42,1.,smoothstep(0.,.55,vO.y));open*=mix(1.,.5,smoothstep(1.42,1.56,vO.y)*(1.-uOpen)*step(vO.y,1.60));}
 }else if(kind<2.5){
  // Quilted silk, yellowed, buttoned in diamonds.
  vec2 w=a.y>.6?vO.xz:a.x>.6?vec2(vO.z,vO.y):vec2(vO.x,vO.y);vec2 f=vec2(w.x+w.y,w.x-w.y)*1.45;vec2 k=abs(fract(f)-.5);float d=.5-max(k.x,k.y);
  float puff=1.-exp(-d*5.);h=puff*.09;float stain=fbm(w*1.3+4.);
  c=mix(vec3(.50,.385,.225),vec3(.30,.20,.10),smoothstep(.45,.8,stain));c*=mix(.38,1.,smoothstep(.0,.10,d));c*=.93+.14*noise(w*30.);
  rough=.62;open=.55+.45*uOpen;
  if(!lid)c*=mix(.5,1.,smoothstep(0.,1.6,vO.y));
 }else if(kind<3.5){
  vec2 u=vM.zw;float dirt=fbm(vO.xy*5.+part*3.);c=mix(vec3(.50,.33,.115),vec3(.20,.115,.045),smoothstep(.42,.72,dirt));
  float rim=max(abs(u.x),abs(u.y));if(a.z>.8)c*=mix(1.,.62,smoothstep(.70,.80,rim)*smoothstep(.95,.86,rim));
  rough=.30+.25*dirt;metal=1.;h=dirt*.03+noise(vO.xy*vec2(60.,6.))*.006;open=.92;
  if(part<.5&&vO.y<1.5&&abs(abs(vO.x)-3.25)<.6)open*=.8;
 }else{
  float t=abs(vM.z*2.-1.);float n1=fbm(vec2(vM.z*9.,vM.w*4.));c=mix(vec3(.20,.076,.030),vec3(.065,.026,.014),n1);c=mix(c,vec3(.33,.16,.075),smoothstep(.55,.0,t)*.45*noise(vec2(vM.z*30.,vM.w*8.)));
  float sw=abs(fract(vM.w+.25)-.5);float ss=smoothstep(.05,.02,abs(sw-.12))*dash(fract(vM.z*26.));c=mix(c,vec3(.42,.28,.15),ss*.7);h=n1*.03+ss*.03;rough=.42;
 }
 if(dot(N,V)<0.)N=-N;N=bump(vP,N,h*uUnit);
 vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);
 vec3 lit=c*(1.-metal)*dayOn(N)*open;
 vec3 f0=mix(vec3(.04),c,metal);vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.);
 lit+=around(R,rough)*F*open*mix(1.,.6,rough)*(metal>.5?1.25:1.);
 // A polished hide has a broad, broken shine.
 if(metal<.5&&kind<1.5)lit+=skyC()*pow(max(dot(R,SKYWAY),0.),9.)*.050*(1.-rough*.5);
 // The gold: all over the inside, on the rims, and on what hangs near the gap.
 if(kind>1.5&&kind<2.5){lit*=mix(.35,1.,uOpen);lit+=c*goldOn(vP,N,5.2,.6)*3.4+c*GOLD*uGold*.22;
  // Nobody sees a bottom: down there it is only light.
  if(!lid){float well=smoothstep(1.5,.05,vO.y)*uOpen;float deep=exp(-dot(vO.xz*vec2(.62,1.),vO.xz*vec2(.62,1.))*.16);lit=mix(lit,mix(vec3(.62,.27,.055),vec3(2.5,1.55,.56),deep)*uGold*(.55+.6*fbm(vO.xz*.8+vec2(uTime*.25,-uTime*.17)))*(.5+.5*c/.4),well*.85);}}
 else if(kind>.5&&kind<1.5){float inner=smoothstep(.0,.9,lid?-g.y:g.y)+smoothstep(.35,-.2,dot(g.xz,normalize(vO.xz)));lit+=(c*2.5+.05)*GOLD*uGold*clamp(inner,0.,1.)*1.7;}
 else lit+=(c*(1.-metal)+f0*.5)*goldOn(vP+N*uUnit*.1,N,2.6,.15)*uLeak*2.2;
 vec3 col=tone(lit);float al=uSeen;
 if(uMirror>.5){float far=(uFoot.y-vP.y)/uUnit;al*=.34*exp(-far*.75)*(.55+.9*fbm(vL*vec2(.05,.22)));col*=.8;}
 o=vec4(col*al,al);
}`;

/** What it does to the wet road: the dark under it, and its soft shadow towards us. */
export const GROUND_VS = `${VIEW}
layout(location=0) in vec2 aT; out vec2 vQ; out vec2 vL;
void main(){vec2 k=vec2(aT.x*2.-1.,aT.y);vec3 p=uFoot+vec3(k.x*12.,0.,k.y*8.5+1.2)*uUnit;vQ=k*vec2(12.,8.5)+vec2(0.,1.2);gl_Position=place(p,vL);}`;
export const GROUND_FS = `${VIEW}
in vec2 vQ; in vec2 vL; out vec4 o; uniform vec4 uBox;// turn (cos, sin), height off the road, how much shade
${NOISE}
void main(){vec2 p=mat2(uBox.x,uBox.y,-uBox.y,uBox.x)*vQ;float up=uBox.z;
 vec2 d=abs(p)-vec2(4.75,3.05);float near=length(max(d,0.))+min(max(d.x,d.y),0.);
 float touch=smoothstep(.55+up*2.,-.12,near)*.86/(1.+up*2.5);
 vec2 d2=abs(p-vec2(-.35,.95))-vec2(4.4,2.7);float soft=length(max(d2,0.))+min(max(d2.x,d2.y),0.);
 float wide=smoothstep(3.6+up,-1.2,soft)*.62;
 float a=max(touch,wide)*uBox.w;a*=.90+.2*noise(vL*.35);
 // Never a hard end.
 a*=smoothstep(12.,8.,abs(vQ.x))*smoothstep(9.6,6.5,vQ.y)*smoothstep(-7.2,-5.,vQ.y);
 o=vec4(vec3(.030,.024,.020)*a,a)*uSeen;}`;
