/** Leaf spiral: drawn leaves with volume, the light in the ball and the lines of the wind. Colours are premultiplied. */
const FRAME = `#version 300 es
precision highp float;
uniform vec2 uSize;
vec4 place(vec3 p,vec2 c){vec2 q=c+(p.xy-c)*(1.+p.z/1100.);return vec4(q/uSize*vec2(2,-2)+vec2(-1,1),-p.z/2500.,1);}
`;
/** Calm: the first box is the title, whose letters have their own dark edge; the others are lines of text. */
/** The runner stays in front, and behind words the wind is calm. */
const VEIL = `
uniform sampler2D uRunner;
uniform vec4 uCalm[8];
uniform vec2 uSize;
uniform float uPx;
float runner(vec2 p){return texture(uRunner,p/uSize).r;}
float calm(vec2 p){float c=0.;for(int i=0;i<8;i++){vec2 d=abs(p-uCalm[i].xy)-uCalm[i].zw;c=max(c,(i==0?.36:1.)*(1.-smoothstep(0.,30.,length(max(d,0.)))));}return c;}
vec2 here(){return vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;}
`;

export const LEAF_VERT = `${FRAME}
uniform vec2 uC;
layout(location=0) in vec2 aAt;
layout(location=1) in vec4 aPos;
layout(location=2) in vec4 aDir;
layout(location=3) in vec4 aLook;
out vec2 vAt;out vec3 vN;out vec3 vP;out vec4 vLook;out float vSize;
void main(){
  float u=aAt.x,v=aAt.y,o=max(u,0.);
  float w=max(.012,.86*pow(o,.6)*pow(max(1.-u,0.),.92)*(1.+.06*sin(u*21.)*step(.02,u)));
  float b=aLook.y,m=u-.42;
  vec3 l=vec3(m,v*w,.95*b*m*m+.42*abs(v)*w+.1*sin(u*5.+aLook.z*9.)*v);
  vec3 n=normalize(vec3(-1.9*b*m,-.42*clamp(v*5.,-1.,1.)-.1*sin(u*5.+aLook.z*9.)/max(w,.12),1.));
  vec3 d=normalize(aDir.xyz+vec3(1e-4,0,0));
  vec3 s=normalize(cross(vec3(.12,.2,1.),d)),t=cross(d,s);
  float c=cos(aDir.w),q=sin(aDir.w);
  vec3 S=s*c+t*q,T=t*c-s*q;
  vP=aPos.xyz+(d*l.x+S*l.y+T*l.z)*aPos.w;
  vN=d*n.x+S*n.y+T*n.z;
  vAt=aAt;vLook=aLook;vSize=aPos.w*w;
  gl_Position=place(vP,uC);
}`;

export const LEAF_FRAG = `#version 300 es
precision highp float;
${VEIL}
uniform vec2 uC;
uniform float uLight,uR;
in vec2 vAt;in vec3 vN;in vec3 vP;in vec4 vLook;in float vSize;
out vec4 o;
void main(){
  float u=vAt.x,v=vAt.y;
  vec3 n=normalize(vN);
  float back=step(n.z,0.);
  n=back>.5?-n:n;
  vec3 deep=mix(vec3(.02,.17,.1),vec3(.05,.27,.09),vLook.x*2.),mid=mix(vec3(.08,.46,.15),vec3(.33,.68,.12),vLook.x*2.),high=mix(vec3(.5,.86,.28),vec3(.83,.95,.36),vLook.x*2.);
  if(vLook.x>.6){deep=vec3(.42,.27,.02);mid=vec3(.9,.66,.06);high=vec3(1.,.92,.42);}
  if(vLook.x>.9){deep=vec3(.45,.1,.03);mid=vec3(.93,.36,.06);high=vec3(1.,.72,.26);}
  // The sun of the picture from the upper right, and the light in the ball.
  vec3 to=vec3(uC,10.)-vP;
  float far=length(to),core=uLight*exp(-far/(uR*1.25));
  float sun=dot(n,normalize(vec3(.45,-.6,.62))),glow=dot(n,to/far);
  float e=.05+fwidth(sun);
  vec3 c=mix(deep,mid,smoothstep(.12-e,.12+e,sun+.07*v));
  c=mix(c,high,smoothstep(.72-e,.72+e,sun+.1*v)*(1.-.6*back));
  c=mix(c,mid*.8+vec3(.05,.08,.03),back*.45);
  // Lit from inside the ball: bright on this side, shining through on the other.
  c+=core*(max(glow,0.)*vec3(.5,.75,.72)+max(-glow,0.)*high*.55);
  // Veins: a light rib, thin dark ones to both sides.
  float px=1./max(fwidth(v),1e-4),rib=1.-smoothstep(.5,1.5,abs(v)*px/1.1);
  float side=abs(fract(u*6.5-abs(v)*1.25)-.5),thin=fwidth(u*6.5-abs(v)*1.25);
  float vein=(1.-smoothstep(thin*.4,thin*1.4,abs(side-.02)))*smoothstep(7.,15.,vSize)*step(.05,u);
  c=mix(c,deep,vein*.5);
  c=mix(c,high,rib*.75*step(0.,u));
  float ink=1.-smoothstep(.6,1.6,(1.-abs(v))*px);
  c=mix(c,vec3(.015,.05,.035),ink*.92*smoothstep(.02,.16,u)*smoothstep(1.02,.93,u));
  c=mix(c,deep*.75,1.-step(.0,u));
  vec2 p=here();
  c*=1.-.7*calm(p);
  float a=1.-runner(p);
  o=vec4(c*a,a);
}`;

export const CORE_VERT = `${FRAME}
uniform vec3 uBall;
out vec2 vQ;
void main(){vQ=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;gl_Position=place(vec3(uBall.xy+vQ*uBall.z*2.4,0),uBall.xy);vQ*=2.4;}`;

export const CORE_FRAG = `#version 300 es
precision highp float;
${VEIL}
uniform vec3 uBall;
uniform float uLight,uPhase,uTight;
in vec2 vQ;
out vec4 o;
void main(){
  float r=length(vQ),a=atan(vQ.y,vQ.x);
  // A ball of drawn light: rings of brush lines that wind into its middle.
  float k=log(r+.05),w=a*3.+6.5*k-uPhase*2.6,m=a*2.+4.*k-uPhase*1.7+1.9;
  float wide=.5+.5*smoothstep(0.,.5,r);
  float l=smoothstep(.62-.1*wide,.86,sin(w+.35*sin(m)))*smoothstep(.1,.24,r),thin=smoothstep(.9,.985,sin(m*2.+.8*sin(w*.5)))*smoothstep(.16,.3,r);
  float edge=.66+.03*sin(a*5.+uPhase*4.)+.02*sin(a*9.-uPhase*3.);
  float ball=1.-smoothstep(edge-.02,edge+.02,r);
  vec3 c=mix(vec3(1.),vec3(.6,.92,1.),smoothstep(.12,.62,r));
  c=mix(c,vec3(.12,.56,.93),l*(.45+.5*smoothstep(.15,.6,r)));
  c=mix(c,vec3(.05,.36,.78),thin*.8);
  c=mix(c,vec3(1.),1.-smoothstep(.06+.1*uLight,.2+.2*uLight,r));
  c=mix(c,vec3(1.),smoothstep(edge-.055,edge-.035,r));
  float body=ball*clamp(.45+uLight*.8,0.,1.);
  float halo=min(uLight,1.6)*(.85*exp(-r*r*1.25)+.16*exp(-r*1.4))*smoothstep(2.4,1.5,r);
  vec2 p=here();
  float a1=(1.-runner(p))*(1.-.6*calm(p));
  // The halo adds light, the ball covers.
  o=vec4((c*body+vec3(.62,.9,1.)*halo*(1.-body))*a1,(body+halo*.35*(1.-body))*a1);
}`;

export const LINE_VERT = `${FRAME}
uniform vec2 uC;
layout(location=0) in vec4 aP;
layout(location=1) in float aA;
out float vA,vV;
void main(){vA=aA;vV=aP.w;gl_Position=place(aP.xyz,uC);}`;

export const LINE_FRAG = `#version 300 es
precision highp float;
${VEIL}
in float vA,vV;
out vec4 o;
void main(){vec2 p=here();float a=vA*(1.-runner(p))*(1.-.75*calm(p));o=vec4(mix(vec3(.66,.9,1.),vec3(1.),1.-abs(vV))*a,a);}`;
