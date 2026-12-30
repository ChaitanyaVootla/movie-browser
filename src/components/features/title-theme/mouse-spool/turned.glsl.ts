/** Enamel, brass, glass, and bread. */
import { NOISE } from "./gl";
import { HIDE, SHADOW, TONE, VIEW } from "./shaders";

export const TURNED_VS = `${VIEW}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aM;
uniform mat3 uTurn; uniform vec4 uAt; uniform vec2 uCrumb; uniform vec4 uBite[4];
out vec3 vP; out vec3 vN; out vec4 vM; out vec3 vO; out vec3 vL;
// A torn lump, never the same twice (uCrumb.y), with what was bitten off it taken away.
vec3 lump(vec3 d,out float cut){float s=uCrumb.y;float r=1.+.20*sin(d.x*2.6+s)*sin(d.y*3.1+s*1.7)+.13*sin(d.z*4.3+s*2.3+d.x*2.)+.06*sin(d.y*9.+d.z*7.+s);vec3 p=d*r*vec3(1.12,.80,.95);
 cut=0.;for(int i=ZERO;i<4;i++){vec3 e=p-uBite[i].xyz;float l=length(e);if(l<uBite[i].w){p=uBite[i].xyz+e/max(l,.001)*uBite[i].w;float k=length(p);if(k>r)p*=r/k;cut=1.;}}return p;}
void main(){vec3 p=aP,n=aN;vM=aM;
 if(uCrumb.x>.5){float a,b;p=lump(aP,vM.y);vec3 t=normalize(cross(aP,abs(aP.y)<.9?vec3(0,1,0):vec3(1,0,0))),w=cross(aP,t);n=normalize(cross(lump(normalize(aP+t*.06),a)-p,lump(normalize(aP+w*.06),b)-p));if(dot(n,p)<0.)n=-n;vM.x=0.;}
 vP=uAt.xyz+uTurn*p*uAt.w;vN=uTurn*n;vO=p;vec2 q;gl_Position=place(vP,q);vL=vec3(q,vP.z);}`;

export const TURNED_FS = `${VIEW}
in vec3 vP; in vec3 vN; in vec4 vM; in vec3 vO; in vec3 vL; out vec4 o;
uniform float uBulb; uniform vec2 uCrumb;
${TONE}${SHADOW}${HIDE}
${NOISE}void main(){
 vec3 N=normalize(vN),V=eyeWay(vP),L=normalize(uLamp-vP);if(dot(N,V)<0.)N=-N;
 float kind=uCrumb.x>.5?0.:floor(vM.x+.5),fall=falls(vP),rough=.6,shine=.10;vec3 base;float shut=1.;
 if(kind<2.5){ // bread: pale and full of holes where it was broken, brown where it was the crust
  vec3 q=vO*1.3+uCrumb.y;float holes=noise(q.xy*1.7+q.z)*noise(q.yz*1.9+7.),crust=smoothstep(.35,.62,vO.y*.5+.35*fbm(q.xy*.8))*(1.-vM.y);
  base=mix(vec3(.40,.25,.105),vec3(.56,.40,.20),fbm(q.xz*1.4));base*=mix(1.06,.5,smoothstep(.14,.36,holes));
  base=mix(base,mix(vec3(.27,.115,.034),vec3(.16,.058,.017),noise(q.xy*2.6)),crust);shine=.03;rough=1.;}else if(kind<3.5){base=mix(vec3(.020,.032,.022),vec3(.05,.06,.045),fbm(vM.yz*vec2(24.,.6)));base=mix(base,vec3(.13,.075,.04),smoothstep(.62,.72,fbm(vM.yz*vec2(40.,.9)+5.)));shine=.35;rough=.35;}
 else if(kind<4.5){base=vec3(.62,.60,.50)*(.8+.3*fbm(vM.yz*vec2(30.,.8)));vec3 lit=base*vec3(1.,.74,.43)*uBulb*(.62+.7*smoothstep(36.,6.,length(vO.xz)));o=vec4(tone(lit),1.);return;}
 else if(kind<5.5){float f=abs(dot(N,V));vec3 hot=mix(vec3(1.,.50,.16),vec3(1.,.86,.60),smoothstep(.25,.95,f));float neck=smoothstep(-24.,-33.,vO.y);o=vec4(tone(hot*uBulb*mix(.5,3.4,neck*smoothstep(.0,.9,f))),1.);return;}
 else if(kind<6.5){base=vec3(.17,.11,.045)*(.6+.7*fbm(vM.yz*vec2(20.,1.)));shine=.5;rough=.3;}
 else base=vec3(.012,.012,.010);
 vec3 bump=vec3(noise(vO.xy*2.3+vO.z),noise(vO.yz*2.3+4.),noise(vO.zx*2.3+9.))-.5;N=normalize(N+bump*.22*rough);
 float nl=dot(N,L),dark=shadow(vP,L);vec3 H=normalize(L+V);
 float high=clamp((vP.y-uFoot.y)/30.,0.,1.);vec3 amb=mix(uBounce*(1.-high*.55),uSky,N.y*.5+.5);
 vec3 c=base*shut*(uLampC*fall*max(nl,0.)*dark*1.25+amb*1.2);
 c+=uLampC*fall*dark*pow(max(dot(N,H),0.),mix(70.,18.,rough))*shine*.35*shut;
 float al=past(vL);if(al<.02)discard;o=vec4(tone(c)*al,al);
}`;
