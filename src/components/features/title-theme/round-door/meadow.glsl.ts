/** Grass, stems and flowers: ribbons that bend in the wind waves, in the ring of a blow and under the hand. */
import { COMMON, MASK, MAX_GUSTS } from "./common.glsl";
import { STEPS } from "./meadow";

export const MEADOW_VERT = `${COMMON}
layout(location=0) in vec4 aRoot;layout(location=1) in vec4 aBow;layout(location=2) in vec4 aLook;
/** A wave: where its front is, how hard, px a second. A blow: middle, how far it has come, how hard. */
uniform vec4 uGust[${MAX_GUSTS}],uBlow[${MAX_GUSTS}];
uniform sampler2D sHand;uniform vec4 uHand;uniform float uBreath,uBloom;
out vec2 vUv,vP;out float vHalf,vSheen,vSun,vOpen;flat out vec4 vLook;
/** Pushed over by the front, then it swings back and settles. */
float answer(float t,float w){float k=max(t,0.);return smoothstep(-.38,.10,t)*exp(-k*1.3)*mix(1.,cos(k*w),smoothstep(0.,.45,k));}
void main(){
 float s=float(gl_VertexID>>1)/${STEPS}.,side=float(gl_VertexID&1)*2.-1.;
 vec2 root=aRoot.xy;float len=aRoot.z,kind=aLook.z;
 float n=textureLod(sNoise,root*.0016,0.).r,w=4.6+2.2*fract(aBow.z*3.7),push=0.,down=0.;
 for(int i=ZERO;i<${MAX_GUSTS};i++){vec4 G=uGust[i];
  if(G.y>.002){float a=answer((G.x-root.x-root.y*.5+(n-.5)*190.)/G.z,w)*G.y*(.35+1.3*n);push+=a;down+=abs(a);}
  vec4 B=uBlow[i];if(B.w>.002){vec2 d=(root-B.xy)*vec2(1.,1.7);float l=length(d);float a=answer((B.z-l)/520.,w)*B.w*exp(-l/(uDoor.z*4.2));push+=a*clamp(d.x/(l+14.)*1.5,-1.,1.);down+=abs(a);}}
 vec4 H=textureLod(sHand,(root-vec2(0.,len*.45)-uHand.xy)*uHand.zw,0.);
 push+=H.x+uBreath*sin(uTime*1.9+root.x*.012+aBow.z)*.07;down+=H.y;
 push*=aBow.w;down=min(down*aBow.w,1.3);
 float lean=aBow.x+push*.55,curl=aBow.y*(1.+.7*H.y)+push*1.15;len*=1.-.18*down-.30*min(H.y,1.);
 // What waits in the grass shoots up when the bloom comes by.
 float up=1.;if(kind>.5&&kind<2.5&&aLook.w>=8.)up=uBloom>0.?smoothstep(0.,.55,uBloom*9.-length(root-uDoor.xy)/uDoor.z-fract(aBow.z*5.1)*.7):0.;len*=mix(.30,1.,up);
 // An arc, tighter towards the tip.
 float at=kind==2.?1.:s;float ks=curl*(.62+.38*at)*at,h=ks*.5;float chord=len*at*(abs(h)<.001?1.:sin(h)/h);
 vec2 p=root+chord*vec2(sin(lean+h),-cos(lean+h));float an=lean+ks;vec2 t=vec2(sin(an),-cos(an)),o=vec2(-t.y,t.x);
 vOpen=1.;vHalf=0.;
 if(kind==2.){
  // A flower's face: turned to us, more or less.
  vOpen=smoothstep(.35,1.,up);
  float size=aRoot.w*mix(.0,1.,smoothstep(0.,.8,up)),flat1=mod(aLook.w,8.)>=3.?1.:mix(.96,.52,fract(aBow.z*2.3));vec2 f=normalize(vec2(t.x*.55+.05,-1.));vec2 g=vec2(-f.y,f.x);
  float e=size+1./uDpr;p+=f*(s*2.-1.)*e*flat1+g*side*e;vUv=vec2(side,s*2.-1.)*e/size;vHalf=size*uDpr;
 }else{
  float turn=abs(cos(aBow.z+s*2.1+push*.6)),wide=kind==0.?aRoot.w*(.42+.58*turn)*(1.-pow(s,2.4))*(.6+.4*min(s*7.,1.)):kind==1.?aRoot.w*(1.-.4*s)*step(.02,up):aRoot.w*(s<.62?.16:.16+.62*sin(3.14159*pow((s-.62)/.38,.8)));
  vHalf=max(wide*.5*uDpr,.01);float e=vHalf/uDpr+.75/uDpr;p+=o*side*e;vUv=vec2(side*e*uDpr/vHalf,s);
 }
 vP=p;vLook=aLook;vSheen=clamp(down*1.15*(.4+n),0.,1.)*(1.-.35*min(H.y,1.));
 vec2 sun=(p-uSun)/uDoor.z;vSun=clamp(1.25-length(sun*vec2(1.,.9))*.125,.25,1.)*(.42+1.0*smoothstep(.30,.72,textureLod(sNoise,root*.00075+.31,0.).r));
 gl_Position=onScreen(p);
}`;

export const MEADOW_FRAGMENT = `${COMMON}${MASK}
in vec2 vUv,vP;in float vHalf,vSheen,vSun,vOpen;flat in vec4 vLook;out vec4 outColor;
float h1(float n){return fract(sin(n*91.7)*43758.5);}
/** One whorl of petals: distance inside (px) and which. */
vec2 whorl(vec2 p,float n,float turn,float reach,float seed,float notch){float r=length(p),f=(atan(p.y,p.x)+turn)/6.2831853*n+n,id=floor(f),u=fract(f)-.5;id=mod(id,n);
 float R=reach*(.86+.14*h1(id+seed))*(1.-notch*exp(-u*u*70.));float e=min((R-r),(.485*sqrt(max(0.,1.-pow(r/R,5.)))-abs(u))*r*6.2831853/n);return vec2(e*vHalf,id+u);}
vec4 flower(vec2 p){float type=floor(mod(vLook.w,8.)),seed=fract(vLook.w)*50.,r=length(p),turn=seed;
 float light=.62+.55*vSun+.16*dot(normalize(p+1e-4),vec2(.5,.6))*r;
 if(type==3.){// A clock: fine rays round a dark heart.
  float f=(atan(p.y,p.x)+turn)/6.2831853*23.+23.,id=mod(floor(f),23.),u=abs(fract(f)-.5),reach=.72+.28*h1(id+seed);float ray=smoothstep(1.1,.2,u*r*.273*vHalf)*step(r,reach);
  float star=smoothstep(.17,.04,length(vec2(u*r*.273,r-reach*.88)));float fluff=smoothstep(1.,.25,r)*.34+ray*.34+star*.62;vec3 c=vec3(.84,.83,.72)*light*1.15;float core=smoothstep(.22,.13,r);return vec4(mix(c,vec3(.10,.08,.03),core),clamp(max(fluff,core*.9),0.,1.));}
 if(vOpen<.25){vec3 c=mix(vec3(.05,.13,.02),type==0.?vec3(.55,.58,.45):type==1.?vec3(.50,.36,.02):vec3(.35,.06,.16),smoothstep(-.2,.9,p.y));return vec4(c*light,smoothstep(1.,1.-1.6/max(vHalf,1.),length(p*vec2(1.7,1.))));}
 float grow=mix(.55,1.,smoothstep(.25,1.,vOpen));
 if(type==0.){vec2 A=whorl(p,17.,turn,grow,seed,0.),B=whorl(p,15.,turn+.2,grow*.97,seed+7.,0.);
  float a=clamp(A.x+.5,0.,1.),b=clamp(B.x+.5,0.,1.);float ua=fract(A.y)-.5+.5;
  vec3 pa=vec3(.80,.82,.74)*(.80+.24*h1(floor(A.y)+seed))*(.86+.14*cos(ua*18.8)),pb=vec3(.42,.47,.40);
  vec3 c=mix(pb,pa,a);c*=mix(vec3(.55,.66,.38),vec3(1.),smoothstep(.22,.62,r))*light*1.1;float al=max(a,b);
  float core=smoothstep(.31,.31-1.4/max(vHalf,1.),r);float dome=sqrt(max(0.,1.-r*r/.1));float bumps=.75+.5*texture(sNoise,p*.9+seed).b;
  c=mix(c*(1.-.35*smoothstep(.46,.30,r)),mix(vec3(.38,.17,.008),vec3(.92,.58,.03),dome*bumps)*light,core);return vec4(c,max(al,core));}
 if(type==1.){vec2 A=whorl(p,5.,turn,grow,seed,.05);float a=clamp(A.x+.5,0.,1.);float cup=smoothstep(.1,.95,r);
  vec3 c=mix(vec3(.42,.27,.005),vec3(.93,.70,.03),cup)*(.82+.25*h1(floor(A.y)+seed));c+=vec3(.75,.72,.40)*smoothstep(.34,.0,length(p-vec2(.34,.38)))*.6;
  c=mix(c,vec3(.45,.42,.03)*(.7+.7*texture(sNoise,p*1.7).b),smoothstep(.30,.18,r));return vec4(c*light,a);}
 vec2 A=whorl(p,5.,turn,grow,seed,.30);float a=clamp(A.x+.5,0.,1.);
 vec3 c=mix(vec3(.62,.13,.33),vec3(.80,.24,.46),smoothstep(.2,1.,r))*(.80+.25*h1(floor(A.y)+seed));c*=.86+.14*cos((fract(A.y)-.5)*34.);c=mix(c,vec3(.80,.66,.70),smoothstep(.24,.12,r));return vec4(c*light,a);}
void main(){
 float kind=vLook.z,a;vec3 c;
 if(kind==2.){vec4 f=flower(vUv);a=f.a;c=f.rgb;}
 else{
  float s=vUv.y,u=vUv.x,tone=vLook.x;a=clamp(vHalf*(1.-abs(u))+.5,0.,1.)*min(1.,vHalf*2.+.12);
  vec3 deep=vec3(.0035,.014,.0025),body=mix(vec3(.020,.078,.012),vec3(.078,.185,.018),tone),tip=mix(vec3(.105,.250,.034),vec3(.36,.52,.085),tone);
  float dry=smoothstep(.90,.96,vLook.w)*step(kind,.5);body=mix(body,vec3(.16,.13,.045),dry);tip=mix(tip,vec3(.46,.38,.17),dry);
  c=mix(deep,body,smoothstep(.02,.52,s));c=mix(c,tip,smoothstep(.38,1.,s)*(.25+.75*vSun));
  // Folded along the middle: one half to the light, the other in its own shade.
  float half1=clamp(u*(fract(vLook.w*7.3)<.5?-1.:1.),-1.,1.);c*=1.+.38*half1*smoothstep(.8,2.2,vHalf*2.);
  if(kind==3.){float ear=smoothstep(.60,.66,s);float grains=.55+.75*texture(sNoise,vec2(u*.16+vLook.w,s*2.4)).b;c=mix(c,mix(vec3(.10,.115,.035),vec3(.33,.33,.13),vSun)*grains,ear);a*=mix(1.,.55+.6*grains,ear);}
  c*=.40+.95*vSun;
  // Bent over it shows its back to the sky.
  c=mix(c,c*1.35+vec3(.075,.100,.055)*(.4+vSun),vSheen*smoothstep(.2,.8,s));
 }
 vec2 q=toDoor(vP);float under=smoothstep(uDoor.y+uDoor.z*.55,uDoor.y+uDoor.z*1.1,vP.y);
 c+=(c*2.2+.012)*FIRE*fan(vec3(q.x,-.6,.5+max(-q.y-.9,0.)*2.4),.16)*under*1.5;
 c*=vLook.y*smoothstep(uFoot.y,uFoot.x,vP.y);
 a*=1.-man(vP);if(a<.004)discard;
 outColor=vec4(finish(c)*a,a);
}`;
