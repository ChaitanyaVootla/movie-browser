/**
 * The picture's programs, all in picture pixels (2560 x 1440, y down). NOISE makes a texture once; WORLD is
 * the city behind the glass with its live fire; SHEET is a falling building; FLASH is a charge going off;
 * FINAL puts the glass, the room and the film gate in front and writes only what differs from the
 * photograph below the canvas. Dust and smoke have their own file (dust-shaders.ts).
 */
import { CRUSH } from "./collapse";

const HEAD = `#version 300 es
precision highp float;
#define ZERO int(min(uRes.x,0.))
#define PIC vec2(2560.,1440.)
uniform vec2 uRes;
`;

const HASH = `float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;

export const NOISE_FRAG = `${HEAD}${HASH}out vec4 o;
float lumps(vec2 p,float per){vec2 i=floor(p),f=fract(p);float d=1.;
 for(int y=ZERO-1;y<=1;y++)for(int x=ZERO-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,per);
  vec2 r=g+vec2(hash21(c),hash21(c+71.7))*.9-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(mod(i,per)),hash21(mod(i+vec2(1,0),per)),f.x),mix(hash21(mod(i+vec2(0,1),per)),hash21(mod(i+1.,per)),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/uRes;float a=0.,b=0.,k=.56,p=5.;
 for(int i=ZERO;i<4;i++){a+=k*lumps(u*p+float(i)*3.1,p);b+=k*vn(u*p+9.,p);k*=.5;p*=2.;}
 o=vec4(a,b,lumps(u*22.,22.),1);}`;

/** The painted fire of the still (photo - stand), made to crawl, flare and lick. `p` = where it stood. */
const FIRE = `uniform sampler2D uPhoto,uStand,uNoise,uMask;
uniform vec4 uBand[6];uniform vec3 uBandK[6];uniform float uTime;uniform vec3 uHand;
vec3 heat(float h){return vec3(1.,.37,.09)*smoothstep(0.,.55,h)+vec3(0.,.42,.16)*smoothstep(.35,1.,h)+vec3(0.,.16,.5)*smoothstep(.8,1.7,h);}
vec3 burnt(vec2 p){vec4 s=texture(uStand,p/PIC);return max(texture(uPhoto,p/PIC).rgb-s.rgb,0.)*s.a;}
float shade(vec2 p){vec4 m=textureLod(uMask,p/PIC,2.6);return smoothstep(.01,.22,max(m.b,m.a));} // light on their edges is no fire
vec3 fire(vec2 p,float painted){
 vec3 c=vec3(0),e=burnt(p);
 if(shade(p)>0.)e=max(e*(1.-shade(p)),max(burnt(p-vec2(38,0))*(1.-shade(p-vec2(38,0))),burnt(p+vec2(38,0))*(1.-shade(p+vec2(38,0))))*shade(p)); // it burns on behind them
 float hand=uHand.z*exp(-dot(p-uHand.xy,p-uHand.xy)/26000.);
 float slow=texture(uNoise,vec2(p.x/760.-uTime*.05,p.y/1500.+uTime*.021)).g,quick=texture(uNoise,vec2(p.x/210.+uTime*.06,p.y/240.+uTime*.55)).g;
 float live=smoothstep(.28,.66,slow*.62+quick*.42)*1.35+.22+hand*.9;
 for(int i=ZERO;i<6;i++){vec4 b=uBand[i];vec3 k=uBandK[i];if(k.y<=0.)continue;
  float w=b.z-b.x,u=(p.x-b.x)/w,y=mix(b.y,b.w,clamp(u,0.,1.))-p.y;
  float side=max(max(b.x-p.x,p.x-b.z),0.),d=length(vec2(side*1.1,max(max(-y,y-k.x),0.)));
  c+=vec3(1.,.4,.13)*k.y*k.z*(.16*exp(-d/34.)+.055*exp(-d/130.))*(1.+hand);
  if(side>0.||y<-6.||y>k.x*3.2)continue;
  float n=texture(uNoise,vec2(p.x/150.,p.y/210.+uTime*.8)).g,m=texture(uNoise,vec2(p.x/62.+.4,p.y/110.+uTime*1.5)).g;
  float tall=k.x*(.75+1.9*smoothstep(.42,.72,slow+hand*.25))*k.z,v=y/tall;
  float f=smoothstep(.0,.3,(n*.75+m*.45)-.36-v*.62)*smoothstep(-6.,3.,y)*smoothstep(0.,.05,u)*smoothstep(1.,.95,u);
  c+=heat(f*k.y*(1.25-.7*v))*f*.85*smoothstep(1.5,.6,v)*smoothstep(k.x*.35,k.x*.95,y);}
 return e*pow(vec3(live),vec3(.55,.95,1.5))*painted+c;}
`;

export const WORLD_FRAG = `${HEAD}${HASH}${FIRE}uniform sampler2D uClean;uniform vec4 uRect[6];uniform float uGone[6];uniform float uLit;
uniform vec4 uWireX;uniform vec3 uWireY;out vec4 o;
void main(){vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*PIC;float g=0.;
 for(int i=ZERO;i<6;i++){vec4 r=uRect[i];vec2 q=step(r.xy,p)*step(p,r.xy+r.zw);g=max(g,uGone[i]*q.x*q.y);}
 vec3 s=texture(uStand,p/PIC).rgb,c=texture(uClean,p/PIC).rgb,w=vec3(0);
 if(uWireY.z>.01){float v=(p.y-uWireY.x)/(uWireY.y-uWireY.x);vec2 k=floor(p/vec2(9.,13.)),f=fract(p/vec2(9.,13.));float h=hash21(k);
  w=vec3(1.,.78,.46)*uWireY.z*step(0.,v)*step(v,1.)*step(mix(uWireX.x,uWireX.w,v)+3.,p.x)*step(p.x,mix(uWireX.y,uWireX.z,v)-3.)
   *step(.66,h)*smoothstep(.1,.9,.5+.5*sin(uTime*(5.+7.*h)+h*90.))*smoothstep(.0,.2,f.x)*smoothstep(1.,.75,f.x)*smoothstep(.1,.3,f.y)*smoothstep(.95,.7,f.y);}
 o=vec4(mix(s,c,g)*(1.+uLit*vec3(.42,.17,.05))+fire(p,1.-g)+w*.62,1);}`;

export const SHEET_VERT = `#version 300 es
in vec4 aAt;uniform vec4 uTower,uFall;uniform float uT;uniform highp vec2 uFloor[5];out vec2 vSrc;out float vDeep,vFall,vSpeed;
void main(){vec2 p=aAt.xy;float u=aAt.z,s=max(uT-(uTower.z<0.?u:1.-u)*uFall.w-uFall.y,0.),by=.5*uFall.z*s*s,crush=0.;
 for(int i=0;i<5;i++){float t=max(uT-uFloor[i].y-.12,0.);if(uFloor[i].x>0.)crush+=min(70.*t*t,1.)*uTower.w*${CRUSH.toFixed(1)}*smoothstep(uFloor[i].x+2.,uFloor[i].x-17.,p.y);}
 by=min(by+crush,uFall.x-uTower.y+40.);
 float k=smoothstep(0.,320.,by)*uTower.w,h=clamp((uFall.x-p.y)/(uFall.x-uTower.y),0.,1.),low=smoothstep(1.,.86,h);
 vec2 q=p;q.x+=k*(uTower.z*h*26.+low*sin(p.y*.33)*2.6+(u-.5)*46.*smoothstep(130.,0.,uFall.x-p.y-by));
 q.y+=by;
 vSrc=p;vDeep=p.y+by-uFall.x;vFall=by;vSpeed=uFall.z*s;
 gl_Position=vec4(q.x/1280.-1.,1.-q.y/720.,0,1);}`;

/** The face stays the photograph's own: panel after panel breaks loose around the cut floors, the roof last. */
export const SHEET_FRAG = `${HEAD}${HASH}${FIRE}uniform float uFire,uT;uniform vec4 uTower;uniform vec2 uFloor[5];in vec2 vSrc;in float vDeep,vFall,vSpeed;out vec4 o;
void main(){if(vDeep>0.)discard;float hurt=smoothstep(40.,360.,vFall)*.8,cut=0.,hot=0.;
 for(int i=ZERO;i<5;i++){float t=uT-uFloor[i].y;if(uFloor[i].x<=0.||t<=0.)continue;float w=.2+.8*uTower.w,d=abs(vSrc.y-uFloor[i].x+6.*w)/w;
  hurt+=smoothstep(.05,.7,t)*exp(-d/21.);float c=smoothstep(8.,3.,d+(texture(uNoise,vec2(vSrc.x/90.,.2+float(i)*.17)).g-.5)*14.)*smoothstep(0.,.1,t);cut=max(cut,c*w);hot=max(hot,exp(-d/16.)*exp(-t*7.));}
 hurt*=smoothstep(uTower.y+14.,uTower.y+70.,vSrc.y);
 vec2 g=vec2(21.,18.4)*(.3+.7*uTower.w),id=floor(vSrc/g),f=fract(vSrc/g);float h=hash21(id),loose=smoothstep(h,h+.3,hurt);
 vec2 at=vSrc+(vec2(hash21(id+7.),hash21(id+31.))-.5)*g*vec2(.7,1.1)*loose;float smear=min(vSpeed*.022,11.);
 vec3 c=vec3(0);for(int i=ZERO;i<4;i++)c+=texture(uStand,(at-vec2(0,smear*(float(i)/3.-.5)))/PIC).rgb;c*=.25;
 c*=mix(1.,.5+.75*hash21(id+3.),loose)*(1.-.5*loose*smoothstep(.16,.02,min(f.x,f.y)))*(1.-.72*cut);
 c+=fire(vSrc,1.)*uFire+vec3(1.,.55,.22)*hot*.5*uTower.w;
 c=mix(c,vec3(.05,.125,.155),smoothstep(-260.,-20.,vDeep)*smoothstep(0.,90.,vFall)*.6);
 float a=1.-smoothstep(-40.,-4.,vDeep)*step(1.,vFall);o=vec4(c*a,a);}`;

export const FLASH_FRAG = `${HEAD}in vec2 vQ;flat in vec4 vLook;out vec4 o;
void main(){float l=length(vQ);if(l>1.)discard;o=vec4((vec3(1.,.93,.74)*smoothstep(.36,.2,l)*1.15+vec3(1.,.5,.15)*pow(1.-l,2.2)*.95)*vLook.z,0);}`;

export const FINAL_FRAG = `${HEAD}${HASH}uniform sampler2D uPhoto,uCool,uWorld,uMask,uNoise,uExtra;
uniform vec4 uView,uLight,uFar;uniform vec2 uNear;uniform vec3 uShake,uWarm,uVeil,uTap;uniform vec2 uGate;uniform float uTime,uShiver,uCue,uSplice,uOther,uGuest;out vec4 o;
vec3 lit(vec3 f,vec2 p,float edge,float body){float l=dot(f,vec3(.3,.59,.11)),d=length((p-uLight.xy)*vec2(.8,1.));
 return f+uWarm*uLight.z*exp(-d/820.)*(l*1.5*body+edge*(.34+l*body));}
vec3 room(vec2 p){
 float id=(step(714.,p.x)+step(1281.,p.x)+step(1842.,p.x))*2.+step(232.,p.y),ph=id*1.7,w=uShiver*(.6+.4*sin(id*4.1));
 vec2 bend=w*vec2(sin(p.y*.021+uTime*61.+ph)+.6*sin(p.x*.034-uTime*47.),sin(p.x*.019-uTime*53.+ph)+.6*sin(p.y*.029+uTime*41.))*4.6;
 vec2 t=p-uTap.xy;float td=length(t)+1.;bend+=t/td*sin(td*.055-uTime*34.)*exp(-td/210.)*9.*uTap.z;
 vec2 q=p+uFar.xy+bend;vec3 c=texture(uWorld,vec2(q.x,PIC.y-q.y)/PIC).rgb;
 float roll=texture(uNoise,q/vec2(1500.,1100.)+vec2(uTime*.011,uTime*.017)).r*.7+texture(uNoise,q/vec2(620.,520.)-vec2(uTime*.02,-.03*uTime)).r*.45;
 float veil=uVeil.x*smoothstep(uVeil.y-.12,uVeil.y+.42,p.y/1440.+(roll-.55)*.75);
 c=mix(c,vec3(.1,.165,.18)*(.35+1.25*roll*roll)+uWarm*uVeil.z*(.05+.5*exp(-length(p-uLight.xy)/330.)),clamp(veil,0.,.9));
 c+=vec3(.55,.8,.85)*(w*.05*smoothstep(.55,1.,sin(p.x*.006+p.y*.011+uTime*17.+ph))+uTap.z*.11*smoothstep(.45,1.,sin(td*.055-uTime*34.))*exp(-td/150.)*smoothstep(.3,.75,texture(uNoise,p/520.).g));
 float down=smoothstep(1190.,1400.,p.y),legs=min(max(abs(p.x-1070.)-95.,0.),max(abs(p.x-1488.)-90.,0.));
 vec2 b=p+uFar.zw*(1.-down)*mix(1.,smoothstep(0.,110.,legs),step(1165.,p.y));
 vec3 f=mix(texture(uCool,b/PIC).rgb,texture(uPhoto,b/PIC).rgb,uLight.w);
 float ground=smoothstep(1198.,1212.,p.y);
 if(ground>0.&&uLight.z>.01){float k=195./(p.y-1010.),sx=uLight.x+(p.x-uLight.x)*k;vec4 m=textureLod(uMask,vec2(sx,1112.)/PIC,1.+(p.y-1200.)/80.);
  float open=(1.-max(m.r,m.b*.96));f+=uWarm*uLight.z*ground*open*exp(-(p.y-1205.)/190.)*exp(-abs(sx-uLight.x)/620.)*(.1+2.5*dot(f,vec3(.3,.59,.11)));}
 vec2 to=normalize(uLight.xy-p)*10.;
 float e=1.-textureLod(uMask,(b+to)/PIC,1.).r;
 c=mix(c,lit(f,p,e*(1.-ground)*.55,1.),texture(uMask,b/PIC).r);
 vec2 n=p+uNear*smoothstep(500.,1500.,p.x)+uFar.zw*.5*(1.-smoothstep(500.,1500.,p.x));
 float a=texture(uMask,n/PIC).a;if(a>0.)c=mix(c,lit(texture(uPhoto,n/PIC).rgb,p,1.-textureLod(uMask,(n+to)/PIC,1.).a,1.),a);
 if(uGuest>0.){vec2 g=vec2(2700.-p.x,p.y);float legs=smoothstep(44.,30.,min(abs(g.x-1034.),abs(g.x-1122.)))*step(1120.,g.y);
  c=mix(c,texture(uPhoto,g/PIC).rgb*.7,max(texture(uMask,g/PIC).b,legs)*step(1425.,p.x));} // the man once more, mirrored, at her other hand
 float h=texture(uMask,p/PIC).b;if(h>0.)c=mix(c,lit(texture(uPhoto,p/PIC).rgb,p,(1.-textureLod(uMask,(p+to)/PIC,1.).b)*1.25,.12),h);
 return c;}
void main(){vec2 s=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;vec2 p=mix(uView.xy,uView.zw,s)*PIC;
 vec3 P=texture(uPhoto,p/PIC).rgb;vec2 q=(p-PIC*.5)*(1.-uShake.z)+PIC*.5+uShake.xy;float full=0.,line=0.,tear=0.;
 if(uGate.x!=0.||uSplice>0.||uOther>0.){full=1.;
  q.x+=uGate.y;float y=mod(q.y+uGate.x*1530.,1530.);line=smoothstep(1436.,1444.,y)*(1.-smoothstep(1526.,1530.,y));q.y=min(y,1439.);
  if(uSplice>0.){float e=uSplice*1440.+(p.x-1280.)*.09+(texture(uNoise,vec2(p.x/900.,.3)).g-.5)*90.+(texture(uNoise,vec2(p.x/160.,.7)).g-.5)*30.;
   float d=p.y-e;q.x+=d<0.?26.:-14.;q.y+=d<0.?-22.:10.;tear=smoothstep(7.,2.,abs(d));line=max(line,smoothstep(20.,0.,d)*step(0.,d)*.75);}}
 q=clamp(q,vec2(1),PIC-2.);
 vec3 c;if(uOther>0.)c=texture(uExtra,q/PIC).rgb;else c=room(q);
 c=mix(c,vec3(.004,.006,.007),line)+vec3(.62,.5,.34)*tear*.8;
 vec2 k=(p-vec2(2392.,118.))/vec2(38.,44.);float ck=length(k)+.06*sin(atan(k.y,k.x)*5.);
 c=mix(c,mix(vec3(.93,.82,.6),vec3(.55,.24,.07),smoothstep(.62,1.,ck)),uCue*smoothstep(1.06,.96,ck));
 float moved=clamp(length(c-P)*9.,0.,1.);c+=(hash21(gl_FragCoord.xy+fract(uTime)*311.)-.5)*.016*moved;
 c=clamp(c,0.,1.);vec3 less=(P-c)/max(P,vec3(.004));float a=clamp(max(max(less.r,less.g),max(less.b,full)),0.,1.);
 o=vec4(max(c-P*(1.-a),0.),a);}`;
