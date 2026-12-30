/** Dust in the sun, broken rocks with glowing cuts, one thin ring of light, silver letters. */
import { FRAG, OWN_UNIT, VERT } from "../ring-mail/gl";
import { SHAPES } from "./belt";

export const GRIT_UNIT = OWN_UNIT;
export const SKIN_UNIT = OWN_UNIT + 1;

/** Rock, repeating: height, slope, how light. */
export const GRIT_FRAG = `${FRAG}
float ph(vec2 i,float n){return hash(mod(i,n)+n*.37);}
float pn(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i,n),ph(i+vec2(1.,0.),n),f.x),mix(ph(i+vec2(0.,1.),n),ph(i+vec2(1.,1.),n),f.x),f.y);}
float pits(vec2 p,float n){p*=n;vec2 i=floor(p);float h=0.;
  for(int k=ZERO;k<9;k++){vec2 c=i+vec2(float(k%3)-1.,float(k/3)-1.);float a=ph(c,n);if(a<.45)continue;vec2 d=p-c-vec2(.25+.5*ph(c+31.,n),.25+.5*ph(c+57.,n));float t=length(d)/(.12+.34*fract(a*9.7));
    h+=t<1.?-.5*(1.-t*t)+.12*t*t:.12*exp(-(t-1.)*5.);}
  return h;}
float grit(vec2 p){float a=pn(p,4.)*.4+pn(p,9.)*.25+pn(p,21.)*.16+pn(p,47.)*.1+pn(p,101.)*.07;float crack=abs(pn(p+.2,7.)-.5)*2.;crack=1.-smoothstep(0.,.07,crack);
  return a+.3*pits(p,6.)+.16*pits(p+.3,17.)-.16*crack*pn(p,13.);}
void main(){vec2 p=gl_FragCoord.xy/1024.;float e=1.2/1024.,h=grit(p),x=grit(p+vec2(e,0.))-h,y=grit(p+vec2(0.,e))-h;
  outColor=vec4(clamp(h*.8+.15,0.,1.),clamp(.5+x/e*.03,0.,1.),clamp(.5+y/e*.03,0.,1.),pn(p+.4,5.)*.6+pn(p,31.)*.4);}`;

const COMMON = `
uniform vec4 uSun;     // where it stands, how bright all is, device px per css px
uniform vec4 uBand;    // where the belt leaves on the left, how thick there, how far it has moved, how large all is
uniform vec4 uRing[3]; // middle, size, strength
uniform vec3 uTilt[3];
const vec3 SUN=vec3(1.,.74,.47);
const vec3 BLUE=vec3(.22,.55,1.);
vec2 at(){return uArea.xy+vec2(gl_FragCoord.x/uSun.w,uArea.w-gl_FragCoord.y/uSun.w);}
float calm(vec2 p){return mix(.16,1.,smoothstep(-8.,uPhone>.5?60.:130.,roomAt(p).x));}
float free(vec2 p){return smoothstep(0.,12.,roomAt(p).y);}
/** What the rings send onto a place with this normal. */
vec3 ringLight(vec3 P,vec3 n){vec3 sum=vec3(0.);for(int i=ZERO;i<3;i++){if(uRing[i].w<.002)continue;vec3 d=P-vec3(uRing[i].xy,0.);d-=uTilt[i]*dot(d,uTilt[i]);
  vec3 to=vec3(uRing[i].xy,0.)+normalize(d+vec3(.001))*uRing[i].z-P;float r=length(to);sum+=BLUE*uRing[i].w*(max(0.,dot(n,to/r))*.85+.15)*2.6/(1.+r*r/2600.);}return sum;}
`;

/** The belt itself: dust and thousands of small stones, from the sun to us. */
export const BELT_FRAG = `${FRAG}${COMMON}
float fbm(vec2 p){float s=0.,a=.5;for(int i=ZERO;i<4;i++){s+=a*noise(p);p=p*2.07+3.1;a*=.5;}return s;}
void main(){
  vec2 p=at();float t=(uSun.x-p.x)/uSun.x;if(t<-.02){outColor=vec4(0.);return;}t=max(t,.004);
  float mid=mix(uSun.y,uBand.x,t*(.55+.45*t))+16.*uBand.w*sin(t*5.),thick=(5.+uBand.y*pow(t,1.25));
  float v=(p.y-mid)/thick,s=1.15/(t+.16)+uBand.z,open=1.15/((t+.16)*(t+.16))/uSun.x;
  float keep=free(p)*calm(p)*smoothstep(-.02,.05,t);
  float cloud=fbm(vec2(s*2.6,v*1.7+4.)),fine=fbm(vec2(s*9.,v*6.));
  float dens=exp(-v*v*1.5)*smoothstep(.22,.8,cloud+.25*fine);
  vec3 glow=mix(SUN,vec3(.5,.42,.4),smoothstep(0.,.8,t));
  vec3 c=glow*dens*(.05+.23*exp(-t*3.2))*(.6+.8*fine);
  // The rings light the dust they pass.
  vec3 P=vec3(p,0.);c+=ringLight(P,vec3(0.,0.,1.))*dens*.1;
  for(int k=ZERO;k<4;k++){float f=float(k),many=(5.+f*4.5);vec2 q=vec2(s*many*1.7,v*many*.55+f*7.3),i=floor(q),e=q-i-.5;float h=hash(i+f*31.);if(h>.55)continue;
    vec2 o=(vec2(hash(i+3.),hash(i+9.))-.5)*.6;vec2 d=(e-o)*vec2(-1./(open*many*1.7),thick/(many*.55));
    float rad=(1.+5.2*h*h*3.3)*uBand.w*(.25+1.25*t)/(1.+f*.35);if(abs(v+0.)>1.7)continue;
    d=vec2(d.x*(.8+.5*fract(h*31.)),d.y);float ang=atan(d.y,d.x);float r=length(d)/(1.+.22*sin(ang*3.+h*60.)+.12*sin(ang*5.+h*20.));
    float a=smoothstep(rad+.7/uSun.w,rad-.7/uSun.w,r)*exp(-v*v*.9);
    vec2 to=normalize(uSun.xy-p);float lit=smoothstep(-.35,.95,dot(d/rad,to));
    c=mix(c,glow*vec3(.42,.36,.33)*(.03+1.25*lit)*uSun.z+ringLight(P,normalize(vec3(d/rad,.8)))*.35,a);}
  outColor=vec4(show(c*uSun.z*keep,1.).rgb*1.,0.);
  outColor.rgb*=smoothstep(.004,.03,max(c.r,max(c.g,c.b))*keep);
}`;

export const ROCK_VERT = `${VERT}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
layout(location=2) in vec4 iAt; layout(location=3) in vec4 iQ; layout(location=4) in vec4 iSize; layout(location=5) in vec4 iPivot;
layout(location=6) in vec4 iCut0; layout(location=7) in vec4 iCut1; layout(location=8) in vec4 iCut2; layout(location=9) in vec2 iHot;
out vec3 vL; centroid out vec3 vN; out vec3 vW; flat out vec4 vQ; flat out vec4 vSize; flat out vec4 vC0; flat out vec4 vC1; flat out vec4 vC2; flat out vec3 vHot;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 s=iSize.xyz*iAt.w;vL=aP;vN=turn(iQ,aN/iSize.xyz);vW=iAt.xyz+turn(iQ,aP*s-iPivot.xyz);
  vQ=iQ;vSize=vec4(s,iSize.w);vC0=iCut0;vC1=iCut1;vC2=iCut2;vHot=vec3(iHot,iPivot.w);
  vec2 c=(vW.xy-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,clamp(-vW.z/1000.,-.98,.98),1.);}`;
export const ROCK_FRAG = `${FRAG}${COMMON}
uniform sampler2D uGrit,uSkin;
in vec3 vL; centroid in vec3 vN; in vec3 vW; flat in vec4 vQ; flat in vec4 vSize; flat in vec4 vC0; flat in vec4 vC1; flat in vec4 vC2; flat in vec3 vHot;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 skin(vec3 p,vec3 n,float k){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture(uGrit,p.yz*k)*w.x+texture(uGrit,p.zx*k+.3)*w.y+texture(uGrit,p.xy*k+.6)*w.z;}
float outTo(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 u=d.z>=0.?d.xy:(1.-abs(d.yx))*vec2(d.x<0.?-1.:1.,d.y<0.?-1.:1.);u=clamp(u*.5+.5,.01,.99);return .4+texture(uSkin,vec2(u.x,(u.y+vSize.w)/${SHAPES}.)).r;}
void main(){
  if(dot(vC0.xyz,vL)>vC0.w||dot(vC1.xyz,vL)>vC1.w||dot(vC2.xyz,vL)>vC2.w)discard;
  vec2 p=at();float fade=vHot.y*free(p);if(fade<.01)discard;
  vec3 n=normalize(vN),l=vL,P=vW,own=vec3(0.),c;float shade=1.,gloss=0.;
  vec4 back=vec4(-vQ.xyz,vQ.w);
  if(gl_FrontFacing){
    vec3 ln=normalize(vL);vec4 a=skin(l+vHot.z*5.,ln,.42),b=skin(l+vHot.z*3.,ln,1.9);
    vec3 bump=vec3(a.g-.5,a.b-.5,.5*(a.g+a.b)-.5)*1.5+vec3(b.b-.5,b.g-.5,.5-.5*(b.g+b.b))*.8;
    n=normalize(n+turn(vQ,bump));
    float tone=a.a*.6+b.a*.4;c=mix(vec3(.13,.115,.105),vec3(.34,.285,.24),tone)*(.55+.75*a.r);c=mix(c,vec3(.2,.095,.055),smoothstep(.55,.8,a.a)*.5);
    float r=length(l);shade=smoothstep(.55,.95,r)*.55+.45;shade*=.55+.6*a.r;
    // Near a cut the skin is still hot.
    float near=min(min(vC0.w-dot(vC0.xyz,l),vC1.w-dot(vC1.xyz,l)),vC2.w-dot(vC2.xyz,l));
    own=(vec3(.5,.8,1.)*2.6*exp(-vHot.x*1.5)+vec3(1.,.36,.08)*1.3*exp(-vHot.x*.62))*exp(-near*30.);
  }else{
    // We look into a cut rock: the flat face where our ray goes in.
    vec3 d=turn(back,vec3(0.,0.,1.))/vSize.xyz;float t=1e5;vec3 f=vC0.xyz;
    float e=dot(vC0.xyz,d),g=(vC0.w-dot(vC0.xyz,l))/e;if(e>0.&&g<t){t=g;f=vC0.xyz;}
    e=dot(vC1.xyz,d);g=(vC1.w-dot(vC1.xyz,l))/e;if(e>0.&&g<t){t=g;f=vC1.xyz;}
    e=dot(vC2.xyz,d);g=(vC2.w-dot(vC2.xyz,l))/e;if(e>0.&&g<t){t=g;f=vC2.xyz;}
    if(t>1e4)discard;
    l+=d*t;P.z+=t;n=normalize(turn(vQ,f/vSize.xyz));
    float r=length(l),rim=max(0.,outTo(l/max(r,.001))-r);
    vec4 a=skin(l*1.1+vHot.z*4.,f,.7),b=skin(l,f,2.6);
    float layer=noise(vec2(dot(l,vec3(.4,.9,.2))*15.+a.r*4.,vHot.z*9.)),vein=smoothstep(.045,.0,abs(a.a-.52))*smoothstep(.3,.6,b.a);
    c=mix(vec3(.07,.062,.06),vec3(.27,.22,.19),layer*.6+a.r*.4)*(.65+.6*b.r);c=mix(c,vec3(.85,.62,.36),vein*.8);gloss=.35+vein*1.6;
    n=normalize(n+turn(vQ,vec3(b.gb-.5,0.))*.3);
    float blue=exp(-vHot.x*1.35),warm=exp(-vHot.x*.55);
    own=vec3(.45,.76,1.)*blue*(3.2*exp(-rim*26.)+.5*exp(-rim*5.)+.16)+vec3(1.,.33,.07)*warm*(1.7*exp(-rim*17.)+.35*exp(-rim*4.5)+vein*.9);
    shade=.55+.45*smoothstep(0.,.3,rim);
  }
  vec3 to=normalize(vec3(uSun.xy-P.xy,190.-P.z*.6));
  float lit=max(0.,dot(n,to));
  vec3 o=c*(SUN*3.3*lit*shade*uSun.z+vec3(.02,.027,.042)*(1.2-.6*n.y)*shade);
  o+=c*vec3(.2,.32,.6)*.55*pow(max(0.,dot(n,normalize(vec3(-.75,.35,-.12)))),1.6)*uSun.z;
  vec3 h=normalize(to+vec3(0.,0.,1.));o+=SUN*gloss*.5*pow(max(0.,dot(n,h)),24.)*uSun.z;
  o+=c*ringLight(P,n)*1.5+own;
  // Far rocks sink into the lit dust.
  o=mix(o,SUN*.045,clamp(-P.z/900.,0.,.5));
  o*=mix(calm(p),1.,clamp(P.z/300.,0.,.25));
  outColor=show(o/(1.+o*.18),fade);
}`;

/** The letters: silver with a gold edge, lit by the still's sun and by every ring that goes by. */
export const TITLE_FRAG = `${FRAG}${COMMON}
void main(){
  vec2 p=at();float s=uInk.z/500.;if(inkAt(p)>16.*s){discard;}
  vec4 face=logoAt(p);vec2 g=vec2(0.);
  for(int i=ZERO;i<8;i++){float a=float(i)*.7854;vec2 d=vec2(cos(a),sin(a));g+=d*textureLod(uLogo,(p+d*2.2*s-uInk.xy)/uInk.zw,1.).a;}
  g*=-.45;
  float side=0.;for(int i=ZERO;i<8;i++){vec2 u=(p+vec2(1.,-.55)*float(i+1)*1.*s-uInk.xy)/uInk.zw,b=step(vec2(0.),u)*step(u,vec2(1.));side=max(side,textureLod(uLogo,u,.5).a*b.x*b.y);}
  vec4 r=relief(p,170.*s);float scratch=smoothstep(.9,1.,noise(vec2(dot(p,vec2(.3,.95))/(1.3*s),dot(p,vec2(.95,-.3))/(90.*s))));
  vec3 n=normalize(vec3(g+r.yz*.6*s,1.));
  vec3 c=face.rgb/max(face.a,.02);c=pow(c,vec3(2.1));
  vec3 to=normalize(vec3(uSun.xy-p,300.));
  float lit=max(0.,dot(n,to));
  float across=smoothstep(uInk.x,uInk.x+uInk.z,p.x);
  vec3 o=c*(vec3(1.12,1.2,1.34)+SUN*1.75*lit*mix(.7,1.3,across))*mix(.85,1.,uSun.z)*(1.+.12*r.x)+SUN*.55*pow(max(0.,dot(g,normalize(to.xy))),1.3)+c*scratch*.25*lit;
  o+=(c+.05)*ringLight(vec3(p,0.),n)*.75;
  vec3 body=vec3(.05,.045,.05)+ringLight(vec3(p,0.),vec3(-.8,.5,.3))*.1;
  float a=max(face.a,side*.92);if(a<.02)discard;
  outColor=show(mix(body,o,face.a/a),a);
}`;

/** One ring: thin, tilted, with depth, so that it goes behind and before the rocks. */
export const RING_FRAG = `${FRAG}${COMMON}
uniform int uWhich;
void main(){
  vec4 ring=uRing[uWhich];vec3 n=uTilt[uWhich];vec2 p=at(),d=p-ring.xy;float z=-(n.x*d.x+n.y*d.y)/n.z;
  float r=length(vec3(d,z)),off=r-ring.z;vec2 g=vec2(d.x-z*n.x/n.z,d.y-z*n.y/n.z)/max(r,.001);float px=abs(off)/max(length(g),.001);
  gl_FragDepth=clamp(.5-z/2000.,.001,.999);
  float inner=step(off,0.),a=atan(dot(d,vec2(-n.y,n.x)),r*.5+dot(d,n.xy));
  float line=exp(-px*px/(1.1+.6*uBand.w)),halo=exp(-px/(5.*uBand.w))*.42+exp(-px/(26.*uBand.w))*.12;
  float wake=inner*exp(off/(110.*uBand.w))*(.035+.07*noise(vec2(a*70.,r*.01)));
  float people=roomAt(p).y;
  // The light fades out softly before the painted group; only the thin line itself runs up to it.
  vec3 c=vec3(.82,.94,1.)*line*smoothstep(0.,22.,people)+BLUE*(halo*smoothstep(0.,70.,people)+wake*smoothstep(10.,150.,people));
  float k=ring.w*mix(.35,1.,smoothstep(-8.,60.,roomAt(p).x));
  c*=k;outColor=vec4(pow(min(c,1.),vec3(.6))*min(1.,k*3.),0.);
}`;
