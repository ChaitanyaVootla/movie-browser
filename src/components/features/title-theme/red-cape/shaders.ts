/** Man of Steel: his cape as ONE cloth (the still's own, moved, then carried on), the still's sky and ice behind it, and the air he breaks through (GLSL). */
import { FRAG, OWN_UNIT, VERT } from "../ring-mail/gl";
import { KNOTS } from "./cape";
import { HEM } from "./cut";

export const WAVE = OWN_UNIT;
export const FOLD = OWN_UNIT + 1;
/** The height map of the folds: along, across. */
export const FOLD_SIZE = [896, 448] as const;

/** Where the cloth stops being the still's (u), its length and height, px over which the still's look goes over into ours. */
const CLOTH = `uniform float uSeam,uFar; uniform vec2 uCloth; uniform float uFlow,uTight,uWind;`;
/** The hem in the still, his shoulder (right of it the page's own picture stays), and how the page itself darkens the still (linear): ours must begin just as dark. */
const PLACE = `
uniform float uHem[${HEM.length}];
float hemAt(float x){float t=clamp(x*40.,0.,${(HEM.length - 1.001).toFixed(3)});int i=int(t);return mix(uHem[i],uHem[i+1],t-float(i));}
float shoulder(float y){return .497-.2607*min(y,.585);}
float page(vec2 p){
  float x=p.x/uSize.x,y=(p.y-uStillAt.y)/uStillAt.w,k=1.;
  if(uPhone>.5) k=mix(.42,1.,1.-pow(1.-clamp(y/.34,0.,1.),1.6));
  else if(uStillAt.x<80.) k=mix(.33,.95,smoothstep(.2,.7,x))+.40*(1.-smoothstep(0.,.19,x));
  return pow(k,2.2);
}`;

/**
 * The folds as heights, px towards us. r: all that is lit in our part; g: only what moves (the hand's waves, the wind's).
 * The still's part knows only g: its folds are in the picture. Ours grow out of nothing behind the still's edge.
 */
export const FOLD_FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uWave; ${CLOTH} out vec4 outColor;
vec2 turn(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453)*2.-1.;}
float soft(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(dot(turn(i),f),dot(turn(i+vec2(1.,0.)),f-vec2(1.,0.)),u.x),mix(dot(turn(i+vec2(0.,1.)),f-vec2(0.,1.)),dot(turn(i+1.),f-1.),u.x),u.y);}
/** A round back that falls into a crease. */
float crease(float n,float k,float round_){return sqrt(n*n*k*k+round_);}
/** The waves are few numbers: read them smoothly. */
float waveAt(vec2 u){
  vec2 s=vec2(textureSize(uWave,0)),p=(u*(s-1.)+.5)-.5,i=floor(p),f=fract(p);
  vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,b=(4.+f*f*(3.*f-6.))/6.,c=(1.+3.*f*(1.+f*(1.-f)))/6.,d=f*f*f/6.;
  vec2 g=a+b,h=c+d,x=(i-.5+b/g)/s,y=(i+1.5+d/h)/s;
  return mix(mix(textureLod(uWave,y,0.).r,textureLod(uWave,vec2(x.x,y.y),0.).r,g.x),mix(textureLod(uWave,vec2(y.x,x.y),0.).r,textureLod(uWave,x,0.).r,g.x),g.y);
}
void main(){
  vec2 q=gl_FragCoord.xy/vec2(${FOLD_SIZE.join(".,")}.); float u=q.x,v=q.y,t=u*uCloth.x/620.-uFlow;
  float beyond=max(0.,u-uSeam)*uCloth.x,ours=smoothstep(0.,uFar*1.15,beyond),away=u*uCloth.x/uCloth.y,loose=smoothstep(.12,uSeam*uCloth.x/uCloth.y+.75,away);
  float a=soft(vec2(t*.9,v*1.5+3.)),b=soft(vec2(t*1.9+7.,v*2.9+1.));
  float n1=soft(vec2(t*.72+1.3,v*3.1+1.35*a+.35*b));
  float n2=soft(vec2(t*1.05+4.,v*6.2+2.8*a+.9*b+1.7*n1));
  float n3=soft(vec2(t*1.8+9.,v*11.+4.*a+2.*n2));
  float some=smoothstep(-.22,.3,soft(vec2(t*1.2+11.,v*2.1+5.))),few=smoothstep(-.05,.4,soft(vec2(t*1.7+3.,v*3.+15.)));
  float round_=crease(n1,2.6,.006),swing=sin(6.2832*(t*.85+.16*v)+2.*a);
  float h=104.*round_+(10.+32.*some)*crease(n2,2.6,.012)+6.*few*crease(n3,2.6,.03)+24.*swing;
  // Pulled tight: straight hard folds from the shoulders.
  float s=v*7.+.25*a,hard=26.*abs(sin(3.1416*s))+5.*abs(sin(3.1416*(s*2.3+.4)));
  float moves=waveAt(q)*smoothstep(.08,.32,away)+loose*uWind*(26.*swing+64.*(1.-ours)*(round_-.32))+loose*(1.-ours)*uTight*.45*(hard-20.);
  outColor=vec4(mix(h,hard,uTight)*ours+moves,moves,0.,1.);
}`;

export const CAPE_VERT = `${VERT}
layout(location=0) in vec3 aAt; layout(location=1) in vec4 aRest; layout(location=2) in vec4 aWay;
// How far the edges are from where they belong.
uniform vec2 uTop[${KNOTS}],uLow[${KNOTS}]; uniform sampler2D uFold; ${CLOTH}
out vec4 vAt; out vec3 vUv; out vec2 vFrom; out vec2 vU; out vec2 vV;
/** Everything that moves the cloth at q away from its place; way = across it. */
vec2 moved(vec2 q,vec2 way){
  float t=clamp(q.x,0.,1.)*${(KNOTS - 1).toFixed(1)}; int i=min(int(t),${KNOTS - 2}); float f=t-float(i);
  vec4 w=vec4(((2.-f)*f-1.)*f,(3.*f-5.)*f*f+2.,((4.-3.*f)*f+1.)*f,(f-1.)*f*f)*.5;
  int a=max(i-1,0),b=i+1,c=min(i+2,${KNOTS - 1});
  vec2 top=uTop[a]*w.x+uTop[i]*w.y+uTop[b]*w.z+uTop[c]*w.w,low=uLow[a]*w.x+uLow[i]*w.y+uLow[b]*w.z+uLow[c]*w.w;
  // The long waves: at rest only in our part, with the wind from the shoulder on, more and more.
  float away=q.x*uCloth.x/uCloth.y,still=smoothstep(uSeam+.06,1.,q.x)*9.,wind=smoothstep(.12,uSeam*uCloth.x/uCloth.y+1.2,away)*34.*uWind;
  float s=6.2832*(q.x*uCloth.x/620.*.85-uFlow*.85+.16*q.y);
  return mix(top,low,q.y)+way*(1.-.8*uTight)*(still+wind*(1.-.8*uPhone*smoothstep(.45,.95,q.y)))*sin(s);
}
void main(){
  vec2 q=aAt.xy,e=vec2(.006,.012),way=normalize(aWay.zw); vUv=aAt; vFrom=aRest.zw;
  vU=aWay.xy+(moved(q+vec2(e.x,0.),way)-moved(q-vec2(e.x,0.),way))/(min(q.x+e.x,1.)-max(q.x-e.x,0.));
  vV=aWay.zw+(moved(q+vec2(0.,e.y),way)-moved(q-vec2(0.,e.y),way))/(2.*e.y);
  // Phones: the hem lies right under his face, it only ripples.
  float h=textureLod(uFold,q,1.5).r,ours=smoothstep(0.,uFar*1.15,aAt.z),calm=1.-.85*uPhone*smoothstep(.45,.95,q.y)*smoothstep(uSeam,uSeam+.25,q.x);
  vec2 p=aRest.xy+moved(q,way)+calm*vec2(-.05,-.24)*(h-24.*ours)*smoothstep(.1,.4,q.x*uCloth.x/uCloth.y);
  vAt=vec4(p,h,length(p-aRest.xy)); gl_Position=screen(vec3(p,h),1./900.);
}`;

export const CAPE_FRAG = `${FRAG}
in vec4 vAt; in vec3 vUv; in vec2 vFrom; in vec2 vU; in vec2 vV;
uniform sampler2D uFold; ${CLOTH} ${PLACE} uniform vec3 uKey; uniform float uLeft;
vec2 high(vec2 u,float lod){return textureLod(uFold,u,lod).rg;}
/** The flare's flat streak lies over the picture, not on the cloth: it stays level whatever the cloth does. */
vec3 streak(vec2 p,float beyond){vec2 q=(p-uStillAt.xy)/uStillAt.zw;q.y-=.609;return vec3(.018,.0165,.037)*(1.+max(0.,q.x-.023)*24.*(1.-smoothstep(0.,uFar*.3,beyond)))*exp(-q.y*q.y*1900.-beyond/(uFar*.88));}
/** The still's cape without that streak: its band is filled from above and below. */
vec3 plain(vec2 from,vec3 real,float blur){
  vec2 q=(from-uStillAt.xy)/uStillAt.zw; float t=clamp((q.y-.556)/.107,0.,1.)*(1.-smoothstep(.066,.09,q.x));
  float band=smoothstep(.553,.573,q.y)*(1.-smoothstep(.645,.665,q.y))*(1.-smoothstep(.133,.156,q.x));
  vec3 a=stillAt(vec2(from.x,uStillAt.y+uStillAt.w*.555),blur+2.),b=stillAt(vec2(from.x,uStillAt.y+uStillAt.w*.664),blur+2.);
  return mix(real,mix(a,b,t),band);
}
void main(){
  vec2 p=vAt.xy,u=vUv.xy; float beyond=vUv.z,out_=smoothstep(0.,uFar,beyond);
  // Soft like the picture where it leaves the picture, sharper only farther out.
  float lod=mix(2.6,.3,smoothstep(0.,uFar*1.7,beyond)); vec2 cell=exp2(lod)/vec2(textureSize(uFold,0));
  vec2 h=high(u,lod),hu=(high(u+vec2(cell.x,0.),lod)-high(u-vec2(cell.x,0.),lod))/(2.*cell.x),hv=(high(u+vec2(0.,cell.y),lod)-high(u-vec2(0.,cell.y),lod))/(2.*cell.y);
  vec3 n=normalize(cross(vec3(vV,hv.x),vec3(vU,hu.x))),m=normalize(cross(vec3(vV,hv.y),vec3(vU,hu.y))); float back=step(n.z,0.); n*=1.-2.*back; m*=1.-2.*step(m.z,0.);
  vec2 c=vec2(u.x*length(vU),u.y*length(vV)); vec4 fine=relief(c*vec2(.35,1.),70.);

  // 1. The still's cape: its own pixels, on the moved cloth. A wave lights them up or shades them.
  float blur=mix(.6,3.,smoothstep(0.,uFar*.5,beyond)),off=smoothstep(3.,22.,vAt.w);
  vec3 his=stillAt(vFrom,blur); his=mix(his,plain(vFrom,his,blur)+streak(p,beyond),max(off,smoothstep(0.,30.,beyond)));
  float sway=dot(m,uKey)-uKey.z/length(uKey);
  // Only the cloth is lit, not the strip of sky under its hem.
  vec2 q=(vFrom-uStillAt.xy)/uStillAt.zw; float under=q.y-hemAt(q.x),cloth_=max(1.-smoothstep(-.012,-.002,under),smoothstep(0.,10.,beyond)); sway*=cloth_;
  his=max(his,0.)*max(.25,1.+1.9*sway)+vec3(.115,.0022,.0085)*max(0.,sway);

  // 2. Our part.
  n=normalize(n+vec3(fine.yz*.10*out_,0.));
  float wide=high(u,5.).x-h.x,near=high(u,3.2).x-h.x,open=exp(-max(0.,wide)/30.)*exp(-max(0.,near)/9.);
  // The light comes from low on the right, past him; folds throw their shadow on the next.
  float det=vU.x*vV.y-vU.y*vV.x; det=abs(det)<1.?1.:det;
  vec2 d=vec2(uKey.x*vV.y-uKey.y*vV.x,vU.x*uKey.y-vU.y*uKey.x)/det/length(uKey.xy); float up=uKey.z/length(uKey.xy),lit=1.;
  for(int i=ZERO;i<7;i++){float s=6.+float(i*i)*3.2;lit=min(lit,1.-smoothstep(-2.,7.+s*.12,high(u+d*s,1.+lod*.5).x-h.x-s*up));}
  float nl=max(0.,dot(n,uKey)),key=pow(smoothstep(.27,.97,nl),1.25)*lit,sky=max(0.,dot(n,normalize(vec3(-.35,-.8,.42))));
  float weave=sin((c.x+c.y)*2.6)*.5+.5;
  vec3 red=mix(vec3(.21,.0016,.010),vec3(.25,.0036,.0065),out_)*(1.+(.05*fine.x-.05+.1*weave)*out_);
  vec3 col=red*(key*1.25+.022*open)+vec3(.042,.0017,.003)*sky*sky*open;
  float crest=smoothstep(.6,4.,h.x-high(u,2.6+lod*.4).x)*smoothstep(.1,.6,nl+.35*sky);
  col+=red*crest*(.35*lit+.12)*out_;
  float edge=1.-n.z; col+=vec3(.16,.015,.022)*edge*edge*edge*(.5*lit*nl+.10*sky)*open;
  // Its hem, and the pale sky that comes through where it is thin.
  float rim=(1.-u.y)*length(vV),end=(1.-u.x)*length(vU),sewn=min(min(u.y*length(vV),rim),end);
  col*=1.-.55*smoothstep(2.2,.6,abs(sewn-10.))*out_; col+=vec3(.11,.006,.008)*smoothstep(8.,0.,sewn)*(.35+.65*open);
  // Behind the light it is almost black; the full red comes on the way out. The still's own dark folds run on into it as shade.
  float shade=clamp(stillAt(vFrom,46.).r/.085,.22,1.25);
  col*=mix(.5,1.15,smoothstep(0.,uFar*1.35,beyond))*mix(1.,.86,smoothstep(uFar*1.35,uFar*2.7,beyond))*mix(shade,1.,smoothstep(uFar*.3,uFar*1.35,beyond));
  col=mix(col,col*.5,back)+streak(p,beyond);

  col=mix(his,col,out_);
  float line=shoulder(q.y),whole=max(1.-smoothstep(line-.16,line-.05,q.x),smoothstep(0.,6.,beyond));
  float words=roomAt(p).x; col*=mix(1.,mix(.42,1.,smoothstep(-10.,110.,words)),whole);
  col*=page(p);
  // At his shoulder it lies exactly on the page's own picture and begins there unseen. Once it has moved, the strip of sky under his hem stays behind.
  float more=.03*uLeft*smoothstep(-.07,-.025,under),in_=max(1.-smoothstep(line+more-.025,line+more,q.x),smoothstep(0.,6.,beyond));
  float strip=(1.-smoothstep(0.,10.,beyond))*smoothstep(-.004,.004,under-mix(.03,mix(.016,-.006,smoothstep(.02,.12,(uSeam-u.x)*uCloth.x/uStillAt.z)),smoothstep(2.,34.,vAt.w)));
  outColor=show(col,in_*(1.-strip)*smoothstep(0.,2.6,min(rim,end)));
}`;

/** What the cape uncovers: the still's sky and ice without the cape, soft, carried on to the left. */
export const ROOM_FRAG = `${FRAG}
uniform vec4 uLand; uniform vec2 uTear; uniform float uFlow,uPxl; uniform vec4 uCone; uniform vec2 uFlare; uniform float uLeft; ${PLACE}
float par(float a){return a*a;}
float fold(float t,float w){return w-abs(mod(t,2.*w)-w);}
vec3 bit(vec2 q,float blur){return stillAt(uStillAt.xy+uStillAt.zw*q,blur);}
/** The picture without the cape: sky above, ice below, both out of the columns where the hem hangs high, as bright as the place itself. */
vec3 bare(vec2 q,float level){
  float gone=max(0.,.17-q.x),x=q.x>.17?.17+fold(q.x-.17,.16):.17+fold(gone*.55,.15),hem=hemAt(x)+.02,far=smoothstep(0.,.10,gone),up=max(0.,hem-q.y),wide=.0012+up*.10+far*.012;
  float s=clamp(q.x,.15,.33),g=clamp(q.x,.05,.33),t=q.x>.17?s:.17+fold(max(0.,.17-s)*.55,.15),k_=q.x>.17?g:.17+fold(max(0.,.17-g)*.55,.15);
  float y=up>0.?hem+min(up*.45,.10):q.y; vec3 sky=vec3(0.);
  for(int i=ZERO;i<4;i++){float k=float(i)-1.5;sky+=bit(vec2(x+k*wide,min(y+abs(k)*wide*.5,.68)),.7+up*70.+far*7.)*.25;}
  sky+=bit(vec2(s,.672),10.)-bit(vec2(t,.672),10.);
  vec3 low=bit(vec2(x,q.y),.7+far*1.5)+bit(vec2(g,.80),18.)-bit(vec2(k_,.80),18.);
  return max(vec3(0.),mix(sky,low,smoothstep(level-.012,level+.008,q.y)));
}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl);
  vec2 q=(p-uStillAt.xy)/uStillAt.zw; float level=.695;
  // Clouds, and the hole he tore into them.
  vec2 r=p-uCone.xy; r.y*=1.12; float far=length(r)/uSize.y,turn=atan(r.y,r.x)/6.28318;
  vec4 rag=relief(vec2(turn*900.,far*150.),300.),shred=relief(vec2(turn*1080.,far*210.),120.);
  float edge=far-(.06+.33*uTear.x)+(.16*rag.x+.07*shred.x)*uTear.x,hole=smoothstep(.05,-.09,edge)*smoothstep(0.,.25,uTear.x);
  float lip=exp(-par((edge-.06)/.085))*smoothstep(0.,.3,uTear.x);
  vec2 sky=p+vec2(uFlow*70.,0.);
  vec4 big=relief(sky*vec2(.55,1.),620.),mid=relief(sky*vec2(.7,1.2)+vec2(90.,40.),250.),small=relief(sky*vec2(.8,1.1)+7.,90.);
  float cloud=big.x+.55*mid.x+.26*small.x,down=clamp(q.y/level,0.,1.);
  float bright=clamp(.52-.5*(big.y+.8*mid.y+.5*small.y)+.4*(mid.z+.7*small.z),0.,1.4);
  vec3 air=mix(vec3(.105,.135,.16),vec3(.50,.58,.63),bright*smoothstep(-.6,.7,cloud))*(.72+.75*down);
  vec3 clear=mix(vec3(.050,.135,.27),vec3(.30,.47,.60),down*down);
  air=mix(air,clear,hole);
  air=mix(air,vec3(.74,.83,.89)*(.62+.45*shred.x+.4*rag.x),clamp(lip*(.75+.8*shred.x),0.,1.)*.8);
  // Near the flare the still's own sky goes on upwards, softer and softer, with the flare's glow in it.
  float over=max(0.,.60-q.y)+max(0.,.02-q.x)*.6,off=clamp(-q.x*9.,0.,1.); vec2 bent=q+vec2(mid.y,mid.z)*.012*off;
  air=mix(bare(bent+vec2(mid.y,0.)*over*.1,level),air,smoothstep(.02,.22,over)*(1.-smoothstep(level-.012,level+.008,q.y)));
  vec2 g=(p-uFlare)/uStillAt.w; air+=vec3(.20,.32,.46)*exp(-dot(g,g)*22.)*smoothstep(0.,.1,over);
  vec3 far_=mix(air,bit(vec2(q.x>0.?q.x:fold(-bent.x,.36),q.y),mix(.5,2.,off)),smoothstep(.79,.83,q.y));
  // The picture itself wherever his cape is not.
  // Once the hem has left its place (uLeft) no tip of it stays behind at the shoulder.
  float line=shoulder(q.y)-.025+.03*uLeft*smoothstep(-.07,-.025,q.y-hemAt(q.x)),free=max(smoothstep(.012,mix(.045,.11,1.-smoothstep(.06,.2,q.x)),q.y-hemAt(q.x)),smoothstep(line-.004,line,q.x));
  far_=mix(far_,stillAt(p,.5),free*step(0.,q.x)*step(q.y,1.));
  float a=1.-smoothstep(line-mix(.03,.20,smoothstep(.03,.13,q.y-hemAt(q.x))),line,q.x),below=0.; // Under the hem both show the same ice: there it goes over slowly.
  // Phones: under the picture the ice goes on, in the dark; the page lets the picture's lower end go dark.
  if(uPhone>.5){
    vec3 under=stillAt(uStillAt.xy+uStillAt.zw*vec2(.02+fold(q.x*.62+.03*mid.y,.34),.80+fold(max(0.,q.y-1.)*.34,.18)),3.)*(.62+.3*big.x);
    far_=mix(far_,under,smoothstep(.90,1.,q.y)); below=smoothstep(uLand.z,uLand.z+26.,p.y);
    far_*=mix(pow(1.-smoothstep(.47,.86,q.y),2.2)*page(p),1.,below); a=max(a,below);
  }
  else far_*=page(p);
  // It gets darker to the left, a storm stands there.
  vec3 c=far_*mix(uLand.w,1.,smoothstep(uLand.x-uSize.x*.42,uLand.x+10.,p.x));
  // Dark behind the texts, but not where the page's own picture, dark by itself, begins.
  vec2 near=roomAt(p); float title=length(max(abs(p-uInk.xy-uInk.zw*.5)-uInk.zw*.5,0.));
  c*=mix(1.,mix(.17,1.,smoothstep(-10.,130.,near.x))*mix(mix(1.,.42,uTear.y),1.,smoothstep(0.,110.,title)),uPhone>.5?below:uStillAt.x<80.?1.-smoothstep(line-.2,line-.05,q.x):1.);
  outColor=show(c,a);
}`;

/** What flies in the air: ice dust in the wind, the ring of the lift-off, the cone of vapour. */
export const AIR_FRAG = `${FRAG}
uniform vec4 uRing; uniform vec4 uCone; uniform float uWind,uFlow,uPxl;
float par(float a){return a*a;}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uPxl,uArea.w-gl_FragCoord.y/uPxl);
  float a=0.,lightOn=.72;
  // Dust: short streaks along the wind, at two depths.
  for(int i=ZERO;i<2;i++){
    float k=1.+float(i)*.9; vec2 q=vec2(p.x+p.y*.22,p.y-p.x*.16)/k; q.x+=uFlow*uSize.x*(1.5+float(i)*.5)+float(i)*400.;
    float row=floor(q.y/17.),x=q.x/210.+hash(vec2(row,3.+float(i))),id=floor(x); vec2 h=vec2(hash(vec2(row,id)),hash(vec2(id+7.,row)));
    float y=(fract(q.y/17.)-.2-.6*h.x)*17.,s=fract(x)-.1-.6*h.y,wide=.6+1.1*h.x;
    a+=step(.62,h.y)*smoothstep(wide+.8,wide*.2,abs(y))*smoothstep(0.,.06+.1*uWind,s)*smoothstep(.07+.10*uWind,.01,s)*(.55-.2*float(i));
  }
  a*=smoothstep(.08,.6,uWind)*.7*(1.-smoothstep(uStillAt.x+uStillAt.z*.12,uStillAt.x+uStillAt.z*.45,p.x+uPhone*-900.));
  // The ring: vapour that runs out over the ground.
  if(uRing.w>.002){
    vec2 q=(p-uRing.xy)/vec2(1.,.27); float r=length(q),turn=atan(q.y,q.x);
    vec4 puff=relief(vec2(turn*190.,r*.55-uRing.z*.4),170.),tiny=relief(vec2(turn*320.,r*.8-uRing.z*.5+60.),80.);
    float wide=30.+uRing.z*.26,d=(r-uRing.z+puff.x*wide*.9)/wide,high=smoothstep(1.5,-.4,abs(d+.2));
    a+=high*(.80+.55*puff.x+.35*tiny.x)*uRing.w*smoothstep(-1.5,.3,d+1.4);
  }
  // The cone: a veil of vapour that flares like the bell of a trumpet, thick only where it turns away from us, and its torn rim.
  if(uCone.w>.002){
    float y=(p.y-uCone.y)/uSize.y,x=(p.x-uCone.x)/uSize.y,size=uCone.z,deep=y/size;
    float wide=size*(.10+.95*deep*deep),s=abs(x)/max(.01,wide),turn=asin(clamp(x/max(.01,wide),-1.,1.));
    vec4 puff=relief(vec2(turn*150.,y*380.-uFlow*260.),230.),torn=relief(vec2(turn*260.,y*560.-uFlow*330.),84.);
    float veil=smoothstep(1.05,.9,s+.08*torn.x)*(.13+.80*pow(min(1.,s),5.))*smoothstep(.0,.22,deep)*(1.-smoothstep(.93,1.02,deep));
    vec2 q=vec2(x,(y-size)/.24); float r=length(q)/(size*1.05),round_=atan(q.y,q.x)/6.28318;
    vec4 wool=relief(vec2(round_*920.,r*190.-uFlow*200.),230.),bits=relief(vec2(round_*900.,r*300.-uFlow*260.),90.);
    float d=r-1.+.10*wool.x+.05*bits.x; d/=d<0.?.10:.17;
    float rim=exp(-d*d)*(.8+.6*wool.x+.4*bits.x);
    float body=clamp((veil*(.85+.5*puff.x+.35*torn.x)+rim)*uCone.w,0.,1.);
    a=max(a,body); lightOn=mix(lightOn,.40+.45*clamp(.5+.8*x+.3*puff.y+.35*wool.y+.25*bits.y,0.,1.),step(.01,body));
  }
  vec2 near=roomAt(p); a*=smoothstep(-6.,46.,near.y)*mix(.35,1.,smoothstep(-6.,60.,near.x));
  a*=mix(.45,1.,smoothstep(-4.,18.,max(0.,inkAt(p))));
  if(a<.004) discard;
  outColor=show(vec3(.93,1.04,1.10)*lightOn,clamp(a,0.,.92));
}`;
