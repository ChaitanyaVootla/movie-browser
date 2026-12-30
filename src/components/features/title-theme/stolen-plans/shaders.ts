/** Stolen plans: the dark round the hologram, its lines, their glow, the letters in its light. Colours of light are screen colours. */
import { LAYER_COUNT } from "./lines";

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
// Not pow(x,2.): of a number below 0 that is undefined.
float sq(float x){return x*x;}
`;

export const LINE_VERT = `${HEAD}
layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec2 aC;
uniform vec4 uLayer[${LAYER_COUNT}]; uniform float uLift[${LAYER_COUNT}];
uniform vec4 uBall;   // middle x, y, radius (css px), tilt
uniform vec4 uSide;   // the long drawing: x, y, length, roll
uniform vec4 uHand;   // x, y, how much
uniform vec4 uPing;   // x, y, radius, strength
uniform vec4 uShow;   // built 0..1, scan height, scan strength, how far along the way
uniform vec2 uSize; uniform float uTime, uSoft, uPower, uThin, uFly;
out vec2 vQ; flat out vec4 vL; out vec3 vP;
vec3 place(vec3 p,int l){
  vec4 L=uLayer[l]; float c=cos(L.x),s=sin(L.x);
  if(l==10){p.y=mod(p.y+uTime*.035*(.4+aC.y)+1.15,2.3)-1.15;p.xz+=.03*vec2(sin(uTime*.4+aC.y*40.),cos(uTime*.31+aC.y*70.));}
  p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x)*L.z;
  p.y=p.y*L.w+uLift[l];
  p*=1.+uFly*(.25+aC.y*1.6);
  float t=uBall.w; return vec3(p.x,p.y*cos(t)-p.z*sin(t),p.y*sin(t)+p.z*cos(t));
}
vec3 look(vec3 p){float k=3.6/max(.6,3.6-p.z);return vec3(uBall.xy+vec2(p.x,-p.y)*k*uBall.z,p.z);}
void main(){
  int l=int(aA.w+.5);
  vec3 a,b;
  if(l==8){float c=cos(uSide.w),s=sin(uSide.w);
    a=vec3(uSide.xy+vec2(aA.x,-(aA.y*c-aA.z*s))*uSide.z,aA.y*s+aA.z*c+.6);
    b=vec3(uSide.xy+vec2(aB.x,-(aB.y*c-aB.z*s))*uSide.z,aB.y*s+aB.z*c+.6);
  }else{a=look(place(aA.xyz,l));b=look(place(aB.xyz,l));}
  float z=(a.z+b.z)*.5,light=aC.x*uLayer[l].y;
  // Drawn line by line: the pen's own light runs ahead.
  float pen=uShow.x*1.04-aB.w,grown=clamp(pen*42.,0.,1.);
  if(l==9){float w=uShow.w*1.06-aB.w;light*=step(0.,w)*step(1e-4,uShow.w)*(1.1+5.*exp(-w*22.))/max(uPower,.2);grown=1.;}
  else if(l!=10){b=mix(a,b,grown);light*=step(1e-4,pen)*(1.+2.6*exp(-pen*34.)*step(uShow.x,.999));}
  if(l!=9)light*=l==3?mix(.05,1.,smoothstep(-.55,.62,z)):mix(.09,1.,smoothstep(-.95,.8,z));
  if(l<8)light*=1.+uShow.z*2.4*exp(-sq((aA.y-uShow.y)*17.));
  vec2 m=(a.xy+b.xy)*.5;
  light*=1.+1.5*uHand.z*exp(-dot(m-uHand.xy,m-uHand.xy)/9800.);
  light*=1.+uPing.w*2.6*exp(-sq((length(m-uPing.xy)-uPing.z)/22.));
  float away=l==8?0.:abs(z-.42);
  float blur=uThin*(l==9?1.9:1.)+(l==9?0.:uSoft)*away*away+(l==10?.35+1.6*aC.y*aC.y:0.);
  light*=(l==9?1.:uThin/blur)*uPower*(l==10?1.6:1.);
  vec2 way=b.xy-a.xy;float len=length(way);
  vec2 d=len>1e-3?way/len:vec2(1.,0.),n=vec2(-d.y,d.x);
  float far=blur*2.6,at=float(gl_VertexID&1),up=float(gl_VertexID>>1)*2.-1.;
  vec2 p=mix(a.xy-d*far,b.xy+d*far,at)+n*up*far;
  vQ=vec2(mix(-far,len+far,at),up*far); vL=vec4(len,blur,light,float(l)); vP=vec3(p,z);
  if(light<.004)p=vec2(-9999.);
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
}`;

export const LINE_FRAG = `${HEAD}
in vec2 vQ; flat in vec4 vL; in vec3 vP;
uniform sampler2D uRoom; uniform vec2 uSize; uniform vec4 uInk; uniform float uTime, uHot;
out vec4 outColor;
float hash(float n){return fract(sin(n*91.7)*4375.85);}
void main(){
  float along=max(max(-vQ.x,vQ.x-vL.x),0.),q=(along*along+vQ.y*vQ.y)/(vL.y*vL.y);
  float i=vL.z*exp(-q*.5);
  vec2 room=textureLod(uRoom,vP.xy/uSize,0.).rg;
  i*=smoothstep(-3.,9.,room.y)*mix(.1,1.,smoothstep(0.,70.,room.x));
  // Quieter behind the title.
  vec2 o=max(uInk.xy-vP.xy,vP.xy-uInk.xy-uInk.zw);
  i*=mix(.3,1.,smoothstep(-10.,40.,max(o.x,o.y)));
  // The rows of the projector, like those of the picture.
  float row=floor(vP.y/2.);
  i*=.86+.28*hash(row+floor(uTime*9.)*.37);
  vec3 c=mix(vec3(.03,.36,.56),vec3(.46,.86,1.),clamp(i*1.6,0.,1.));
  c=mix(c,vec3(.93,1.,1.),clamp(i*1.1-.5+uHot,0.,1.));
  if(vL.w>8.5&&vL.w<9.5)c=mix(c,vec3(1.),.7);
  i=min(i,1.4);
  outColor=vec4(c*i,i*.25);
}`;

export const DARK_FRAG = `${HEAD}
uniform sampler2D uRoom,uStill,uRelief,uNear,uWide;
uniform vec2 uSize,uSeam; uniform vec4 uStillAt,uBall,uInk; uniform float uTime,uPx,uHigh,uFloor,uShell,uFlare,uPhone;
out vec4 outColor;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx,u=p/uSize;
  vec2 room=textureLod(uRoom,u,0.).rg;
  vec3 near=textureLod(uNear,vec2(u.x,1.-u.y),0.).rgb,wide=textureLod(uWide,vec2(u.x,1.-u.y),0.).rgb;
  float slow=texture(uRelief,p/760.+vec2(uTime*.004,-uTime*.007)).r,fine=texture(uRelief,p/290.+vec2(-uTime*.006,-uTime*.012)+slow*.12).r;
  float smoke=clamp(.2+1.1*slow*.75+.55*(fine-.4),0.,1.4);
  vec3 c=vec3(.0035,.013,.0165)*(.5+.7*smoke);
  // Air that carries the light.
  c+=wide*vec3(.8,1.,1.05)*(.1+1.1*smoke*smoke)*.5+near*.42;
  vec2 q=(p-uBall.xy)/uBall.z; float r=length(q);
  // The hull's thin skin: brighter where one looks along it.
  float skin=r<1.04?pow(clamp(1.-abs(1.04-r)*3.4,0.,1.),2.2)*.75+.09:exp(-(r-1.04)*30.)*.84;
  c+=vec3(.03,.24,.31)*skin*uShell*(.55+.6*smoke)*(.75-.35*q.y);
  // From the projector on the floor up into the ball.
  float up=(uFloor-p.y)/uBall.z,half_=.17+max(up,0.)*.42,across=abs(q.x)/half_;
  float beam=smoothstep(1.,.25,across)*smoothstep(-.02,.1,up)*exp(-max(up,0.)*1.15);
  beam+=.5*exp(-sq((across-1.)*9.))*smoothstep(-.02,.06,up)*exp(-max(up,0.)*1.5);
  c+=vec3(.05,.33,.42)*beam*(.35+.9*smoke)*(.55+.45*uShell+uFlare);
  // The floor: worn stone in that light, with the drawing mirrored in it.
  float down=p.y-uFloor+uBall.z*.17;
  if(uPhone<.5){
    float ground=smoothstep(0.,uBall.z*.2,down)*smoothstep(uBall.z*.75,uBall.z*.3,down);
    vec2 g=vec2(q.x*(1.6-down/uBall.z*.9),1./(.12+down/uBall.z))*vec2(170.,95.);
    vec4 stone=texture(uRelief,g/210.),grit=texture(uRelief,g/60.);
    float lie=(stone.r-.45)*1.2+(grit.r-.45)*.6;
    vec2 m=vec2(u.x+lie*.008,(uFloor-uBall.z*.17-down*2.6)/uSize.y);
    vec3 mirror=textureLod(uWide,vec2(m.x,1.-m.y),0.).rgb*1.5+textureLod(uNear,vec2(m.x,1.-m.y),0.).rgb*.7;
    float pool=exp(-pow(length(vec2(q.x*.8,(p.y-uFloor)/uBall.z*3.2)),2.)*1.5);
    c+=ground*(mirror*(.25+.9*max(0.,lie+.35))+vec3(.03,.2,.26)*pool*(.5+1.3*max(0.,lie+.2)))*(.7+uFlare);
    // The lens it comes out of.
    float e=length(vec2(q.x,(p.y-uFloor)/uBall.z*4.6));
    c+=vec3(.3,.85,1.)*(exp(-sq((e-.17)*46.))*.8+exp(-sq((e-.105)*60.))*.35+exp(-e*e*160.)*.7)*(.7+.5*uFlare);
  }
  c*=mix(.42,1.,smoothstep(0.,90.,room.x));
  // Behind the title it stays calm.
  vec2 o=max(uInk.xy-p,p-uInk.xy-uInk.zw);
  c*=mix(.62,1.,smoothstep(-20.,70.,max(o.x,o.y)));
  // The heart of it.
  c+=vec3(.42,.86,1.)*(exp(-r*r*170.)*.42+exp(-r*r*26.)*.13)*(uShell+uFlare*3.4)+vec3(.12,.5,.66)*uFlare*exp(-r*r*1.5)*(.35+.6*smoke);
  c=1.-exp(-c*1.25);
  float keep=smoothstep(-3.,16.,room.y);
  float a=keep*(1.-smoothstep(uSeam.x,uSeam.y,p.x));
  if(uPhone>.5)a=keep*mix(1.-smoothstep(uSeam.x,uSeam.y,p.x),1.,smoothstep(uFloor-30.,uFloor+14.,p.y));
  // The picture's own black under it at the seam, so that nothing steps.
  vec3 still=textureLod(uStill,(p-uStillAt.xy)/uStillAt.zw,5.).rgb;
  c=mix(c,max(c,still),.5);
  vec3 v=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  v+=(hash(gl_FragCoord.xy)-.5)/200.;
  // Their faces take the light when it flares.
  vec3 face=textureLod(uStill,(p-uStillAt.xy)/uStillAt.zw,0.).rgb;
  vec3 lift=sqrt(face)*vec3(.55,.95,1.)*uFlare*.3*(1.-a);
  outColor=vec4(clamp(v,0.,1.)*a+lift*step(uStillAt.x+uStillAt.z*.3,p.x),a);
}`;

export const LOGO_VERT = `#version 300 es
uniform vec4 uInk; uniform vec2 uSize; out vec2 vU; out vec2 vP;
void main(){vU=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vP=uInk.xy+vU*uInk.zw;gl_Position=vec4(vP.x/uSize.x*2.-1.,1.-vP.y/uSize.y*2.,0.,1.);}`;

export const LOGO_FRAG = `${HEAD}
in vec2 vU; in vec2 vP;
uniform sampler2D uLogo,uNear; uniform vec2 uSize; uniform vec4 uInk,uBall; uniform float uFlare,uShell;
out vec4 outColor;
void main(){
  vec4 l=texture(uLogo,vU); float a=l.a; if(a<.004)discard;
  vec2 to=uBall.xy-vP; float far=length(to)/uBall.z; vec2 d=to/max(1.,length(to));
  // Its light comes from the ball: full on the letters near it, a bright edge towards it, a darker one away from it.
  vec2 px=d*1.7/uInk.zw;
  float edge=clamp(a-textureLod(uLogo,vU+px,0.).a,0.,1.),back=clamp(a-textureLod(uLogo,vU-px*1.2,0.).a,0.,1.);
  float fall=1./(1.+pow(max(0.,far-.7)*.55,2.));
  vec3 c=mix(vec3(.66,.8,.84),vec3(.93,.985,1.),fall);
  c+=vec3(.2,.6,.7)*edge*(.4+.5*uShell+uFlare)-vec3(.34,.24,.2)*back;
  c+=textureLod(uNear,vec2(vP.x/uSize.x,1.-vP.y/uSize.y),0.).rgb*.25;
  c=mix(c,vec3(.95,1.,1.),clamp(uFlare*.5,0.,1.));
  outColor=vec4(clamp(c,0.,1.)*a,a);
}`;
