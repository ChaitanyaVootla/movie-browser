/** Bubbles in the water and drops in the air: written down once when they are born, moved and bent by the graphics card alone. */
import { SHAPE_GLSL } from "./shape";

/** Floats per bead: born at x, y, z, when; size, speed or sideways, up, towards, kind, seed. */
export const BEAD = 10;
export const KIND = { bubble: 0, drop: 1, clinging: 2 } as const;
export const GRAVITY = 17;

export const BEADS_VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec4 aBorn;layout(location=1) in vec4 aGo;layout(location=2) in vec2 aKind;
uniform vec2 uView;uniform vec4 uGlass;uniform vec4 uPose;uniform vec4 uWater;uniform vec4 uStir;uniform float uHome;uniform float uFull;uniform int uDrops;
out vec2 vP;out float vPx;out float vKind;out float vSee;out float vSeed;out vec2 vLong;
${SHAPE_GLSL}
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float age=uStir.w-aBorn.w,size=aGo.x,see=1.;
  vP=q;vKind=aKind.x;vSeed=aKind.y;vLong=vec2(1.,0.);vec2 s;float k;
  if(aKind.x<.5||aKind.x>1.5){
    vec3 p=aBorn.xyz;
    if(aKind.x<.5){
      if(age<0.)see=0.;
      p.y+=aGo.y*age*(1.-.35*exp(-age*3.));
      float wide=1.+.55*min(age,2.5);
      p.xz=aBorn.xz+aGo.zw*(wide-1.)*1.2+.030*vec2(sin(age*9.+aKind.y*40.),cos(age*8.+aKind.y*70.))*smoothstep(.012,.04,size);
      size*=1.+.16*max(0.,p.y-aBorn.y);
    }
    float top=uWater.x+dot(uWater.yz,p.xz)+uWater.w*(p.x*p.x-p.z*p.z);
    if(aKind.x<.5&&p.y>top-size*.4){
      /* On top it drifts outwards, waits a moment and is gone. */
      float over=(p.y-top)/max(aGo.y,.1);p.y=top+size*.12;p.xz*=1.+over*.5;
      see*=1.-smoothstep(.05+aKind.y*uFull,.10+aKind.y*uFull,over);
    }
    float wall=ri(p.y)-size,r=length(p.xz);if(r>wall)p.xz*=wall/r;
    if(p.y<BED+size)p.y=BED+size;
    /* Round water magnifies: find the ray that ends here. */
    float R=ri(p.y),O=ro(p.y),x=p.x*1.25;
    for(int i=0;i<6;i++){x=clamp(x,-.985*O,.985*O);float b=clamp(x/1.5/R,-1.,1.),t=(asin(x/O)-asin(x/O/1.5))+(asin(b)-asin(clamp(x/1.333/R,-1.,1.)));x=1.333*(p.x*cos(t)-p.z*sin(t));}
    float front=sqrt(max(0.,R*R-min(R*R,x*x)));
    float y=p.y+(front-p.z)*(YC-p.y)/DC/1.333;
    k=DC/(DC-front);s=vec2(x*k,YC+(y-YC)*k);
    see*=smoothstep(.93,.86,abs(x)/O);
    size*=mix(1.,1.18,smoothstep(.6,-.6,p.z));
    s.y+=uPose.z*k;
    vec2 g=s-vec2(0.,uPose.z);s=vec2(uPose.x*g.x-uPose.y*g.y,uPose.y*g.x+uPose.x*g.y)+vec2(0.,uPose.z);
    s=s*uGlass.z+vec2(uGlass.x,-uGlass.y);
  }else{
    vec3 v=aGo.yzw;v.y-=0.;float g=${GRAVITY.toFixed(1)};
    float land=(v.y+sqrt(max(0.,v.y*v.y+2.*g*aBorn.y)))/g,t=min(age,land);
    vec3 p=aBorn.xyz+v*t;p.y-=.5*g*t*t;
    see=age<0.?0.:1.;
    vec2 a=seen(p),b=seen(p+vec3(v.x,v.y-g*t,v.z)*.012);vec2 m=b-a;float l=length(m);
    if(age>land){float flat_=1.-smoothstep(.25,1.5,age-land);see*=flat_;vLong=vec2(1.,0.);q*=vec2(1.7,.55);if(p.z<-BACK||p.z>min(2.6,uGlass.w)||abs(p.x)>5.)see=0.;}
    else{vLong=l>1e-4?m/l:vec2(1.,0.);q.x*=1.+min(3.2,l*.5/size);}
    s=a*uGlass.z+vec2(uHome,-uGlass.y);
  }
  float px=max(size*uGlass.z,.0);vPx=px;vSee=see;
  float grow=max(px,.55)+.75;
  vec2 o=vec2(vLong.x*q.x-vLong.y*q.y,vLong.y*q.x+vLong.x*q.y)*grow;vP*=grow/max(px,.55);
  if((uDrops==1)!=(aKind.x>.5&&aKind.x<1.5))see=0.;
  vec2 at=vec2(s.x,-s.y)+vec2(o.x,-o.y);
  if(see<=0.||px<=0.)at=vec2(-99.);
  gl_Position=vec4(at.x/uView.x*2.-1.,1.-at.y/uView.y*2.,0.,1.);
}`;

export const BEADS_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vP;in float vPx;in float vKind;in float vSee;in float vSeed;in vec2 vLong;out vec4 oColor;
void main(){
  float r=length(vP),aa=1.1/max(vPx,.55),on=1.-smoothstep(1.-aa*.5,1.+aa*.5,r);
  if(on<=0.)discard;
  float big=smoothstep(1.6,3.6,vPx);
  /* A bubble in front of light: clear in the middle, a dark skin, a spot above and a glow below. */
  /* The skin is never even: dark above, where it shows the counter upside down, thin and bright below. */
  vec2 way=vP/max(r,1e-3);float turn=dot(way,normalize(vec2(-.35,.94)));
  float skin=smoothstep(.50,.92,r)*(.30+.70*smoothstep(-.75,.95,turn+(vSeed-.5)*.5));
  float spot=smoothstep(.30,.10,length(vP-vec2(-.34,.40))),glow=smoothstep(.95,.70,r)*smoothstep(.45,.80,r)*smoothstep(-.1,.8,dot(normalize(vP+1e-4),vec2(.45,-.89)));
  vec3 lit=vec3(1.,.93,.80);
  float bright=clamp(spot+glow*.85+.10,0.,1.);
  vec4 one=vec4(lit*bright,clamp(bright+skin*.42,0.,1.));
  vec4 small=vec4(lit*(.62+.30*vSeed),.70);
  if(vKind>.5&&vKind<1.5){float fall=smoothstep(.5,-.9,vP.y);one=vec4(lit*clamp(.10+spot+glow+.34*fall,0.,1.),clamp(.14+spot+glow*.9+.36*fall+skin*.34,0.,1.));}
  oColor=mix(small,one,big)*on*vSee;
}`;
