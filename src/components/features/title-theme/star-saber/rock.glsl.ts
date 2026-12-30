/** The dark ground that goes on out of the painting: carved once into a picture of slopes and distances, then only lit. */
import { GLSL_COMMON } from "../kit";
import { HEAT } from "./saber.glsl";

const HEAD = `#version 300 es
precision highp float;
precision highp int;`;
export const FULL_VERT = `${HEAD}
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** uView = width, height (px), pixels per px, height in pixels. uCam = middle, lens, eye height, where this picture starts on the hero. uRidge = x0, x1, height there. uSpan = foot, how soft, painting's left and right. */
const PLACE = `
uniform vec4 uView,uCam,uRidge,uSpan;
vec2 here(){return vec2(gl_FragCoord.x,uView.w-gl_FragCoord.y)/uView.z+vec2(0.,uCam.w);}
float edgeAt(float x){return mix(uRidge.z,uRidge.w,smoothstep(uRidge.x,uRidge.y,x));}`;

/**
 * Carves it: the ray from a low eye meets worn beds of rock, tilted like the painter's strokes. Out: the slope (x, z), one over the
 * distance (0 = sky), and how pale and how open the place is.
 */
export const CARVE_FRAG = `${HEAD}
#define ZERO min(int(uCam.w),0)
${PLACE}
out vec4 outColor;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p,int n){float a=.5,s=0.;for(int i=ZERO;i<n;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float ground(vec2 p){
  vec2 w=p+.60*vec2(n2(p*.62+3.1),n2(p*.62+18.7))-.3; float swell=fb(w*.34+2.,3)-.44,tilt=w.x*.36+w.y*.10;
  float s=tilt+fb(w*.80+5.,4)*1.15+swell*.5,q=s*2.35,f=fract(q); float bed=(floor(q)+.80*smoothstep(0.,.20,f)+.20*f)/2.35-tilt;
  float s2=q*3.1+fb(w*2.6+9.,2)*1.3,f2=fract(s2); float leaf=smoothstep(0.,.35,f2)-f2;
  float crack=smoothstep(.0,.05,abs(n2(w*vec2(1.5,2.2)+31.)-.5));
  return swell*.62+(bed-.55)*.44+leaf*.034-(1.-crack)*.06+(fb(p*6.,3)-.44)*.075; }
void main(){
  vec2 p=here(); float up=(edgeAt(p.x)-p.y)/uCam.y,ax=(p.x-uCam.x)/uCam.y,eye=uCam.z; outColor=vec4(0.);
  if(up>.09||p.y>uSpan.x+2.) return;
  float z=1.35,last=z,far=30.; bool hit=false;
  for(int i=ZERO;i<150;i++){ float h=eye+up*z-ground(vec2(ax*z,z)); if(h<.0012*z){hit=true;break;} last=z; z+=max(h*.42,.0035*z); if(z>far)break; }
  if(!hit&&z>far) return;
  float lo=last,hi=z; for(int i=ZERO;i<5;i++){ float m=.5*(lo+hi); if(eye+up*m<ground(vec2(ax*m,m)))hi=m; else lo=m; } z=hi;
  vec2 g=vec2(ax*z,z); float e=max(.0045,z/uCam.y*.9),c=0.,around=0.; vec2 slope=vec2(0.);
  for(int i=ZERO;i<7;i++){ vec2 o=i==0?vec2(0.):i==1?vec2(e,0.):i==2?vec2(0.,e):i==3?vec2(.16,0.):i==4?vec2(-.16,0.):i==5?vec2(0.,.16):vec2(0.,-.16); float h=ground(g+o); if(i==0)c=h; else if(i==1)slope.x=c-h; else if(i==2)slope.y=c-h; else around+=h*.25; }
  vec3 n=normalize(vec3(slope.x,e,slope.y)); vec3 grit=vec3(0.),lump=vec3(0.);
  // On a steep face the grain lies in beds: seen from above it would run down it like ice.
  bool wall=n.y+.16*(fb(g*9.,2)-.4)<.50; vec2 on=wall?vec2(g.x+.45*g.y,c*2.3+.05*n2(g*3.)):g;
  for(int i=ZERO;i<3;i++){ vec2 q=on+vec2(i==1?.006:0.,i==2?.006:0.); grit[i]=fb(q*34.,4); lump[i]=fb(q*11.+3.,2); }
  float near=1./(1.+z*z*.05); vec3 rough=vec3(grit.x-grit.y,0.,grit.x-grit.z)*3.3*near+vec3(lump.x-lump.y,0.,lump.x-lump.z)*2.2; n=normalize(n+(wall?rough.xzy*vec3(1.,1.5,1.):rough));
  float open=clamp(1.-3.*(around-c),.12,1.),pale=.40+.62*fb(on*2.2+40.,3)+.62*(grit.x-.46)+.34*(lump.x-.4); pale=.60+(pale-.60)*1.35;
  outColor=vec4(n.x*.5+.5,n.z*.5+.5,1./z,clamp(pale*open,0.03,1.));
}`;

/**
 * Lights it: the blade is a line of light over it (five places on it), with shadows found in the picture itself; the painted star
 * leaves the painter's orange strokes on the edges. uA, uB = mouth and tip in the rock's own space, w = power / how round the light is.
 */
export const LIGHT_FRAG = `${HEAD}
#define ZERO min(int(uCam.w),0)
uniform sampler2D uRock; uniform vec4 uA,uB,uHot,uCalm,uGrow; out vec4 outColor;
${PLACE}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec2 toView(vec3 s){float x=uCam.x+s.x/s.z*uCam.y;return vec2(x,edgeAt(x)-(s.y-uCam.z)/s.z*uCam.y);}
float seen(vec3 P,vec3 q,float j){ float lit=1.; for(int i=ZERO;i<9;i++){ float k=(float(i)+j)/9.; k*=k; vec3 s=P+q*min(k,1.)*.82; if(s.z<1.3)break; vec2 v=toView(s); float iz=texture(uRock,vec2(v.x/uView.x,1.-(v.y-uCam.w)/uView.y)).z; if(iz<=0.)break;
  float over=s.z-1./iz; lit=min(lit,1.-smoothstep(.02,.24,over)*(1.-smoothstep(.9,1.6,over))); } return lit; }
void main(){
  vec2 p=here(); ivec2 at=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(uRock,at,0),up=texelFetch(uRock,at+ivec2(0,1),0),low=texelFetch(uRock,at-ivec2(0,1),0);
  // A dark thread one pixel wide between two bright beds is only a gap in the drawing.
  if(up.z>0.&&low.z>0.&&(min(up.w,low.w)>g.w+.07||abs(up.y-low.y)+abs(up.x-low.x)<.5*(abs(g.x-low.x)+abs(g.y-low.y)))) g=vec4(mix(up.xy,low.xy,.5),low.z,mix(up.w,low.w,.5));
  if(g.z<=0.){outColor=vec4(0.);return;}
  float z=1./g.z; vec3 N=vec3(g.x*2.-1.,0.,g.y*2.-1.); N.y=sqrt(max(.02,1.-N.x*N.x-N.z*N.z)); vec3 P=vec3((p.x-uCam.x)/uCam.y*z,uCam.z+(edgeAt(p.x)-p.y)/uCam.y*z,z),V=normalize(vec3(0.,uCam.z,0.)-P);
  // What one sees cannot look away: on a crest the slope is that of its far side.
  N=normalize(N-V*min(dot(N,V)-.20,0.)*1.3);
  float open=g.w,sum=0.,shine=0.; float j=.25+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(uA.w>.003){
    for(int i=ZERO;i<5;i++){ vec3 q=mix(uA.xyz,uB.xyz,(float(i)+.5)/5.)-P; float d2=dot(q,q),d=sqrt(d2); vec3 l=q/d; float nl=max(dot(N,l),0.); sum+=nl/(d2+.22); shine+=pow(max(dot(N,normalize(l+V)),0.),34.)*step(.001,nl)/(d2+.25); }
    vec3 ab=uB.xyz-uA.xyz; float k=clamp(dot(P-uA.xyz,ab)/max(dot(ab,ab),1e-3),.08,.92); sum/=5.; shine/=5.;
    float s1=seen(P,mix(uA.xyz,uB.xyz,k)-P,j),s2=seen(P,mix(uA.xyz,uB.xyz,.5)-P,j); float s=.10+.90*(s1*.6+s2*.4); sum*=s; shine*=s*s; }
  float haze=1./(1.+z*.055); vec3 stone=mix(vec3(.50,.47,.47),vec3(.72,.66,.62),open)*open;
  vec3 c=stone*vec3(.22,.60,1.45)*sum*uA.w*uGrow.y*haze+vec3(.55,.80,1.10)*shine*uA.w*uGrow.y*.30*open;
  // The painted star, low on the right: orange on the edges that look at it.
  float in0=smoothstep(uSpan.z,uSpan.w,p.x); float w=pow(max(dot(N,normalize(vec3(.84,.46,.12))),0.),2.6); vec2 st=vec2(P.x*1.1+P.z*.25,P.z*1.4); float patch0=smoothstep(.40,.62,n2(st*1.3)*.6+.4*g.w)*smoothstep(.25,.6,g.w);
  c+=vec3(1.05,.34,.11)*w*patch0*(.02+1.15*in0)*exp(-z*.04)*open;
  c+=stone*vec3(.010,.022,.060)*(.4+.6*N.y);
  // White heat at the place that is being cut.
  if(uHot.w>.01){ vec3 q=uHot.xyz-P; float d2=dot(q,q); c+=stone*vec3(1.5,.72,.26)*max(dot(N,q)/sqrt(d2),0.)/(d2*7.+.05)*uHot.w*.16; }
  c=1.-exp(-c*1.5); c=c*c*(1.6-.6*c)+c*.12;
  // Quiet under the words.
  vec2 o=max(max(uCalm.xy-p,p-uCalm.zw),0.); c*=mix(.20,1.,smoothstep(0.,110.,length(o)));
  float foot=smoothstep(uSpan.x,uSpan.x-uSpan.y,p.y),rim=0.; for(int i=ZERO;i<4;i++) rim+=.25*step(1e-4,texelFetch(uRock,ivec2(gl_FragCoord.xy)+ivec2((i&1)*2-1,(i&2)-1)*ivec2(1,1),0).z); rim*=smoothstep(0.,16.,p.y-edgeAt(p.x)+10.);
  // Where no light falls there is only the page's own night.
  float lit=smoothstep(0.,.085,max(c.r,max(c.g,c.b)));
  outColor=vec4(c,mix(.18,1.,lit))*foot*rim*uGrow.x;
}`;

/** A line in the rock: molten, then red, then a black groove that closes. Its edges are the rock's own. */
export const ROCK_CUT_FRAG = `${HEAD}
uniform sampler2D uRock; uniform vec4 uView,uTime,uLand; in vec4 vA; in vec2 vP; in vec2 vEnd; out vec4 outColor;
${GLSL_COMMON}
${HEAT}
void main(){
  vec4 g=texture(uRock,vec2(vP.x/uView.x,1.-(vP.y-uTime.y)/uView.y)); float age=vA.y; if(g.z<=0.||age>13.){outColor=vec4(0.);return;}
  // Nearer ground, wider line; it runs up and down with the relief.
  float deep=mix(.55,1.25,smoothstep(uLand.x,uLand.y,vP.y)),k=uLand.z*deep,w=vA.z*.62*deep,side=vA.x*(vA.z+15.*uLand.z);
  float slow=vnoise(vec3(vP*.045/uLand.z,3.)),n=vnoise(vec3(vP*.17/uLand.z,1.)),f=vnoise(vec3(vP*.5/uLand.z,5.));
  float d=abs(side+(g.y-.5)*5.*k+(g.x-.5)*3.*k+(n-.5)*2.6*k);
  float end=smoothstep(0.,26.,min(vEnd.x,vEnd.y)),ww=w*(.55+.75*n)*(.12+.88*end),cool=max(age-.25,0.)*(.17+.24*slow),t=exp(-cool)*(.86+.28*n);
  float core=smoothstep(.7*k,-.5*k,d-ww),heart=smoothstep(.2*k,-ww*.9,d-ww*.5),lip=exp(-max(d-ww,0.)/(1.5*k))*end,air=exp(-max(d-ww,0.)/(5.2*k))*end;
  // It crusts over from the sides; under the cracks it still glows.
  float crust=smoothstep(.25,.75,f*.7+.65*t);
  vec3 hot=heat(t*mix(.35,.80,heart)*mix(.45,1.,crust)+.38*heart*smoothstep(.55,1.,t))*core+heat(t*.42)*lip*(1.-core)*.9;
  hot+=vec3(1.,.34,.075)*air*t*(.05+1.05*g.w)*.62;
  float gone=smoothstep(13.,9.5,age+1.5*slow),scar=max(core*.92,lip*.55)*gone; outColor=vec4(min(hot*gone,1.),clamp(scar,0.,1.));
}`;
