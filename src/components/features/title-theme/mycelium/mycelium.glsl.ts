/** The wall, the title painted on it, and what grows over both. */
export const SCREEN = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uSize; uniform float uDot, uTime, uPhone, uK, uBloom; uniform vec4 uInk, uStillAt;
const vec3 SUN=vec3(.56,-.58,.59);
vec3 show(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
float hash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.5);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

/** A thread as a height: threads that touch grow together. */
export const THREAD_VERTEX = `${HEAD}
layout(location=0) in vec4 aLine; layout(location=1) in vec4 aIs;
out vec2 vP; flat out vec4 vLine; flat out vec4 vIs;
void main(){
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  float r=max(aIs.x,aIs.y)*1.25+1.5; vec2 d=aLine.zw-aLine.xy; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.);
  vec2 p=(aLine.xy+aLine.zw)*.5+d*c.x*(l*.5+r)+vec2(-d.y,d.x)*c.y*r;
  if(max(aIs.x,aIs.y)<.02)p=vec2(-99.);
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
  vP=p; vLine=aLine; vIs=aIs;
}`;
export const THREAD = `${HEAD}
in vec2 vP; flat in vec4 vLine; flat in vec4 vIs; out vec4 o;
void main(){
  vec2 b=vLine.zw-vLine.xy,a=vP-vLine.xy; float t=clamp(dot(a,b)/max(1e-4,dot(b,b)),0.,1.);
  // Knots and swellings.
  float r=mix(vIs.x,vIs.y,t)*(.80+.42*noise(vP/(5.5*uK)));
  float d=length(a-b*t);
  o=vec4(sqrt(max(0.,r*r-d*d)),clamp((r-d)/uDot+.5,0.,1.)*vec3(1.,vIs.z,vIs.w));
}`;

export const WALL = `${HEAD}
uniform sampler2D uStill, uLogo, uGrown; out vec4 o;
float high(vec2 p){return texture(uGrown,vec2(p.x,uSize.y-p.y)/uSize).r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,-gl_FragCoord.y)*uDot+vec2(0.,uSize.y);
  // The still's own wall goes on: its tone from the picture, its grain made here.
  vec2 m=(p-uStillAt.xy)/uStillAt.zw;
  if(m.x<0.)m.x=.02+.2*(1.-exp(m.x*3.));
  vec3 far=textureLod(uStill,vec2(m.x,mix(m.y,.2,uPhone)),5.+3.*uPhone).rgb;
  vec2 q=p/uK;
  float run=noise(vec2(q.x/9.,q.y/150.))*.6+noise(vec2(q.x/3.2,q.y/90.+4.))*.4;
  float blot=noise(q/70.)*.55+noise(q/31.+5.)*.3+noise(q/12.+9.)*.15;
  float grain=noise(q/1.7)*.6+hash(floor(q*1.4))*.4;
  vec2 l=(p-uInk.xy)/uInk.zw;
  vec2 c=(p-vec2(uInk.x+uInk.z*.62,uInk.y+uInk.w*.2))/(vec2(430.,230.)*uK);
  float pool=exp(-dot(c,c));
  vec3 wall=mix(vec3(.024,.032,.027),far*1.3,.35)*(.16+1.25*pool)*(.55+.9*blot)*(.72+.56*run)*(.86+.28*grain);
  // Seams between the slabs, as in the still.
  float seam=abs(q.y-uInk.y/uK+64.),post=abs(q.x-(uInk.x+uInk.z)/uK-46.);
  wall*=1.-.6*smoothstep(1.7,.4,seam)-.55*smoothstep(1.7,.4,post);
  wall*=1.+.28*(smoothstep(3.4,1.8,abs(seam-2.2)))*step(q.y,uInk.y/uK-60.);
  float a=mix(smoothstep(uStillAt.x+.25*uStillAt.z,uStillAt.x+.03*uStillAt.z,p.x),smoothstep(uInk.y-110.*uK,uInk.y-20.*uK,p.y),uPhone);
  a*=mix(1.,smoothstep(uSize.y,uSize.y-60.*uK,p.y),.6);
  vec3 col=wall;
  // The title: old white paint.
  float paint=0.;
  if(all(greaterThan(l,vec2(0.)))&&all(lessThan(l,vec2(1.)))){
    vec4 t=texture(uLogo,l); paint=t.a;
    vec3 white=vec3(.92,.91,.86)*(.56+.42*pool)*(.84+.2*blot+.1*(run-.5))*(.93+.1*grain);
    col=mix(col,white,paint); a=max(a,paint);
  }
  vec4 g=texture(uGrown,vec2(p.x,uSize.y-p.y)/uSize);
  // Shade of the threads on what lies under them.
  float shade=0.,near=0.;
  for(int i=1;i<=6;i++){
    float t=float(i)*1.9*uK;
    shade=max(shade,smoothstep(0.,2.2*uK,high(p+SUN.xy*t)-g.r-t*.55));
    float an=float(i)*1.05+hash(gl_FragCoord.xy)*1.;
    near+=smoothstep(0.,4.*uK,high(p+vec2(cos(an),sin(an))*(3.+float(i)*1.3)*uK));
  }
  near/=6.;
  // Damp and rust creep out from them.
  col*=mix(vec3(1.),vec3(.60,.43,.28),near*.75);
  col*=1.-.72*shade;
  float dark=max(shade*.7,near*.45)*(1.-a);
  float cover=g.g;
  if(cover>.003){
    vec2 e=vec2(uDot,0.);
    vec3 n=normalize(vec3(high(p-e.xy)-high(p+e.xy),high(p-e.yx)-high(p+e.yx),2.6*uDot));
    n=normalize(n+vec3(noise(q/1.5)-.5,noise(q/1.5+40.)-.5,0.)*.55);
    float young=g.b/max(g.g,.05),dry=g.a/max(g.g,.05),thick=clamp(g.r/(6.*uK),0.,1.);
    float t=noise(q/7.);
    vec3 rust=mix(vec3(.155,.050,.018),vec3(.46,.205,.062),clamp(.25+.75*t*thick+.35*thick,0.,1.));
    rust=mix(rust,vec3(.60,.40,.19),smoothstep(.55,.9,noise(q/3.1+8.))*.5);
    // A new thread is pale, on the white letters it still shows.
    rust=mix(rust,mix(vec3(.72,.66,.52),vec3(.36,.24,.13),paint),young*.9);
    rust=mix(rust,vec3(.13,.125,.115)*(.7+.6*t),dry);
    float sun=max(0.,dot(n,SUN));
    vec3 lit=rust*(vec3(.13,.16,.15)+vec3(1.25,1.12,.92)*sun*(1.-.6*shade)*(.34+.8*max(pool,.45*uPhone)+uBloom*.5));
    lit*=mix(.42,1.,max(uPhone,smoothstep(uStillAt.x+.30*uStillAt.z,uStillAt.x+.06*uStillAt.z,p.x)));
    lit+=vec3(.9,.82,.66)*pow(max(0.,dot(n,normalize(SUN+vec3(0.,0.,1.)))),26.)*.10*(1.-dry)*(1.-shade);
    col=mix(col,lit,cover); a=max(a,cover);
  }
  col=show(col)+(hash(gl_FragCoord.xy)-.5)/255.;
  o=vec4(col*a,a+dark);
}`;

export const SPRITE_VERTEX = `${HEAD}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aIs;
uniform float uShade;
out vec2 vAt; flat out vec4 vIs; flat out vec2 vTurn; flat out float vPx;
void main(){
  vPx=aAt.x;
  vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
  vec2 t=vec2(cos(aAt.z),sin(aAt.z));
  vec2 p=aAt.xy+mat2(t,vec2(-t.y,t.x))*c*aAt.w+uShade*vec2(-.24,.27)*aAt.w;
  if(uShade>.5&&aIs.x>6.5)p=vec2(-99.);
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0.,1.);
  vAt=c*.5+.5; vIs=aIs; vTurn=t;
}`;
/** aIs: kind, seed, strength, how dry. */
export const SPRITE = `${HEAD}
uniform sampler2D uSprites; uniform float uShade;
in vec2 vAt; flat in vec4 vIs; flat in vec2 vTurn; flat in float vPx; out vec4 o;
void main(){
  vec2 uv=vec2((vIs.x+clamp(vAt.x,.01,.99))/8.,vAt.y);
  if(uShade>.5){float s=textureLod(uSprites,uv,3.2).a;o=vec4(0.,0.,0.,s*.62*min(1.,vIs.z));return;}
  vec4 f=texture(uSprites,uv);
  if(vIs.x>6.5){
    // Spores in the light.
    vec3 c=mix(vec3(.62,.40,.16),vec3(.86,.70,.42),vIs.y);
    float a=f.a*vIs.z; o=vec4(show(c)*a,a*.72); return;
  }
  vec2 n=f.xy*2.-1.; n=mat2(vTurn,vec2(-vTurn.y,vTurn.x))*n;
  vec2 g=vAt*TILES_; float ring=f.z,s=vIs.y;
  vec3 N=normalize(vec3(n,sqrt(max(.02,1.-dot(n,n))))+vec3(noise(g/2.3+s*90.)-.5,noise(g/2.3+s*50.)-.5,0.)*.35);
  // Rings: rust, umber, ochre, and a pale rim that still grows.
  float w=ring+.035*(noise(g/9.+s*30.)-.5);
  float band=.5+.5*sin(w*(21.+7.*s)+s*20.);
  float grey=fract(s*13.7),dark=fract(s*41.3);
  vec3 c=mix(vec3(.10,.030,.012),mix(vec3(.36,.125,.034),vec3(.26,.150,.075),grey),smoothstep(.12,.75,w));
  c=mix(c,mix(vec3(.050,.020,.012),mix(vec3(.47,.225,.075),vec3(.42,.33,.22),grey),band),.6*smoothstep(.1,.3,w));
  c=mix(c,vec3(.70,.60,.42),smoothstep(.86,.97,w)*(.45+.55*dark))*mix(.5,1.05,dark);
  if(vIs.x>4.5)c=vec3(.33,.135,.045);
  c*=.75+.5*noise(g/4.+s*70.);
  c=mix(c,vec3(.13,.125,.115),vIs.w);
  float sun=max(0.,dot(N,SUN));
  vec3 lit=c*(vec3(.13,.16,.15)+vec3(1.4,1.25,1.02)*sun*(1.+.4*uBloom));
  // Near the stem it lies in its own shade.
  lit*=mix(.45,1.,smoothstep(.0,.45,ring+step(4.5,vIs.x)));
  lit*=mix(.42,1.,max(uPhone,smoothstep(uStillAt.x+.30*uStillAt.z,uStillAt.x+.06*uStillAt.z,vPx)));
  float a=f.a*min(1.,vIs.z);
  o=vec4(show(lit)*a,a);
}`.replace("TILES_", "vec2(128.)");
