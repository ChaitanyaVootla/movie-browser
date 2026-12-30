/** In front of the wall: the letters in the lamp's light, the cord, the enamel shade, the glass and the wire in it. */
const PLACE = `
uniform vec4 uView;
vec4 onPage(vec2 p,float d){return vec4((p.x-uView.x)/uView.z*2.-1.,1.-(p.y-uView.y)/uView.w*2.,d,1);}
`;

export const TITLE_VERT = `#version 300 es
precision highp float;
uniform vec4 uBox;${PLACE}
out vec2 vUv;
out vec2 vP;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);
  vUv=c;
  vP=uBox.xy+c*uBox.zw;
  gl_Position=onPage(vP,.9);
}`;
export const TITLE_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uLogo;
uniform vec4 uBox;
uniform vec4 uLamp;
uniform vec3 uTint;
uniform vec3 uAxis;
uniform float uStand;
uniform vec4 uHand;
in vec2 vUv;
in vec2 vP;
out vec4 o;
float a(vec2 uv,float l){return textureLod(uLogo,uv,l).a;}
void main(){
  vec4 c=texture(uLogo,vUv);
  if(c.a<.004)discard;
  float lod=log2(float(textureSize(uLogo,0).x)/uBox.z);
  vec2 e=vec2(1.1)/uBox.zw;
  float L=max(0.,lod+.5);
  vec2 g=vec2(a(vUv+vec2(e.x,0),L)-a(vUv-vec2(e.x,0),L),a(vUv+vec2(0,e.y),L)-a(vUv-vec2(0,e.y),L));
  vec3 n=normalize(vec3(-g*1.5,1.));
  vec3 to=uLamp.xyz-vec3(vP,uStand);
  float r2=dot(to,to);
  vec3 l=to/sqrt(r2);
  float fall=pow(uLamp.z*uLamp.z/r2,.62)*uLamp.w*smoothstep(-.3,.05,dot(-l,uAxis));
  vec3 base=pow(c.rgb/max(c.a,.01),vec3(2.2));
  float hit=max(dot(n,l),0.);
  vec3 half_=normalize(l+vec3(0,0,1));
  float shine=pow(max(dot(n,half_),0.),34.);
  // They are always lit enough to be read; the lamp does the rest.
  vec3 day=vec3(.62,.6,.62);
  vec3 col=base*(day+uTint*hit*fall*2.3)+uTint*shine*fall*.10+uTint*smoothstep(.25,.95,hit-.62*n.z*l.z)*length(g)*fall*.5;
  col=1.-exp(-col*1.25);
  o=vec4(pow(col,vec3(1./2.2))*c.a,c.a);
}`;

/** A turned body: rings round an axis that hangs from the end of the cord. */
export const LAMP_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aRing;
layout(location=1) in vec2 aSkin;${PLACE}
uniform vec4 uJoint;
uniform vec4 uTurn;
out vec3 vN;
out vec3 vQ;
out vec2 vS;
out float vMat;
void main(){
  float th=aSkin.x+uTurn.x;
  vec3 q=vec3(aRing.x*cos(th),aRing.y,aRing.x*sin(th));
  vec3 n=vec3(aRing.z*cos(th),aRing.w,aRing.z*sin(th));
  vQ=vec3(aRing.x*cos(aSkin.x),aRing.y,aRing.x*sin(aSkin.x));
  vS=vec2(aSkin.x,aRing.y);
  vMat=aSkin.y;
  float cp=cos(uTurn.y),sp=sin(uTurn.y),cr=cos(uTurn.z),sr=sin(uTurn.z);
  // y runs down here: tilting towards us brings the open side up.
  mat3 pitch=mat3(1,0,0, 0,cp,sp, 0,-sp,cp);
  mat3 roll=mat3(cr,sr,0, -sr,cr,0, 0,0,1);
  mat3 m=roll*pitch;
  q=m*q;
  vN=m*n;
  gl_Position=onPage(uJoint.xy+q.xy*uJoint.w,-.35-q.z*.2);
}`;
export const LAMP_FRAG = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vQ;
in vec2 vS;
in float vMat;
uniform vec3 uTint;
uniform float uPower;
uniform float uDayK;
out vec4 o;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 n=normalize(vN);
  float r=length(vQ.xz);
  vec3 c;
  // A cold day from the right and a little sky: enough to see what hangs there.
  vec3 key=normalize(vec3(.8,-.25,.55));
  float day=(max(dot(n,key),0.)*.8+.16)*uDayK;
  float sky=pow(max(dot(n,normalize(key+vec3(0,0,1))),0.),60.)*uDayK;
  vec2 s=vec2(vS.x*r*7.,vS.y*9.);
  float spot=vn(vS*vec2(5.1,8.)+3.)*.6+vn(s*1.9)*.4;
  if(vMat<.5){
    // Outside: black enamel, chipped to rust at the rim and where it was knocked.
    float chip=smoothstep(.70,.74,spot+.26*smoothstep(.93,1.01,r)+.12*smoothstep(.3,.18,r));
    vec3 coat=vec3(.012,.013,.015);
    vec3 rust=mix(vec3(.10,.045,.022),vec3(.03,.018,.012),vn(s*4.));
    c=mix(coat,rust,chip)*(day*2.2+.25);
    c+=vec3(.55,.62,.72)*sky*(1.-chip)*.45+vec3(.5,.58,.66)*pow(1.-abs(n.z),4.)*.03*uDayK;
    // Light from the wall below comes up over the rim.
    c+=uTint*uPower*(max(n.y,0.)*.02+smoothstep(.92,1.02,r)*.03)*mix(vec3(.4),vec3(.9,.5,.3),chip);
  }else if(vMat<1.5){
    // Inside: white enamel, full of the bulb.
    vec3 to=vec3(0,1.1,0)-vQ;
    float d2=dot(to,to);
    float chip=smoothstep(.76,.79,spot+.16*smoothstep(.9,1.,r));
    vec3 white=mix(vec3(.80,.76,.68),vec3(.12,.07,.04),chip);
    white*=mix(1.,.72,vn(vS*vec2(2.,14.)));
    c=white*(uTint*uPower*(.06+.27/(d2+.2))+day*.10);
  }else if(vMat<2.5){
    // The holder: old brass, dark in its turns.
    float ring=.6+.4*sin(vS.y*95.);
    c=vec3(.20,.125,.05)*(day*1.1+.06)*ring+vec3(1.,.78,.45)*sky*.35;
    c+=vec3(.3,.18,.08)*uTint*uPower*max(n.y,0.)*.4;
  }else{
    c=vec3(0);
  }
  c=1.-exp(-c*1.5);
  o=vec4(pow(c,vec3(1./2.2)),1.);
}`;

export const GLASS_FRAG = `#version 300 es
precision highp float;
in vec3 vN;
in vec3 vQ;
in vec2 vS;
in float vMat;
uniform vec3 uTint;
uniform float uPower;
uniform float uDayK;
out vec4 o;
void main(){
  vec3 n=normalize(vN);
  float edge=pow(1.-abs(n.z),2.2);
  // Old glass, smoked a little by its own wire.
  vec3 c=uTint*vec3(1.,.72,.42)*uPower*(.42+.30*edge+.22*smoothstep(.34,0.,abs(vQ.y-1.1)));
  float a=mix(.16,.82,uPower)+.18*edge;
  float pane=smoothstep(.93,.985,dot(n,normalize(vec3(.62,-.28,.73))));
  c+=vec3(.7,.8,.92)*pane*.5*uDayK+vec3(.35,.42,.5)*edge*.18*uDayK;
  c=1.-exp(-c*1.3);
  a=min(1.,a*.62+pane*.3);
  o=vec4(pow(c,vec3(1./2.2))*a,a);
}`;

/** The wire itself and the light in the air round it. */
export const WIRE_VERT = `#version 300 es
precision highp float;${PLACE}
uniform vec4 uJoint;
uniform vec4 uTurn;
uniform float uSpread;
out vec2 vP;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vP=c*uSpread;
  float cr=cos(uTurn.z),sr=sin(uTurn.z);
  vec2 q=vec2(vP.x,vP.y+1.1*cos(uTurn.y));
  q=vec2(cr*q.x-sr*q.y,sr*q.x+cr*q.y);
  gl_Position=onPage(uJoint.xy+q*uJoint.w,-.9);
}`;
export const WIRE_FRAG = `#version 300 es
precision highp float;
uniform vec4 uTurn;
uniform vec3 uTint;
uniform float uPower;
uniform float uSharp;
in vec2 vP;
out vec4 o;
float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.));}
void main(){
  vec2 p=vP;
  float r=length(p);
  float squash=mix(.35,1.,abs(cos(uTurn.x+.5)));
  vec2 a=vec2(-.13*squash,-.07);
  float d=9.;
  for(int i=1;i<=6;i++){
    vec2 b=vec2((-.13+.26*float(i)/6.)*squash,(i%2==1)?.075:-.07);
    d=min(d,seg(p,a,b));
    a=b;
  }
  float post=min(seg(p,vec2(-.13*squash,-.07),vec2(-.045,-.36)),seg(p,vec2(.13*squash,-.07),vec2(.045,-.36)));
  float wire=smoothstep(.016+uSharp,.016-uSharp*.3,d);
  float hot=exp(-d*30.)*.6+exp(-d*9.)*.10;
  float air=.10*exp(-r*2.1)+.045*exp(-r*.75);
  air*=smoothstep(4.2,1.2,r);
  // A dying wire is red and thin; its light does not reach the glass.
  vec3 white=mix(uTint,vec3(1.,.95,.84),smoothstep(.3,1.,uPower));
  float ember=smoothstep(.0,.03,uPower);
  vec3 c=white*wire*(ember*.85+uPower*2.)+uTint*(hot*(uPower+.10*ember)+air*uPower);
  c=1.-exp(-c*1.4);
  float dark=smoothstep(.014+uSharp,.006,post)*.55*step(r,.5)*(1.-min(1.,uPower*.7));
  o=vec4(pow(c,vec3(1./1.9)),dark);
}`;

/** The cord: cloth twisted round two wires. */
export const CORD_VERT = `#version 300 es
precision highp float;${PLACE}
uniform vec4 uFrom;
uniform vec4 uTo;
out vec2 vC;
void main(){
  float t=float(gl_VertexID>>1)/40.,side=float(gl_VertexID&1)*2.-1.;
  vec2 d=uTo.xy-uFrom.xy;
  float len=length(d);
  vec2 along=d/len,across=vec2(-along.y,along.x);
  // uFrom.z: how far its middle bows; uFrom.w: half its width.
  float bow=uFrom.z*4.*t*(1.-t);
  vec2 tan_=normalize(d+across*uFrom.z*4.*(1.-2.*t)*-1.);
  vec2 p=uFrom.xy+d*t-across*bow+vec2(-tan_.y,tan_.x)*side*(uFrom.w+.8);
  vC=vec2(side*(uFrom.w+.8),t*len);
  gl_Position=onPage(p,-.1);
}`;
export const CORD_FRAG = `#version 300 es
precision highp float;
uniform vec4 uFrom;
uniform float uDayK;
uniform vec3 uTint;
uniform float uPower;
uniform vec4 uTo;
in vec2 vC;
out vec4 o;
void main(){
  float w=uFrom.w,x=vC.x/w;
  float a=1.-smoothstep(w-.45,w+.45,abs(vC.x));
  float round_=sqrt(max(0.,1.-x*x));
  float ply=fract((vC.y+vC.x*1.25)/(w*2.6));
  float turn=smoothstep(0.,.32,ply)*smoothstep(1.,.68,ply);
  vec3 cloth=mix(vec3(.05,.042,.034),vec3(.20,.165,.125),turn)*(.35+.65*round_);
  float side=smoothstep(-.6,.9,x);
  vec3 c=cloth*(.35+1.1*side)*uDayK;
  c=pow(1.-exp(-c*1.6),vec3(1./2.2));
  o=vec4(c*a,a);
}`;
