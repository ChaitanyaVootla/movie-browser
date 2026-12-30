/** The hall round the pods: the still's nebula goes on to the side, a dark floor runs on from its walkway, mist lies on it. Light is linear. */
import { FRAG, VERT } from "../ring-mail/gl";

export const HALL = `
uniform sampler2D uWide;
uniform vec4 uView;   // vanishing point (css px), px a metre has one metre away, the eye's height
uniform vec2 uPixels;
uniform float uTight, uSea, uSurge;
vec2 here(){return uArea.xy+vec2(gl_FragCoord.x,-gl_FragCoord.y)*uArea.z/uPixels.x+vec2(0.,uArea.w);}
/** Css px to the two; under the picture nobody stands. */
float themAt(vec2 p){return mix(roomAt(p).y,60.,smoothstep(uStillAt.y+uStillAt.w-30.,uStillAt.y+uStillAt.w+16.,p.y));}
/** The nebula goes on past the still's edge, never as far as its door. */
vec2 mirror(vec2 p){float l=uStillAt.x+.05*uStillAt.z,far=max(0.,l-p.x)*(1.-uPhone),most=.27*uStillAt.z;return vec2(p.x<l&&uPhone<.5?l+most*(1.-exp(-far*.62/most)):p.x,clamp(p.y,uStillAt.y+3.,uStillAt.y+uStillAt.w*.985));}
/** How far the page has darkened its own picture there. */
float dimAt(vec2 p){float d=uTight>.5?.82*(1.-smoothstep(0.,.92*uSize.x,p.x)):1.-smoothstep(uStillAt.x,uStillAt.x+.35*uStillAt.z,p.x);return uPhone>.5?1.-smoothstep(32.,112.,uStillAt.y+uStillAt.w-p.y):d;}
/** The same light without anything in it. */
vec3 hazeAt(vec2 p){
  vec2 n=vec2(textureSize(uWide,0)),x=clamp(p/uSize,0.,1.)*n-.5,i=floor(x),f=x-i,g=1.-f; vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,p0=(i-.5+w1/s0)/n,p1=(i+1.5+w3/s1)/n;
  vec3 c=(textureLod(uWide,p0,0.).rgb*s0.x+textureLod(uWide,vec2(p1.x,p0.y),0.).rgb*s1.x)*s0.y+(textureLod(uWide,vec2(p0.x,p1.y),0.).rgb*s0.x+textureLod(uWide,p1,0.).rgb*s1.x)*s1.y; return c*c;
}
/** One large soft dark where the words are. */
float quiet(vec2 p){float words=mix(.26,1.,smoothstep(-20.,mix(120.,60.,uPhone),roomAt(p).x)),side=mix(mix(.40,1.,smoothstep(uInk.x+.45*uInk.z,uInk.x+uInk.z+70.,p.x)),1.,max(uPhone,uTight)); return min(words,side);}
const vec3 COLD=vec3(.17,.66,1.),WARM=vec3(1.,.44,.11);
vec3 film(vec3 c){return c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);}
`;

export const WIDE_FRAG = `${FRAG}${HALL}
void main(){
  vec2 p=gl_FragCoord.xy/uPixels*uSize; float R=60.+max(0.,uStillAt.x+60.-p.x)*.25*(1.-uPhone); vec3 c=vec3(0.); float all=0.;
  for(int i=ZERO;i<64;i++){float f=float(i)+.5,r=sqrt(f/64.),a=f*2.39996; vec3 s=stillAt(mirror(p+vec2(cos(a),sin(a))*r*R*1.5),R*.3); float w=exp(-r*r*2.2)/(1.+dot(s,vec3(1.))); c+=s*w; all+=w;}
  c/=all; c*=mix(mix(.20,1.,smoothstep(0.,uStillAt.x+.30*uStillAt.z,p.x)),1.,max(uPhone,uTight)); outColor=vec4(sqrt(c),1.);
}`;

export const BACK_FRAG = `${FRAG}${HALL}
uniform float uRow[8]; // where the pods of the front rank stand: their shadows
uniform vec4 uFrom;    // light out of an open pod: x and z on the floor, how much, how warm
uniform vec2 uSides;   // whether pods stand to the left and to the right
void main(){
  vec2 p=here(); float L=uStillAt.x,W=uStillAt.z,them=themAt(p),left=1.-smoothstep(L+.02*W,L+.34*W,p.x);
  float mine=mix(1.-smoothstep(L+.15*W,L+.33*W,p.x),smoothstep(uStillAt.y+.72*uStillAt.w,uStillAt.y+.92*uStillAt.w,p.y),uPhone)*(1.-uTight);
  vec3 haze=hazeAt(p),c=mix(haze,stillAt(mirror(p),left*3.),mix(.85,.0,smoothstep(uStillAt.y+.8*uStillAt.w,uStillAt.y+uStillAt.w,p.y)*uPhone)*(1.-smoothstep(-.02,.26,(L-p.x)/W)*(1.-uPhone))); c*=mix(1.,.36,left*(1.-uPhone));
  // The floor: dark, a little wet, seams that run to the door, light that falls between the pods.
  float d=max(p.y-uView.y,.6),z=uView.z*uView.w/d,x=(p.x-uView.x)*z/uView.z,ax=abs(x),px=z/uView.z; vec4 worn=texture(uRelief,vec2(x*.35,z*.11));
  float seam=exp(-pow(abs(fract(x*1.55+.5)-.5)/1.55/max(px*.9,.006),2.)),cross_=exp(-pow(abs(fract(z*1.4+.5)-.5)/1.4/max(px*z/uView.w*.9,.008),2.))*smoothstep(.10,.03,px*z/uView.w);
  float grazing=pow(1.-min(1.,uView.w/max(z*.35,.36)),2.); vec3 floor_=vec3(.0085,.0060,.0085)*(.7+.6*worn.r)+hazeAt(vec2(p.x,max(uView.y-d*1.3,0.)))*(.03+.22*grazing)*(.75+.5*worn.r);
  floor_*=1.-.45*seam-.35*cross_; floor_+=vec3(.9,.42,.26)*.035*seam*smoothstep(9.,3.,ax);
  float open=1.; for(int i=ZERO;i<8;i++){float at=8.8+(z-8.8)*1.66/max(ax,1.66); open*=1.-.92*smoothstep(.56,.30,abs(at-uRow[i]))*step(.1,uRow[i]);}
  open=mix(1.,open,smoothstep(1.7,2.1,ax)); float way=length(vec2(x,z-8.8)); floor_+=vec3(1.,.50,.30)*open*(.16+1.2*uSurge)*(.55+.9*worn.r)/(1.+way*way*.075)*smoothstep(1.2,3.2,z);
  vec2 to=vec2(x,z)-uFrom.xy; floor_+=mix(COLD,WARM,uFrom.w)*uFrom.z*.42*exp(-dot(to,to)/1.5)*(.6+.8*worn.r);
  float ground=smoothstep(.79,.86,ax)*smoothstep(4.,34.,p.y-uView.y)*mix(uSides.x,uSides.y,step(0.,x)),deck=step(uView.y,p.y)*mine;
  float far=smoothstep(3.4,11.,z); floor_=mix(floor_,haze*.8,far*.7); c=mix(c,floor_,max(ground,deck*smoothstep(0.,26.,p.y-uView.y)));
  // Words lie in one soft dark.
  c*=mix(quiet(p),1.,.25);
  float a=max(mine,ground*.97); c=mix(sqrt(max(c,0.)),vec3(.03,.02,.035),dimAt(p)*(1.-mine)*mix(1.,.0,ground*(1.-uTight))); c*=c;
  outColor=show(c,a*smoothstep(1.,14.,them));
}`;

/** Balls and banks of mist, in the world: x, y, z, size | how much, how warm, seed, how wide. */
export const MIST_VERT = `${VERT}
layout(location=0) in vec4 iAt; layout(location=1) in vec4 iMore;
uniform vec4 uView;
out vec2 vQ; out vec3 vWorld; flat out vec4 vMore;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; vec3 w=vec3(iAt.x+q.x*iAt.w*iMore.w,iAt.y+q.y*iAt.w,iAt.z); vQ=q;vWorld=w;vMore=iMore;
  vec2 a=vec2(uView.x+uView.z*w.x/w.z,uView.y-uView.z*(w.y-uView.w)/w.z),r=(a-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(r.x*w.z,-r.y*w.z,(w.z-12.)/12.*w.z,w.z);}`;
export const MIST_FRAG = `${FRAG}${HALL}
uniform vec4 uFrom;
in vec2 vQ; in vec3 vWorld; flat in vec4 vMore;
void main(){
  vec2 p=here(),s=vec2(vWorld.x*.36+vMore.z*7.,vWorld.y*.62+vMore.z*3.); float bank=step(1.5,vMore.w);
  vec4 a=texture(uRelief,s*.55+vec2(uSea*.018,-uSea*.006)),b=texture(uRelief,s*1.25+a.gb*.10+vec2(-uSea*.027,uSea*.012)),e=texture(uRelief,s*2.7+b.gb*.08);
  float n=a.r*.5+b.r*.34+e.r*.16,r=length(vQ),ball=smoothstep(1.,.15,r+(.5-n)*1.1)*smoothstep(1.,.62,r),lie=exp(-max(vWorld.y,0.)/(.10+.20*a.r))*smoothstep(.36,.70,n)*(1.-vQ.x*vQ.x);
  float much=mix(ball*smoothstep(.22,.66,n),lie,bank)*vMore.x*smoothstep(-.02,.07,vWorld.y);
  // The door's light shines through it from behind, a pod's own light from beside.
  float way=length(vec2(vWorld.x,vWorld.z-8.8)); vec3 fog=hazeAt(p),c=mix(fog,vec3(dot(fog,vec3(.3,.5,.2))),.55)*.55*vec3(.92,.98,1.12)+vec3(1.,.66,.50)*(.13+.6*uSurge)/(1.+way*way*.09)*(.4+n)+vec3(.014,.022,.032);
  vec2 to=vWorld.xz-uFrom.xy; c+=mix(COLD,WARM,uFrom.w)*uFrom.z*exp(-dot(to,to)/1.5-max(vWorld.y-.3,0.)*1.3)*.42*(.15+1.4*n*n); c+=mix(COLD,WARM,vMore.y)*.05*(1.-bank);
  float calm=quiet(p); outColor=show(film(c)*calm,much*mix(.30,1.,smoothstep(.3,1.,calm))*smoothstep(2.,26.,themAt(p)));
}`;

export const TITLE_FRAG = `${FRAG}${HALL}
uniform vec4 uLamp; // where the light comes from (css px), how much, how warm
void main(){
  vec2 p=here(); vec4 l=logoAt(p); float ink=inkAt(p),e=uInk.z/420.; vec2 n=vec2(inkAt(p+vec2(e,0.))-inkAt(p-vec2(e,0.)),inkAt(p+vec2(0.,e))-inkAt(p-vec2(0.,e)))/(2.*e),to=uLamp.xy-p; float far=length(to);
  float reach=uLamp.z*exp(-far/(uInk.z*.75)),edge=smoothstep(-uInk.z/160.,0.,ink)*max(dot(n,to/far),0.); vec3 warm=mix(vec3(.80,.95,1.),vec3(1.,.86,.66),uLamp.w);
  vec3 c=l.rgb/max(l.a,.001)*mix(vec3(.80,.81,.84),warm*1.06,clamp(reach*1.5,0.,1.))+warm*edge*reach*.3;
  // A soft dark behind them, and their own light when they are lit.
  float dark=.46*exp(-pow(max(ink,0.)/26.,2.)),shine=reach*exp(-max(ink,0.)/9.)*.42; vec3 under=warm*shine/max(dark+shine,.001)*.8; float a=clamp(dark+shine,0.,1.)*(1.-l.a);
  outColor=show(mix(under,c,l.a/max(l.a+a,.001)),l.a+a);
}`;
