/**
 * Dust as volume, in picture pixels (y down). VOLUME makes the 3D billow texture once, slice by slice;
 * MASS adds up roughly how much dust hangs where (small, with mips), so deep parts lie in soft shadow;
 * DUST walks through each ball of dust, worn away by billows that turn with it in depth.
 */

const HEAD = `#version 300 es
precision highp float;
precision mediump sampler3D;
#define ZERO int(min(uRes.x,0.))
#define PIC vec2(2560.,1440.)
uniform vec2 uRes;
`;

export const VOLUME_FRAG = `${HEAD}uniform float uSlice;out vec4 o;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float billow(vec3 p,float per){vec3 i=floor(p),f=fract(p);float d=1.;
 for(int z=ZERO-1;z<=1;z++)for(int y=ZERO-1;y<=1;y++)for(int x=ZERO-1;x<=1;x++){vec3 g=vec3(x,y,z),r=g+h33(mod(i+g,per)+per)-f;d=min(d,dot(r,r));}
 return 1.-sqrt(d);}
float soft(vec3 p,float per){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float s=0.;
 for(int k=ZERO;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,g);s+=w.x*w.y*w.z*h33(mod(i+g,per)+per*3.).x;}return s;}
void main(){vec3 u=vec3(gl_FragCoord.xy/uRes,uSlice);
 float a=.56*billow(u*4.,4.)+.29*billow(u*8.,8.)+.15*billow(u*16.,16.),b=.5*soft(u*4.,4.)+.3*soft(u*8.,8.)+.2*soft(u*16.,16.);
 o=vec4(smoothstep(.12,.8,a),smoothstep(.22,.78,b),0,1);}`;

export const DUST_VERT = `#version 300 es
in vec4 aBox;in vec4 aLook;in vec4 aTone;in vec4 aRoll;uniform highp vec2 uRes;out vec2 vQ,vP;flat out vec4 vLook,vTone;flat out vec3 vAt;flat out vec3 vScale;flat out vec2 vLod;flat out float vCore;flat out mat3 vTurn;
void main(){vCore=aRoll.w>1.5?1.:clamp(1.3-.767*aLook.w,.3,1.); // a worn puff fills only its core
 vQ=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*vCore;vLook=aLook;vTone=aTone;vP=aBox.xy+vQ*aBox.zw;
 float c=cos(aLook.x),s=sin(aLook.x),d=cos(aRoll.x),e=sin(aRoll.x);
 vTurn=mat3(1,0,0,0,d,e,0,-e,d)*mat3(c,s,0,-s,c,0,0,0,1);
 vAt=fract(aLook.y*vec3(1.,7.31,13.7));vScale=aRoll.yzw;vLod=log2(aRoll.yz*64.*2560./(aBox.z*uRes.x))+.2;
 gl_Position=vec4(vP.x/1280.-1.,1.-vP.y/720.,0,1);}`;

export const MASS_FRAG = `${HEAD}in vec2 vQ,vP;flat in vec4 vLook,vTone;out vec4 o;
void main(){float r=dot(vQ,vQ);if(r>1.)discard;o=vec4((1.-r)*(1.-r)*vLook.z*(1.-.8*vLook.w)*.3,0,0,1);}`;

export const DUST_FRAG = `${HEAD}uniform sampler3D uVolume;uniform sampler2D uMass,uMask;uniform vec3 uWarm;
in vec2 vQ,vP;flat in vec4 vLook,vTone;flat in vec3 vAt;flat in vec3 vScale;flat in vec2 vLod;flat in float vCore;uniform float uSteps;flat in mat3 vTurn;out vec4 o;
float thick(vec3 p,float fine){float in_=(1.-length(p))*1.5-.26-vLook.w*1.15;if(in_<-.7)return -1.;vec3 q=vTurn*p;vec2 n=textureLod(uVolume,q*vScale.x+vAt,vLod.x).rg;
 float b=mix(n.r,n.g,max(.16+.5*vLook.w,.85*vScale.z));if(fine>0.)b+=(textureLod(uVolume,q*vScale.y+vAt.zxy,vLod.y).r-.5)*fine;
 return in_+(b-.5)*mix(1.25,.8,vScale.z);}
float over(vec2 d,float lod){vec2 s=(vP+d)/PIC;return textureLod(uMass,vec2(s.x,1.-s.y),lod).r;}
void main(){float r=dot(vQ,vQ)/(vCore*vCore);if(r>.98)discard;float hide=vTone.z<.5?1.-texture(uMask,vP/PIC).g:1.;if(hide<.01)discard;
 if(vScale.z>1.5){float u=vQ.x*vTurn[0][0]*.5+.5,v=vQ.y-(vAt.y*1.1-.35)*u*u,n=textureLod(uVolume,vec3(u*.4-vLook.w*.4,v*.3,0)+vAt,vLod.x).r;
  float a=smoothstep(1.,.0,abs(v)/mix(.22,.95,sqrt(u)))*pow(1.-u,.8)*smoothstep(0.,.04,u)*smoothstep(.05+.45*u,.6+.25*u,n+.25)*2.6;
  a=min(a,1.)*vLook.z*hide;o=vec4((vec3(.2,.335,.375)+uWarm*vTone.x*.34)*a,a);return;}
 float N=uSteps*mix(1.,.5,vScale.z);const vec3 L=vec3(-.36,-.8,.48);
 float z=sqrt(1.-r)*vCore,dz=2.*z/N,jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),T=1.,sun=0.,sum=0.;
 for(float i=float(ZERO);i<N;i++){vec3 p=vec3(vQ,z-(i+jit)*dz);float d=thick(p,.4);if(d<=0.)continue;
  float a=1.-exp(-min(d*2.2,1.)*dz*mix(6.,1.6,vScale.z)),up=vScale.z>.8?.35:clamp(thick(p+L*.3,0.),0.,1.);
  sun+=T*a*exp(-up*2.1);sum+=T*a;T*=1.-a;if(T<.03)break;}
 if(sum<.004)discard;
 float deep=over(vec2(-14,-46),1.)*.9+over(vec2(-30,-120),2.5)*1.1;
 float lit=(.16+.84*sun/sum)*exp(-deep*.42)*(.9-.16*vQ.y);
 vec3 c=mix(vec3(.036,.108,.142),vec3(.212,.365,.41),lit)*vTone.y+uWarm*vTone.x*(.3+.7*lit)*.36;
 float a=(1.-T)*vLook.z*hide;o=vec4(c*a,a);}`;
