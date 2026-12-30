import { COVER, HEAD, LAMP_IN, SCREEN } from "./common.glsl";
import { WAVES } from "./waves";

/** How steep the water is at every point, drawn first and read by everything after it. */
export const SLOPE_FRAG = `${HEAD}${SCREEN}${WAVES}
uniform sampler2D uRipple;
uniform vec4 uAir;   // the breath's front (screen x), its width, its strength; how rough the lake is without it
out vec4 o;
vec2 rip(vec2 p,float lod){return textureLod(uRipple,p,lod).rg*2.-1.;}
void main(){
  vec2 q=screen();vec3 P=water(q);float w=P.z,U=uView.w;
  float deep=uLake.w/(uLake.z*w*w*uView.z);
  // At every distance the waves that are just large enough to be seen there: two sizes fade into each other.
  float size=1.32*log2(1./w)+4.,n=floor(size),mixed=size-n;
  vec2 s=vec2(0);
  for(int i=0;i<2;i++){
    float e=exp2(n+float(i)-4.),T=U*7.4*e,k=i==0?1.-mixed:mixed,go=uTime*.30/sqrt(e),lod=max(0.,log2(deep*256./T)*.72);
    vec2 a=rip(P.xy/T+vec2(-.11,-.17)*go+e*.37,lod),b=rip(P.yx*vec2(1.31,.93)/T+vec2(.13,-.07)*go+e*.71,lod).yx;
    vec2 c=rip(P.xy*2.9/T+vec2(-.31,-.23)*go,max(0.,lod+1.1));
    s+=k*(a*.62+b*.5+c*.42);
  }
  float g=uAir.z*exp(-pow((q.x-uAir.x)/uAir.y,2.));
  float near=smoothstep(1.4,.2,w);
  // A cat's paw: the breath roughens only what it touches, in streaks.
  float paw=g*(.55+.9*textureLod(uRipple,P.xy/(U*26.)+uTime*vec2(-.05,.01),1.).b);
  s*=uAir.w*(.115+.05*near)+paw*.20;
  s+=swell(P.xy/U,uTime)*uAir.w*(1.+paw)*2.2+rings(P.xy,U,deep*.5);
  o=vec4(pack(s),0,1);
}`;

/** The water itself. It has no colour of its own: it shows the still's sky turned upside down, the moon in splinters, and in the calm the stars. */
export const WATER_FRAG = `${HEAD}${SCREEN}${COVER}
uniform sampler2D uSlope;
uniform sampler2D uPhoto;
uniform float uHasPhoto;
uniform vec4 uPic;    // the photograph on the page
uniform vec4 uFade;   // the page's own fade from the left: start, length, strength; ours reaches this far left (0..1)
uniform vec4 uDusk;   // the page's fade at the bottom: end, length; the calm; how rough
uniform vec3 uBase;
out vec4 o;
float page(vec2 q){return (1.-uFade.z*(1.-smoothstep(uFade.x,uFade.x+uFade.y,q.x)))*smoothstep(0.,uDusk.y,uDusk.x-q.y);}
vec2 inPhoto(vec2 q){return (q-uPic.xy)/uPic.zw;}
/* Stars that stand in the water: few bright ones, many faint ones. */
vec3 stars(vec2 p,float t){
  vec3 c=vec3(0);
  for(int i=0;i<2;i++){
    float cell=i==0?17.:41.;vec2 g=p/cell+float(i)*7.3,id=floor(g),f=fract(g)-.5;float h=hash(id+3.1),k=hash(id+17.7);
    vec2 at=(vec2(hash(id+5.3),hash(id+9.9))-.5)*.7;float d=length(f-at)*cell;
    float size=i==0?.55:.8+.5*k,on=step(i==0?.62:.5,h),tw=.75+.25*sin(t*(1.+3.*k)+h*40.);
    c+=mix(vec3(.62,.78,1.),vec3(1.,.86,.66),k*k)*on*tw*(i==0?.35+.5*k:1.3+1.6*k*k)*(exp(-d*d/(size*size))+(i==0?0.:.05/(1.+d*d*.6)));
  }
  return c;
}
void main(){
  vec2 q=screen();float cover=lake(q);
  if(cover<.004){o=vec4(0);return;}
  vec3 P=water(q);vec2 s=unpack(texelFetch(uSlope,ivec2(gl_FragCoord.xy),0).rg);
  vec3 V=eyeTo(P);vec2 sf=facing(s,-V.y);vec3 n=normalize(vec3(-sf.x,1.,-sf.y)),R=reflect(V,n);
  float calm=uDusk.z,still=page(q);
  // What the page shows here already, nudged by our waves.
  vec2 off=vec2(s.x*26.,s.y*34.)*(1.-.4*calm),at=inPhoto(q+off);
  vec3 there=mix(uBase,textureLod(uPhoto,at,0.).rgb,uHasPhoto*still*step(uPic.x,q.x)*step(at.y,1.));
  // The sky in the water: up from the horizon as far as this is down from it. Left of the photograph its clouds go on, never its hill.
  R.y=max(R.y,.002);R.z=max(R.z,.05);
  vec2 up=vec2(uLake.x+uLake.w*R.x/R.z,uLake.y-uLake.w*R.y/R.z);
  float f=.02+.98*pow(1.-clamp(-dot(V,n),0.,1.),5.);
  f=mix(min(f,.62),f*1.25+.03,calm);
  vec2 su=inPhoto(vec2(mix(up.x,q.x,.6),up.y));
  float wide=smoothstep(-.12*uView.x,uFade.x+uFade.y,q.x)*(1.-uFoot.w)+uFoot.w*.75;
  vec3 sky=linear3(textureLod(uPhoto,vec2(su.x<0.?-su.x/(1.-su.x*2.6):su.x,max(su.y,.01)),mix(4.6,.6,calm)).rgb)*uHasPhoto;
  sky+=vec3(.0012,.0030,.0060);
  float open=mix(.30,1.,wide)*foot(q)*mix(.34,1.,quiet(q));
  vec3 c=sky*f*open*mix(.13,1.25,calm);
  // The moonlit part of the still's sea goes on to the left and sinks away under the title.
  vec2 m=(up-vec2(uPic.x+uPic.z*.085,uLake.y-uPic.w*.12))/vec2(uPic.z*mix(.33,.2,uFoot.w),uPic.w*.115);
  float moon=exp(-dot(m,m)),deep1=smoothstep(.02,.5,P.z);
  c+=vec3(.20,.36,.43)*moon*moon*(.01+.30*f)*open*mix(.42,.95,deep1)*(1.-.75*calm)*(1.-.55*still*smoothstep(uPic.x,uPic.x+uPic.z*.12,q.x));
  if(calm>.01)c+=stars(up,uTime)*calm*open*(.25+f)*smoothstep(4.,26.,q.y-uLake.y)*smoothstep(.13,.02,length(s));
  vec3 all=shown(linear3(there)+c);
  all+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.010;
  o=vec4(all*cover,cover);
}`;

/** One tall strip of water under every lamp: its flame, found again by each wave that leans the right way, and the wax's glow in the wet. */
export const GLINT_VERT = `${HEAD}${LAMP_IN}
layout(location=0) in float aId;
out vec3 vAt;
flat out vec4 vLamp;  // screen x, world z, height, radius
flat out vec4 vFire;
void main(){
  vec2 c=vec2(mod(aId,2.),floor(aId*.5));float r=aPlace.w*aPlace.y,y=uLake.y+uLake.z*aPlace.y;
  float side=r*2.6+18.*aPlace.y+3.;
  float top=y-r*1.1;
  vAt=vec3(aPlace.x+(c.x*2.-1.)*side,mix(top,uView.y,c.y),c.x*2.-1.);
  vLamp=vec4(aPlace.x,uLake.w/aPlace.y,aPlace.z,aPlace.w);
  vFire=aFlame;
  float on=aFlame.x>.004?1.:0.;
  gl_Position=vec4(vAt.x/uView.x*2.-1.,1.-vAt.y/uView.y*2.,0.,on);
  if(on<.5)gl_Position=vec4(2,2,2,1);
}`;
export const GLINT_FRAG = `${HEAD}${SCREEN}${COVER}
uniform sampler2D uSlope;
uniform vec4 uDusk;
uniform float uEye;
in vec3 vAt;
flat in vec4 vLamp;
flat in vec4 vFire;
out vec4 o;
void main(){
  // Every lamp is looked at straight on, like its dish.
  vec2 q=vAt.xy;vec3 P=water(q);P.x=(q.x-vLamp.x)/P.z;float U=vLamp.w;
  ivec2 px=ivec2(gl_FragCoord.xy);
  vec3 V=eyeTo(P);float low=-V.y;
  vec2 s0=unpack(texelFetch(uSlope,px,0).rg);
  float rough=mix(.036,.004,uDusk.z)*(1.+1.2*smoothstep(.5,.05,P.z));
  float L=vFire.z*U,h=vLamp.z+U*.31+L*.46;vec3 c=vec3(0);
  for(int i=0;i<3;i++){
    // Three facets of the ripples too small to draw.
    vec2 s=s0+rough*vec2((hash(q*3.+float(i)*7.1)-.5)*.5,float(i-1)*.62+(hash(q*2.3+float(i)*3.7)-.5)*.35);
    s=facing(s,low);
    vec3 n=normalize(vec3(-s.x,1.,-s.y)),R=reflect(V,n);if(R.z<.02)continue;
    float t=(vLamp.y-P.y)/R.z;if(t<0.)continue;
    vec2 hit=vec2(P.x+R.x*t,R.y*t)-vec2(vFire.y*L*.35,h);
    float f=.02+.98*pow(1.-clamp(-dot(V,n),0.,1.),5.),blur=2.*rough*t;
    vec2 sz=vec2(U*.105+blur*low,L*.30+blur);vec2 e=hit/sz;
    float rim=smoothstep(-.06,.10,(hit.y+h-vLamp.z)/U-.40);
    float body=exp(-.5*dot(e,e))*(U*.105*L*.30)/(sz.x*sz.y);
    vec2 g=hit/(sz+U*vec2(.42,.55));
    c+=f*(vec3(1.,.43,.10)*body*15.+vec3(1.,.34,.07)*exp(-dot(g,g))*.09)*rim;
  }
  c*=.333;
  // Light that goes down into the water beside the wax.
  vec2 d=vec2(P.x,P.y-vLamp.y);float r=length(d)/U,lift=exp(-max(vLamp.z,0.)/U*1.3);
  c+=vec3(1.,.44,.12)*(.030+.30*max(0.,s0.y+.02))*exp(-max(r-.9,0.)*1.9)*lift;
  c*=smoothstep(1.,.5,abs(vAt.z))*vFire.x*lake(q)*foot(q)*mix(.30,1.,quiet(q))*uEye;
  // It begins softly behind the dish.
  float near=uLake.w/vLamp.y;c*=smoothstep(-1.05,-.25,(q.y-uLake.y-uLake.z*near)/(U*near));
  float high=max(c.r,max(c.g,c.b));o=vec4(shown(c/(1.+.75*high)),0.);
  o.rgb*=smoothstep(0.,.02,dot(o.rgb,vec3(.33)));
}`;
