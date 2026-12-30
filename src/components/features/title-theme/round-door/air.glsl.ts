/** What moves through the air: warm light round the door, rings from the chimney, petals and dandelion seeds. */
import { COMMON, MASK } from "./common.glsl";

export const GLOW_VERT = `${COMMON}
out vec2 vQ;void main(){vQ=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*3.;gl_Position=onScreen(uDoor.xy+vec2(vQ.x,-vQ.y)*uDoor.z);}`;
export const GLOW_FRAGMENT = `${COMMON}${MASK}
in vec2 vQ;out vec4 outColor;
void main(){float r=length(vQ);vec2 p=uDoor.xy+vec2(vQ.x,-vQ.y)*uDoor.z;
 float g=uGlow.x*crackAt(vQ)*(.045*exp(-abs(r-.97)*11.)+.010*exp(-abs(r-.97)*3.));
 vec2 o=vQ-vec2(-.25,-.55);g+=uFan.w*(.075*exp(-dot(o,o)*1.1)+.030*exp(-r*1.3))*smoothstep(3.,1.6,r);
 g*=(1.-.6*man(p))*shown(p);outColor=vec4(FIRE*vec3(1.,1.25,1.2)*g*1.9,0.);}`;

/** One ring: x, y, radius, how open we see it · thickness, strength, its age, tilt. */
export const SMOKE_VERT = `${COMMON}
layout(location=0) in vec4 aAt;layout(location=1) in vec4 aBe;out vec2 vS,vAt;out vec4 vBe;out float vOpen;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vS=k*1.9;vBe=aBe;vOpen=aAt.w;float c=cos(aBe.w),s=sin(aBe.w);
 vAt=aAt.xy+mat2(c,s,-s,c)*(vS*vec2(1.,mix(aAt.w,1.,.35)))*aAt.z;gl_Position=onScreen(vAt);}`;
export const SMOKE_FRAGMENT = `${COMMON}${MASK}
in vec2 vS,vAt;in vec4 vBe;in float vOpen;out vec4 outColor;
void main(){vec2 s=vS*vec2(1.,mix(vOpen,1.,.35)/vOpen);float a=atan(s.y,s.x);
 vec4 n=texture(sNoise,vec2(a*.16+vBe.z*.03,length(s)*.23-vBe.z*.09)),m=texture(sNoise,vS*.16+vec2(-vBe.z*.02,vBe.z*.05));
 float loose=smoothstep(.4,3.6,vBe.z);float r=length(s)*(1.+(m.r-.5)*mix(.10,.55,loose));float w=vBe.x*(1.+(n.g-.5)*1.1);
 float d=(r-1.)/w;float ring=exp(-d*d)*(.55+.9*n.r*mix(.6,1.2,loose));ring*=mix(1.,smoothstep(.25,.62,n.b+m.g*.4),loose);
 float al=(ring+exp(-r*r*1.6)*.08*loose)*vBe.y*smoothstep(1.9,1.5,max(abs(vS.x),abs(vS.y)))*(1.-man(vAt));
 vec3 c=mix(vec3(.50,.52,.47),vec3(.96,.93,.82),smoothstep(-.7,.8,s.x*.7-s.y*.6));outColor=vec4(sqrt(c)*al,al);
}`;

/** A petal or a seed: x, y, size, its turn · kind, strength, tumble, light. */
export const SPECK_VERT = `${COMMON}
layout(location=0) in vec4 aAt;layout(location=1) in vec4 aBe;out vec2 vS,vAt;flat out vec4 vBe;out float vPx;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float c=cos(aAt.w),s=sin(aAt.w);vS=k*1.15;vBe=aBe;vPx=aAt.z*uDpr;
 vec2 f=aBe.x>2.5?vec2(1.):vec2(1.,.28+.72*abs(cos(aBe.z)));vAt=aAt.xy+mat2(c,s,-s,c)*(vS*f*aAt.z);gl_Position=onScreen(vAt);}`;
export const SPECK_FRAGMENT = `${COMMON}${MASK}
in vec2 vS,vAt;flat in vec4 vBe;in float vPx;out vec4 outColor;
float line(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){float a;vec3 c;
 if(vBe.x>2.5){// A seed under its parasol, lit through.
  a=0.;for(int i=ZERO;i<11;i++){float t=(float(i)-5.)*.27;vec2 e=vec2(sin(t),-cos(t)*.62)*.92;a=max(a,smoothstep(1.3/vPx,.0,line(vS,vec2(0,.02),e)-.008)*.62);a=max(a,smoothstep(.16,.0,length(vS-e))*.45);}
  a=max(a,smoothstep(1.2/vPx,.0,line(vS,vec2(0,.02),vec2(.03,.78))-.006)*.6);float s=smoothstep(1.2/vPx,.0,length((vS-vec2(.03,.88))*vec2(2.2,1.))-.12);a=max(a,s);c=mix(vec3(.96,.93,.80),vec3(.16,.10,.04),s);
 }else{vec2 p=vS;float w=.52*sqrt(max(0.,1.-p.y*p.y))*(1.-.35*p.y);a=smoothstep(1.2/vPx,-1.2/vPx,abs(p.x)-w);
  c=vBe.x<.5?vec3(.86,.87,.80):vBe.x<1.5?vec3(.93,.70,.05):vec3(.78,.24,.45);c*=.72+.30*sin(vBe.z)+.18*p.x;c*=1.-.25*smoothstep(.2,1.,p.y);}
 a*=vBe.y*(1.-man(vAt));if(a<.004)discard;outColor=vec4(finish(c*vBe.w)*a,a);
}`;
