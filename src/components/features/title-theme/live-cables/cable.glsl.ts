/** The cable: its body bent along the simulated line, and what rubber, steel, plastic and copper look like in this still's light. */
import { NOISE } from "./gl";
import { NODES } from "./rod";

export const LAMPS = 6;

export const CABLE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aAt;
layout(location=1) in vec4 aN;
layout(location=2) in vec2 aUv;
layout(location=3) in vec4 aEx;
uniform vec4 uNode[${NODES}];
uniform vec4 uCable;// thickness, distance of two nodes, roll, depth
uniform vec4 uLag;// px the strands trail behind, and their shiver
uniform vec4 uView;// hero w, h, time
out vec3 vN,vT,vP;out vec2 vUv;out vec4 vEx;flat out float vMat;out float vS;
vec3 node(int i){
  if(i<0)return 2.*uNode[0].xyz-uNode[1].xyz;
  if(i>${NODES - 1})return 2.*uNode[${NODES - 1}].xyz-uNode[${NODES - 2}].xyz;
  return uNode[i].xyz;
}
void main(){
  float D=uCable.x,q=float(${NODES - 1})+aAt.x*D/uCable.y;
  int i=int(clamp(floor(q),0.,float(${NODES - 2})));
  float f=q-float(i),g=clamp(f,0.,1.);
  vec3 a=node(i-1),b=node(i),c=node(i+1),d=node(i+2);
  vec3 m0=(c-a)*.5,m1=(d-b)*.5;
  vec3 C=b+g*(m0+g*(3.*(c-b)-2.*m0-m1+g*(2.*(b-c)+m0+m1)));
  vec3 T=m0+g*(2.*(3.*(c-b)-2.*m0-m1)+3.*g*(2.*(b-c)+m0+m1));
  C+=T*(f-g);
  T=normalize(T);
  vec3 N=normalize(cross(vec3(0.,0.,1.),T)),B=cross(T,N);
  float cr=cos(uCable.z),sr=sin(uCable.z);
  mat2 R=mat2(cr,sr,-sr,cr);
  vec2 ab=R*aAt.yz;vec3 n=vec3(aN.x,R*aN.yz);
  vec3 off=(N*ab.x+B*ab.y)*D;
  float give=aEx.y;
  float sh=uLag.w*give;
  off+=vec3(uLag.xy,uLag.z)*give+sh*vec3(sin(uView.z*91.+aEx.z*40.),sin(uView.z*77.+aEx.z*63.),0.);
  float z=C.z+off.z;
  vec3 P=vec3(C.xy+off.xy*(1.+off.z/(D*7.)),z);
  vN=T*n.x+N*n.y+B*n.z;vT=T;vP=P;vUv=aUv;vEx=aEx;vMat=floor(aN.w*127.+.5);vS=aAt.x;
  gl_Position=vec4(P.x/uView.x*2.-1.,P.y/uView.y*2.-1.,clamp(-(z+uCable.w)/900.,-.99,.99),1.);
}`;

export const CABLE_FS = `#version 300 es
precision highp float;
in vec3 vN,vT,vP;in vec2 vUv;in vec4 vEx;flat in float vMat;in float vS;out vec4 o;
uniform sampler2D sSkin,sTone,sBraid;
uniform vec4 uCable,uView,uHeat;// hot ends, where a surge is, its strength, dark
uniform vec4 uLamp[${LAMPS}];// px, strength
uniform vec4 uLook;// seed, haze, how much sky light, -
uniform float uZero;
${NOISE}
const vec3 KEY=normalize(vec3(-.52,.60,.60)),EMBER=normalize(vec3(.86,-.02,-.22)),RIM=normalize(vec3(.42,.62,-.46));
vec3 sky(vec3 r,float ro){
  float w=.10+.42*ro;
  vec3 c=mix(vec3(.007,.011,.014),vec3(.045,.085,.092),smoothstep(-.5-ro*.4,.9,r.y));
  c+=vec3(.86,1.02,1.10)*1.55*smoothstep(.86-w,.90+w*.35,dot(r,KEY))/(1.+3.*ro);
  c+=vec3(1.35,.46,.13)*1.15*smoothstep(.80-w,.92+w*.3,dot(r,EMBER))/(1.+2.2*ro);
  c+=vec3(.55,.92,.98)*.9*smoothstep(.84-w,.93+w*.3,dot(r,RIM))/(1.+2.2*ro);
  return c;
}
float ggx(vec3 n,vec3 h,float a){float k=max(dot(n,h),0.);float d=k*k*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
vec3 lit(vec3 n,vec3 al,vec3 f0,float ro,float ao){
  const vec3 V=vec3(0.,0.,1.);
  float nv=max(n.z,.02),a=max(ro*ro,.03);
  vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);
  vec3 c=al*(vec3(.030,.052,.058)*(.6+.4*n.y)+vec3(.86,1.,1.06)*.95*max(dot(n,KEY),0.)+vec3(1.3,.44,.13)*.22*max(dot(n,EMBER),0.)+vec3(.5,.85,.9)*.4*max(dot(n,RIM),0.));
  c+=F*sky(reflect(-V,n),ro);
  c+=F*vec3(.86,1.,1.06)*min(ggx(n,normalize(KEY+V),a),9.)*1.25*max(dot(n,KEY),0.);
  c*=ao*uLook.z*(1.-uHeat.w);
  for(int i=int(min(uZero,0.));i<${LAMPS};i++){
    vec3 d=uLamp[i].xyz-vP;float r2=dot(d,d),R=uCable.x*1.5;
    vec3 L=d*inversesqrt(r2+1.);
    float k=min(uLamp[i].w*R*R/(r2+R*R*.35),1.5);
    vec3 lc=vec3(.62,.80,1.25)*k;
    c+=lc*(al*max(dot(n,L)*.8+.2,0.)+F*min(ggx(n,normalize(L+V),max(a,.09)),6.)*max(dot(n,L),0.)*.8)*(.4+.6*ao);
  }
  return c;
}
vec3 ember(float t){return vec3(.95,.055,.008)*smoothstep(0.,.5,t)*(.25+t)+vec3(.95,.30,.03)*smoothstep(.42,1.05,t)+vec3(.2,.55,.5)*smoothstep(.9,1.35,t);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec2 su=vec2(vUv.x,vUv.y/12.5+uLook.x);
  vec4 sk=texture(sSkin,su),tn=texture(sTone,su),br=texture(sBraid,vec2(vUv.x*11.,vUv.y*3.6));
  vec3 n=normalize(vN),t=normalize(vT-n*dot(vT,n)),w=cross(t,n);
  float ao=vEx.x,seed=vEx.z,heat=vEx.w,m=vMat,near=exp(-pow((vS-uHeat.y)/1.0,2.))*uHeat.z*(.35+.65*noise(vec2(vS*7.+seed*50.,uView.z*30.)));
  vec3 c,al,f0=vec3(.045),glow=vec3(0.);float ro=.6;
  float nz=noise(vP.xy*.9+seed*90.),grime=fbm(vec2(vUv.x*9.,vS*5.)+seed*31.);
  if(m<.5){
    vec2 g=sk.xy*2.-1.;
    // A cut goes through to the braid.
    float cut=tn.a;
    n=normalize(n+w*g.x*1.15+t*g.y*1.15);
    al=mix(tn.rgb*tn.rgb,vec3(.30),cut);ro=mix(sk.w,.32,cut);f0=mix(vec3(.062),vec3(.50,.50,.48)*br.z,cut);
    ao*=mix(.35+.9*sk.z,.8,cut);
    glow=vec3(.45,.75,1.5)*near*(cut*2.4+.05);
  }else if(m<1.5){
    n=normalize(n+w*(nz-.5)*.7+t*(noise(vP.yx*.7)-.5)*.7);
    if(n.z<-.1)n=-n;
    al=mix(vec3(.030,.029,.029),vec3(.105,.098,.090),seed*(.5+.7*grime));ro=.82;
    glow=vec3(.45,.75,1.5)*near*.22*(1.2-ao);
  }else if(m<2.5){
    vec2 g=br.xy*2.-1.;
    n=normalize(n+w*g.x*1.1+t*g.y*1.1);
    f0=mix(vec3(.20,.17,.14),vec3(.66,.66,.64),smoothstep(.25,.85,br.z)*(1.-.5*grime));al=f0*.10;ro=.36;ao*=.18+.95*br.z;
    glow=vec3(.25,.5,1.3)*near*1.1*br.z*br.z;
  }else if(m<3.5){
    f0=mix(vec3(.42,.40,.38),vec3(.80,.80,.78),seed);al=f0*.08;ro=.27;
    glow=vec3(.25,.5,1.3)*near*.45;
  }else if(m<4.5){
    al=seed<.33?vec3(.33,.040,.024):seed<.66?vec3(.46,.40,.29):vec3(.050,.062,.075);
    al*=.62+.5*grime;al=mix(al,vec3(.03),.55*smoothstep(-1.3,-.4,vS)*grime*1.6);
    n=normalize(n+t*(noise(vec2(vS*34.,vUv.x*9.))-.5)*.18);
    ro=.38+.2*grime;f0=vec3(.05);
    glow=vec3(.5,.8,1.5)*near*.35;
  }else{
    float burnt=smoothstep(.55,1.,heat)*(m>5.5?.5:.85);
    vec3 fresh=mix(vec3(.97,.36,.18),vec3(1.,.53,.36),seed),old=vec3(.44,.15,.075);
    f0=mix(fresh,old,smoothstep(.45,.95,grime+.25*seed-.1));
    // Heat colours before the black end.
    f0=mix(f0,vec3(.42,.24,.46),.55*smoothstep(.3,.6,heat)*smoothstep(.95,.6,heat)*step(.45,seed));
    f0=mix(f0,vec3(.075,.052,.045),burnt*step(m,5.5));
    if(m>5.5){n=normalize(n+vec3(noise(vP.xy*1.3)-.5,noise(vP.yx*1.3+9.)-.5,0.)*.5);f0*=.62;}
    al=f0*.16;ro=mix(.24,.5,burnt);
    glow=ember(uHeat.x*heat*(.45+.55*heat))*heat*(.25+.75*max(n.z,0.))*step(.02,uHeat.x)+vec3(.30,.55,1.3)*near*.6*(.25+.75*max(n.z,0.));
  }
  if(n.z<0.)n=normalize(n-vec3(0.,0.,n.z*1.02));
  c=lit(n,al,f0,ro,ao)+glow;
  c=mix(c,vec3(.022,.044,.049)*(1.-uHeat.w),uLook.y);
  c=film(c*1.5);
  c=pow(c,vec3(1./2.2));
  c+=(noise(gl_FragCoord.xy+uView.z*7.)-.5)*.016;
  o=vec4(clamp(c,0.,1.),1.);
}`;
