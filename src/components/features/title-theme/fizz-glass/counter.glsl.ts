/** The counter: painted once (black lacquer, the still in it, chips and paper of the night before), and the light that the glass throws on it, every frame. */
import { DISC_GLSL, SHAPE_GLSL, TABLETS } from "./shape";

export const COUNTER_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define ZERO min(0,int(uGlass.w))
in vec2 vAt;out vec4 oColor;
uniform vec4 uGlass;uniform vec2 uHero;uniform vec2 uOff;uniform vec4 uEdge;uniform vec4 uChips[4];uniform vec4 uChipN[4];uniform int uMany;
uniform sampler2D uBehind;
${SHAPE_GLSL}${DISC_GLSL}
const float FAR=6.5;
vec3 still(vec2 s,float blur){vec2 at=(uOff+uGlass.xy+vec2(s.x,-s.y)*uGlass.z)/uHero;at.x=abs(at.x);vec3 c=textureLod(uBehind,clamp(at,0.,1.),blur).rgb;return c*c;}
vec3 away(vec3 o,vec3 d,float blur){vec3 p=o+d*((-FAR-o.z)/min(d.z,-.02));return still(seen(p),blur);}
const vec3 KEY=vec3(-.42,.62,-.66);
vec3 chip(vec3 p,vec3 n,vec3 d,int i){
  vec3 a=uChipN[i].xyz,l=p-uChips[i].xyz,u=normalize(cross(a,vec3(0.,.02,1.))),v=cross(a,u);
  vec2 q=vec2(dot(l,u),dot(l,v));float r=length(q)/uChips[i].w,g=atan(q.y,q.x)+float(i)*1.3,top=smoothstep(.6,.9,abs(dot(n,a)));
  float six=abs(fract(g/6.28318*6.)-.5),spot=smoothstep(.135,.12,six);
  vec3 body=i==1?vec3(.030,.026,.024):vec3(.33,.018,.014),pale=vec3(.80,.72,.58);
  vec3 col=mix(body,pale,spot*smoothstep(.73,.75,r));
  float ring=smoothstep(.62,.635,r)*(1.-smoothstep(.685,.70,r));col=mix(col,pale*.85,ring*top);
  float eight=abs(fract(g/6.28318*24.)-.5);col=mix(col,pale*.8,top*smoothstep(.20,.14,eight)*smoothstep(.45,.46,r)*(1.-smoothstep(.52,.53,r)));
  float grain=vnoise(q*60.)*.6+vnoise(q*150.)*.4;
  n=normalize(n+(vec3(vnoise(q*44.),vnoise(q*44.+5.),vnoise(q*44.+9.))-.5)*.10);
  float key=max(0.,dot(n,KEY)),front=max(0.,dot(n,normalize(vec3(-.2,.5,.85))));
  vec3 h=reflect(d,n);float f=.045+.6*pow(1.-max(0.,-dot(d,n)),5.);
  return col*(.86+.2*grain)*(vec3(1.,.74,.42)*key*1.5+vec3(.95,.9,.86)*front*.55+vec3(.05,.035,.02))+f*away(p,vec3(h.x,abs(h.y),-abs(h.z)-.05),4.)*(.7+.5*grain);
}
float nearest(vec3 o,vec3 d,out vec3 n,out int k){float t=1e4;k=-1;n=vec3(0,1,0);vec3 q;for(int i=ZERO;i<uMany;i++){float s=capped(o,d,uChips[i].xyz,uChipN[i].xyz,uChips[i].w,uChipN[i].w,q);if(s>.001&&s<t){t=s;n=q;k=i;}}return t;}
vec4 look(vec2 s){
  vec3 d=normalize(vec3(s,0.)-EYE),n;int k;
  float t=nearest(EYE,d,n,k);
  if(k>=0){vec3 p=EYE+d*t;vec3 c=chip(p,n,d,k);float low=smoothstep(0.,.10,p.y);return vec4(c*mix(.45,1.,low),1.);}
  if(d.y>-.001)return vec4(0.);
  vec3 p=EYE-d*(EYE.y/d.y);
  float ends=smoothstep(uEdge.x,uEdge.y,s.x)*smoothstep(uEdge.w,uEdge.z,s.x);
  if(p.z>uGlass.w){
    /* Its front edge: a rounded lip with a line of light, then the dark. */
    vec3 e=EYE+d*((uGlass.w-EYE.z)/d.z);float y=-e.y/.17,run=vnoise(vec2(e.x*2.2,3.));
    vec3 c=vec3(.016,.010,.006)+vec3(1.,.72,.38)*(.30*exp(-pow((y-.13)/.09,2.))+.05*exp(-y*2.))*(.45+.8*run);
    return vec4(c,1.)*ends*smoothstep(1.,.62,y);
  }
  if(p.z<-BACK)return vec4(0.);
  float scratch=(vnoise(vec2(p.x*3.+p.z*40.,p.z*90.))-.5)*.010+(vnoise(p.xz*vec2(2.1,5.))-.5)*.020;
  /* A ring that another glass left, half dried. */
  float r=length(p.xz-vec2(-1.02,.62)),a=atan(p.z-.62,p.x+1.02),wetness=(smoothstep(.055,.02,abs(r-.80)))*smoothstep(.30,.55,vnoise(vec2(a*2.3,4.))+.18);
  vec3 up=normalize(vec3(scratch+wetness*(r-.80)*9.*(p.x+1.02)/r,1.,scratch+wetness*(r-.80)*9.*(p.z-.62)/r));
  vec3 w=reflect(d,up);w.y=abs(w.y);
  float f=min(1.,.05+.95*pow(1.-w.y,5.)*2.7);
  vec3 q;int j;float far=nearest(p+vec3(0,.002,0),w,q,j);
  float dull=vnoise(p.xz*7.)*.5+vnoise(p.xz*23.)*.3;
  vec3 seen_=away(p,w,1.6+1.6*dull*(1.-wetness)+max(0.,p.z)*.6);
  if(j>=0)seen_=chip(p+w*far,q,w,j);
  vec3 col=seen_*f*(.92-.25*dull+.5*wetness);
  col+=vec3(.011,.0065,.004);
  /* The gold behind it lies on it as a sheen. */
  float sheen=exp(-pow((p.x+.35)*.42,2.))*smoothstep(3.4,-1.6,p.z);col+=vec3(1.,.62,.24)*.030*sheen*(.7+.6*dull);
  for(int i=ZERO;i<uMany;i++){vec3 c=uChips[i].xyz;vec2 v=p.xz-c.xz-vec2(.10,.16)*step(c.y,.3);col*=1.-.72*smoothstep(uChips[i].w*1.28,uChips[i].w*.75,length(v))*step(c.y,.2);}
  /* A little gold paper. */
  for(int i=ZERO;i<17;i++){vec2 h=hash2(vec2(float(i),3.7)),c=vec2((h.x-.5)*7.4,-1.15+h.y*3.);vec2 v=p.xz-c;float g=hash(h)*6.28;v=vec2(v.x*cos(g)-v.y*sin(g),v.x*sin(g)+v.y*cos(g))*vec2(1.,1.35);
    float dd=length(v),R=.045+.03*hash(h+2.);float on=smoothstep(R,R-.012,dd);col*=1.-.4*smoothstep(R+.05,R,dd)*(1.-on);
    float face=.18+1.5*pow(hash(h+5.),4.);col=mix(col,vec3(1.,.60,.18)*face*(.8+v.x*6.),on*step(1.12,length(c)));}
  /* It is the part of a long dark bar that the light reaches. */
  float edge=ends;
  float back=smoothstep(-BACK,-BACK+.05,p.z);
  col+=vec3(1.,.72,.38)*.10*smoothstep(-BACK+.09,-BACK+.02,p.z)*(.6+.6*dull);
  return vec4(col,1.)*edge*back;
}
void main(){
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-vAt.y)/uGlass.z,px=vec2(dFdx(s.x),dFdy(s.y));vec4 c=vec4(0.);
  for(int i=ZERO;i<9;i++)c+=look(s+px*(vec2(float(i%3),float(i/3))-1.)/3.);
  c/=9.;if(c.a<.002)discard;
  vec3 u=c.rgb/c.a;u=u*(1.+u*.12)/(1.+u*.32);
  /* Nothing banded in the dark. */
  oColor=vec4(sqrt(u)*c.a+(hash(gl_FragCoord.xy)-.5)/255.,c.a);
}`;

/** One picture as it is. */
export const COPY_FRAGMENT = `#version 300 es
precision highp float;in vec2 vAt;out vec4 oColor;uniform vec4 uBox;uniform sampler2D uCounter;
void main(){vec2 p=(vAt-uBox.xy)/uBox.zw;oColor=texture(uCounter,vec2(p.x,1.-p.y));}`;

const NET_GLSL = `
/* Light that went through moving water: a net of bright lines. */
float net(vec2 p,float t){
  p=mod(p,6.28318)-250.;vec2 i=p;float c=1.;
  for(int n=0;n<4;n++){float s=t*(1.-3.2/float(n+1));i=p+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(p.x/(sin(i.x+s)/.0062),p.y/(cos(i.y+s)/.0062)));}
  c=1.17-pow(c/4.,1.4);return clamp(pow(abs(c),7.5)*1.1-.04,0.,1.6);
}`;

/** On the counter: shade under the glass and the tablets, and the gold that the glass gathers from behind and throws at the visitor. */
export const FLOOR_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
#define ZERO min(0,int(uGlass.w))
in vec2 vAt;out vec4 oColor;
uniform vec4 uGlass;uniform vec4 uPose;uniform vec4 uWater;uniform vec4 uStir;uniform vec4 uEdge;
uniform vec4 uTabP[${TABLETS}];uniform vec4 uTabN[${TABLETS}];uniform int uTabs;uniform float uHomeX;
${SHAPE_GLSL}${NET_GLSL}
void main(){
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-vAt.y)/uGlass.z;vec3 d=normalize(vec3(s,0.)-EYE);
  if(d.y>-.001)discard;
  vec3 p=EYE-d*(EYE.y/d.y);if(p.z<-BACK||p.z>uGlass.w)discard;
  float lift=uPose.z,r=length(p.xz),soft=.05+lift*.5;
  float dark=.80*smoothstep(RO+soft,RO-.10-soft,length(p.xz-vec2(.07,.10)*(1.+lift*2.)))*(1.-.5*smoothstep(0.,.8,lift));
  dark=max(dark,.42*smoothstep(1.35,.1,length((p.xz-vec2(.42,.95))*vec2(1.,.62))));
  for(int i=ZERO;i<uTabs;i++){vec4 t=uTabP[i];if(t.y>1.6)continue;t.x-=uHomeX;float h=max(0.,t.y-uTabN[i].w);dark=max(dark,.75/(1.+h*5.)*smoothstep(t.w+.04+h*.3,t.w*.72-h*.2,length(p.xz-t.xz-vec2(.04,.07)*(1.+h*3.)))*step(RO,length(t.xz)));}
  /* The gathered light falls forward and a little to the right. */
  vec2 q=p.xz-vec2(.30,.92)-uWater.yz*vec2(.8,.35);vec2 v=vec2(q.x-q.y*.36,q.y);
  float cone=exp(-pow(v.x/(.34+.26*max(0.,v.y+.4)),2.))*smoothstep(-.62,-.15,v.y)*smoothstep(2.1,.2,v.y);
  float lines=net(p.xz*vec2(3.1,2.2)+vec2(uWater.y*2.,uWater.z*2.),uStir.w*.55+3.);
  float arc=exp(-pow((length(q*vec2(1.,.8)-vec2(0.,-.62))-.70)/.055,2.))*smoothstep(-.2,.2,q.y);
  float gold=cone*(.16+.95*lines)+arc*.42*cone+exp(-dot(v,v)*9.)*.55;
  gold*=(1.-.55*smoothstep(0.,1.,lift))*(1.-.5*min(1.,uStir.z*2.));
  float ex=s.x+uHomeX,edge=smoothstep(uEdge.x,uEdge.y,ex)*smoothstep(uEdge.w,uEdge.z,ex);
  vec3 c=vec3(1.,.70,.33)*gold*.62;c=c/(1.+c*.35);
  oColor=vec4(sqrt(c)*sqrt(clamp(gold,0.,1.)),dark*(1.-clamp(gold,0.,1.)))*edge;
}`;

/** On the letters and faintly on the dark round them: the same net, wandering out from the glass. */
export const LETTERS_FRAGMENT = `#version 300 es
precision highp float;precision highp int;
in vec2 vAt;out vec4 oColor;
uniform vec4 uBox;uniform vec4 uGlass;uniform vec4 uWater;uniform vec4 uStir;uniform vec4 uInk;uniform float uShade;
uniform sampler2D uLogo;
${SHAPE_GLSL}${NET_GLSL}
void main(){
  vec2 at=(vAt-uInk.xy)/uInk.zw;float in4=step(0.,at.x)*step(at.x,1.)*step(0.,at.y)*step(at.y,1.);
  float ink=smoothstep(.62,.95,textureLod(uLogo,at,0.).a*in4);
  vec2 s=vec2(vAt.x-uGlass.x,uGlass.y-uGlass.z*2.-vAt.y)/uGlass.z;float r=length(s*vec2(1.,1.25));
  float near=exp(-max(0.,r-1.)*max(0.,r-1.)*.105);
  vec2 q=s*vec2(1.9,2.3)/(1.+.10*r)+vec2(uWater.y*1.6+uStir.x*2.*sin(uStir.y*5.-r*4.),uWater.z);
  float n=net(q,uStir.w*.45+11.)*near;
  vec2 rim=min(vAt-uBox.xy,uBox.xy+uBox.zw-vAt);n*=smoothstep(0.,46.,min(rim.x,rim.y));
  float shade=ink*uShade*near*(1.-clamp(n*1.5,0.,1.));
  vec3 gold=vec3(1.,.66,.26)*n*(1.-ink)*.24;
  oColor=vec4(gold+vec3(1.,.83,.50)*shade,shade);
}`;
