/** The iron on the GPU: rust, worn saddles, snow, the lamp on the title and the red wall of the sky. */
import { GLSL_COMMON } from "../kit";
import { STILL, VIEW } from "./shaders";

export const IRON_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;layout(location=2) in vec3 aInfo;
layout(location=3) in vec3 iAt;layout(location=4) in vec3 iAlong;layout(location=5) in vec3 iFace;layout(location=6) in vec4 iState;layout(location=7) in vec3 iKind;
${VIEW}
uniform mat4 uSun;uniform float uDark;
out vec3 vLocal;out vec3 vNor;out vec3 vAt;out vec3 vInfo;out vec4 vState;out vec3 vKind;out vec3 vShade;flat out mat3 vTurn;
void main(){
 vec3 p=aPos,n=aNor;float open=iState.y;
 // The weld parts: each half swings away round the middle of the other side, one a little out of the plane.
 if(open>0.&&aInfo.x!=.5){float half_=aInfo.x<.5?1.:-1.;float reach=smoothstep(.0,.34,abs(aInfo.x-.5));float a=open*half_*reach*.62;vec2 o=vec2(0.,.24);
  float c=cos(a),s=sin(a);p.xy=mat2(c,s,-s,c)*(p.xy-o)+o;n.xy=mat2(c,s,-s,c)*n.xy;p.z+=open*reach*half_*.09;}
 vec3 up=cross(iFace,iAlong);
 vTurn=mat3(iAlong,up,iFace);vec3 w=iAt+vTurn*p*iKind.x;
 vNor=vTurn*n;vAt=w;vLocal=aPos;vInfo=aInfo;vState=iState;vKind=iKind;
 vec4 sun=uSun*vec4(w+vNor*1.2,1.);vShade=sun.xyz*.5+.5;
 // What has sunk away casts nothing.
 gl_Position=uDark>.5?(iKind.z<.4?vec4(2.,2.,2.,1.):uSun*vec4(w,1.)):seen(w);}`;

export const DARK_FRAG = `#version 300 es
precision lowp float;out vec4 o;void main(){o=vec4(1);}`;

export const IRON_FRAG = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vLocal;in vec3 vNor;in vec3 vAt;in vec3 vInfo;in vec4 vState;in vec3 vKind;in vec3 vShade;flat in mat3 vTurn;
uniform vec3 uKeyDir;uniform vec3 uKey;uniform vec3 uSkyAt;uniform vec3 uSkyColor;uniform vec4 uFlash;uniform vec2 uTitle;uniform float uTime;uniform float uPx;uniform float uHasPhoto;
uniform sampler2DShadow uShade;uniform vec2 uView;uniform vec3 uEye;uniform vec4 uGround;
out vec4 o;
#define ZERO min(int(uTime),0)
${GLSL_COMMON}
${STILL}
// Value and slope of the noise, so that the relief is smooth however small the link is drawn.
vec4 slope(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),d=6.*f*(1.-f);
 vec4 x=fract((i.x+vec4(0,1,0,1))*.1031),y=fract((i.y+vec4(0,0,1,1))*.1031);vec2 z=fract((i.z+vec2(0,1))*.1031);vec4 a=hash4(x,y,z.x),b=hash4(x,y,z.y);
 vec4 h=mix(a,b,u.z),k=(b-a)*d.z;vec2 q=mix(h.xz,h.yw,u.x);
 return vec4(mix(q.x,q.y,u.y),mix(h.y-h.x,h.w-h.z,u.y)*d.x,(q.y-q.x)*d.y,mix(mix(k.x,k.y,u.x),mix(k.z,k.w,u.x),u.y));}
// The ground under a point at depth z (view.ts), y down. uGround: crest y, crest z, height of the still, size of a tuft.
float soil(float z){float n=max(0.,z-uGround.y)/uGround.z,k=uEye.z/max(40.,uEye.z-z);return uEye.y+(uGround.x+uGround.z*(.12*n+.09*n*n)-uEye.y)/k;}
float lit(vec3 s){if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.;vec2 t=vec2(1.)/vec2(textureSize(uShade,0));
 for(int i=ZERO;i<4;i++){vec2 d=vec2(float(i&1)-.5,float(i>>1)-.5)*1.7;a+=texture(uShade,vec3(s.xy+d*t,s.z-.0025));}return a*.25;}
void main(){
 vec2 at=vec2(gl_FragCoord.x/uPx,uView.y-gl_FragCoord.y/uPx),u=(at-uStill.xy)/uStill.zw;
 vec3 q=vLocal+vState.x*31.7;
 // How many device px a link has: small ones keep only the broad forms.
 float fine=smoothstep(18.,95.,vKind.x*uPx*uEye.z/max(60.,uEye.z-vAt.z));
 // Old rust: dark mill skin, brown crust, orange where water stood, black pits.
 vec4 c1=slope(q*4.6+3.),c2=slope(q*vec3(10.,11.,10.)+9.);float grit=mix(.5,vnoise(q*24.),fine*.8);
 float broad=vnoise(q*2.3)*.55+c1.x*.45,crust=c2.x*.65+c1.x*.35;
 float pits=smoothstep(.62,.84,c2.x*.62+grit*.38);
 float dust=mix(.5,vnoise(q*51.),smoothstep(70.,190.,vKind.x*uPx*uEye.z/max(60.,uEye.z-vAt.z)));
 vec3 c=mix(vec3(.062,.024,.013),vec3(.16,.053,.017),smoothstep(.15,.85,broad));
 c=mix(c,vec3(.42,.14,.032),smoothstep(.42,.82,grit*.5+c2.x*.35+dust*.15)*.62);
 c*=.5+.55*grit+.5*dust;c=mix(c,vec3(.014,.007,.005),pits*.6);
 float wear=vInfo.y*smoothstep(.12,.6,vInfo.y+.3*(crust-.5));
 c=mix(c,vec3(.25,.19,.155),wear*.7);
 float rough=mix(.66,.38,wear),metal=wear*.8+.08*(1.-pits);
 vec3 n=normalize(vNor),ln=transpose(vTurn)*n;
 vec3 g=c1.yzw*4.6*.05+c2.yzw*10.*mix(.012,.02,fine);g-=ln*dot(g,ln);n=normalize(vTurn*(ln-g*(1.-wear*.6)*1.1));
 vec3 v=normalize(vec3(uEye.xy,uEye.z)-vAt);
 float nv=max(dot(n,v),.04);
 // Snow lies on what faces up, thicker in the hollows.
 float snow=smoothstep(.0,.3,vState.z*1.2-.7+(-n.y-.55)*1.05+(c1.x-.5)*.8+(grit-.5)*.3)*step(.02,vState.z)*.9;
 c=mix(c,vec3(.6,.57,.6),snow);rough=mix(rough,.9,snow);metal*=1.-snow;
 float sky=vInfo.z;
 vec3 f0=mix(vec3(.035),c,metal);float a=rough*rough,a2=a*a;
 // How far out over the red field we are: there the lamp fades and the sky takes over.
 float field=smoothstep(uTitle.x,uTitle.y,vAt.x);
 vec3 key=uKey*mix(1.,.46,field);
 float nl=max(dot(n,uKeyDir),0.),sh=nl>0.?lit(vShade):0.;vec3 h=normalize(uKeyDir+v);float nh=max(dot(n,h),0.);
 float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)),G=1./(4.*mix(nl,1.,a*.5)*mix(nv,1.,a*.5)+.001);
 vec3 F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
 vec3 light=(c*(1.-metal)/3.1416+min(D,12.)*G*F)*key*3.3*nl*sh;
 // The sky: a wall of red behind and to the right.
 vec3 s=normalize(uSkyAt-vAt);float wrap=max(0.,(dot(n,s)+.42)/1.42);float near=mix(.4,1.,field);
 light+=(c*(1.-.55*snow)+.02)*uSkyColor*wrap*wrap*near*sky*1.7;
 vec3 r=reflect(-v,n);float glance=pow(1.-nv,2.4);
 // In front of the black ground only what faces up catches the sky.
 float low=smoothstep(uCrest-.02,uCrest+.04,u.y);glance*=mix(1.,smoothstep(-.1,.75,-n.y),low);wrap*=mix(1.,smoothstep(-.6,.5,-n.y),low);
 light+=uSkyColor*(glance*(.12+.8*wrap)*mix(.3,.9,near)+wear*.4*smoothstep(-.1,.8,dot(r,s)))*sky*mix(.5,1.,field)*(1.-snow*.75);
 light+=c*vec3(.15,.105,.1)*sky*(.62-.38*n.y);
 // A shot, a spark: light from one point.
 if(uFlash.w>0.){vec3 d=uFlash.xyz-vAt;float l=length(d);light+=(c+.05*(1.-rough))*vec3(1.,.68,.36)*uFlash.w*max(dot(n,d/l),0.)*4.6/(1.+l*l*1.4e-5);}
 // The torn weld is white-hot for a moment.
 float tear=min(vInfo.x,1.-vInfo.x);if(vInfo.x!=.5){float t=vState.w*exp(-tear*30.);light+=vec3(1.5*t,.42*t*t,.09*t*t*t);}
 light=light*(2.51*light+.03)/(light*(2.43*light+.59)+.14);
 float alpha=vKind.z;
 // Tufts we only see as black against black hide the lowest part of what lies in the grass.
 float tufts=step(1.5,vKind.y),blades=min(1.,vKind.y-2.*tufts),under=soil(vAt.z)-vAt.y;if(tufts>.5&&under<uGround.w*1.5){float b=vnoise(vec3(vAt.x*.55+under*.15,vAt.z*.05,3.)),t=vnoise(vec3(vAt.x*.09,vAt.z*.08,9.));
  alpha*=smoothstep(-1.4,1.4,under-uGround.w*(b*b*1.5*(.4+t)-.05));light*=mix(.3,1.,smoothstep(-.4,2.6,under/uGround.w));}
 if(blades>0.&&uHasPhoto>.5){
  // On the crest the photograph's own blades stand in front, and the ground hides what is driven into it.
  float over=skyAt(u)*(1.-smoothstep(uCrest-.012,uCrest+.006,u.y));
  alpha*=mix(1.,over,blades);
 }
 if(alpha<.02)discard;
 o=vec4(pow(clamp(light,0.,1.),vec3(1./2.2))*alpha,alpha);}`;
