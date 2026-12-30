/** What the arcs do to everything round them: the photograph, the wet floor, the metal of the title; and the arcs and sparks themselves. */
import { NOISE } from "./gl";
import { LAMPS } from "./cable.glsl";
import { STROKE } from "./bolt";
import { HALO } from "./letters";

/** Letters of the title that can hold a charge, and places on it that can glow. */
export const CELLS = 10;
export const SPOTS = 8;

export const WASH_FS = `#version 300 es
precision highp float;
in vec2 vUv;out vec4 o;
uniform sampler2D sPic;
uniform vec4 uView,uPic,uVeil;// hero w, h, time, gloom / the photograph on the layer / fades: left, bottom, lift, on
uniform vec4 uLamp[${LAMPS}];// px (y up), strength
uniform vec4 uWords;// left, right, top of the text (y down); 1 = there is a floor
uniform float uZero;
${NOISE}
void main(){
  vec2 p=vec2(vUv.x,1.-vUv.y)*uView.xy;
  vec2 t=(p-uPic.xy)/uPic.zw;
  vec3 pic=vec3(0.);float seen=0.;vec3 n=vec3(0.,0.,1.);
  if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){
    pic=textureLod(sPic,t,0.).rgb;pic*=pic;
    // The photograph has no depth: its lights and darks stand in for one.
    vec2 e=vec2(5.)/uPic.zw;
    float l=dot(textureLod(sPic,t,2.).rgb,vec3(.33)),lx=dot(textureLod(sPic,t+vec2(e.x,0.),2.).rgb,vec3(.33)),ly=dot(textureLod(sPic,t+vec2(0.,e.y),2.).rgb,vec3(.33));
    n=normalize(vec3((l-lx)*5.,(ly-l)*5.,1.));
    seen=smoothstep(0.,uVeil.x,p.x-uPic.x)*smoothstep(uVeil.z,uVeil.z+uVeil.y,uPic.y+uPic.w-p.y);
  }
  vec3 c=vec3(0.);
  vec2 q=vec2(p.x,uView.y-p.y);
  float mist=.55+.9*fbm(p*.018+uView.z*.2);
  for(int i=int(min(uZero,0.));i<${LAMPS};i++){
    float w=uLamp[i].w;if(w<.004)continue;
    vec3 d=vec3(uLamp[i].xy-q,95.);float r2=dot(d,d);vec3 L=d*inversesqrt(r2);
    float fall=52000./(r2+26000.);
    vec3 hue=vec3(.60,.80,1.25);
    c+=(pic*1.75+.008)*hue*w*fall*max(dot(n,L),0.)*seen;
    c+=hue*w*.030*mist*exp(-r2/34000.);
    // Wet ground: a long broken streak under each arc.
    float up=q.y;
    if(up<74.&&uWords.w>0.){
      // Ripples get finer with distance (upwards).
      float deep=1./(.35+up*.022),x=(q.x-uLamp[i].x)/(30.+.13*uLamp[i].y+.5*(74.-up));
      float wave=noise(vec2(q.x*.030/deep*1.6,40./deep*1.7))*.6+noise(vec2(q.x*.085/deep+7.,90./deep))*.4;
      c+=hue*w*exp(-x*x)*smoothstep(74.,20.,up)*smoothstep(.50,.74,wave)*.42*smoothstep(uWords.y-40.,uWords.y+60.,p.x);
    }
  }
  c=pow(max(c,0.),vec3(1./2.2))*smoothstep(0.,.03,c.r+c.g+c.b);
  float words=smoothstep(uWords.x-60.,uWords.x,p.x)*smoothstep(uWords.y+70.,uWords.y,p.x)*smoothstep(uWords.z-24.,uWords.z,p.y);
  float dark=uView.w*(1.-.86*words);
  c+=(noise(gl_FragCoord.xy)-.5)*.012*step(.004,c.b);
  o=vec4(max(c,0.)*(1.-uView.w),dark);
}`;

export const LETTERS_VS = `#version 300 es
in vec2 aAt;out vec2 vP;
uniform vec4 uView,uInk;
void main(){
  vec2 m=vec2(${HALO}.);
  vP=mix(uInk.xy-m,uInk.xy+uInk.zw+m,aAt*.5+.5);
  gl_Position=vec4(vP.x/uView.x*2.-1.,1.-vP.y/uView.y*2.,0.,1.);
}`;

export const LETTERS_FS = `#version 300 es
precision highp float;
in vec2 vP;out vec4 o;
uniform sampler2D sInk,sGlow;
uniform vec4 uView,uInk;
uniform vec4 uLamp[${LAMPS}];
uniform vec4 uSpot[${SPOTS}];// px, reach, heat
uniform vec4 uCell[${CELLS}];// from x to x, charge, -
uniform vec4 uBar[8];// the cables near the title: x, y, x, y (y down)
uniform vec4 uBars;// their half thickness: first four, last four, depth of shadow, -
uniform float uZero;
${NOISE}
vec4 ink(vec2 p,float l){vec2 t=(p-uInk.xy)/uInk.zw;vec4 c=textureLod(sInk,clamp(t,0.,1.),l);vec2 out2=max(abs(t-.5)-.5,0.)*uInk.zw;return c*exp(-dot(out2,out2)/(30.+40.*l*l));}
vec3 ember(float t){return vec3(.62,.045,.008)*smoothstep(0.,.5,t)*(.2+t)+vec3(.95,.34,.03)*smoothstep(.35,.95,t)+vec3(.1,.5,.42)*smoothstep(.8,1.3,t);}
float bar(vec2 p,vec4 s){vec2 d=s.zw-s.xy,e=p-s.xy;return length(e-d*clamp(dot(e,d)/max(dot(d,d),1.),0.,1.));}
void main(){
  // Letters end at the logo's box; a clamped look-up would draw their last column on and on.
  vec2 off=max(uInk.xy-vP,vP-uInk.xy-uInk.zw);
  vec4 k=ink(vP,0.)*step(max(off.x,off.y),0.);
  float a=k.a,in1=ink(vP,2.).a,near=textureLod(sGlow,(vP-uInk.xy+${HALO}.)/(uInk.zw+${2 * HALO}.),0.).r;
  vec3 c=vec3(0.);float dark=0.;
  // Bevels: the logo's own slopes catch the arc.
  float hx=ink(vP+vec2(1.6,0.),1.4).a-ink(vP-vec2(1.6,0.),1.4).a,hy=ink(vP+vec2(0.,1.6),1.4).a-ink(vP-vec2(0.,1.6),1.4).a;
  vec3 n=normalize(vec3(-hx*1.6,hy*1.6,.8));
  vec3 gold=k.rgb*k.rgb;
  float z0=min(uZero,0.);
  for(int i=int(z0);i<${LAMPS};i++){
    float w=uLamp[i].w;if(w<.004)continue;
    vec3 d=vec3(uLamp[i].xy-vec2(vP.x,uView.y-vP.y),34.);float r2=dot(d,d);vec3 L=d*inversesqrt(r2);
    float f=w*15000./(r2+5200.);
    c+=(gold*2.2+.05)*vec3(.75,.88,1.15)*f*max(dot(n,L),0.)*a;
    c+=vec3(.7,.9,1.3)*f*pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),26.)*.55*a;
  }
  for(int i=int(z0);i<${SPOTS};i++){
    float t=uSpot[i].w;if(t<.01)continue;
    vec2 d=vP-uSpot[i].xy;float R=uSpot[i].z;
    float g=t*exp(-dot(d,d)/(R*R))*(.8+.4*noise(vP*.45));
    c+=ember(g)*a*(.35+1.3*dot(gold,vec3(.5,.4,.1))+.5*g)+vec3(.60,.11,.02)*g*g*near*near*.2;
  }
  float mine=0.,halo=0.;
  for(int i=int(z0);i<${CELLS};i++){
    float q=uCell[i].z;if(q<.004)continue;
    float away=max(max(uCell[i].x-vP.x,vP.x-uCell[i].y),0.);
    mine=max(mine,q*smoothstep(3.,0.,away));
    halo=max(halo,q*exp(-away*away/420.));
  }
  if(halo>.004){
    // The metal keeps its shape: the light sits deep in it, and creeps about as veins.
    float shape=dot(k.rgb,vec3(.45,.45,.1)),core=smoothstep(.62,1.,in1)*(.35+.9*shape);
    float vein=smoothstep(.09,.0,abs(noise(vP*vec2(.11,.09)+vec2(uView.z*.8,uView.z*1.3))-.5))*smoothstep(.4,1.,in1);
    c+=a*mine*(vec3(.02,.09,.34)*(.4+1.2*shape)+vec3(.20,.42,.95)*core*mine+vec3(.55,.75,1.)*vein*(.25+.5*mine)+vec3(.75,.85,1.)*core*smoothstep(.85,1.3,mine)*.9);
    c+=(1.-a)*halo*halo*vec3(.06,.17,.60)*pow(near,1.5);
  }
  float far=1e3;
  if(uBars.z>0.){
    vec2 s=vP+vec2(-9.,-15.);
    for(int i=int(z0);i<8;i++)far=min(far,bar(s,uBar[i])-(i<4?uBars.x:uBars.y));
    dark=a*uBars.z*smoothstep(13.,-9.,far);
  }
  c=pow(max(c,0.),vec3(1./2.2))*smoothstep(0.,.02,c.r+c.g+c.b);
  o=vec4(c,dark);
}`;

export const STROKE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aAt;
layout(location=1) in vec4 aEnds;
layout(location=2) in vec4 aLook;
uniform vec4 uView;
out vec2 vP;flat out vec4 vEnds,vLook;
void main(){
  vec2 d=aEnds.zw-aEnds.xy;float l=length(d);d=l>.01?d/l:vec2(1.,0.);
  float r=aLook.x+aLook.y+1.;
  vec2 p=mix(aEnds.xy-d*r,aEnds.zw+d*r,aAt.x*.5+.5)+vec2(-d.y,d.x)*aAt.y*r;
  vP=p;vEnds=aEnds;vLook=aLook;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;

export const STROKE_FS = `#version 300 es
precision highp float;
in vec2 vP;flat in vec4 vEnds,vLook;out vec4 o;
void main(){
  vec2 d=vEnds.zw-vEnds.xy,e=vP-vEnds.xy;
  float f=length(e-d*clamp(dot(e,d)/max(dot(d,d),.0001),0.,1.));
  float w=vLook.x,g=max(vLook.y,.01),k=vLook.w,h=vLook.z;
  float core=smoothstep(w+.75,max(w-.45,0.),f)*min(1.,w*1.6+.25);
  float x=max(f-w,0.)/g,halo=pow(max(1.-x,0.),3.);
  vec3 c;
  if(h<0.)c=vec3(.92,.97,1.)*core+vec3(.30,.50,1.)*halo*.62+vec3(.36,.20,.85)*halo*halo*.30;
  else{
    vec3 hot=mix(vec3(1.,.26,.04),vec3(1.,.74,.36),smoothstep(0.,.6,h));hot=mix(hot,vec3(1.,.97,.92),smoothstep(.6,1.,h));
    c=hot*core+vec3(1.,.36,.08)*halo*.34*(.4+h);
  }
  o=vec4(c*k,0.);
}`;
export const STROKE_BYTES = STROKE * 4;
