/** Sea tail: the water that the fluke throws up, its drops, and the letters it wets. */
import { FRAG, VERT } from "../ring-mail/gl";
import { SEA } from "./water.glsl";

/** A wall of water that rises in a ring, thins out, tears and falls. uCrown: where on the water, age, size. */
export const CROWN_VERT = `${VERT}
layout(location=0) in vec2 aAt;
uniform vec4 uCrown; uniform float uSeed;
out vec3 vN,vAt; out vec2 vQ; out float vThin;
float h1(float x){return fract(sin(x*127.1+uSeed*31.7)*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
vec3 at(vec2 q){
  float a=q.x*6.2831853,t=uCrown.z,z=uCrown.w;
  // Round the ring the noise has to close.
  float m=abs(q.x*2.-1.);float jag=n1(m*9.)*.5+n1(m*27.+9.)*.3+n1(m*71.+3.)*.2;
  float v=3.15*(.82+1.05*jag*jag);float tall=max(0.,v*t-3.3*t*t)*z*.62;
  float wide=z*(.24+.62*(1.-exp(-t*2.3)));
  float u=q.y;
  float out_=wide*(1.+.36*u*u+.10*sin(a*7.+uSeed)*u)+z*.10*(jag-.5)*u;
  return vec3(cos(a)*out_,u*tall,sin(a)*out_);
}
void main(){vec2 q=aAt;vec3 p=at(q),u=at(q+vec2(.004,0.))-p,v=at(q+vec2(0.,.02))-p;
  vN=normalize(cross(v+vec3(0.,1e-3,0.),u+vec3(1e-4)));vQ=q;vAt=p;vThin=uCrown.z;
  gl_Position=screen(vec3(uCrown.x+p.x,uCrown.y-p.y+p.z*.24,p.z),1./420.);}`;

export const CROWN_FRAG = `${FRAG}${SEA}
uniform vec4 uCrown; uniform float uSeed;
in vec3 vN,vAt; in vec2 vQ; in float vThin;
void main(){
  vec3 n=normalize(vN);if(n.z<0.)n=-n;
  float t=vThin,u=vQ.y,m=abs(vQ.x*2.-1.);
  // On the sheet itself, px: water that flies pulls into strings.
  vec2 g=vec2(m*uCrown.w*1.9+uSeed*40.,vAt.y*.8-t*46.);g+=vec2(noise(g/21.)-.5,noise(g/17.+7.)-.5)*15.;
  float big=noise(g/vec2(24.,44.)),mid=noise(g/vec2(8.,17.)+5.),fine=noise(g/vec2(3.4,6.)+9.),dust=noise(g/vec2(1.5,1.9)+2.);
  float tall=big*1.7+mid*.85+fine*.30;
  vec2 dh=vec2(dFdx(tall),dFdy(tall))*uPxl*7.;
  n=normalize(vec3(n.xy+vec2(-dh.x,-dh.y),max(n.z,.25)));
  // It tears from the top down.
  float hold=big*.52+mid*.36+fine*.16+(1.-u)*.52-u*u*.28-t*.36;
  float al=smoothstep(.36,.47,hold),lip=smoothstep(.36,.43,hold)*smoothstep(.60,.45,hold);
  vec2 p=here();
  vec3 back=textureLod(uSky,clamp((p+n.xy*vec2(84.,58.))/uSize,0.,1.),1.2).rgb;
  float f=.04+.96*pow(1.-clamp(n.z,0.,1.),2.6);
  vec3 gold=vec3(1.,.66,.28);
  // Behind it burn the ships: where it bends it is full of their light, elsewhere clear.
  vec3 c=back*vec3(.80,.92,.86)+gold*f*(.10+.85*smoothstep(-.2,.8,n.x*.8+n.y*.25));
  float s1=pow(max(dot(n,normalize(vec3(.35,.42,.84))),0.),60.),s2=pow(max(dot(n,normalize(vec3(-.55,.25,.80))),0.),90.);
  c+=vec3(1.,.86,.62)*(s1*1.5+s2*.7);
  float froth=smoothstep(.52,.80,fine*.42+dust*.46+lip*.18+(1.-u)*.17+(big-.5)*.30);
  c=mix(c,vec3(1.,.82,.56)*(.30+.85*mid*mid+.45*smoothstep(-.2,.7,n.y*.7+n.x*.5)),froth*.9);
  al*=clamp(.30+f*.75+froth*.80+lip*.40+s1,0.,.97)*smoothstep(0.,.08,u)*smoothstep(1.35,.6,t)*mix(.35,1.,smoothstep(0.,80.,roomAt(p).x));
  if(al<.01)discard;
  outColor=show(c,al);
}`;

/** aAt: place and speed; aLook: half width, how much, how white. */
export const DROP_VERT = `${VERT}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook;
out vec2 vQ; flat out vec4 vLook; flat out float vLong;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float v=length(aAt.zw);vec2 d=v>1.?aAt.zw/v:vec2(0.,1.);float w=aLook.x+.4,l=w+min(v*.005,w*2.);
  vQ=q*vec2(1.,l/w);vLong=l/w;vLook=aLook;
  gl_Position=screen(vec3(aAt.xy+vec2(-d.y,d.x)*q.x*w+d*q.y*l,0.),0.);}`;
export const DROP_FRAG = `${FRAG}${SEA}
in vec2 vQ; flat in vec4 vLook; flat in float vLong;
void main(){
  vec2 q=vQ;float e=max(0.,abs(q.y)-(vLong-1.));float r=length(vec2(q.x,e));
  float soft=vLook.w;float al=mix(smoothstep(1.,.70,r),exp(-r*r*3.2)*smoothstep(1.,.6,r),soft);
  vec2 p=here();
  vec3 back=textureLod(uSky,clamp((p-vec2(q.x,q.y)*26.)/uSize,0.,1.),2.).rgb;
  // A drop is a small lens: the light stands in it upside down, one side bright, the other dark.
  float lens=smoothstep(-.35,1.,q.x*.75+.1),mid=1.-smoothstep(.0,.75,r);
  vec3 c=back*.55*mid+vec3(1.,.74,.40)*(.06+1.15*lens*lens);
  c+=vec3(1.,.9,.7)*smoothstep(.45,.0,length(vec2(q.x-.25,e+.15)))*.55;al*=mix(1.,.62,mid*(1.-soft));
  c=mix(c,vec3(.60,.45,.24),soft);
  al*=mix(.42,1.,smoothstep(0.,70.,roomAt(p).x));
  outColor=show(c*vLook.z,al*vLook.y);
}`;

export const TITLE_VERT = `${VERT}
out vec2 vP;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vP=mix(uInk.xy-44.,uInk.xy+uInk.zw+44.,q);gl_Position=screen(vec3(vP,0.),0.);}`;
/** The letters: white, a little gold from the fires; wet after a splash, the drops run down them. uWet: how much, since when, from which side. */
export const TITLE_FRAG = `${FRAG}
in vec2 vP; uniform vec4 uWet;
/** Drops in columns: slope (xy) and how much water stands there. */
vec3 run(vec2 p,float w,float seed,float t){
  float cx=p.x/w,i=floor(cx),h=hash(vec2(i,seed)),h2=hash(vec2(i,seed+3.));
  float late=h*1.1,speed=(26.+70.*h2),y=uInk.y-14.+(t-late)*speed*(.72+.28*sin((t-late)*3.+h*6.))+h2*uInk.w*.75;
  float sway=(noise(vec2(p.y*.06,i+seed))-.5)*.5;
  vec2 d=vec2((fract(cx)-.5-sway*.7)*w,p.y-y);float r=w*(.16+.14*h);
  float on=step(0.,t-late)*step(.38,hash(vec2(i,seed+9.)));
  float bead=smoothstep(r,r*.55,length(d*vec2(1.,d.y<0.?.62:1.)));
  float tail=smoothstep(r*.55,0.,abs(d.x))*step(d.y,0.)*smoothstep(-uInk.w*.9,0.,d.y)*.55;
  float m=max(bead,tail)*on;return vec3(d/r*m,m);}
void main(){
  vec2 p=vP;float t=uWet.y;
  vec3 d=(run(p,19.,uWet.z+1.,t)+run(p,31.,uWet.z+5.,t*.85)+run(p,11.,uWet.z+8.,t*.7)*.8)*uWet.x;
  float m=clamp(d.z,0.,1.);
  vec4 l=logoAt(p);vec4 bent=logoAt(p-d.xy*2.2*step(.01,m));
  float a=mix(l.a,max(l.a,bent.a*.6),m);
  float down=(p.y-uInk.y)/uInk.w;
  vec3 c=mix(vec3(1.,.985,.95),vec3(.98,.86,.62),smoothstep(.25,1.1,down)*.75);
  float grain=relief(p,130.).x;c*=.94+.06*grain;
  c*=mix(1.,.60+.38*clamp(.5-d.y*.5-d.x*.35,0.,1.),m);
  c+=vec3(1.,.9,.7)*smoothstep(.45,.9,m)*pow(clamp(1.-length(d.xy+vec2(.35,.4)),0.,1.),2.)*.9;
  // A soft dark behind them, one for all.
  float away=max(0.,inkAt(p)),halo=exp(-away*away*.0035)*.40*smoothstep(43.,20.,away);
  float drop=m*(1.-l.a)*.30*step(uInk.y+uInk.w*.2,p.y)*smoothstep(12.,2.,away);
  vec4 o=show(c,a*step(.004,a));
  outColor=o+vec4(vec3(.5,.36,.18)*drop,drop)*(1.-o.a);
  outColor+=vec4(0.,0.,0.,halo)*(1.-outColor.a);
}`;
