/** The shaders around a prop's own materials: `solidFrag(own)` wants `vec3 around(vec3 r,float lod)` and `void look(inout Look l)`. */
import { FRAG, VERT } from "../ring-mail/gl";

const SEEN = `
uniform vec4 uCam;     // focal length (css px), how far the eye is from the thing (m), horizon and middle of the still (css px)
uniform vec3 uEyeAt;   // the eye, metres
uniform vec4 uSunView[3]; uniform vec3 uSunW;
vec4 seen(vec3 w){
  float z=uEyeAt.z-w.z; vec2 q=vec2(uCam.w,uCam.z)*z+vec2(w.x-uEyeAt.x,uEyeAt.y-w.y)*uCam.x;
  vec2 c=(q-uArea.xy*z)/uArea.zw*2.-z; return vec4(c.x,-c.y,z*1.0101-.40,z);
}
vec3 fromSun(vec3 w){vec4 q=vec4(w,1.);return vec3(dot(uSunView[0],q),dot(uSunView[1],q),dot(uSunView[2],q));}
`;

export const BONES = 6;
/** A mesh (solid.ts). uFlat: as the sun sees it. uKeys: how deep each key is pressed (material 3). */
const BODY = `${VERT}${SEEN}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN; layout(location=2) in vec4 aUv; layout(location=3) in vec2 aLook;
uniform vec4 uBone[${BONES * 3}]; uniform vec4 uKeys[4];
vec3 row(vec3 v,int b,float w){vec4 q=vec4(v,w);return vec3(dot(uBone[b*3],q),dot(uBone[b*3+1],q),dot(uBone[b*3+2],q));}
vec3 own(){vec3 p=aAt;int k=int(fract(aLook.x)*100.+.5);if(k>0&&k<17)p.z-=uKeys[(k-1)/4][(k-1)%4]*.011;return p;}
`;
export const FLAT_VERT = `${BODY}
void main(){gl_Position=vec4(fromSun(row(own(),int(aLook.y+.5),1.)),1.);}`;
export const FLAT_FRAG = `#version 300 es
precision mediump float; void main(){}`;

export const SOLID_VERT = `${BODY}
out vec3 vW; out vec3 vN; out vec3 vP; out vec3 vO; out vec4 vUv; flat out vec2 vLook; flat out vec3 vR0; flat out vec3 vR1; flat out vec3 vR2;
void main(){
  int b=int(aLook.y+.5); vec3 p=own(); vW=row(p,b,1.); vN=row(aN,b,0.); vP=p; vO=aN; vUv=aUv; vLook=aLook;
  vR0=uBone[b*3].xyz; vR1=uBone[b*3+1].xyz; vR2=uBone[b*3+2].xyz; gl_Position=seen(vW);
}`;

const SHADOW = `
uniform highp sampler2DShadow uShade; uniform vec3 uSunC,uSkyC,uGroundC;
/** 1 in the sun; \`soft\` = how wide the edge is, metres. */
float sunAt(vec3 w,float soft,float off){
  vec3 q=fromSun(w); q.z-=off; q=q*.5+.5; float s=0.,r=soft*length(uSunView[0].xyz)*.5;
  for(int i=ZERO;i<8;i++){float a=float(i)*2.4+.7,d=sqrt((float(i)+.5)/8.);s+=textureLod(uShade,vec3(q.xy+vec2(cos(a),sin(a))*d*r,min(q.z,.999)),0.);}
  return s/8.;
}
`;

export const BOXES = 14;
export const solidFrag = (own: string): string => `${FRAG}${SEEN}${SHADOW}
in vec3 vW; in vec3 vN; in vec3 vP; in vec3 vO; in vec4 vUv; flat in vec2 vLook; flat in vec3 vR0; flat in vec3 vR1; flat in vec3 vR2;
uniform vec4 uBox[${BOXES * 2}]; uniform vec4 uRoot[3];
struct Look { int kind; float which; vec3 col; float rough; float metal; vec3 glow; vec3 dent; float cav; float edge; float sun; float dim; vec4 haze; float hold; };
${own}
/** How open a place lies between the boxes the thing is made of. */
float open_(vec3 w,vec3 n){
  vec3 d=w-vec3(uRoot[0].w,uRoot[1].w,uRoot[2].w); float k=1./dot(uRoot[0].xyz,uRoot[0].xyz);
  vec3 q=(uRoot[0].xyz*d.x+uRoot[1].xyz*d.y+uRoot[2].xyz*d.z)*k, m=(uRoot[0].xyz*n.x+uRoot[1].xyz*n.y+uRoot[2].xyz*n.z)*sqrt(k);
  float a=1.;
  for(int s=ZERO;s<3;s++){
    float h=s==0?.012:s==1?.05:.17,near=h; vec3 e=q+m*h;
    for(int i=ZERO;i<${BOXES};i++){vec3 g=abs(e-uBox[i*2].xyz)-uBox[i*2+1].xyz;near=min(near,length(max(g,0.))+min(max(g.x,max(g.y,g.z)),0.));}
    a*=mix(s==0?.55:.38,1.,clamp(near/h,0.,1.));
  }
  return a*mix(.45,1.,smoothstep(0.,.22,w.y));
}
void main(){
  vec3 n=normalize(vN),v=normalize(uEyeAt-vW); if(dot(n,v)<-.05) n=-n;
  Look l; l.kind=int(floor(vLook.x)); l.which=fract(vLook.x)*100.; l.col=vec3(.2); l.rough=.5; l.metal=0.; l.glow=vec3(0.); l.dent=vec3(0.); l.cav=1.; l.sun=1.; l.dim=1.; l.haze=vec4(0.); l.hold=1.;
  l.edge=min(vUv.z-abs(vUv.x),vUv.w-abs(vUv.y)); look(l);
  vec3 g=vec3(dot(vR0,l.dent),dot(vR1,l.dent),dot(vR2,l.dent)); vec3 b=normalize(n-g+n*dot(g,n));
  float ao=open_(vW,n)*l.cav,sh=l.sun>0.?sunAt(vW+n*.012,.018,.0025):0.,nl=max(0.,dot(b,uSunW))*sh*smoothstep(-.02,.1,dot(n,uSunW))*l.sun;
  vec3 h=normalize(uSunW+v); float a=max(.03,l.rough*l.rough),nh=max(0.,dot(b,h)),k=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*k*k),nv=max(.04,dot(b,v));
  vec3 f0=mix(vec3(.04),l.col,l.metal),F=f0+(max(vec3(1.-l.rough),f0)-f0)*pow(1.-nv,5.);
  vec3 c=l.col*(1.-l.metal)*(uSunC*nl+mix(uGroundC,uSkyC,.5+.5*b.y)*ao);
  c+=min(uSunC*nl*(f0+(1.-f0)*pow(1.-max(0.,dot(h,v)),5.))*D*.25/mix(1.,nv,.6),vec3(3.));
  c+=around(reflect(-v,b),l.rough*6.5)*F*ao*mix(1.,.75,l.rough);
  outColor=show(mix((c+l.glow)*l.dim,l.haze.rgb,l.haze.a),l.hold);
}`;

/** What of the ground behind a page's place lies in the shadow: for the prop's own picture of the ground. */
export const groundFrag = (own: string): string => `${FRAG}${SEEN}${SHADOW}
/** The ground's place under a css px, metres. */
vec3 groundAt(vec2 p){float k=max(p.y-uCam.z,1.)/uEyeAt.y;return vec3((p.x-uCam.w)/k+uEyeAt.x,0.,uEyeAt.z-uCam.x/k);}
${own}`;

export const DUST_VERT = `${VERT}${SEEN}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aHow;
out vec2 vQ; out vec4 vHow; out vec2 vS;
void main(){
  vec2 q=vec2(float(0x34>>gl_VertexID&1),float(0x26>>gl_VertexID&1))*2.-1.; vQ=q; vHow=aHow;
  vec4 c=seen(aAt.xyz); float r=max(aAt.w*uCam.x,1.1*c.w); c.xy+=q*vec2(r,r)*2./uArea.zw; gl_Position=c; vS=(c.xy/c.w*vec2(.5,-.5)+.5)*uArea.zw+uArea.xy;
}`;
export const DUST_FRAG = `${FRAG}
in vec2 vQ; in vec4 vHow; in vec2 vS; uniform vec3 uDustC;
void main(){
  float r=length(vQ); vec4 t=texture(uRelief,vQ*.22+vHow.y*7.+vHow.w*.03),f=texture(uRelief,vQ*.55+vHow.y*3.);
  float a=vHow.z>.5?smoothstep(1.,.55,r):smoothstep(.0,1.5,.70-r+(t.r-.5)*2.6+(f.r-.5)*1.8)*smoothstep(1.,.1,r)*.55;
  a*=vHow.x*smoothstep(-4.,10.,roomAt(vS).y)*mix(.04,1.,smoothstep(4.,44.,roomAt(vS).x));
  outColor=show(uDustC*(vHow.z>.5?.55:.8+.5*(t.r-.5)-.25*vQ.y),a);
}`;
