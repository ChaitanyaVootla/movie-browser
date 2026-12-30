/** GLSL for the chain, the letters it is wound through, what flies off, and the still behind. Layer px everywhere, y down, z towards the visitor. */
import { GLSL_COMMON } from "../kit";

/** Window px at z = 0 stay where they are; everything else is seen from an eye `uEye.z` px in front of the page. */
export const VIEW = `
uniform vec2 uView;uniform vec3 uEye;
vec4 seen(vec3 p){float w=(uEye.z-p.z)/uEye.z;vec2 s=uEye.xy*w+(p.xy-uEye.xy);
 return vec4(s.x/uView.x*2.-w,w-s.y/uView.y*2.,1.0408*w-.1633,w);}`;

/** The still's own grass and people: dark where the photograph is dark. \`uStill\` = its box on the layer. The gust bends blades, never the men. */
export const STILL = `
uniform sampler2D uPhoto;uniform vec4 uStill;uniform float uCrest;uniform vec4 uGust;uniform vec2 uMen;
float sway(vec2 q){float h=clamp((uCrest-q.y)/.1,0.,1.);if(h<=0.||uGust.x==0.)return 0.;
 float d=abs(q.x-uGust.y)*1.78,front=uGust.z*1.5,behind=front-d;
 float push=behind>0.?exp(-behind*2.3)*(1.-exp(-behind*14.)):0.;
 float wave=push*(.62+.38*sin(behind*21.+q.x*60.))*sign(q.x-uGust.y+1e-4)+uGust.w*(.55+.45*sin(q.x*23.-uGust.z*3.1)+.18*sin(q.x*97.-uGust.z*9.));
 float keep=1.-smoothstep(uMen.x-.02,uMen.x,q.x)*(1.-smoothstep(uMen.y,uMen.y+.02,q.x));
 return uGust.x*wave*keep*pow(h,1.45)*.03;}
vec3 photo(vec2 q){return texture(uPhoto,vec2(q.x-sway(q),q.y)).rgb;}
float skyAt(vec2 q){return smoothstep(.34,.66,photo(q).r);}`;

export const LETTER_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 iAt;layout(location=1) in vec3 iAcross;layout(location=2) in vec3 iDown;layout(location=3) in vec4 iPart;layout(location=4) in vec2 iWho;
${VIEW}
uniform mat4 uSun;uniform float uShell;
out vec2 vUv;out vec3 vShade;out vec3 vNor;out vec3 vAt;flat out float vWho;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 n=normalize(cross(iAcross,iDown));vec3 p=iAt+iAcross*c.x+iDown*c.y-n*uShell*iWho.y;
 vUv=iPart.xy+iPart.zw*c;vWho=iWho.x;vNor=n;vAt=p;vShade=(uSun*vec4(p+n*.6,1.)).xyz*.5+.5;gl_Position=seen(p);}`;

/** uPass 0 = depth only (alpha to coverage), 1 = only the shadows on the page's own logo, 2 = the letter itself, 3 = its thickness. */
export const LETTER_FRAG = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec2 vUv;in vec3 vShade;in vec3 vNor;in vec3 vAt;flat in float vWho;
uniform sampler2D uLogo;uniform sampler2D uWho;uniform sampler2DShadow uShade;uniform int uPass;uniform vec4 uFlash;uniform vec3 uKeyDir;uniform float uSoft;
out vec4 o;
float shadow(){float a=0.;vec2 t=vec2(1.)/vec2(textureSize(uShade,0));
 for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*uSoft,b=float(i)*2.39996;a+=texture(uShade,vec3(vShade.xy+vec2(cos(b),sin(b))*r*t,vShade.z-.002));}return 1.-a/12.;}
void main(){vec4 l=texture(uLogo,vUv);float mine=abs(texture(uWho,vUv).r*255.-vWho)<.5?1.:0.;float a=l.a*mine;
 if(uPass==0){o=vec4(a);return;}
 if(a<.004)discard;
 float sh=shadow();
 if(uPass==1){a*=sh*.64;o=vec4(vec3(.05,.006,.008)*a,a);return;}
 vec3 flash=vec3(0);if(uFlash.w>0.){vec3 d=uFlash.xyz-vAt;float m=length(d);flash=vec3(1.,.8,.5)*uFlash.w*.5/(1.+m*m*1.4e-5);}
 if(uPass==3){float up=.5+.5*dot(vNor,uKeyDir);o=vec4((vec3(.2,.13,.125)*up+flash*.1)*a,a);return;}
 float tilt=clamp(1.+(dot(normalize(vNor),vec3(uKeyDir.xy,0.)))*.75,.45,1.);
 vec3 c=l.rgb/max(l.a,.01)*mix(1.,.2,sh*.8)*tilt+flash*.05;o=vec4(min(c,1.)*a,a);}`;

export const BIT_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 iAt;layout(location=1) in vec4 iColor;layout(location=2) in vec3 iTrail;
${VIEW}
out vec2 vC;out vec4 vColor;out float vHard;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float l=length(iTrail.xy);vec2 t=l>.01?iTrail.xy/l:vec2(1,0);
 vec3 p=iAt.xyz;p.xy+=t*c.x*(iAt.w+l*.5)+vec2(-t.y,t.x)*c.y*iAt.w;vC=c;vColor=iColor;vHard=iTrail.z;gl_Position=seen(p);}`;

export const BIT_FRAG = `#version 300 es
precision highp float;in vec2 vC;in vec4 vColor;in float vHard;out vec4 o;
void main(){float d=1.-dot(vC,vC);if(d<=0.)discard;float a=mix(d*d,smoothstep(0.,.5,d),vHard);o=vColor*a;}`;

export const FULL_VERT = `#version 300 es
out vec2 vQ;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vQ=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;

/** The photograph itself, under the page's own fades: the grass bends, the sky darkens under the strain and flares when the chain goes. The men stay as they are. */
export const STILL_FRAG = `#version 300 es
precision highp float;in vec2 vQ;out vec4 o;
uniform vec4 uCrop;uniform vec2 uMood;uniform vec4 uMuzzle;uniform float uTime;
${GLSL_COMMON}
${STILL}
void main(){vec2 q=mix(uCrop.xy,uCrop.zw,vQ);vec3 c=photo(q);float sky=smoothstep(.3,.72,c.r);
 vec2 m=(q-vec2((uMen.x+uMen.y)*.5,uCrest-.11))*vec2(1.78,1.);float d=length(m*vec2(.86,1.));
 // Strain: the red closes in and goes dark from the edges.
 c*=mix(1.,mix(.86,.34,smoothstep(.15,.95,d)),uMood.x*sky);
 // The flare: white-hot behind the two men, orange further out, breaking up in the cloud.
 float puff=.55+.9*fbm(vec3(m*vec2(3.,6.5),uTime*.6));
 float f=uMood.y*(exp(-d*d*16.)*1.5+exp(-d*3.3)*1.15*puff);
 vec3 glow=1.-exp(-f*vec3(1.6,1.15*f,.5*max(0.,f-.3)));c=mix(c,1.-(1.-c)*(1.-glow),sky);
 // The horizon burns through the grass tips.
 c+=vec3(.5,.13,.02)*uMood.y*exp(-abs(q.y-uCrest+.012)*70.)*exp(-d*1.1)*sky;
 // The shot, at the pistol: behind the man's hand, in front of the sky.
 if(uMuzzle.z>0.){vec2 z=(q-uMuzzle.xy)*vec2(1.78,1.);float r=length(z),a=atan(z.y,z.x);
  float star=pow(abs(cos(a*2.5+.7)),14.)*exp(-r*26.)+exp(-r*r*1900.)*1.6+exp(-r*17.)*.55;
  c+=mix(.12,1.,sky)*vec3(1.,.8,.5)*uMuzzle.z*star;}
 o=vec4(min(c,1.),1.);}`;
