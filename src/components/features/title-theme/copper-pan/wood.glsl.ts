/** The old worktop at the window: painted once for a size, then only shadowed and lit. */
import { COS, FAR, SIN } from "./camera";
import { EVENING, HEAD, NOISE, SHADE, SHOW } from "./glsl";

/** From a place on the canvas to one on the wood. `uCam`: the spot under the pan's middle and px per unit, `uSize`: the canvas. */
const GROUND = `
uniform vec4 uCam;uniform vec2 uSize;
vec2 ground(vec2 px,float y){
  float up=(uCam.y-px.y)/uCam.z;
  float z=(y*${(COS * FAR).toFixed(5)}-up*(${FAR.toFixed(5)}-y*${SIN.toFixed(5)}))/(${(SIN * FAR).toFixed(5)}-up*${COS.toFixed(5)});
  float k=uCam.z*${FAR.toFixed(5)}/(${FAR.toFixed(5)}-(y*${SIN.toFixed(5)}+z*${COS.toFixed(5)}));
  return vec2((px.x-uCam.x)/k,z);
}`;

/** `uEdge`: z of the far edge, x of the right end, both in units; where the dark for the words begins and ends (px). `uInk`: the lettering's box, px. */
export const WOOD_FRAGMENT = `${HEAD}
in vec2 vUv;out vec4 o;${GROUND}
uniform vec4 uEdge,uInk;uniform vec3 uDark;uniform sampler2D uTitle;uniform float uFoot;
${NOISE}${SHOW}${EVENING}
#define S smoothstep
float grain(vec2 p,float seed){
  // Rings cut lengthwise: long bows, tight together, round a knot here and there.
  vec2 k=vec2(floor(p.x/2.6)*2.6+1.3+(hash(vec2(floor(p.x/2.6),seed))-.5)*1.4,(hash(vec2(seed,floor(p.x/2.6)))-.5)*.5);
  vec2 d=(p-k)*vec2(1.,3.4);float knot=exp(-dot(d,d)*9.);
  float w=p.y*6.+fbm(vec2(p.x*.55,p.y*2.2)+seed*9.)*3.4+knot*4.;
  return w;
}
void main(){
  vec2 px=vec2(vUv.x,1.-vUv.y)*uSize;
  vec2 w=ground(px,0.);
  // Worn along the edge, by elbows.
  float far=uEdge.x+.035*(fbm(vec2(w.x*2.3,1.))-.5)+.1*pow(max(0.,1.-(uEdge.y-w.x)*1.7),3.)*step(-90.,-uEdge.y);
  float end=uEdge.y+.05*(fbm(vec2(w.y*2.7,5.))-.5);
  vec2 e=vec2(w.y-far,end-w.x);
  float aa=length(fwidth(w))*.8;
  float cover=S(0.,aa,e.x)*S(0.,aa*1.4,e.y)*step(-30.,w.y)*step(w.y,9.);
  float board=floor((w.y+.24)/.93),in1=fract((w.y+.24)/.93)*.93;
  float gapd=min(in1,.93-in1);
  float seed=hash(vec2(board,4.));
  vec2 p=vec2(w.x+seed*17.,in1);
  float ring=grain(p,seed),line=.5+.5*sin(ring*6.2832);
  float pores=noise(vec2(p.x*7.,p.y*190.)),cloud=fbm(w*1.6+3.);
  // Short dark pores, long pale fibres, and the sheen that changes along the board.
  float dash=S(.70,.80,noise(vec2(p.x*22.,p.y*150.+ring*.4)))*S(.35,.6,noise(vec2(p.x*3.,p.y*30.)));
  float fibre=noise(vec2(p.x*2.2,p.y*330.)),sheen=fbm(vec2(p.x*3.1,p.y*1.4)+seed*30.);
  line=pow(line,1.7);
  vec3 c=mix(vec3(.235,.105,.036),vec3(.085,.032,.012),clamp(line*.75+.22*pores,0.,1.));
  c*=.55+.55*cloud+.5*(sheen-.4)+.2*(seed-.5)+.22*(fibre-.5);
  c*=1.-.62*dash;
  // Knife cuts, rings of glasses, oil.
  float cut=0.;
  for(int i=0;i<7;i++){float f=float(i);vec2 h=hash2(vec2(f,2.)),q=w-vec2(h.x*4.4-2.6,h.y*2.6-2.2);float t=hash(vec2(f,8.))*2.6;q=mat2(cos(t),-sin(t),sin(t),cos(t))*q;cut=max(cut,S(.009,.002,abs(q.y+.02*q.x*q.x))*S(.42,.3,abs(q.x)));}
  c=mix(c,vec3(.30,.17,.09),cut*.4);
  float stain=S(.55,.75,fbm(w*2.7+20.));c*=1.-.4*stain;
  float round1=S(.03,.012,abs(length(w-vec2(-1.9,-1.5))-.3));c*=1.-.35*round1*S(.3,.6,noise(w*9.));
  c*=mix(.16,1.,S(.0,.022,gapd));
  vec3 n=normalize(vec3((pores-.5)*.1,1.,(line-.5)*.1+(pores-.5)*.16));
  n=normalize(n+vec3(0.,0.,-.9)*S(.1,0.,e.x)+vec3(.8,0.,0.)*S(.1,0.,e.y)+vec3(0.,0.,sign(in1-.465)*-.5)*S(.03,.008,gapd));
  vec3 at=vec3(w.x,0.,w.y),V=normalize(EYE-at);
  float far1=length(w*vec2(.8,1.));
  float pool=.16+1.05*exp(-far1*far1*.16);
  vec3 key=LAMPLIGHT*2.5*pool;
  vec3 col=c*(around(n)*vec3(.8,.66,.55)+key*max(0.,dot(n,LAMP)));
  float f=.03+.97*pow(1.-max(0.,dot(n,V)),5.);
  col+=evening(reflect(-V,n),.42)*f*(1.1+.6*stain)*(.35+.65*pool);
  col+=key*ggx(max(0.,dot(n,normalize(V+LAMP))),.34)*.035*(1.-.5*pores);
  // The last light on the worn edge.
  col+=mix(vec3(.62,.3,.3),vec3(.34,.24,.5),.5)*(S(.075,.0,e.x)*.55+S(.06,0.,e.y)*.3)*(.55+.6*cloud);
  // The letters stand on it: their foot is mirrored faintly, and takes the light away.
  float foot=uInk.y+uInk.w,below=px.y-foot;
  vec2 m=vec2((px.x-uInk.x)/uInk.z,1.-(below*1.25)/uInk.w);
  float on=step(0.,m.x)*step(m.x,1.)*step(0.,below)*step(0.,m.y);
  float a=texture(uTitle,m).a*on,soft=textureLod(uTitle,m,4.).a*on;
  col=mix(col,col*.35,soft*S(uInk.w*.5,0.,below));
  col+=vec3(.30,.29,.32)*a*.55*exp(-below/(uInk.w*.2))*(.6+.4*line);
  // Dark and quiet where words stand, and out into the page.
  float quiet=S(uEdge.w,uEdge.z,px.x);
  col=mix(col,col*.13,quiet);
  float gone=1.-.72*S(uEdge.w-60.,0.,px.x)*S(foot,foot+uInk.w,px.y);
  float down=S(uSize.y,uSize.y-uFoot,px.y);
  col=mix(uDark,show(col),down*gone);
  o=vec4(col*cover,cover);
}`;

/** Each frame: what was painted, less the shadows, plus the gas and the brandy. */
export const TOP_FRAGMENT = `${HEAD}
in vec2 vUv;out vec4 o;${GROUND}
uniform sampler2D uWood;uniform vec4 uBlaze;uniform float uGas;uniform vec3 uPan;
${NOISE}${EVENING}${SHADE}
#define S smoothstep
void main(){
  vec4 t=texture(uWood,vUv);
  if(t.a<.004)discard;
  vec2 px=vec2(vUv.x,1.-vUv.y)*uSize;
  vec2 w=ground(px,0.);
  vec3 at=vec3(w.x,0.,w.y);
  float r=length(w-uPan.xz),away=length(w);
  float s=1.;
  if(abs(w.x)<4.&&w.y>-4.)s=lit(at,vec3(0,1,0),5.);
  // Under the pan hardly anything of the sky arrives.
  float ao=1.-.72*S(1.35,.35,r)*S(1.6,.2,uPan.y);
  float small=1.;
  if(away<3.4)small=covered(at,vec3(0,1,0),-1);
  vec3 c=t.rgb*mix(.42,1.,s)*ao*mix(.5,1.,small);
  float ring=exp(-pow((away-.68)/.3,2.));
  c+=t.a*uGas*vec3(.010,.032,.105)*ring*(.35+t.r*3.);
  vec2 b=w-uBlaze.xz;float b2=dot(b,b)+uBlaze.y*uBlaze.y;
  c+=t.rgb*uBlaze.w*vec3(1.5,.8,.36)*1.6/(1.+b2);
  o=vec4(c,t.a);
}`;
