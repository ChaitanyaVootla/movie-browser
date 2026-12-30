import { GLSL_COMMON } from "../kit";
import { RIPPLE_LIFE } from "./motion";
import { TILT } from "./space";

const f = (n: number) => n.toFixed(5);

/**
 * The shield charm: threads of light that climb from the ground, cross and meet, and the thin skin between them.
 * It is only light (added to the page), strongest where we look along it: at the rim and at the roots. The middle, over the
 * title, stays almost clear. uR = half width in css px, uAt = its base in the canvas, uTall = its height over its half width.
 */
export const DOME_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform float uScale; uniform float uR; uniform vec2 uAt; uniform float uTall; uniform float uFlow; uniform float uGlow; uniform float uWeave;
uniform vec4 uRip0; uniform vec4 uRip1; uniform vec4 uRip2; uniform vec3 uStrength;
uniform vec3 uHit; uniform vec2 uHitAt; uniform vec2 uFrom; uniform float uBolt; uniform float uSince; uniform float uHole; uniform float uGap; uniform float uHeat; uniform float uFlare; out vec4 outColor;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
const float C=${f(Math.cos(TILT))},S=${f(Math.sin(TILT))};
void ripple(vec4 r,float k,vec3 P,inout vec3 Q,inout float crest){
  if(k<=0.||r.w>=${RIPPLE_LIFE.toFixed(1)}) return; vec3 v=P-r.xyz; float a=length(v),x=a-r.w*.80,e=k*exp(-x*x*60.)*exp(-r.w*1.25)*smoothstep(${RIPPLE_LIFE.toFixed(1)},${(RIPPLE_LIFE - 0.6).toFixed(1)},r.w)*smoothstep(0.,.12,r.w); Q+=v/max(a,.06)*sin(x*24.)*e*.095; crest+=e*pow(.5+.5*cos(x*24.),1.6)*1.5;
}
/** One family of n threads that lean as they climb; x = the thread itself, y = the light round it. */
vec2 threads(vec3 Q,float phi,float h,float c,float n,float lean,vec2 w,float layer,float a){
  float ph=phi*n/6.28318+h*lean+w.x*1.55+w.y*.34+layer*.37,id=mod(floor(ph),n),rnd=hash21(vec2(id,layer)),gap_=6.28318*c/n*uR,own=.46*(hash21(vec2(id,layer+20.))-.5)+.50*(vnoise(vec3(id*7.3,h*2.6-uFlow*.05,layer*5.))-.5),d=abs(fract(ph)-.5-own)*gap_*max(abs(cos(phi)),.16);        // each finds its own way up
  float lit=mix(.05,1.,rnd*rnd*rnd)*(.25+.75*smoothstep(.30,.70,vnoise(vec3(id*3.7,h*3.6-uFlow*.55,layer*9.)))),top=uWeave*1.9-.55*rnd-h,on=smoothstep(.0,.05,top),head=exp(-abs(top)*34.)*step(uWeave,.995);
  on*=smoothstep(uGap-.02,uGap+.015,a+.16*(rnd-.5)*step(.001,uGap)); float open_=smoothstep(2.,7.,gap_); return vec2(smoothstep(1.05,.15,d)*(lit*on+1.6*head)*open_,(exp(-d*.42)*.30+exp(-d*.11)*.085)*(lit*on+1.8*head)*open_);
}
vec3 skin(vec3 P,float face,float near){
  vec3 Q=P; float crest=0.; ripple(uRip0,uStrength.x,P,Q,crest); ripple(uRip1,uStrength.y,P,Q,crest); ripple(uRip2,uStrength.z,P,Q,crest);
  float h=clamp(Q.y,0.,.9999),c=sqrt(1.-h*h),phi=atan(Q.x,Q.z); vec2 w=vec2(vnoise(Q*1.9+vec3(0.,-uFlow*.16,uFlow*.07))-.5,vnoise(Q*5.1+vec3(uFlow*.13,-uFlow*.2,4.))-.5);
  float a=9.; if(uSince>=0.&&near>.5) a=length(P-uHit)+.13*(fbm(P*6.5+3.)-.5)+.055*(vnoise(P*21.)-.5)+.022*(vnoise(P*57.)-.5);
  vec2 t=threads(Q,phi,h,c,41.,2.1,w,1.,a)+threads(Q,phi,h,c,23.,-3.1,vec2(-w.x,w.y),2.,a);
  t*=1.+3.2*step(.001,uHole)*(1.-smoothstep(uHole-.03,uHole+.03,a));                                                                       // threads that cross the gap burn bright
  float edge=pow(1.-face,2.9),low=exp(-h*7.); vec3 q=Q*2.7+vec3(w,0.)*1.6; float r1=1.-abs(2.*vnoise(q+vec3(0.,-uFlow*.22,uFlow*.10))-1.),r2=1.-abs(2.*vnoise(q*2.1+vec3(uFlow*.17,0.,7.))-1.),web=pow(r1*.62+r2*.38,7.);
  float spread=smoothstep(0.,.35,uWeave*2.6-1.45-(1.-h)),whole=smoothstep(uHole,uHole+.02,a),dim=mix(.42,1.,near),show=.16+.84*smoothstep(.0,.80,edge*1.15+low*.45);              // clear in the middle
  float power=1.+uGlow*.5+2.4*uFlare*exp(-min(a,2.)*.9)+.7*uFlare; vec3 col=vec3(.66,.86,1.)*t.x*(show*1.05+crest*.8)+vec3(.32,.52,.70)*t.y*(show+crest);
  col+=(vec3(.25,.39,.48)*edge*(.05+1.5*web+.95*pow(vnoise(Q*2.6+vec3(0.,-uFlow*.12,1.)),2.))+vec3(.26,.41,.50)*web*(.10+.60*edge+.62*h*h)+vec3(.46,.64,.76)*crest*(.20+.75*web+.30*edge))*spread*whole;
  col*=power*dim; if(a<8.){ float e=a-uHole,fl=.04+3.4*pow(vnoise(vec3(P.xy*7.,uSince*1.9)),3.2)+.5*pow(vnoise(vec3(P.xy*34.,uSince*7.)),2.); col*=mix(1.,smoothstep(-.01,.05,a-uGap),uHeat*.5); float burn=uHeat*step(.004,uHole)*step(-.03,e); vec3 fire=vec3(1.8,1.10,.55)*exp(-abs(e)*150.)+vec3(1.15,.36,.07)*exp(-max(e,0.)*42.)*.62+vec3(.45,.085,.018)*exp(-max(e,0.)*13.)*.36; col+=fire*burn*fl*(1.+.8*uFlare); }
  return col;
}
/** The spell: a torn streak of fire that comes in from the upper right, and what flies off where it lands. */
vec3 spell(vec2 p){
  vec3 col=vec3(0.); if(uBolt<1.5){ vec2 hd=mix(uFrom,uHitAt,uBolt),d=normalize(uHitAt-uFrom),v=p-hd,n=vec2(-d.y,d.x); float along=-dot(v,d),len=.55*min(1.,uBolt*2.+.25),off=dot(v,n)+.030*(vnoise(vec3(along*9.,uBolt*7.,1.))-.5)*smoothstep(0.,.2,along)+.012*(vnoise(vec3(along*41.,uBolt*9.,2.))-.5);
    float tail=smoothstep(len,0.,along)*smoothstep(-.02,.0,along),q=abs(off)*uR; col+=(vec3(1.7,1.35,1.)*exp(-q*1.1)+vec3(1.25,.38,.08)*exp(-q*.22)*.55)*tail*tail+vec3(1.6,.95,.5)*exp(-length(v)*uR*.16); }
  if(uSince>=0.&&uSince<1.1){ vec2 v=p-uHitAt; float r=length(v); col+=vec3(1.3,.95,.70)*exp(-r*r*46.)*exp(-uSince*8.)*1.5+vec3(.9,.42,.14)*exp(-r*7.)*exp(-uSince*4.5)*.5;
    for(int i=ZERO;i<16;i++){ float k=float(i),h1=hash21(vec2(k,3.)),h2=hash21(vec2(k,8.)),an=6.2832*h1,sp=.35+1.0*h2,life=.35+.7*hash21(vec2(k,5.)); if(uSince>life) continue; vec2 dir=vec2(cos(an),sin(an)*.8+.2); float go=(1.-exp(-uSince*3.2))/3.2; vec2 q=uHitAt+dir*sp*go*1.5-vec2(0.,.55*uSince*uSince),u=normalize(dir*sp*exp(-uSince*3.2)*1.5-vec2(0.,1.1*uSince)); vec2 e=p-q; float l=clamp(-dot(e,u),0.,.045*sp),dd=length(e+u*l)*uR; col+=mix(vec3(1.6,1.1,.6),vec3(1.1,.30,.05),uSince/life)*exp(-dd*1.35)*(1.-uSince/life)*1.3; } }
  return col;
}
void main(){
  vec2 px=gl_FragCoord.xy/uScale,p=(px-uAt)/uR; vec3 col=vec3(0.);
  vec3 o=vec3(p.x,p.y*C/uTall,-p.y*S),d=vec3(0.,S/uTall,C); float A=dot(d,d),B=dot(o,d),D=B*B-A*(dot(o,o)-1.),rho=sqrt(max(1.-D/A,0.)),out_=(rho-1.)*uR;
  if(D>0.){ float t=sqrt(D)/A,face=clamp(sqrt(D/A),0.,1.); vec3 F=o+d*(t-B/A),K=o-d*(t+B/A); float aa=.6/uR; if(F.y>-aa) col+=skin(F,face,1.)*smoothstep(-aa,aa,F.y)*smoothstep(0.,1.6,-out_); if(K.y>-aa) col+=skin(K,face,0.)*smoothstep(-aa,aa,K.y)*smoothstep(0.,1.6,-out_); }
  vec3 M=normalize(o-d*B/A); float up=smoothstep(-.02,.06,M.y),grown=smoothstep(0.,.3,uWeave*2.6-1.45-(1.-M.y)); if(out_>-9.&&out_<70.){                                                       // the rim, uneven like breath on glass
    float v=vnoise(M*3.4+vec3(0.,-uFlow*.3,2.)),v2=vnoise(M*9.+vec3(0.,-uFlow*.6,5.)); col+=(vec3(.60,.78,.88)*exp(-abs(out_+1.2)*1.15)*(.02+1.7*v*v*v+.9*v2*v2*v)+vec3(.15,.25,.33)*exp(-max(out_,-out_*2.)*.085)*(.03+.95*v*v))*up*grown*(1.+uGlow*.5+1.5*uFlare); }
  vec2 g=vec2(p.x,-p.y/S); float l=max(length(g),.001),ring=(l-1.)*uR/length(vec2(g.x/l,g.y/(l*S))),fr=smoothstep(-.35,.35,g.y/l),n=vnoise(vec3(g/l*6.,uFlow*.35)),n2=vnoise(vec3(g/l*23.,uFlow*.5+4.)),born=smoothstep(0.,.10,uWeave);
  col+=(vec3(.60,.79,.90)*exp(-abs(ring)*1.2)*(.04+1.5*n*n*n2*1.6)+vec3(.17,.28,.37)*exp(-abs(ring)*.17)*(.06+.75*n*n))*mix(.35,1.,fr)*born*(1.+.8*uFlare);                         // where it stands on the ground
  col+=spell(p); vec2 rim=min(px,uRes/uScale-px); col*=smoothstep(0.,26.,min(rim.x,rim.y)); col+=(hash21(gl_FragCoord.xy)-.5)*.006*step(.004,col.b);
  col=max(col,0.); col=1.-exp(-col*1.15); outColor=vec4(col,clamp(max(col.r,max(col.g,col.b))*.42,0.,1.));
}`;
