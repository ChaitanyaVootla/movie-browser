/**
 * The forest itself, worked out once: trunks as cylinders with real furrows in their bark, the floor, then the light on them and
 * the mist between them. The boughs up in the picture are the still's own trees, carried on.
 */
import { MOST_TRUNKS } from "./layout";

export const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uArea, uInk, uStillAt; // left, top, width, height, css px
uniform vec4 uLand; // join, end, eye level, size of everything
uniform vec4 uSun;  // x, y of the light, more of it 0..1, time of the mist
uniform vec2 uSize; uniform float uPx, uPhone; uniform int uZero;
uniform sampler2D uRelief, uRoom, uLogo, uStill;
#define ZERO uZero
#define TAU 6.2831853
const vec3 SUNNY=vec3(1.,.93,.66);
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return .5*noise(p)+.27*noise(p*2.03+17.)+.15*noise(p*4.1+31.)+.08*noise(p*8.3+7.);}
vec4 relief(vec2 p,float size){vec4 t=textureLod(uRelief,p/size,0.);return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
vec4 logoAt(vec2 p,float lod){vec2 u=(p-uInk.xy)/uInk.zw,a=step(vec2(0.),u)*step(u,vec2(1.));return textureLod(uLogo,u,lod)*a.x*a.y;}
/** The same far out of focus, running out softly past its box. */
float logoSoft(vec2 p,float lod){vec2 u=(p-uInk.xy)/uInk.zw,o=max(max(-u,u-1.),0.)*uInk.zw/uLand.w;return textureLod(uLogo,clamp(u,0.,1.),lod).a*exp(-dot(o,o)/420.);}
vec3 linear(vec3 v){return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));}
vec3 screen(vec3 v){v=max(v,0.);v=v/(1.+.20*v);v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));return clamp(v,0.,1.);}
/** The mist: palest at eye level towards the light, green dark above. */
vec3 mistAt(vec2 p){
  float up=clamp((uLand.z-p.y)/uLand.z,-.3,1.),side=(p.x-uLand.x*.72)/(uLand.x*.62);
  vec3 c=mix(vec3(.205,.265,.200),vec3(.020,.040,.028),smoothstep(-.05,.80,up)); c=mix(c,vec3(.44,.47,.29),.62*exp(-side*side)*smoothstep(.85,.0,up));
  return c*mix(.62,1.12,exp(-side*side*.8))*mix(1.,.62,uPhone);
}
float thick(float d){return 1.-exp(-max(d-1.35,0.)*.150);}
/** Under the texts it is dark: one large soft place. */
float hush(vec2 p){float d=textureLod(uRoom,p/uSize,0.).r;return mix(mix(.26,.24,uPhone),1.,smoothstep(-8.,mix(120.,66.,uPhone),d));}
float foot(vec2 p){float f=smoothstep(uSize.y,uSize.y-74.*uLand.w,p.y);return f;}
`;

const TREES = `
vec2 here(){return vec2(gl_FragCoord.x/uPx,uArea.w-gl_FragCoord.y/uPx)+uArea.xy;}
uniform vec4 uTrunk[${MOST_TRUNKS}]; // x, r, how far, seed
uniform vec4 uStand[${MOST_TRUNKS}]; // foot y, lean, -, -
uniform int uTrunks;
/** Middle and half width of trunk i at height y. */
vec2 trunkAt(int i,float y){
  vec4 t=uTrunk[i]; float h=uStand[i].x-y,r=t.y; float flare=exp(-max(h,0.)/(r*.85))*.62+exp(-max(h,0.)/(r*3.6))*.16;
  float x=t.x+uStand[i].y*h+(uLand.x*.5-t.x)*.050*h/uSize.y;
  return vec2(x,r*(1.+flare-.10*clamp(h/(r*14.),0.,1.)));
}
`;

export const FORM_FRAG = `${COMMON}${TREES}
out vec4 outColor;
/** Bark of an old redwood. a: round it, h: up it, both as if it were 62 px thick. Height, how much of a ridge. */
vec2 bark(float a,float h,float s){
  float wander=(noise(vec2(a*.018+s*50.,h*.0052))-.5)*34.+(noise(vec2(a*.085+s*9.,h*.026))-.5)*8.; float x=a+wander;
  float r1=abs(2.*noise(vec2(x*.098+s*90.,h*.0062+s*7.))-1.),r2=abs(2.*noise(vec2(x*.215+s*40.,h*.0150))-1.),r3=abs(2.*noise(vec2(x*.47+s*21.,h*.034))-1.);
  float f1=smoothstep(.0,.42,r1),f2=smoothstep(.0,.46,r2),f3=smoothstep(.0,.6,r3);
  float fibre=noise(vec2(x*1.15,h*.036+s*3.))-.5,fine=noise(vec2(x*2.3,h*.085))-.5,flake=noise(vec2(x*.16,h*.050+s*11.))-.5;
  float z=7.0*f1+2.0*f2*(.35+.65*f1)+.8*f3*f1+1.5*fibre+.9*fine+3.0*flake*f1+2.2*(noise(vec2(x*.05,h*.010+s*5.))-.5);
  return vec2(z,f1*(.45+.55*f2));
}
void main(){
  vec2 p=here(); float K=uLand.w; vec4 o=vec4(0.,0.,0.,0.);
  for(int i=ZERO;i<uTrunks;i++){
    vec2 t=trunkAt(i,p.y); float h=uStand[i].x-p.y,r=uTrunk[i].y,s=uTrunk[i].w; if(h<-r*.16) continue;
    float q=(p.x-t.x)/t.y; if(abs(q)>1.16) continue;
    float scale=62.*K/r,a=asin(clamp(q,-1.,1.)); vec2 b=vec2(4.,.6);
    if(r>4.*K){
      // At its foot it stands on ribs that run out into the ground.
      float ribs=exp(-max(h,0.)/(r*1.1)); b=bark(a*62.+ribs*16.*sin(a*5.+s*40.),h*scale/K,s);
      b.x+=9.*ribs*(sin(a*6.3+s*30.+.6*sin(a*3.))*.5+.5-.4);
    }
    float edge=1.+.024*(b.x/9.-.55)*smoothstep(5.*K,20.*K,r)+.022*(noise(vec2(h*.022/K,s*70.))-.5)+.012*(noise(vec2(p.y*.12/K,s*90.))-.5);
    if(abs(q)>edge) continue;
    if(h<r*.16*(noise(vec2(p.x*.15/K,s*31.))-.3)) continue;
    float small=min(1.,pow(r/(62.*K),.85));
    o=vec4(b.x*small*K,float(i)+1.,clamp(q,-1.,1.),b.y); break;
  }
  if(o.y<.5&&p.y>uLand.z){
    // The floor: moss in cushions, litter, roots.
    float d=(uSize.y+34.*K-uLand.z)/max(p.y-uLand.z,1.); vec2 g=vec2((p.x-uLand.x*.5)*d,d*210.*K);
    vec4 n1=relief(g+77.,520.*K),n2=relief(g*1.7,240.*K); float root=1.-smoothstep(.0,.16,abs(noise(g*vec2(.010,.022)/K+5.)-.5)),litter=noise(g*.16/K)*noise(g*.31/K+9.);
    o=vec4((9.*n1.x+4.5*n2.x+6.*root+4.*litter)*K/d,-1.,clamp(d*.1,0.,1.),clamp(.5+.8*n1.x-.7*root+.4*n2.x,0.,1.));
  }
  outColor=o;
}`;

/** Light that falls through the boughs and is cut by the trunks. x: how much, y: without the trunks. */
export const AIR_FRAG = `${COMMON}${TREES}
out vec4 outColor;
void main(){
  vec2 p=vec2(gl_FragCoord.x,uArea.w*uPx/4.-gl_FragCoord.y)*4./uPx+uArea.xy; vec2 to=uSun.xy-p; float l=length(to),a=atan(to.x,-to.y);
  // Holes in the roof of leaves: a few broad ones, thin ones between.
  float n=noise(vec2(a*15.+3.7,1.))*.62+noise(vec2(a*37.,5.))*.38,m=noise(vec2(a*92.,9.)); float ray=smoothstep(.50,.76,n)*(.55+.45*smoothstep(.25,.75,m))+.22*smoothstep(.62,.8,m);
  float len=smoothstep(1.55*uSize.y,.55*uSize.y,l)*.75+.25*smoothstep(1.9*uSize.y,.9*uSize.y,l),cut=0.;
  vec2 step_=to/l*17.*uLand.w; vec2 q=p+step_*hash(gl_FragCoord.xy);
  for(int s=ZERO;s<22;s++){
    q+=step_; if(q.y<-40.) break;
    for(int i=ZERO;i<uTrunks;i++){ float d=uTrunk[i].z; if(d<1.4||d>4.2) continue; vec2 t=trunkAt(i,q.y); cut=max(cut,(1.-smoothstep(.75,1.25,abs(q.x-t.x)/t.y))*(1.-float(s)/22.*.7)*(q.y<uStand[i].x?1.:0.)); }
  }
  float leaves=smoothstep(.30,.62,fbm(p*vec2(.021,.030)/uLand.w+3.)+.55*smoothstep(.42*uSize.y,.0,p.y)-.18);
  float whole=ray*len*(1.-.65*leaves*smoothstep(.5*uSize.y,.1*uSize.y,p.y));
  outColor=vec4(whole*(1.-.86*cut),whole,cut,1.);
}`;

/** Colour of everything that stands still; a = how far away it is. */
export const LIGHT_FRAG = `${COMMON}${TREES}
uniform sampler2D uForm, uAir; out vec4 outColor;
vec4 F(vec2 q){return texelFetch(uForm,clamp(ivec2(q),ivec2(0),textureSize(uForm,0)-1),0);}
/** The still's trees, carried on: their dark leaves laid over ours. u, v in the still. */
vec4 leaves(vec2 uv,float soft){vec3 c=linear(textureLod(uStill,uv,soft).rgb);float l=dot(c,vec3(.3,.6,.1));return vec4(c,1.-smoothstep(.055,.17,l));}
void main(){
  vec2 q=gl_FragCoord.xy,p=here(); float K=uLand.w; vec4 f=F(q); int id=int(f.y+(f.y<0.?-.5:.5));
  vec3 mist=mistAt(p); float d=40.; vec3 col=mist; vec2 air=textureLod(uAir,q/vec2(textureSize(uForm,0)),0.).rg;
  vec4 fine=relief(p,66.*K),mid=relief(p+41.,170.*K),wide=relief(p+9.,520.*K);
  if(id!=0){
    vec4 r=F(q+vec2(1.,0.)),l=F(q-vec2(1.,0.)),u=F(q+vec2(0.,1.)),b=F(q-vec2(0.,1.)); float z=f.x;
    vec2 s=vec2((abs(r.y-f.y)<.5?r.x:z)-(abs(l.y-f.y)<.5?l.x:z),(abs(b.y-f.y)<.5?b.x:z)-(abs(u.y-f.y)<.5?u.x:z))*.5*uPx;
    float ao=0.;
    for(int i=ZERO;i<10;i++){ float a=float(i)*2.39996,far=(1.2+float(i)*.85)*K; vec4 o=F(q+vec2(cos(a),sin(a))*far*uPx); ao+=abs(o.y-f.y)<.5?clamp((o.x-z)/(far+1.),0.,1.):0.; }
    ao=exp(-ao*.50);
    if(id>0){
      int i=id-1; float r0=uTrunk[i].y,h=uStand[i].x-p.y,own=uTrunk[i].w,x=f.z; d=uTrunk[i].z; vec2 at=vec2(p.x*62.*K/r0+own*900.,h*62.*K/r0);
      vec3 n=normalize(vec3(x,.0,sqrt(max(.02,1.-x*x)))+vec3(-s.x,s.y,0.)*.66);
      float ridge=f.w; vec3 wood=mix(vec3(.040,.025,.017),vec3(.200,.112,.070),ridge*(.80+.35*fine.x)); wood=mix(wood,vec3(.165,.150,.125),smoothstep(.10,.70,ridge*.5+mid.x*.9+.5*wide.x+.1)*.65);
      wood*=.80+.55*noise(vec2(at.x*.05,at.y*.006+own*8.));
      // Moss: from the ground up, on the side away from the light, in the furrows last.
      float moss=smoothstep(.34,.80,.66*exp(-h/(r0*4.6))+.30*smoothstep(.3,-.9,x)+.55*wide.x+.30*mid.x+.22*ridge); vec3 fur=vec3(.052,.092,.020)*(.55+1.1*fbm(at*vec2(.32,.32)/K)+.8*fine.x); 
      wood=mix(wood,fur,moss*.90); n=normalize(n+vec3(fine.y,fine.z,0.)*moss*.9);
      vec3 L=normalize(vec3(.80,.46,.30)); float nd=max(0.,dot(n,L)),rim=pow(1.-max(0.,n.z),2.2)*smoothstep(-.15,.75,x);
      float roof=mix(.38,1.,smoothstep(.02*uSize.y,.52*uSize.y,p.y)),dapple=mix(.55,1.35,smoothstep(.35,.62,fbm(p*vec2(.017,.009)/K+own*20.)));
      vec3 sunny=SUNNY*(nd*1.55*dapple+1.10*rim)*roof*mix(1.05,.8,smoothstep(1.,4.,d)); sunny+=SUNNY*air.x*(nd*2.2+.25)*smoothstep(1.2,1.9,d);
      vec3 sky=vec3(.080,.125,.098)*(.55+.45*n.y+.35*n.x)*mix(.6,1.,roof);
      col=wood*ao*(sunny+sky*1.9); col+=vec3(.06,.085,.06)*pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),18.)*(1.-moss)*ridge*.55*roof*ao;
      // What the mist gives back at the edges, and mist round the foot.
      col+=mist*wood*1.2*rim;
      float low=exp(-max(h,0.)/(uSize.y*.30/d)); float fog=clamp(thick(d)+low*.34*smoothstep(1.3,2.6,d),0.,1.); col=mix(col,mist*(1.+.20*air.x),fog);
    } else {
      d=max(1.,(uSize.y+34.*K-uLand.z)/max(p.y-uLand.z,1.)*1.15); float m=f.w;
      vec3 n=normalize(vec3(-s*1.3,1.)); vec3 moss=vec3(.050,.095,.020)*(.6+1.3*fbm(p*.5/K)),dirt=vec3(.050,.032,.018)*(.6+1.4*noise(p*.42/K)); vec3 g=mix(dirt,moss,smoothstep(.30,.62,m));
      col=g*ao*(SUNNY*(max(0.,dot(n,normalize(vec3(.6,-.55,.5))))*1.2+air.x*1.6)+vec3(.10,.15,.11)*1.4); col=mix(col,mist*1.05,clamp(thick(d)*1.15,0.,1.));
    }
  } else {
    // Farther than all trunks: only the mist and paler trunks in it.
    float far=noise(vec2(p.x*.060/K+.4*noise(vec2(p.y*.01,3.)),7.)); col=mix(mist,mist*.74,smoothstep(.56,.70,far)*smoothstep(uLand.z,uLand.z-60.*K,p.y)*.6); col*=1.+.35*air.y;
  }
  outColor=vec4(col,d);
  // Boughs. Twice the still's own corner: far ones paler, near ones dark. Never its machines: only u < .2, v < .62.
  vec2 at=(p-uStillAt.xy)/uStillAt.zw; float torn=.09*(fbm(p*.035/K)-.5)+.03*mid.x;
  if(uPhone<.5){
    vec2 b1=vec2(.235-(p.x-uLand.x*.38)/uStillAt.z/1.15,at.y*.90+.06); float k1=smoothstep(.0,.05,b1.x+torn)*smoothstep(.205,.150,b1.x+torn)*smoothstep(.55,.30,b1.y+torn*1.6); vec4 c1=leaves(b1,.6);
    vec2 b2=vec2((p.x+14.*K)/uStillAt.z/1.30,at.y*.80+.10); float k2=smoothstep(.215,.150,b2.x+torn)*smoothstep(.52,.24,b2.y+torn*1.6-.10*smoothstep(.10,.0,b2.x)); vec4 c2=leaves(b2,.2);
    vec2 b3=vec2(-at.x+.012,at.y); float k3=smoothstep(.205,.140,b3.x+torn)*smoothstep(-.012,.0,b3.x)*smoothstep(.66,.44,b3.y+torn*1.4); vec4 c3=leaves(max(b3,0.),0.);
    if(d>1.6) outColor.rgb=mix(outColor.rgb,mix(c1.rgb*.8,mist,.42),k1*c1.a);
    if(d>1.6) outColor.rgb=mix(outColor.rgb,mix(c3.rgb,mist,.10),k3*c3.a);
    outColor.rgb=mix(outColor.rgb,c2.rgb*.62,k2*c2.a);
  }
}`;

export const PRESENT_FRAG = `${COMMON}${TREES}
uniform sampler2D uForm, uAir, uLit, uHaze; uniform vec4 uHead; uniform float uShake; out vec4 outColor; // head: x, y, far, bright
void main(){
  vec2 p=here(); float K=uLand.w; vec2 at=(p-uArea.xy)/uArea.zw,uv=vec2(at.x,1.-at.y);
  // The boughs shake.
  vec2 sway=vec2(sin(uSun.w*5.+p.y*.02),cos(uSun.w*6.3+p.x*.03))*uShake*3.2*K*smoothstep(.40,.0,at.y);
  vec4 l=texture(uLit,uv+sway/uArea.zw); vec3 c=l.rgb; float d=l.a; vec2 air=texture(uAir,uv).rg; float clear=texture(uHaze,at).r;
  // The still goes on from here: its own pixels, so that there is no seam.
  vec2 su=(p-uStillAt.xy)/uStillAt.zw; float torn=(fbm(p*vec2(.020,.012)/K)-.5)*70.*K,low0=smoothstep(.62*uSize.y,.74*uSize.y,p.y),join=smoothstep(uLand.x+mix(-4.,92.,low0)*K,uLand.x+mix(76.,156.,low0)*K,p.x+torn)*step(1.6,d)*(1.-uPhone);
  if(join>0.){ vec3 st=linear(textureLod(uStill,su,0.).rgb); c=mix(c,st*(1.+.35*uSun.z*air.y),join); d=mix(d,4.5,join); }
  // The fast thing lights what it passes.
  if(uHead.w>.001){
    vec2 v=(uHead.xy-p)/K; float gap=(d-uHead.z)*46.,r2=dot(v,v)+gap*gap*.6; float x=textureLod(uForm,uv,0.).z; vec3 n=normalize(vec3(x,0.,sqrt(max(.05,1.-x*x)))),L=normalize(vec3(v.x,-v.y,-gap*.55+24.));
    float reach=9000./(uHead.z*uHead.z*.5+.5); c+=(c*3.2+vec3(.020,.018,.010))*SUNNY*uHead.w*(.25+max(0.,dot(n,L)))*reach/(r2+reach)*(1.-join*.5)*step(uHead.z*.72,d+.6);
  }
  // Mist that moves: rolls low between the trunks. A hand parts it; its edge curls.
  float t=uSun.w; vec2 m=p/K; float n1=fbm(m*vec2(.0052,.0110)+vec2(-t*.055,t*.012)),n2=fbm(m*vec2(.012,.024)+vec2(-t*.10,-t*.02)+n1*1.6);
  float low=smoothstep(uLand.z-430.*K,uLand.z-90.*K,p.y),body=clamp(.42+(n1*.8+n2*.75-.62)*2.1,0.,1.)*mix(.30,1.,low)*smoothstep(1.25,2.7,d)*mix(1.,.50,join);
  float rim=clear*(1.-clear)*4.; body=body*(1.-clear)+rim*(.10+.62*smoothstep(.38,.70,n2))*smoothstep(1.2,2.,d);
  vec3 mist=mistAt(p)*(1.10+.75*air.x*(1.+uSun.z)); c=mix(c,c*vec3(1.28,1.26,1.16),clear*.75*smoothstep(1.3,2.4,d)); c*=mix(vec3(1.),vec3(.26,.34,.30),clear*smoothstep(3.6,8.5,d)*(1.-join)); c=mix(c,mist*(1.+.45*rim),min(1.,body)*.86);
  // Light in the mist.
  float grainy=.62+.55*smoothstep(.25,.75,fbm(m*vec2(.010,.014)+vec2(-t*.09,t*.05)));
  c+=SUNNY*vec3(.88,1.,.92)*air.x*(.52+.52*uSun.z)*(1.-.35*clear)*grainy*mix(.26,1.,smoothstep(1.1,2.4,d))*mix(1.,.40,join)*mix(smoothstep(uLand.x+165.*K,uLand.x+70.*K,p.x),1.,uPhone)*(1.-.55*clear)*mix(1.,.45,uPhone);

  // The title: pale stone slabs that have stood here for long, moss on their tops.
  float lod=log2(max(1.,float(textureSize(uLogo,0).x)/uInk.z)),al=logoAt(p,lod-1.).a,deep=0.,near=logoSoft(p,lod+4.4);
  float shade=max(near,logoSoft(p-vec2(5.,9.)*K,lod+3.2)); c*=1.-.50*shade*(1.-al);
  for(int i=ZERO;i<7;i++) deep=max(deep,logoAt(p-vec2(.55,.95)*(float(i)+1.)*.85*K,lod-.6).a);
  vec4 g=relief(p,58.*K),g2=relief(p+31.,150.*K); float over=1.-logoAt(p-vec2(0.,(1.8+2.8*noise(p*.16/K)+1.6*g.x)*K),lod-.4).a,over2=logoAt(p+vec2(0.,(1.6+1.8*noise(p*.20/K+4.))*K),lod-.4).a;
  float moss=max(al*over,(1.-al)*over2*step(.42,noise(p*.13/K+2.)))*smoothstep(.40,.62,noise(p*vec2(.030,.012)/K+9.)+.12*g2.x)*smoothstep(.5,.9,logoAt(p+vec2(0.,15.*K),lod).a)*smoothstep(.5,.9,logoAt(p+vec2(0.,21.*K),lod).a)*smoothstep(.5,.9,logoAt(p+vec2(0.,10.*K),lod).a)*smoothstep(uInk.y+.10*uInk.w,uInk.y+.13*uInk.w,p.y);
  vec3 side=vec3(.070,.082,.062)*(.6+.7*noise(p*.4/K)); c=mix(c,side,deep*(1.-al));
  float gleam=air.x*(1.+1.2*uSun.z),lift=mix(1.06,.80,clamp((p.y-uInk.y)/uInk.w,0.,1.));
  vec3 stone=vec3(.97,.985,.885)*lift*(.97+.055*g2.x+.03*g.x)+SUNNY*gleam*.22; if(uHead.w>0.){vec2 v=(uHead.xy-p)/K;stone+=SUNNY*uHead.w*.30*exp(-dot(v,v)/16000.);}
  c=mix(c,stone,al);
  vec3 cushion=mix(vec3(.030,.060,.012),vec3(.17,.26,.055),clamp(.45+.9*g.x+.5*(noise(p*.9/K)-.5)+.25*gleam,0.,1.)); c=mix(c,cushion,moss);
  float solid=max(max(al,deep),moss);

  c*=mix(hush(p),1.,max(al,moss))*foot(p);
  vec2 room=textureLod(uRoom,p/uSize,0.).rg; float e=uPhone>.5?smoothstep(uArea.y+4.,uArea.y+96.*K,p.y):smoothstep(uLand.y,uLand.y-90.*K,p.x);
  if(uPhone>.5){ float giant=step(f_(p),.5); e*=max(giant,smoothstep(uInk.y-34.*K,uInk.y+26.*K,p.y)); }
  e=max(e*smoothstep(4.,30.,room.y),solid); outColor=vec4((screen(c)+(hash(gl_FragCoord.xy)-.5)/255.)*e,e);
}`.replace("void main(){", "/** 0 where one of the near trunks stands. */\nfloat f_(vec2 p){return texelFetch(uForm,ivec2(gl_FragCoord.xy),0).y>.5&&textureLod(uLit,vec2((p.x-uArea.x)/uArea.z,1.-(p.y-uArea.y)/uArea.w),0.).a<1.5?0.:1.;}\nvoid main(){");
