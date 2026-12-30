/** The still's sea goes on round the trident: water, shafts of light, what the thrust bends, the title, threads and bubbles. Light is linear. */
import { FRAG, VERT } from "../ring-mail/gl";

/** What stands between the picture and us, and where the trident is. */
const AT = `
uniform vec4 uEye; uniform vec2 uPixels; uniform float uTight, uSea;
uniform vec4 uAxis; // the shaft as seen: from the far end to the boss (css px)
uniform vec4 uPeak; // the middle point as seen, the width of the head, how much light has gathered
/** Where the still's water is mirrored to: it goes on to the left and below. */
vec2 mirror(vec2 p){
  float L=uStillAt.x+.052*uStillAt.z,foot=uStillAt.y+uStillAt.w,far=max(0.,L-p.x)*(1.-uPhone),low=max(0.,p.y-foot+6.);
  return vec2(p.x<L&&uPhone<.5?L+far*.50:p.x,low>0.?foot-6.-low*.55:max(p.y,uStillAt.y+4.));
}
vec2 here(){return uArea.xy+vec2(gl_FragCoord.x,-gl_FragCoord.y)*uArea.z/uPixels.x+vec2(0.,uArea.w);}
/** Css px to him; below the picture nobody stands, and on a phone he stands in murky water from the knees down. */
float himAt(vec2 p){float foot=uStillAt.y+uStillAt.w; return mix(roomAt(p).y,60.,uPhone>.5?smoothstep(foot-.42*uStillAt.w,foot-.16*uStillAt.w,p.y):smoothstep(foot-30.,foot+16.,p.y));}
/** How far the page has darkened its own picture there. */
float dimAt(vec2 p){float d=uTight>.5?.82*(1.-smoothstep(0.,.92*uSize.x,p.x)):1.-smoothstep(uStillAt.x,uStillAt.x+.35*uStillAt.z,p.x);return uPhone>.5?1.-smoothstep(32.,112.,uStillAt.y+uStillAt.w-p.y):d;}
float toLine(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
/** Nets of light: where a moving surface of seven waves bends the light together, its curvature is close to one over the depth. */
float nets(vec2 p,float t){
  vec2 g=vec2(0.); vec3 h=vec3(0.);
  for(int i=ZERO;i<14;i++){
    float f=float(i%7),a=f*2.39996+.4,k=5.2+6.*fract(f*.618+.2),s; vec2 d=vec2(cos(a),sin(a));
    s=dot(d,i<7?p:p-g*.8)*k+t*sqrt(k)*.34+f*1.7; if(i<7) g+=d*cos(s)*.30/k; else h-=sin(s)*vec3(d*d,d.x*d.y)*.30;
  }
  float j=abs((1.+h.x)*(1.+h.y)-h.z*h.z); return clamp(.36/(j+.13)-.24,0.,2.4);
}
`;

export const SEA = `${AT}
uniform sampler2D uWide;
/** The same water with nothing in it, only its light: smooth however large it is drawn. */
vec4 hazeOf(vec2 p){
  vec2 n=vec2(textureSize(uWide,0)),x=clamp(p/uSize,0.,1.)*n-.5,i=floor(x),f=x-i,g=1.-f; vec2 w0=g*g*g/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,s0=w0+w1,s1=w2+w3,p0=(i-.5+w1/s0)/n,p1=(i+1.5+w3/s1)/n;
  vec4 c=(textureLod(uWide,p0,0.)*s0.x+textureLod(uWide,vec2(p1.x,p0.y),0.)*s1.x)*s0.y+(textureLod(uWide,vec2(p0.x,p1.y),0.)*s0.x+textureLod(uWide,p1,0.)*s1.x)*s1.y; return vec4(c.rgb*c.rgb,c.a);
}
vec3 hazeAt(vec2 p){return hazeOf(p).rgb;}
`;

/** The animals at the still's left side, each a line with a width, in shares of the still's width; last how much of it stays. */
const ANIMALS: readonly (readonly [x0: number, y0: number, x1: number, y1: number, r: number, stays: number])[] = [
  // The hammerhead: head, body, back fin, the fins below.
  [0.074, 0.194, 0.197, 0.199, 0.019, 1], [0.163, 0.182, 0.31, 0.212, 0.046, 1], [0.188, 0.09, 0.192, 0.15, 0.02, 1], [0.143, 0.21, 0.1, 0.254, 0.013, 1],
  // The white shark, the orca above, the whale below, the small ones.
  [0.112, 0.352, 0.235, 0.357, 0.036, 1], [0.156, 0.3, 0.158, 0.34, 0.016, 1], [0.082, 0.072, 0.145, 0.076, 0.028, 0.84], [0.115, 0.004, 0.116, 0.06, 0.015, 0.84], [0.082, 0.506, 0.235, 0.508, 0.021, 0.66],
  [0.107, 0.434, 0.134, 0.43, 0.014, 0.8], [0.24, 0.455, 0.28, 0.446, 0.022, 0.95], [0.21, 0.411, 0.235, 0.405, 0.016, 0.9], [0.032, 0.49, 0.07, 0.479, 0.014, 0.8],
];

/** Baked once, small: the still's light, spread out over the whole hero, deeper to the left and below; in alpha how much of the still itself is left there. */
export const WIDE_FRAG = `${FRAG}${AT}
/** The picture goes over into the open water like things in haze: the ground in patches over a third of its width, an animal as a whole. */
float staysAt(vec2 p){
  float L=uStillAt.x,W=uStillAt.z; vec2 q=(p-uStillAt.xy)/W; float patch_=(noise(q*vec2(5.,6.5)+3.1)-.5)*.62+(noise(q*vec2(13.,9.)+7.7)-.5)*.30,ground=smoothstep(.10,1.,(q.x-.035)/.30+patch_*smoothstep(.36,.20,q.x));
  float most=0.; vec4 a[${ANIMALS.length}]=vec4[${ANIMALS.length}](${ANIMALS.map((a) => `vec4(${a.slice(0, 4).map((v) => v.toFixed(3)).join(",")})`).join(",")}); vec2 b[${ANIMALS.length}]=vec2[${ANIMALS.length}](${ANIMALS.map((a) => `vec2(${a[4].toFixed(3)},${a[5].toFixed(3)})`).join(",")});
  for(int i=ZERO;i<${ANIMALS.length};i++) most=max(most,b[i].y*(1.-smoothstep(b[i].x,b[i].x+min(.030,b[i].x),toLine(q,a[i].xy,a[i].zw))));
  return max(ground,most)*smoothstep(-.001,.014,q.x);
}
void main(){
  vec2 p=gl_FragCoord.xy/uPixels*uSize; float far=max(0.,uStillAt.x+60.-p.x)*(1.-uPhone),low=max(0.,p.y-uStillAt.y-uStillAt.w),L=uStillAt.x,W=uStillAt.z,near=(1.-smoothstep(L+.04*W,L+.38*W,p.x))*(1.-max(uPhone,uTight)),R=48.+far*.42+low*.4+115.*near*W/960.; vec3 c=vec3(0.); float all=0.;
  for(int i=ZERO;i<72;i++){float f=float(i)+.5,r=sqrt(f/72.),a=f*2.39996; vec3 s=stillAt(mirror(p+vec2(cos(a),sin(a))*r*R*1.5),R*.3); float w=exp(-r*r*2.2)/(1.+dot(s,vec3(1.2))); c+=s*w; all+=w;}
  c/=all; float k=smoothstep(uStillAt.x+150.,20.,p.x)*(1.-uPhone); 
  // It takes on the colour of the open sea little by little, so that both are the same water where they meet.
  float open=max(smoothstep(L+.22*W,L-.45*W,p.x),max(uPhone,uTight)); c=mix(c,vec3(dot(c,vec3(.2,.5,.3)))*vec3(.05,.72,1.10),.45*open);
  c*=mix(vec3(1.),vec3(.20,.40,.50),k)*mix(1.,mix(1.12,.62,smoothstep(0.,uSize.y,p.y)*(1.-uPhone)),open)*mix(1.,.32,smoothstep(0.,170.,low));
  outColor=vec4(sqrt(c),max(uPhone,uTight)>.5?1.:staysAt(p));
}`;

export const WATER_FRAG = `${FRAG}${SEA}
uniform vec4 uCall[3]; // rings of pressure: x, y, radius, strength
uniform float uWind;   // the water winds round the trident, 0..1
void main(){
  vec2 p0=here(),p=p0,bend=vec2(0.); float ring=0.,him=himAt(p0);
  for(int i=ZERO;i<3;i++){vec4 w=uCall[i]; vec2 d=p0-w.xy; float l=length(d)+.01,r=l-w.z,wide=900.+w.z*3.,g=exp(-r*r/wide); bend-=d/l*g*w.w*r*1.25; ring+=w.w*(g*.5-exp(-pow((r+34.)/22.,2.))*.40);}
  // The water that is wound round the head takes the picture behind it along.
  vec2 mid=mix(uAxis.zw,uPeak.xy,.35),from=p0-mid; float reach=uPeak.z*1.25,turn=uWind*1.5*exp(-dot(from,from)/(reach*reach)); vec2 cs=vec2(cos(turn),sin(turn));
  bend+=mat2(cs.x,cs.y,-cs.y,cs.x)*from-from;
  float calm=smoothstep(2.,46.,roomAt(p0).y); bend*=calm; bend*=smoothstep(0.,34.,roomAt(p0+bend).y); p+=bend;
  float L=uStillAt.x,W=uStillAt.z,left=smoothstep(L+.33*W,L-.10*W,p.x)*(1.-uPhone);
  vec4 wide=hazeOf(p); vec3 far=wide.rgb; float clear=mix(wide.a,1.-smoothstep(uStillAt.y+.62*uStillAt.w,uStillAt.y+.92*uStillAt.w,p.y),uPhone); vec2 m=mirror(p); m.x=mix(max(p.x,L+2.),m.x,uPhone); vec3 seen=stillAt(m,(1.-clear)*mix(9.,14.,uPhone));
  // Near the open water the picture is lit like it: what is around it there, over what is around it in the still.
  vec3 own=stillAt(m,.12*W); float like=(1.-smoothstep(L+.08*W,L+.35*W,p.x))*(1.-uPhone); seen*=mix(vec3(1.),clamp((far+.012)/(own+.012),vec3(.5),vec3(2.2)),like);
  // What shines is seen farther through the water than what is dark.
  clear=clamp(clear+(1.-uPhone)*clamp(dot(seen-far,vec3(.5,1.6,1.1)),-.35,.14)*8.*clear*(1.-clear),0.,1.); vec3 c=mix(far,seen,clear);
  // Light falls through it in shafts from where it stands in the still; the trident keeps some of it back.
  vec2 sun=vec2(L+.42*W,-430.),d=p-sun; float a=atan(d.x,max(d.y,1.)); vec4 s1=textureLod(uRelief,vec2(a*.62+uSea*.004,.21),1.),s2=textureLod(uRelief,vec2(a*2.1-uSea*.007,.63),1.);
  float shaft=smoothstep(.40,.86,s1.r*.6+s2.r*.4)*exp(-max(p.y,0.)/330.)*smoothstep(-20.,260.,p.x); c+=vec3(.010,.150,.215)*shaft*left*1.1;
  vec2 up=normalize(sun-p0); float shade=0.; for(int i=ZERO;i<4;i++){float k=float(i); vec2 q=p0+up*(16.+34.*k); float w=uPeak.z*.09*(1.+.55*k); shade+=exp(-pow(min(toLine(q,uAxis.xy,uAxis.zw)*1.5,toLine(q,uAxis.zw,uPeak.xy))/w,2.))*(.17-.032*k);}
  c*=1.-min(shade,.5)*smoothstep(6.,30.,him);
  // What drifts in it.
  for(int i=ZERO;i<2;i++){float g=i==0?23.:41.; vec2 q=p/g+vec2(uSea*.05,uSea*.02)*float(i+1),j=floor(q); float on=step(.80,hash(j+float(i)*9.)); vec2 f=fract(q)-.2-.6*vec2(hash(j+3.),hash(j+7.)); c+=vec3(.05,.22,.30)*on*exp(-dot(f,f)*(i==0?420.:900.))*left*(.35+shaft*2.);}
  // Gold in the water: what the metal throws back.
  float near=length((p0-mix(uAxis.zw,uPeak.xy,.55))/vec2(1.15,1.)); c+=vec3(.27,.21,.085)*(.07+.55*uPeak.w)*exp(-near/(uPeak.z*(.42+.35*uPeak.w)))*calm;
  c+=(vec3(.05,.24,.29)+c*.7)*max(ring,0.)*.9*calm; c*=1.+min(ring,0.)*.6*calm;
  // Words lie in one soft dark; the title has a little of it.
  vec2 room=roomAt(p0); c*=mix(.30,1.,smoothstep(-10.,mix(190.,60.,uPhone),room.x));
  c*=1.-.42*exp(-pow(max(inkAt(p0),0.)/70.,2.));
  float mine=mix(1.-smoothstep(L+.26*W,L+.35*W,p0.x),smoothstep(uStillAt.y+.52*uStillAt.w,uStillAt.y+.72*uStillAt.w,p0.y),uPhone)*(1.-uTight);
  // Where the thrust bends the page's own picture it is drawn again, bent.
  c=mix(sqrt(c),vec3(0.,.049,.087),dimAt(p0)*(1.-mine)); c*=c;
  float bent=max(smoothstep(.25,1.6,length(bend)),smoothstep(.0,.12,abs(ring)))*(1.-smoothstep(uSize.y-150.,uSize.y-70.,p0.y))*smoothstep(0.,60.,p0.y);
  outColor=show(c,max(mine,bent)*smoothstep(3.,22.,him));
}`;

export const TITLE_FRAG = `${FRAG}${SEA}
uniform float uGild; // the letters are gold for a moment
void main(){
  vec2 p=here(); vec4 l=logoAt(p);
  float e=uInk.z/420.; vec2 n=vec2(inkAt(p+vec2(e,0.))-inkAt(p-vec2(e,0.)),inkAt(p+vec2(0.,e))-inkAt(p-vec2(0.,e)))/(2.*e),to=mix(uAxis.zw,uPeak.xy,.35)-p; float far=length(to),edge=smoothstep(-uInk.z/110.,0.,inkAt(p));
  float play=nets(p/150.,uSea); vec3 c=l.rgb/max(l.a,.001); float white=smoothstep(.55,.9,min(c.r,min(c.g,c.b)));
  // The metal's light lies on the letters near it, most on the edges that face it.
  float gold=exp(-far/(uInk.z*.34))*(.55+1.3*uPeak.w)*(.45+1.25*edge*max(dot(n,to/far),0.)); vec3 g=vec3(1.,.63,.21);
  c*=.84+.13*play; c=mix(c,c*g*1.15,clamp(gold*.62+uGild*(.72+.28*play),0.,.92)*mix(.35,1.,white)); c+=g*gold*edge*.10;
  outColor=show(c,l.a);
}`;

/** Threads of spun water: corners from the program, two strands and small bubbles across. */
export const THREAD_VERT = `${VERT}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook; // x, y, z, side | how much, along px, warm, seed
uniform vec4 uEye;
out vec4 vLook; out float vSide,vZ;
void main(){vLook=aLook;vSide=aAt.w;vZ=aAt.z; vec2 r=(aAt.xy-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(r.x,-r.y,clamp(-aAt.z/2600.,-.98,.98),1.);}`;
export const THREAD_FRAG = `${FRAG}${SEA}
in vec4 vLook; in float vSide,vZ;
void main(){
  // A rope of water: three smooth strands turning about each other, bright where they bend the light above, with small air in it.
  vec2 p=here(); float x=vLook.y,s=vLook.w*6.28,v=vSide,much=.20*exp(-v*v*2.6),lit=0.;
  for(int i=ZERO;i<3;i++){float f=float(i),a=x*.034+s+f*2.09,w=sin(a)*.50+.14*sin(x*.013-s*2.+f),r=.23+.07*sin(a+1.),d=(v-w)/r,n=clamp(1.-d*d,0.,1.),front=.5+.5*cos(a); much+=(.10+.52*pow(1.-n,1.5)*step(.001,n)+.22*n)*step(.001,n)*mix(.35,1.,front); lit+=(smoothstep(.42,.0,abs(d+.42))*.95+smoothstep(.25,.0,abs(d-.7))*.35)*mix(.15,1.,front)*step(.001,n);}
  vec2 g=vec2(x/9.,v*2.5),j=floor(g),q=fract(g)-.5; float h=hash(j+floor(vLook.w*97.)); float bead=smoothstep(.32*h,.16*h,length(q-vec2(h-.5,.3-h*.6)*.3))*step(.72,h);
  // A wake is one thin thread, half air.
  if(vLook.w<0.){float w=v-.35*sin(x*.11),n=exp(-w*w*9.); much=n*.55+.12*exp(-v*v*3.); lit=n*(.35+.4*sin(x*.05+v*3.));}
  much+=bead*.4; lit+=bead*.7;
  vec3 c=hazeAt(p)*1.5+vec3(.02,.09,.12)+vec3(.62,.98,1.)*lit*.62; c=mix(c,c*vec3(1.4,.92,.48)+vec3(.24,.13,.03)*(.3+lit),vLook.z);
  outColor=show(c,much*vLook.x*(1.-v*v)*smoothstep(2.,16.,himAt(p))*mix(.35,1.,smoothstep(0.,60.,roomAt(p).x)));
}`;

/** Air: a mirror at its rim, clear in the middle, the light above as a small window on it. */
export const BUBBLE_VERT = `${VERT}
layout(location=0) in vec4 iAt; layout(location=1) in vec4 iMore; // x, y, z, radius | how much, flat, turn, warm
out vec2 vQ; flat out vec4 vMore; flat out float vR;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.,c=vec2(cos(iMore.z),sin(iMore.z)),o=q*(iAt.w+1.)*vec2(1.+iMore.y,1.-iMore.y);
  vQ=q*(1.+1./iAt.w);vMore=iMore;vR=iAt.w; vec2 a=iAt.xy+vec2(c.x*o.x-c.y*o.y,c.y*o.x+c.x*o.y),r=(a-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(r.x,-r.y,clamp(-(iAt.z+3.)/2600.,-.98,.98),1.);}`;
export const BUBBLE_FRAG = `${FRAG}${SEA}
in vec2 vQ; flat in vec4 vMore; flat in float vR;
void main(){
  vec2 p=here(); float r=length(vQ),in_=clamp((1.-r)*vR*1.1+.5,0.,1.),z=sqrt(max(0.,1.-r*r)),rim=pow(1.-z,1.7); vec3 all=hazeAt(p),n=vec3(vQ,z);
  float up=smoothstep(.15,.95,-n.y*.85+.25*n.x),low=smoothstep(.2,.95,n.y);
  vec3 c=all*.55+vec3(.42,.80,.86)*rim*(.25+1.15*up)+vec3(.12,.30,.34)*low*rim; c+=vec3(1.3)*smoothstep(.20,.05,length(vQ-vec2(.32,-.42)))+vec3(.35,.55,.55)*smoothstep(.16,.03,length(vQ+vec2(.36,-.46)));
  c=mix(c,c*vec3(1.35,.95,.5)+vec3(.20,.10,.02),vMore.w);
  outColor=show(c,in_*vMore.x*mix(.22,1.,clamp(rim*1.5+.7*smoothstep(.3,.05,length(vQ-vec2(.32,-.42))),0.,1.))*smoothstep(1.,6.,himAt(p)));
}`;
