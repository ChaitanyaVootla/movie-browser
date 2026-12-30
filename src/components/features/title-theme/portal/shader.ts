/**
 * The portal, drawn like the show: flat greens in a slow spiral, a slimy lip with one
 * hard shadow and a gloss line, and an ink outline of one width whatever the shape does.
 * One flat distance per pixel, nothing marched.
 */
export const DRIPS = 5;
/** Width / height of the open portal. */
export const ASPECT = 0.84;
export const PORTAL_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uCentre, uScale, uWob, uLean;
uniform vec3 uBulge;
uniform float uPx, uInk, uT, uSpin, uSplat, uGape, uGlow;
uniform vec3 uDrip[${DRIPS}];
out vec4 outColor;
const vec3 INK=vec3(.018,.10,.05), DEEP=vec3(.05,.42,.10), MID=vec3(.13,.62,.11), MAIN=vec3(.34,.86,.13), LIGHT=vec3(.66,.98,.24), PALE=vec3(.95,1.,.70);
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float lumps(vec2 q){
  float a=atan(q.y,q.x);
  float b=1.+.034*sin(3.*a+uT*.5)+.03*sin(5.*a-uT*.62+1.)+.017*sin(9.*a+uT*.8+2.);
  vec2 n=q/max(length(q),1e-4);
  b+=uBulge.z*exp(-(1.-dot(n,uBulge.xy))*5.5);
  b+=uWob.x*cos(2.*a)+uWob.y*cos(3.*a+.6);
  float s1=.5+.5*sin(7.*a+1.3), s2=.5+.5*sin(12.*a+.4);
  return b+uSplat*(.5*s1*s1*s1*s1+.26*s2*s2*s2-.12);
}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float step2(float edge,float v,float w){return smoothstep(edge-w,edge+w,v);}
// x: the ring alone, y: with what hangs off it. Negative inside.
vec2 shape(vec2 p){
  vec2 q=p/(vec2(${ASPECT.toFixed(2)},1.)*uScale);
  float body=(length(q)-lumps(q))*min(uScale.x,uScale.y), all=body;
  for(int i=0;i<${DRIPS};i++){
    vec3 d=uDrip[i];
    if(d.y<.01) continue;
    // A thread of slime from the lip, thin in its middle, a bead at its end.
    float top=-sqrt(max(.05,1.-d.x*d.x/${(ASPECT * ASPECT).toFixed(3)}))+.1;
    float h=clamp((top-p.y)/(d.y+.1),0.,1.);
    float w=d.z*mix(1.2,.6,smoothstep(0.,.5,h));
    float line=length(vec2(p.x-d.x,p.y-(top-h*(d.y+.1))))-w;
    float bead=length((p-vec2(d.x,top-d.y-.1))*vec2(1.,.86))-d.z*1.12;
    all=smin(all,smin(line,bead,.07),.09);
  }
  return vec2(body,all);
}
void main(){
  vec2 p=(gl_FragCoord.xy-uCentre)/uPx;
  vec2 q=p/(vec2(${ASPECT.toFixed(2)},1.)*uScale);
  float r=length(q), small=min(uScale.x,uScale.y);
  float lip=.17+.022*sin(4.*atan(q.y,q.x)+uT*.4+.7);
  // Slopes from two more samples: screen derivatives come in 2x2 blocks and show in the shading.
  float e=.75/uPx;
  vec2 f0=shape(p), fx=shape(p+vec2(e,0.)), fy=shape(p+vec2(0.,e));
  float all=f0.y, body=f0.x;
  vec2 g=vec2(fx.y-f0.y,fy.y-f0.y)/.75;
  float gl=max(length(g),1e-5), out1=all/gl;
  float gbl=max(length(vec2(fx.x-f0.x,fy.x-f0.x))/.75,1e-5), inside=(body+lip*small)/gbl;
  vec2 n=g/gl;
  // The lumps pinch to a point in the middle: no edge there.
  if(r<.45) inside=out1=-99.;
  // The swirl: one fixed twist, slowly turned; its noise is sheared into arms.
  vec2 c=q-uLean*(1.-min(r,1.));
  float cr=length(c), tw=3.1*log(cr+.16);
  vec2 s=turn(c,tw+uSpin);
  float th=atan(c.y,c.x)+tw+uSpin;
  vec2 drift=vec2(uT*.035,-uT*.028);
  float f=.50*vnoise(s*3.1+drift+3.)+.28*vnoise(s*7.3-drift+11.)+.22*(.5+.5*sin(3.*th+2.4*vnoise(s*2.2)));
  f+=.42*smoothstep(.42,.0,cr)-.1*smoothstep(.5,.85,cr);
  f-=1.4*uGape*smoothstep(uGape*.62,uGape*.34,cr);
  float w=clamp(fwidth(f),.002,.08)*.8;
  vec3 col=mix(DEEP,MID,step2(.33,f,w));
  col=mix(col,MAIN,step2(.45,f,w));
  col=mix(col,LIGHT,step2(.61,f,w));
  col=mix(col,PALE,step2(.78,f,w));
  // Flecks carried round and in.
  float px=1./(uPx*small);
  for(int i=0;i<16;i++){
    float k=float(i), h1=hash(vec2(k,3.)), h2=hash(vec2(k,9.));
    float life=fract(h1-uT*(.018+.02*h2)), fr=.08+.8*life;
    float fa=h2*6.283-3.1*log(fr+.16)-uSpin*(1.+.5*h1);
    vec2 at=fr*vec2(cos(fa),sin(fa)), dq=q-at, rad=at/fr;
    vec2 e=vec2(dot(dq,rad),dot(dq,vec2(-rad.y,rad.x)));
    float size=(.012+.022*h1*h1)*smoothstep(0.,.12,life)*smoothstep(1.,.86,life);
    float df=length(e*vec2(1.5,.62))-size;
    col=mix(col,vec3(.98,1.,.86),smoothstep(px,-px,df));
  }
  // The lip throws its shadow on what turns inside, from the upper left.
  vec2 sh=q+vec2(-.075,.085);
  float shade=(length(sh)-lumps(sh)+lip+.012);
  col=mix(col,col*vec3(.30,.55,.42),.72*smoothstep(-px,px,shade));
  // The lip and the drips: a round of slime in three flat tones.
  float half1=lip*.5*small;
  float depth=clamp(-all/max(half1,.001),0.,2.);
  float side=depth<1.?1.-depth:-(depth-1.);
  vec3 nn=vec3(n*side,sqrt(max(0.,1.-side*side)));
  float lit=dot(nn,normalize(vec3(-.55,.72,.42)));
  float wl=.05;
  vec3 slime=mix(vec3(.10,.47,.10),vec3(.36,.84,.12),step2(.12,lit,wl));
  slime=mix(slime,vec3(.63,.97,.22),step2(.62,lit,wl));
  float a=atan(q.y,q.x);
  float gloss=step2(.9,lit,.03)*step2(-.35,sin(a*8.+1.+sin(a*3.)),.12);
  slime=mix(slime,vec3(.97,1.,.84),gloss);
  float onLip=smoothstep(-.7,.7,inside);
  col=mix(col,slime,onLip);
  // Ink: the outline and a thinner line where the lip ends.
  col=mix(col,INK*1.6,smoothstep(uInk*.42+.7,uInk*.42-.3,abs(inside))*step(body,.0)*.9);
  col=mix(col,INK,smoothstep(-uInk-.6,-uInk+.6,out1));
  float cover=smoothstep(.7,-.7,out1);
  float far=max(all,0.);
  float glow=uGlow*smoothstep(0.,.5,small)*(.46*exp(-far*3.4)+.12*exp(-far*1.25));
  vec2 edge=min(gl_FragCoord.xy,uRes-gl_FragCoord.xy)/uPx;
  glow*=smoothstep(0.,.45,min(edge.x,edge.y));
  vec3 light=vec3(.30,.95,.22)*glow;
  outColor=vec4(mix(light,col,cover),max(cover,glow*.42));
}`;
