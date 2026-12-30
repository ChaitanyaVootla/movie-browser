/** The sunken place: the photograph as a far, bent window in pure black, the title's letters as slabs in it, and the dust that shows he falls. */
import { NOISE } from "./gl";

/** All of the hero. At depth 0 it is the page itself to the eye: the photograph under the page's own fades. */
export const HERO_FS = `#version 300 es
precision highp float;out vec4 o;
uniform vec2 uSize;uniform float uDpr,uDown,uTwist,uTime,uPhone,uWhite;
uniform vec4 uPicture,uVeil; // left, top, width, height; fades: left, bottom, solid, top
uniform vec4 uWindow;        // middle x, y, scale, roll
uniform vec4 uBend;          // tip x, tip y, bulge, edge softness
uniform vec3 uBase,uFoot;uniform vec2 uFloor; // where the lower fade ends, how strong the upper one is
uniform sampler2D sStill;
${NOISE}
float ease(float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
// The phone's upper fade (.hero-top-scrim): solid at the edge, .55 below the status bar, .25 after 28 px, gone after 64.
float scrim(float y){float s=max(uVeil.w-64.,.1);return y<s?mix(1.,.55,y/s):y<s+28.?mix(.55,.25,(y-s)/28.):mix(.25,0.,min((y-s-28.)/36.,1.));}
void main(){vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;vec2 half_=uPicture.zw*.5;
 vec2 q=(p-uWindow.xy)/uWindow.z;float c=cos(uWindow.w),s=sin(uWindow.w);q=vec2(c*q.x+s*q.y,c*q.y-s*q.x);
 vec2 n=q/half_;n/=max(1.-dot(uBend.xy,n),.2);
 vec2 plain=n*(1.+uBend.z*dot(n,n));float r=length(n*vec2(1.,.8));
 // Stirred: what he sees is drawn round like the tea, least in the middle, where his face is.
 float a=uTwist*r*r*exp(-r*.9)*1.6;c=cos(a);s=sin(a);vec2 m=n*vec2(half_.x/half_.y,1.);m=vec2(c*m.x-s*m.y,s*m.x+c*m.y);n=m*vec2(half_.y/half_.x,1.);
 n*=1.+uBend.z*dot(n,n);
 vec2 uv=n*.5+.5;
 float far=1.-uWindow.z;
 vec3 c0=texture(sStill,clamp(uv,.001,.999)).rgb;
 // The page's fades belong to the near picture; the far one has soft edges of its own.
 float own=1.-ease(uDown*3.2);
 float left=uVeil.x>0.?ease((uv.x*uPicture.z)/uVeil.x):1.;
 vec3 page=mix(uBase,c0,mix(1.,left,own));
 page=mix(page,uBase,own*uFloor.y*(uPhone>.5?scrim(p.y):1.-clamp(p.y/uVeil.w,0.,1.)));
 vec2 e=(1.-abs(plain))*vec2(half_.x/half_.y,1.);float corner=.30*ease(uDown*2.);vec2 z=max(vec2(corner)-e,0.);float edge=min(min(e.x,e.y),corner-length(z)+max(0.,min(e.x,e.y)-corner));
 float inside=smoothstep(0.,max(uBend.w,.0015),edge);
 // Far away it glows like a set left on in a dark room.
 float glow=1.+.30*ease(far*1.4)-.22*far*dot(n,n);
 vec3 dark=mix(uBase,vec3(0),ease(uDown*3.));
 vec3 col=mix(dark,page*glow,inside);
 vec2 out_=max(abs(p-uWindow.xy)-half_*uWindow.z*.9,0.);float halo=length(out_)/(uPicture.w*.30);
 col+=vec3(.085,.052,.030)*ease(uDown*1.6)*exp(-halo*3.4)*(1.-inside);
 col+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)/255.*1.5;
 // The hero's own foot stays, or its edge would show against the page below.
 float foot=ease(1.-(uFloor.x-uVeil.z-p.y)/uVeil.y);
 col=mix(col,mix(uFoot,mix(uFoot,vec3(0),ease(uDown*3.)),uPhone),foot);
 if(uPhone>.5){float end=smoothstep(uSize.y-34.,uSize.y,p.y);col=mix(col,uBase,end);}
 // The camera's flash: everything burns out, then the room is back.
 col=mix(col*(1.+2.5*uWhite)+vec3(.96,.98,1.)*uWhite*uWhite,vec3(.96,.98,1.),step(.995,uWhite));
 o=vec4(clamp(col,0.,1.),1.);}`;

/** A letter is a stack of thin slices, one behind the other. */
export const SLICES = 22;
export const LETTER_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aSlice; // which letter, which slice 0..1 (0 = its face)
uniform vec2 uSize;uniform vec4 uAt[6],uTurn[6],uHalf[6],uBox[6];uniform float uThick;
out vec2 vUv;out float vSlice,vAway,vShown;out vec3 vPos;flat out mat3 vWay;flat out vec4 vCut;
mat3 turn(vec3 a){vec3 c=cos(a),s=sin(a);
 return mat3(c.z,s.z,0,-s.z,c.z,0,0,0,1)*mat3(c.y,0,-s.y,0,1,0,s.y,0,c.y)*mat3(1,0,0,0,c.x,s.x,0,-s.x,c.x);}
void main(){int i=int(aSlice.x);vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;k*=1.02;
 vWay=turn(uTurn[i].xyz);float t=uThick*uTurn[i].w;
 vec3 w=vec3(uAt[i].xyz)+vWay*vec3(k*uHalf[i].xy,-t*aSlice.y);
 float f=1000.,d=(f-w.z)/f;vec2 mid=uSize*.5;vec2 at=mid+(w.xy-mid)/max(d,.05);
 vUv=mix(uBox[i].xy,uBox[i].zw,k*.5+.5);vCut=uBox[i];vSlice=aSlice.y;vAway=uAt[i].w;vShown=uHalf[i].z;vPos=w;
 vec2 ndc=at/uSize*2.-1.;gl_Position=vec4(vec2(ndc.x,-ndc.y)*max(d,.05),0,max(d,.05));}`;

export const LETTER_FS = `#version 300 es
precision highp float;
in vec2 vUv;in float vSlice,vAway,vShown;in vec3 vPos;flat in mat3 vWay;flat in vec4 vCut;out vec4 o;
uniform sampler2D sLogo;uniform vec4 uWindow;uniform float uDown,uWhite;uniform vec2 uSize;uniform vec4 uFade; // where the hero ends: y, ramp
void main(){vec4 t=texture(sLogo,vUv);vec2 in_=step(vCut.xy-.0004,vUv)*step(vUv,vCut.zw+.0004);t*=in_.x*in_.y;if(t.a<.02)discard;
 vec2 e=vec2(.0022,.0056);
 vec2 g=vec2(textureLod(sLogo,vUv-vec2(e.x,0),1.).a-textureLod(sLogo,vUv+vec2(e.x,0),1.).a,textureLod(sLogo,vUv-vec2(0,e.y),1.).a-textureLod(sLogo,vUv+vec2(0,e.y),1.).a);
 vec3 face=vWay*vec3(0,0,1);bool front=vSlice<.001,back=vSlice>.999;
 // A small bevel where the face meets the side.
 vec3 n=front||back?normalize(face*(back?-1.:1.)+vWay*vec3(g,0.)*.55):normalize(vWay*vec3(g+1e-4,0.));
 vec3 to=normalize(vec3(uWindow.xy,-420.)-vPos),cold=normalize(vec3(-.25,-.35,.9));
 float c=max(dot(n,cold),0.),w=max(dot(n,to),0.);
 float near=1./(1.+dot(uWindow.xy-vPos.xy,uWindow.xy-vPos.xy)/(uSize.y*uSize.y*.55));
 vec3 h=normalize(cold+vec3(0,0,1));
 vec3 lost=vec3(.20,.34,.78)*(.09+.95*c*c)+vec3(.55,.75,1.)*.75*pow(max(dot(n,h),0.),18.)+vec3(1.,.62,.34)*1.05*w*near;
 // The farther, the less of him the dark gives back.
 float deep=exp(min(vPos.z,0.)/1300.);lost*=deep;
 vec3 home=t.rgb/max(t.a,.01)*(front?1.:.42+.3*c);
 vec3 col=mix(home,lost,vAway);
 float foot=1.-smoothstep(uFade.x-uFade.y,uFade.x,vPos.y)*vAway;
 col=mix(col,vec3(1),uWhite*.6);
 float a=t.a*vShown*foot;o=vec4(col*a,a);}`;

/** Dust that hangs in the dark: he falls past it. */
export const DUST = 90;
export const DUST_VS = `#version 300 es
precision highp float;
uniform vec2 uSize;uniform float uFell,uDown,uTime,uDpr,uRush;out vec2 vP;out float vK;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float i=float(gl_InstanceID);vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
 float z=.25+.75*h(i+3.1);vec2 at=vec2(h(i)*1.2-.1+.012*sin(uTime*.4+i),fract(h(i+7.7)-uFell*z+.01*sin(uTime*.3+i*2.)));
 float r=(.55+1.0*z*z)*(1.+.5*h(i+1.7));float tall=1.+uRush*z*9.;
 vec2 p=at*vec2(1.,1.1)*uSize-vec2(0.,.05*uSize.y)+k*vec2(r,r*tall);vP=k;vK=z*z*(.25+.75*h(i+5.3))*smoothstep(.12,.6,uDown)/sqrt(tall);
 vec2 n=p/uSize*2.-1.;gl_Position=vec4(n.x,-n.y,0,1);}`;
export const DUST_FS = `#version 300 es
precision mediump float;in vec2 vP;in float vK;out vec4 o;
void main(){float a=smoothstep(1.,.1,length(vP))*vK*.62;o=vec4(vec3(.62,.76,1.)*a,0.);}`;
