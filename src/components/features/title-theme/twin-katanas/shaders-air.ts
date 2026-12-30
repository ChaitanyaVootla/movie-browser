/** What flies in front of the page: bullets and their halves, the blade, sparks, and the light they throw on the letters. */
import { PROFILE_GLSL } from "./bullet";

/** Bodies are drawn sharp into a sheet of TILES x TILES tiles, then laid on the page through the lens. */
export const TILES = 4;
export const TILE_PX = 256;

const HEAD = `#version 300 es
precision highp float;
`;
const SPACE = `
uniform vec3 uEye; uniform vec2 uView; uniform float uDpr;
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
float near(float z){return uEye.z/max(uEye.z-z,40.);}
vec2 seen(vec3 w){return uEye.xy+(w.xy-uEye.xy)*near(w.z);}
uniform vec4 uText;
/** 1 where nothing has to be read, low over the lines under the title. */
float keep(vec2 p){vec2 a=smoothstep(uText.xy-vec2(30.,4.),uText.xy+vec2(0.,26.),p)*(1.-smoothstep(uText.zw,uText.zw+30.,p));return 1.-.93*a.x*a.y;}
vec4 page(vec2 p){return vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);}
`;
const BODY_IN = `in vec4 iPos;in vec4 iQuat;in vec4 iCutA;in vec4 iCutB;in vec4 iLook;in vec4 iLens;in vec4 iWhere;
float reach(){return iPos.w*.74*near(iPos.z);}
float fits(){return min(1.,reach()*uDpr/${(TILE_PX / 2).toFixed(1)});}
vec2 tile(){return vec2(mod(iLook.x,${TILES}.),floor(iLook.x/${TILES}.));}
`;
export const BODY_ATTRIBUTES = ["iPos", "iQuat", "iCutA", "iCutB", "iLook", "iLens", "iWhere"] as const;

const NOISE = `
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 vec4 a=vec4(hash31(i),hash31(i+vec3(1,0,0)),hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)));
 vec4 b=vec4(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)));
 vec4 m=mix(a,b,f.z);vec2 n=mix(m.xz,m.yw,f.x);return mix(n.x,n.y,f.y);}
`;

export const BODY_VERT = `${HEAD}in vec3 aPos;in vec3 aNor;${SPACE}${BODY_IN}
out vec3 vObj;out vec3 vNor;out vec3 vWorld;flat out vec4 vCutA;flat out vec4 vCutB;flat out vec4 vLook;flat out vec3 vEye;flat out vec4 vQuat;
void main(){vec3 w=iPos.xyz+turn(iQuat,aPos*iPos.w);vec2 q=(seen(w)-seen(iPos.xyz))/reach()*fits();
 vObj=aPos;vNor=aNor;vWorld=w;vCutA=iCutA;vCutB=iCutB;vLook=iLook;vQuat=iQuat;
 vEye=turn(vec4(-iQuat.xyz,iQuat.w),uEye-iPos.xyz)/iPos.w;
 gl_Position=vec4((tile()+.5+q*.5)/${TILES}.*2.-1.,0.,1.);}`;

/** The room as metal sees it: the still itself behind, mirrored and dimmer in front, his cold key light, the pink sign. */
const ROOM = `
uniform sampler2D uPhoto;uniform vec4 uPic;uniform vec3 uNeon;uniform float uSign;uniform float uSeen;uniform vec4 uSpark[2];
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec2 fold(vec2 u){return 1.-abs(fract(u*.5)*2.-1.);}
vec3 room(vec3 d,vec3 at,float rough){
 vec2 uv=fold((at.xy-uPic.xy)/uPic.zw+d.xy*vec2(.5,.75)/(.45+abs(d.z)));
 vec3 pic=lin(textureLod(uPhoto,uv,4.2+rough*4.).rgb)*uSeen;pic=mix(vec3(dot(pic,vec3(.3,.55,.15))),pic,.55);
 float back=smoothstep(.2,-.5,d.z),w=mix(.05,.4,rough);
 // A long soft light over him (cold), the room's own dimness, the floor's dark; the sign only as a thin pink edge.
 float box_=smoothstep(.62-w,.62+w*.6,dot(d,normalize(vec3(-.35,-.86,.36))));
 float strip=smoothstep(.93-w*.5,.99,dot(d,normalize(vec3(.72,-.2,.66))));
 float neon=smoothstep(.8-w,1.02,dot(d,normalize(uNeon-at)))*uSign;
 vec3 c=pic*mix(.35,1.7,back)+mix(vec3(.05,.064,.07),vec3(.012,.016,.018),smoothstep(-.5,.5,d.y));
 return c+vec3(.9,.97,1.)*box_*.74+vec3(.84,.94,.98)*strip*.8+vec3(1.1,.16,.5)*neon*.8;}
vec3 sparks(vec3 n,vec3 r,vec3 at,vec3 f0){vec3 s=vec3(0);for(int i=0;i<2;i++){vec3 l=uSpark[i].xyz-at;float d2=dot(l,l);l/=sqrt(d2+1.);
 float k=uSpark[i].w/(1.+d2/9000.);s+=f0*(max(dot(n,l),0.)*.6+pow(max(dot(r,l),0.),12.)*2.4)*k;}return s*vec3(1.,.74,.42);}
vec3 film(vec3 c){c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;

export const BODY_FRAG = `${HEAD}
in vec3 vObj;in vec3 vNor;in vec3 vWorld;flat in vec4 vCutA;flat in vec4 vCutB;flat in vec4 vLook;flat in vec3 vEye;flat in vec4 vQuat;
uniform vec3 uEye;uniform float uInside;out vec4 outColor;
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
${NOISE}${PROFILE_GLSL}${ROOM}
void copper(vec3 p,inout vec3 n,out vec3 f0,out float rough){
 float seed=vLook.z*37.,a=atan(p.z,p.y),turnA=a/6.2832;vec3 round_=vec3(0.,-sin(a),cos(a));
 float barrel=smoothstep(-.455,-.44,p.x)*smoothstep(.06,.0,p.x);
 // Six lands of the barrel, cut in at a slant.
 float f=fract((turnA+p.x*.13)*6.);float land=(smoothstep(.0,.05,f)-smoothstep(.27,.32,f))*barrel;
 n=normalize(n+round_*(smoothstep(.06,.0,abs(f-.025))-smoothstep(.06,.0,abs(f-.295)))*.2*barrel);
 float ring=smoothstep(.022,.014,abs(p.x+.19));float knurl=ring*(.5+.5*sin(a*46.));
 float drag=vnoise(vec3(turnA*150.,p.x*2.2,seed)),stain=vnoise(p*7.+seed)*.6+vnoise(p*17.+seed)*.4,pit=smoothstep(.76,.86,vnoise(p*38.+seed));
 n=normalize(n+round_*(drag-.5)*.16*(.35+land));
 rough=.25+.2*stain+.1*drag*land+pit*.2;
 f0=mix(vec3(.97,.365,.135),vec3(.52,.175,.075),smoothstep(.3,.78,stain)*.8);
 f0*=1.-.26*land-.45*ring*(1.-knurl*.7)-.4*pit;
 float soot=smoothstep(-.3,-.52,p.x+(stain-.5)*.14);f0=mix(f0,vec3(.12,.08,.065),soot*.72);rough=mix(rough,.55,soot);
 f0*=mix(1.,.74,smoothstep(.62,.9,drag)*(1.-land));
}
void lead(vec3 p,vec3 across,inout vec3 n,out vec3 f0,out float rough,out float rim){
 rim=radiusAt(p.x)-length(p.yz);rim=min(rim,p.x+.5);float skin=1.-smoothstep(.034,.04,rim),gap=smoothstep(.018,.0,abs(rim-.044));
 float s=dot(p,across),t=dot(p,cross(across,n)),bow=s+t*t*.5;
 float wipe=vnoise(vec3(bow*30.,t*3.,vLook.z*9.))*.55+vnoise(vec3(bow*85.,t*5.,vLook.z*5.))*.45,cast_=vnoise(p*13.+vLook.z*30.),pit=smoothstep(.7,.82,vnoise(p*46.));
 n=normalize(n+across*(wipe-.5)*.55+cross(across,n)*(cast_-.5)*.35);
 f0=mix(vec3(.185,.196,.215)*(.6+.75*wipe)*(.7+.6*cast_)*(1.-.5*pit),vec3(.98,.44,.2),skin);rough=mix(.38+.2*cast_,.2,skin);f0*=1.-.7*gap;
}
void main(){
 float keep=min(dot(vCutA.xyz,vObj)+vCutA.w,dot(vCutB.xyz,vObj)+vCutB.w);float alpha=clamp(keep/max(fwidth(keep),1e-5)+.5,0.,1.);if(alpha<=0.)discard;
 vec3 p=vObj,n=normalize(vNor),f0,at=vWorld,emit=vec3(0);float rough,ao=1.;
 if(uInside>.5){
  vec3 d=vObj-vEye;float t=-1.;
  for(int i=0;i<2;i++){vec4 c=i==0?vCutA:vCutB;float a=dot(c.xyz,vEye)+c.w,b=dot(c.xyz,d);if(a<0.&&b>0.){float h=-a/b;if(h>t){t=h;n=-c.xyz;}}}
  if(t<0.)discard;
  p=vEye+d*t;vec3 across=normalize(cross(n,vec3(.92,.3,.25)));float rim;vec3 flat_=n;lead(p,across,n,f0,rough,rim);
  float hot=vLook.y;emit=vec3(1.,.34,.06)*hot*(1.5*exp(-max(rim,0.)*34.)+.03*hot);ao=.72+.28*smoothstep(.0,.12,rim);
 }else copper(p,n,f0,rough);
 vec3 N=turn(vQuat,n),V=normalize(uEye-at),R=reflect(-V,N);float nv=max(dot(N,V),0.);
 vec3 F=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rough)*.6;
 vec3 c=room(R,at,rough)*F*ao;
 c+=f0*(max(dot(N,normalize(vec3(-.35,-.8,.5))),0.)*vec3(.8,.9,.92)*.3+pow(max(dot(N,normalize(uNeon-at)),0.),2.)*uSign*vec3(1.,.14,.45)*.22)*ao;
 c+=sparks(N,R,at,f0)+emit;
 outColor=vec4(film(c*vLook.w)*alpha,alpha);}`;

/** One body laid on the page: out of focus by depth, smeared by speed, hidden behind him when it is behind him. */
export const LAY_VERT = `${HEAD}${SPACE}${BODY_IN}uniform float uNear;uniform vec4 uPic;
out vec2 vLocal;out vec2 vPic;flat out vec2 vTile;flat out float vFit;flat out vec4 vLens;flat out float vBehind;out float vKeep;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float R=reach();float grow=R+iLens.x+max(abs(iLens.y),abs(iLens.z))*.5+1.;
 vec2 p=seen(iPos.xyz)+k*grow;vLocal=k*grow/R;vKeep=keep(seen(iPos.xyz)+vec2(0.,R*.4));vPic=(p-uPic.xy)/uPic.zw;vTile=tile();vFit=fits();vLens=vec4(iLens.xyz/R,iLens.w);vBehind=iWhere.x;
 gl_Position=abs(iWhere.y-uNear)>.5?vec4(2.,2.,0.,1.):page(p);}`;
export const LAY_FRAG = `${HEAD}
in vec2 vLocal;in vec2 vPic;flat in vec2 vTile;flat in float vFit;flat in vec4 vLens;flat in float vBehind;in float vKeep;
uniform sampler2D uSheet;uniform sampler2D uHim;out vec4 outColor;
vec4 tap(vec2 l){vec2 e=abs(l);return max(e.x,e.y)>.998?vec4(0):texture(uSheet,(vTile+.5+l*vFit*.5)/${TILES}.);}
void main(){vec4 c=vec4(0);float soft=vLens.x+length(vLens.yz);
 if(soft<.006)c=tap(vLocal);
 else{const int N=26;float spin=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;
  for(int i=0;i<N;i++){float f=(float(i)+.5)/float(N),a=float(i)*2.39996+spin;c+=tap(vLocal+vec2(cos(a),sin(a))*sqrt(f)*vLens.x+vLens.yz*(fract(f*7.31+spin)-.5));}c/=float(N);}
 vec2 m=texture(uHim,vPic).rg;float hid=min(vBehind,1.)*(vBehind>1.5?m.y:m.x)*step(0.,vPic.x)*step(vPic.x,1.)*step(vPic.y,1.);
 outColor=c*vLens.w*vKeep*(1.-hid);}`;

export const BLADE_VERT = `${HEAD}in vec4 aLine;in vec4 aRun;${SPACE}
uniform float uTip;uniform float uHalf;uniform float uLong;uniform vec4 uPic;out float vX;out float vT;out float vHalf;out float vBehind;out vec2 vPic;out vec2 vAt;out float vKeep;
void main(){vX=uTip-aRun.x;vT=aRun.y;vHalf=uHalf*aRun.z;vBehind=aRun.w;
 // The faint bow of the blade: straight at the tip, falling back toward the hand.
 float bow=clamp(vX/uLong,0.,1.2);vec2 p=aLine.xy+aLine.zw*(vT*vHalf-bow*bow*uHalf*1.1);
 vAt=p;vKeep=keep(p);vPic=(p-uPic.xy)/uPic.zw;gl_Position=page(p);}`;
/** Steel seen from the side: flat, ridge, bevel, the milky temper line, a bright edge. Behind it only its speed is left. */
export const BLADE_FRAG = `${HEAD}
in float vX;in float vT;in float vHalf;in float vBehind;in vec2 vPic;in vec2 vAt;in float vKeep;uniform float uLong;uniform float uFast;uniform float uGain;uniform sampler2D uHim;uniform float uSeed;
${NOISE}${ROOM}out vec4 outColor;
vec3 mirror(vec2 off,float lod){return lin(textureLod(uPhoto,fold((vAt+off-uPic.xy)/uPic.zw),lod).rgb)*uSeen;}
void main(){
 float tail=uLong*1.9;if(vX<0.||vX>uLong+tail)discard;
 float aa=max(fwidth(vT),1e-4),point=vHalf*3.4,limit=vX<point?mix(-1.05,1.,pow(vX/point,.62)):1.;
 float shape=smoothstep(limit+aa*.5,limit-aa*.5,vT)*smoothstep(-1.,-1.+aa,vT);
 // Steel: a dark flat, the ridge, a bevel full of sky, the milky line of the temper, a thread of light on the edge.
 float ridge=-.2,wave=.46+.09*sin(vX*.055+uSeed)+.16*(vnoise(vec3(vX*.045,uSeed,1.))-.5);
 float grain=vnoise(vec3(vX*.02,vT*9.,uSeed))-.5,cloud=vnoise(vec3(vX*.07,vT*2.4,uSeed+4.));
 vec3 flat_=mirror(vec2(-210.,150.),4.6)*.8+vec3(.012,.018,.021)+vec3(.05,.066,.074)*(1.+grain);
 vec3 bevel=mirror(vec2(170.,-90.),4.4)*.9+vec3(.12,.15,.165)*(1.+.6*grain);
 float sweep=exp(-pow((vX-uLong*(.24+.1*sin(uSeed)))/(uLong*.1),2.)),far_=exp(-pow((vX-uLong*.58)/(uLong*.07),2.));
 float up=smoothstep(ridge-aa,ridge+aa,vT);
 vec3 c=mix(flat_+vec3(.34,.42,.46)*(sweep*.3+far_*.5),bevel+vec3(.72,.86,.92)*(sweep*.9+far_*.35),up);
 float milk=smoothstep(wave-.1,wave+.06,vT);c=mix(c,c*.6+vec3(.3,.345,.365)*(.7+.6*cloud),milk*.75);
 c+=vec3(.7,.84,.9)*smoothstep(aa*1.3,0.,abs(vT-ridge-aa))*(.16+.5*sweep);
 c=mix(c,vec3(1.25),smoothstep(1.-aa*2.6,1.-aa*.8,vT)*.8);c*=smoothstep(-1.,-1.+aa*2.,vT)*.6+.4;
 c=film(c*1.1);
 // Speed: it smears along its own line and thins out toward the hand.
 float body=1.-smoothstep(uLong*mix(.76,.3,uFast),uLong*mix(1.06,.8,uFast),vX);
 float back=clamp(1.-(vX-uLong*.25)/(uLong*.75+tail),0.,1.),thread=vnoise(vec3(vX*.004,vT*7.,uSeed*3.))*.7+vnoise(vec3(vX*.002,vT*19.,uSeed))*.5;
 float lane=pow(1.-abs(vT)*.92,1.2);
 vec3 glow=mix(vec3(.62,.84,.92),vec3(1.,.5,.78),smoothstep(.35,.9,thread));
 float smear=back*back*smoothstep(.0,uLong*.3,vX)*lane*thread*(.3+.7*uFast)*1.15;
 float a=shape*body*mix(1.,.8,uFast);
 vec4 o=vec4(c*a,a);o+=vec4(glow*smear,smear*.28)*(1.-a);
 float hid=vBehind*texture(uHim,vPic).r;outColor=o*uGain*vKeep*(1.-hid);}`;

/** Sparks fly by formula: thrown at t0, slowed by the air, pulled down. Nothing is stepped for each of them. */
export const SPARK_VERT = `${HEAD}in vec4 iFrom;in vec4 iThrow;in vec4 iKind;${SPACE}
uniform float uNow;uniform float uShutter;out float vAge;out vec2 vQ;out float vHue;out float vKeep;
vec3 where(float t){float k=iKind.z;return iFrom.xyz+iThrow.xyz*(1.-exp(-k*t))/k+vec3(0.,620.*t*t,0.);}
void main(){float t=uNow-iFrom.w,life=iThrow.w;vAge=t/life;vHue=iKind.y;vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=k;
 if(t<0.||t>life){gl_Position=vec4(2.,2.,0.,1.);return;}
 vec3 a=where(t),b=where(max(t-uShutter*(1.-.5*vAge),0.));vec2 p=seen(a),q=seen(b),d=p-q;float l=length(d);vec2 u=l>.01?d/l:vec2(1.,0.),n=vec2(-u.y,u.x);
 float w=max(iKind.x*near(a.z),.55);vKeep=keep(a.xy);gl_Position=page(mix(q,p,k.x*.5+.5)+u*k.x*w+n*k.y*w*1.6);}`;
export const SPARK_FRAG = `${HEAD}in float vAge;in vec2 vQ;in float vHue;in float vKeep;out vec4 outColor;
void main(){float t=vQ.x*.5+.5,thin=mix(.3,1.,t),y=vQ.y/thin,across=exp(-y*y*3.2),along=smoothstep(0.,.75,t)*smoothstep(1.,.93,t);
 vec3 hot=mix(vec3(1.,.93,.7),vec3(1.,.6,.18),smoothstep(.02,.35,vAge)),c=mix(hot,vec3(.9,.22,.04),smoothstep(.3,1.,vAge));
 c=mix(vec3(1.,.42,.08),c,smoothstep(.35,.95,t));c=mix(c,vec3(1.,.12,.2)*.9,vHue);float k=across*along*pow(1.-vAge,.7)*1.35;outColor=vec4(c*k,k*vHue*.6)*vKeep;}`;

/** Light on the title's own letters. */
export const TITLE_VERT = `${HEAD}${SPACE}uniform vec4 uInk;out vec2 vUv;out vec2 vAt;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vUv=k;vAt=uInk.xy+k*uInk.zw;gl_Position=page(vAt);}`;
export const TITLE_FRAG = `${HEAD}in vec2 vUv;in vec2 vAt;uniform sampler2D uLogo;uniform vec4 uLight[3];uniform vec2 uTexel;out vec4 outColor;
void main(){vec4 t=texture(uLogo,vUv);if(t.a<.01)discard;float h=dot(t.rgb,vec3(.4));
 vec2 g=vec2(dot(texture(uLogo,vUv+vec2(uTexel.x,0)).rgb-texture(uLogo,vUv-vec2(uTexel.x,0)).rgb,vec3(.6)),dot(texture(uLogo,vUv+vec2(0,uTexel.y)).rgb-texture(uLogo,vUv-vec2(0,uTexel.y)).rgb,vec3(.6)));
 vec3 c=vec3(0);for(int i=0;i<3;i++){vec2 d=uLight[i].xy-vAt;float r=uLight[i].z,l=length(d);float k=uLight[i].w/(1.+pow(l/r,2.)*3.)*smoothstep(r*3.,r*.6,l);
  float edge=clamp(dot(g,-d/(l+1.))*2.2,0.,1.);c+=vec3(1.,.72,.42)*(t.rgb*1.5+t.a*.05+edge*.6)*k;}
 outColor=vec4(c,0.);}`;

/** Soft round things: a glow (0), a flash with thin rays (1), an out-of-focus light (2), a contact shadow (3), a ring of pressed air (4), a hairline with a glint on it (5). */
export const GLOW_VERT = `${HEAD}in vec4 iSpot;in vec4 iTint;in vec4 iForm;${SPACE}uniform vec4 uPic;out vec2 vQ;out vec4 vTint;flat out vec4 vForm;out vec2 vPic;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=k;vTint=iTint;vForm=iForm;vec2 e=k*iSpot.zw;if(iForm.x>3.5){float c=cos(iForm.y),s=sin(iForm.y);e=vec2(c*e.x-s*e.y,s*e.x+c*e.y);}
 vec2 p=iSpot.xy+e;vPic=(p-uPic.xy)/uPic.zw;gl_Position=page(p);}`;
export const GLOW_FRAG = `${HEAD}in vec2 vQ;in vec4 vTint;flat in vec4 vForm;in vec2 vPic;uniform sampler2D uHim;out vec4 outColor;
void main(){float r=length(vQ);if(r>1.&&vForm.x<4.5)discard;float k,kind=vForm.x,fade=1.-smoothstep(.6,1.,r);
 if(kind<.5)k=exp(-r*r*5.)*fade;
 else if(kind<1.5){float a=atan(vQ.y,vQ.x)+vForm.y;float rays=pow(abs(cos(a*2.)),90.)+.6*pow(abs(cos(a*3.+1.1)),140.)+.4*pow(abs(cos(a*1.5+.4)),200.);k=(exp(-r*r*90.)*2.+exp(-r*10.)*.55+rays*exp(-r*4.2)*.6)*fade;}
 else if(kind<2.5)k=smoothstep(1.,.84,r)*(.72+.28*smoothstep(.55,.92,r));
 else if(kind<3.5){float s=exp(-r*r*4.)*fade*vTint.a;outColor=vec4(0.,0.,0.,s);return;}
 else if(kind>4.5){float t=vQ.x-vForm.w;r=abs(vQ.y);k=(exp(-r*r*22.)*.8+exp(-r*r*4.)*.14)*(1.-vQ.x*vQ.x)+exp(-t*t*60.)*exp(-r*r*7.)*1.8;}
 else{float j=floor(vForm.w),w=.05+.024*j,k1=exp(-pow((r-.78)/w,2.))*(1.-.34*j*.25)*(.62+.38*sin(atan(vQ.y,vQ.x)*(1.+step(1.5,j))+vForm.w*9.)),k2=exp(-pow((r-.67)/.1,2.));k=k1*(.3+.7*smoothstep(-.5,.9,dot(vQ,vec2(-.45,-.8))));k*=1.-vForm.z*texture(uHim,vPic).r;outColor=vec4(vTint.rgb*k*vTint.a,k2*vTint.a*.35);return;}
 k*=1.-vForm.z*texture(uHim,vPic).r;outColor=vec4(vTint.rgb*k*vTint.a,0.);}`;
