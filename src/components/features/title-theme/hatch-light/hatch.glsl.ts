/** Hatch light: the shaders. Ground in metres round the lid (x right, z away, h up), css px on the screen; light is linear, colours leave premultiplied. */
import { LENS, LID, PANE, REACH, RIM } from "./layout";

const f = (v: number) => v.toFixed(4);
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const float LID=${f(LID)},RIM=${f(RIM)},PANE=${f(PANE)},LENS=${f(LENS)},REACH=${f(REACH)};
uniform vec2 uSize; uniform vec4 uInk, uStillAt;
uniform vec3 uView; // horizon px, eye m, distance m
uniform vec3 uLid;  // px
uniform vec4 uRing; // x z radius strength
uniform float uAir, uPx, uPhone, uHigh, uGround, uLamp, uPass, uShake, uGust, uShade;
uniform sampler2D uRoom, uStill, uLogo, uRelief, uCover;
`;
const PLACE = `
vec2 to_(vec2 p){vec2 q=p/uSize*2.-1.;return vec2(q.x,-q.y);}
vec3 see(vec3 w){float k=LENS/max(.2,uView.z+w.z);return vec3(uLid.x+w.x*k,uView.x+(uView.y-w.y)*k,k);}
`;
const COLOR = `
out vec4 outColor;
const vec3 SKY=vec3(.40,.60,.66),LAMP=vec3(1.,.86,.6);
float boxAway(vec2 p){vec2 d=max(max(uInk.xy-p,p-uInk.xy-uInk.zw),0.);return length(d);}
float foot_(vec2 p){return smoothstep(0.,uPhone>.5?46.:64.,uSize.y-p.y);}
float dusk(vec2 p,float text){return foot_(p)*mix(uPhone>.5?.17:.1,1.,smoothstep(4.,uPhone>.5?46.:105.,text));}
vec3 screen(vec3 v){v=max(v,0.);v=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));return clamp(v,0.,1.);}
/** The ground at their feet stays dark: they come out of the night, not out of the earth. */
float feet(float people){return mix(.05,1.,smoothstep(0.,uPhone>.5?20.:125.,people));}
vec4 hash4(vec2 p){vec4 q=vec4(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)),dot(p,vec2(113.5,271.9)),dot(p,vec2(246.1,124.6)));return fract(sin(q)*43758.5453);}
/** Wet things at night: the pale opening of the sky far behind them, and the lamp. n and at in metres: x, up, z. */
vec3 night(vec3 col,vec3 n,vec3 at,float wet){
  const vec3 B=vec3(.12,.56,.82);
  vec3 v=normalize(vec3(-at.x,uView.y-at.y,-(uView.z+at.z)));
  float key=max(0.,dot(n,B)),shine=pow(max(0.,dot(n,normalize(B+v))),18.),edge=pow(1.-max(0.,dot(n,v)),4.);
  vec3 c=col*SKY*(.34+1.9*key)+SKY*wet*(shine*.42+edge*.05);
  float d=max(0.,length(at.xz)-LID*PANE);
  vec3 w=normalize(vec3(-at.x,.32,-at.z));
  return c+uLamp*LAMP*exp(-d*1.25)*(col*(.35+2.4*max(0.,dot(n,w)))+wet*.16*pow(max(0.,dot(n,normalize(w+v))),14.));
}
`;

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

/** The night behind the title, the ground, and the lid in it. */
export const GROUND_FRAG = `${COMMON}${COLOR}
vec2 lay(vec2 p,float h){float k=max(6.,p.y-uView.x)/(uView.y-h);return vec2((p.x-uLid.x)/k,LENS/k-uView.z);}
void earth(vec2 q,out vec3 col,out vec2 s){
  vec4 r1=texture(uRelief,q*.33),r2=texture(uRelief,q*1.7+.3);
  float h=r1.r*.55+r2.r*.45;
  s=(r1.gb-.5)*1.3+(r2.gb-.5)*1.7;
  col=mix(vec3(.012,.0105,.0075),vec3(.052,.042,.027),smoothstep(.36,.64,h));
  // What fell last year and the years before: flat, dark, half earth.
  for(int i=0;i<3;i++){
    float o=float(i); vec2 g=q*(6.6-1.1*o)+o*7.31,c=floor(g),t=fract(g)-.5; vec4 k=hash4(c+o*31.);
    t-=(k.xy-.5)*.34; float a=k.z*6.2832; t=vec2(cos(a)*t.x+sin(a)*t.y,cos(a)*t.y-sin(a)*t.x);
    float w=.2*(1.-t.x*t.x/.17)*(1.+.5*t.x),in_=smoothstep(0.,.03,w-abs(t.y))*step(.2,k.w);
    vec3 tone=mix(vec3(.05,.034,.018),mix(vec3(.034,.046,.022),vec3(.085,.05,.022),k.y),k.x)*(.5+.3*o)*(.7+.6*r2.r);
    tone*=1.-.35*smoothstep(.02,.0,abs(t.y));
    vec2 lean=(k.zw-.5)*.9+vec2(-sin(a),cos(a))*sign(t.y)*.22;
    col=mix(col,tone,in_*.92); s=mix(s,lean+(r2.gb-.5)*.7,in_);
    col*=1.-.55*smoothstep(-.05,.0,w-abs(t.y))*(1.-in_)*step(.2,k.w);
  }
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 room=textureLod(uRoom,p/uSize,0.).rg;
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  float lod=log2(max(1.,float(textureSize(uStill,0).x)/uStillAt.z));
  vec3 own=textureLod(uStill,clamp(u,vec2(.002),vec2(.998)),lod).rgb;
  float in_=smoothstep(-.005,.12,u.x)*smoothstep(1.,.985,u.x)*smoothstep(1.,.9,u.y);
  // The air behind the title: the forest goes on, out of focus.
  float left=uPhone>.5?smoothstep(uInk.y-70.,uInk.y+20.,p.y):1.-smoothstep(uStillAt.x+20.,uStillAt.x+230.,p.x);
  float n1=texture(uRelief,p/900.+vec2(uAir*.004,0.)).r,n2=texture(uRelief,p/330.-vec2(uAir*.007,.2)).r;
  vec3 back=textureLod(uStill,clamp(vec2(.12+abs(u.x)*.3,u.y*.62+.02),vec2(.01),vec2(.99)),lod+5.2).rgb*vec3(.7,1.,.95);
  vec3 air=back*.4+vec3(.012,.026,.027)*smoothstep(.3,.75,n1*.6+n2*.4)*(1.-.45*smoothstep(uInk.y+uInk.w*.5,uGround+40.,p.y));
  air*=mix(.5,1.,smoothstep(0.,90.,boxAway(p)));

  // Ground.
  vec2 g=lay(p,0.),t=lay(p-vec2(0.,uShake),RIM);
  float away=length(g),rr=length(t)/LID;
  vec3 col; vec2 s; bool top=rr<1.;
  vec2 q=top?t:g; earth(q+3.7,col,s);
  vec2 rd=q-uRing.xy; float rl=length(rd),wave=exp(-pow((rl-uRing.z)*13.,2.))*uRing.w;
  s+=rd/max(rl,.01)*wave*1.6;
  vec3 at=vec3(q.x,top?RIM:0.,q.y),n=normalize(vec3(-s.x,1.,-s.y));
  vec4 r=texture(uRelief,q*1.3),fine=texture(uRelief,q*5.1);
  float cov=texture(uCover,q/(LID*REACH)*.5+.5).r;
  float soil=smoothstep(.40,.50,cov+(r.r-.5)*.8+(fine.r-.5)*.35)*step(.02,cov);
  vec3 c;
  if(!top){
    float wall=step(away,LID);
    c=night(col,n,at,.55);
    c*=1.-.86*exp(-max(0.,away-LID)*(g.y<0.?7.:16.))*(1.-.6*uLamp);
    vec3 side=vec3(.03,.031,.03)*(.5+r.r)*(1.-.5*smoothstep(.0,.06,away/LID-.9))+vec3(.03,.014,.005)*smoothstep(.45,.7,fine.r);
    c=mix(c,side*SKY*1.3,wall*(1.-soil*.8));
  } else {
    float a=atan(t.y,t.x); vec2 rad=t/max(length(t),.001);
    // Steel: a lip, a seat for the pane, bolts.
    float rust=smoothstep(.46,.66,r.r*.6+fine.r*.4);
    vec3 st=mix(vec3(.15,.162,.168),mix(vec3(.05,.024,.011),vec3(.15,.066,.026),fine.r),rust*.85)*(.75+.5*fine.r);
    vec2 sl=(fine.gb-.5)*(.35+1.1*rust)+(r.gb-.5)*.3;
    float lip=smoothstep(.93,.955,rr)-smoothstep(.985,1.,rr),cut=exp(-pow((rr-.925)*70.,2.)),seat=smoothstep(PANE+.075,PANE+.03,rr);
    sl+=rad*(-1.3*exp(-pow((rr-.99)*60.,2.))+.9*exp(-pow((rr-.945)*70.,2.))+1.1*exp(-pow((rr-PANE-.05)*45.,2.)));
    st*=(1.-.8*cut)*(1.-.45*seat)*(1.+.25*lip);
    float cell=6.2832/12.,ca=(floor(a/cell)+.5)*cell; vec2 bolt=(t-vec2(cos(ca),sin(ca))*LID*.825)/LID; float bd=length(bolt)/.047;
    float hex=max(abs(bolt.x),dot(abs(bolt),vec2(.5,.866)))/.041;
    st*=1.-.7*smoothstep(1.7,.9,bd); st=mix(st,vec3(.14,.14,.135)*(.7+.6*fine.r)*mix(1.,.6,rust),smoothstep(1.05,.93,hex)); sl=mix(sl,bolt/.041*1.2,smoothstep(1.05,.93,hex)*smoothstep(.3,.9,hex));
    c=night(st,normalize(vec3(-sl.x,1.,-sl.y)),at,.95);
    // The pane: thick, scratched, black below. The ray goes on down to the wall of the shaft.
    float R=PANE*LID; vec2 d=normalize(vec2(t.x,uView.z+t.y)); float b=dot(t,d),run=-b+sqrt(max(0.,b*b-dot(t,t)+R*R));
    float deep=run*(uView.y-RIM)/length(vec2(t.x,uView.z+t.y))*2.3; vec2 w=t+d*run;
    float rung=smoothstep(.62,.72,abs(fract(deep/.17)-.5)*2.),bars=smoothstep(.105,.095,abs(w.x-.02))*(1.-.0*b);
    float hoop=smoothstep(.86,.95,abs(fract(deep/.31+.2)-.5)*2.);
    vec3 shaft=LAMP*(.1+1.05*pow(clamp(deep/.72,0.,1.),1.5))*(1.-.45*hoop)*(1.-.78*bars*max(rung,smoothstep(.07,.09,abs(w.x-.02))));
    float who=1.-.95*smoothstep(1.35,.55,length((t/R-vec2(uPass,.05))/vec2(.3,.72)));
    vec3 v=normalize(vec3(-t.x,uView.y-RIM,-(uView.z+t.y)));
    vec3 mirror=textureLod(uStill,vec2(.5+t.x*.42+sl.x*.03,.12+(.5-t.y/R*.5)*.42+sl.y*.03),5.6).rgb;
    float fres=.05+.95*pow(1.-v.y,5.);
    vec3 glass=mirror*vec3(.8,1.05,1.1)*(.26+1.3*fres)+vec3(.004,.008,.009);
    float inner=smoothstep(PANE-.075,PANE-.02,rr);
    glass+=SKY*(.03+.16*max(0.,rad.y)+.05*max(0.,-rad.y))*inner;
    glass+=SKY*.16*smoothstep(.13,.0,abs(t.x*.8+t.y*.55+.03+.05*r.r)-.03)*smoothstep(R,.4*R,length(t))*(.6+.6*fine.r)*(1.-uLamp);
    float scratch=smoothstep(.03,.0,abs(texture(uRelief,vec2(t.x*.7+t.y*2.3,t.y*.4-t.x*.6)).r-.5))*.5;
    float film=clamp(cov*.9+.12*r.r,0.,.75);
    glass=mix(glass,vec3(.03,.028,.021)*(.6+.8*r.r),film*.75);
    glass+=uLamp*who*(shaft*(1.-film*.72)+LAMP*(.1+.3*inner)+scratch*LAMP*.3);
    c=mix(c,glass,smoothstep(PANE+.012,PANE-.004,rr));
    c+=uLamp*who*LAMP*.5*st*exp(-max(0.,rr-PANE)*7.)*step(PANE,rr);
    // Earth lies on it, higher in the middle, with a crumbling edge.
    vec3 e=night(col*1.25,normalize(vec3(-s.x,1.,-s.y-.5*(1.-soil))),at,.4);
    c*=1.-.6*smoothstep(.2,.42,cov+(r.r-.5)*.8+(fine.r-.5)*.35)*(1.-soil)*(1.-.7*uLamp);
    c=mix(c,e,soil);
  }
  c+=wave*(.012+.05*c)*SKY;
  // Far off it is lost in the dark; their own plants stand before it.
  float dist=smoothstep(uGround-6.,uGround+(uPhone>.5?60.:120.),p.y+(n2-.5)*50.);
  c*=mix(.25,1.,dist)*feet(room.y);
  c=max(c,own*in_*1.25);
  c=mix(air,c,dist);
  float a=max(left,dist);
  c*=dusk(p,room.x);
  a*=smoothstep(-2.,14.,room.y);
  // The lamp on them and on the leaves round them.
  vec2 h=(p-vec2(uLid.x,uGround))/uSize.x;
  vec3 add=uLamp*(uPass>5.?1.:1.-.5*exp(-uPass*uPass*3.))*own*in_*vec3(1.3,1.,.6)*(uPhone>.5?.5:.7)*exp(-dot(h,h)*(uPhone>.5?2.:11.))*(1.-.85*smoothstep(.12,.6,dot(own,vec3(.3,.6,.1))))*(1.-.8*smoothstep(uGround-150.,uGround-280.,p.y))*foot_(p);
  float z=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  outColor=vec4((screen(c)+(z-.5)/200.)*a+screen(add)*(1.-a)*.75,a);
}`;

/** Leaves. Drawn once as shadows, then themselves from far to near. */
export const LEAF_VERT = `${COMMON}${PLACE}
layout(location=0) in vec2 aOn; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aTurn;
out vec3 vN; out vec3 vW; out vec2 vP; out vec3 vL; flat out float vTone;
void main(){
  float t=aOn.x,w=.27*pow(max(0.,sin(3.1416*pow(t,.8))),.85),k=fract(aTurn.w*7.3);
  w*=mix(.7,1.35,k);
  float curl=mix(.15,.75,fract(aTurn.w*3.7));
  vec3 q=vec3(t-.5,curl*(t-.5)*(t-.5)+abs(aOn.y)*w*.45,aOn.y*w);
  vec3 n=normalize(vec3(-2.*curl*(t-.5),1.,-sign(aOn.y)*.42));
  float a=aTurn.y; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); q.xy=m*q.xy; n.xy=m*n.xy;
  a=aTurn.z; m=mat2(cos(a),sin(a),-sin(a),cos(a)); q.yz=m*q.yz; n.yz=m*n.yz;
  a=aTurn.x; m=mat2(cos(a),sin(a),-sin(a),cos(a)); q.xz=m*q.xz; n.xz=m*n.xz;
  vec3 at=vec3(aAt.x,aAt.z,aAt.y),p=at+q*aAt.w;
  // One floor for the whole leaf, or it folds at the rim.
  bool on=length(aAt.xy)<LID*1.05; float low=on?RIM:0.;
  p.y=max(p.y,low);
  if(uShade>.5){p=vec3(p.x-.1*(p.y-low),low,p.z-(p.y-low)*.7-.012);}
  vec3 s=see(p); if(on) s.y+=uShake;
  vN=n; vW=p; vP=s.xy; vL=vec3(t,aOn.y,aAt.z-low); vTone=aTurn.w;
  gl_Position=vec4(to_(s.xy),0.,1.);
}`;
export const LEAF_FRAG = `${COMMON}
in vec3 vN; in vec3 vW; in vec2 vP; in vec3 vL; flat in float vTone; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=smoothstep(0.,10.,room.y)*smoothstep(uGround-20.,uGround+70.,vP.y+vL.z*160.);
  if(a<.03) discard;
  if(uShade>.5){outColor=vec4(0.,0.,0.,a*.6*exp(-max(0.,vL.z)*2.2));return;}
  vec4 r=texture(uRelief,vL.xy*vec2(.5,.12)+vTone*9.);
  float k=fract(vTone*5.1);
  vec3 col=k<.34?vec3(.12,.072,.03):k<.6?vec3(.19,.115,.036):k<.86?vec3(.05,.092,.034):vec3(.15,.05,.024);
  float rib=smoothstep(.09,.02,abs(vL.y)),vein=smoothstep(.75,1.,abs(fract((vL.x-abs(vL.y)*.16)*9.)-.5)*2.)*.35;
  col*=(.55+.8*r.r)*(1.-.3*vein); col=mix(col,col*1.7+.01,rib*.6);
  vec3 n=normalize(vN+vec3(r.g-.5,0.,r.b-.5)*.8); n*=n.y<0.?-1.:1.;
  vec3 c=night(col,n,vW,.8);
  // Over the pane the light comes through it.
  float over=smoothstep(PANE*LID+.05,PANE*LID-.05,length(vW.xz));
  c=mix(c,col*LAMP*(.35+3.2*(1.-rib)*(.6+.6*r.r))*exp(-max(0.,vW.y)*.8),over*uLamp*.85);
  outColor=vec4(screen(c*dusk(vP,room.x)*mix(feet(room.y),1.,smoothstep(.1,.5,vL.z)))*a,a);
}`;

export const ROOT_VERT = `${COMMON}${PLACE}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNorm; layout(location=2) in vec3 aOn;
out vec3 vN; out vec3 vOn; out vec2 vP;
void main(){vec2 p=aPos.xy+(uShade>.5?vec2(0.,aNorm.y*3.+5.):vec2(0.));vN=aNorm;vOn=aOn;vP=p;gl_Position=vec4(to_(p),0.,1.);}`;
export const ROOT_FRAG = `${COMMON}
in vec3 vN; in vec3 vOn; in vec2 vP; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=smoothstep(uGround+10.,uGround+80.,vP.y)*smoothstep(0.,12.,room.y);
  if(uShade>.5){outColor=vec4(0.,0.,0.,a*.5);return;}
  vec2 q=vec2(vOn.x/190.,vOn.y*.5);
  float r=texture(uRelief,q).r,r2=texture(uRelief,q*vec2(3.1,3.7)+.3).r,crack=smoothstep(.36,.52,r*.6+r2*.4);
  vec3 n=normalize(vN+vec3(r2-.5,r-.5,0.)*.9);
  float key=max(0.,dot(n,normalize(vec3(.12,-.86,.2)))),low=smoothstep(.75,-.3,n.y);
  vec3 bark=mix(vec3(.012,.01,.007),mix(vec3(.062,.05,.034),vec3(.05,.07,.034),smoothstep(.4,.7,r)*low),crack);
  vec3 c=bark*SKY*(.25+2.3*key)*low+SKY*.2*pow(max(0.,dot(n,normalize(vec3(.1,-.75,.6)))),20.)*crack;
  vec2 d=vec2(uLid.x,uLid.y)-vP; float l=length(d);
  c+=uLamp*LAMP*bark*2.6*max(0.,dot(n.xy,d/max(l,1.))*.7+.3)*exp(-max(0.,l/uLid.z-1.)*1.3);
  outColor=vec4(screen(c*dusk(vP,room.x)*feet(room.y))*a,a);
}`;

export const FROND_VERT = `${COMMON}${PLACE}
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aAt; layout(location=2) in vec4 aHow;
out vec3 vN; out vec4 vS; out vec2 vP; flat out float vDark;
void main(){
  float t=aPos.x,way_=sign(aAt.w+.0001),wind=uGust*.12*sin(uAir*3.1+aHow.y*9.)*t;
  float a=aAt.w+way_*aHow.x*t*t*1.15+wind,o=aAt.w+way_*aHow.x*t*.55+wind;
  vec2 out_=vec2(cos(a),sin(a));
  vec2 p=aAt.xy+(vec2(sin(o),-cos(o))*t+out_*aPos.y*.82)*aAt.z; p.y+=abs(aPos.y)*.32*aAt.z;
  vN=normalize(vec3(out_*aPos.z*.6+vec2(sin(a),-cos(a))*.25,.6)-vec3(0.,.5,0.)); vS=vec4(t,aPos.z,aPos.w,aHow.y); vP=p; vDark=aHow.z;
  gl_Position=vec4(to_(p),0.,1.);
}`;
export const FROND_FRAG = `${COMMON}
in vec3 vN; in vec4 vS; in vec2 vP; flat in float vDark; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float a=smoothstep(0.,10.,room.y);
  vec3 n=normalize(vN),col=mix(vec3(.022,.07,.03),vec3(.06,.13,.045),vS.w*.6+.4*vS.z);
  col=mix(vec3(.03,.026,.012),col,abs(vS.y))*(.6+.5*vS.x);
  float key=max(0.,dot(n,normalize(vec3(.15,-.9,.1))));
  vec3 c=col*SKY*(.3+2.2*key)+SKY*.16*pow(max(0.,dot(n,normalize(vec3(.1,-.7,.7)))),16.);
  vec2 d=uLid.xy-vP; float l=length(d);
  c+=uLamp*LAMP*col*3.4*(.35+max(0.,dot(n.xy,d/max(l,1.))))*exp(-max(0.,l/uLid.z-.7)*1.1);
  float dark=mix(1.,dusk(vP,room.x),1.-step(.9,vDark));
  c=mix(c*dark*feet(room.y*1.6),vec3(.0032,.0072,.0062)*foot_(vP),smoothstep(.2,1.,vDark));
  // What stands behind the title ends before the ground does.
  a*=mix(1.,smoothstep(uGround+90.,uGround-20.,vP.y)*.94,step(.9,vDark));
  outColor=vec4(screen(c)*a,a);
}`;

/** The light over the pane: it stands in the mist, leans over the title, and somebody walks through it. Only adds. */
export const BEAM_FRAG = `${COMMON}${COLOR}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 room=textureLod(uRoom,p/uSize,0.).rg,b=vec2(uLid.x,uLid.y-RIM*LENS/uView.z);
  float top=b.y+30.,v=(b.y-p.y)/top,lean=uPhone>.5?0.:uInk.x+uInk.z*.74-b.x,w=PANE*uLid.z*(1.+.62*max(v,0.));
  float a=(p.x-b.x-lean*max(v,0.))/w;
  float mist=texture(uRelief,p/420.+vec2(uAir*.012,uAir*.02)).r*.6+texture(uRelief,p/150.-vec2(uAir*.02,-uAir*.035)).r*.4;
  // Leaves and roots over the pane cut it into rays.
  float ray=texture(uRelief,vec2(a*.36+.13,.37+uAir*.002)).r*.6+texture(uRelief,vec2(a*1.1,.71)).r*.4;
  float body=smoothstep(uPhone>.5?1.35:1.12,uPhone>.5?.5:.72,abs(a))*(.5+.5*sqrt(max(0.,1.-min(1.,a*a))))*mix(uPhone>.5?.8:.45,uPhone>.5?1.1:1.3,smoothstep(.36,.62,ray));
  float glow=exp(-max(0.,abs(a)-.6)*2.2)*.2;
  // Its foot is the round pane, not a line.
  float foot=smoothstep(-.0,.06,v+.42*PANE*uLid.z/top*sqrt(max(0.,1.-min(1.,a*a)))*.9);
  float far=exp(-max(v,0.)*1.05)*(.42+.9*smoothstep(.3,.7,mist));
  float who=1.-.9*exp(-pow((a-uPass*(1.+.4*v))/.42,2.));
  float calm=mix(.12,1.,smoothstep(0.,uPhone>.5?60.:100.,room.x))*mix(.62,1.,smoothstep(0.,70.,boxAway(p)));
  float them=mix(.16,1.,smoothstep(-14.,52.,room.y))*(uPhone>.5?smoothstep(40.,uInk.y,p.y)*.8:1.);
  vec3 c=mix(LAMP,vec3(.62,.86,.9),smoothstep(.2,1.1,abs(a))*.7+.25*v)*(body*.46+glow*.8)*far*mix(.3,1.,smoothstep(0.,.34,v))*foot*who;
  // Dust in it.
  vec2 g=p/24.+vec2(uAir*.12,uAir*.4),i=floor(g),q=fract(g)-.5; vec4 k=hash4(i);
  c+=LAMP*smoothstep(.1,.02,length(q-(k.xy-.5)*.7))*step(.62,k.z)*k.w*body*far*who*1.1;
  outColor=vec4(screen(c*uLamp*calm*them)*.92,0.);
}`;

export const LOGO_VERT = `${COMMON}
out vec2 vU;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vU=q;vec2 at=(uInk.xy+q*uInk.zw)/uSize*2.-1.;gl_Position=vec4(at.x,-at.y,0.,1.);}`;
export const LOGO_FRAG = `${COMMON}
in vec2 vU; ${COLOR}
void main(){
  vec4 t=texture(uLogo,vU,-.7);
  float near=uPhone>.5?vU.y:.45*vU.x+.55*vU.y;
  float who=uPass>5.?1.:1.-.5*exp(-uPass*uPass*3.);
  vec3 c=t.rgb*mix(vec3(.84,.93,.97)*(.8+.2*(1.-vU.y)),vec3(1.12,1.03,.86)*(.86+.3*near),uLamp*who*.9);
  float a=max(t.a,.001); outColor=vec4(screen(c/a)*t.a,t.a);
}`;

/** Crumbs of earth and puffs of dust. */
export const DUST_VERT = `${COMMON}${PLACE}
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aLook;
out vec2 vQ; out vec2 vP; flat out vec4 vL;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vec2 p=aAt.xy+q*aAt.z;vQ=q;vP=p;vL=aLook;gl_Position=vec4(to_(p),0.,1.);}`;
export const DUST_FRAG = `${COMMON}
in vec2 vQ; in vec2 vP; flat in vec4 vL; ${COLOR}
void main(){
  vec2 room=textureLod(uRoom,vP/uSize,0.).rg;
  float r=length(vQ),keep=vL.x*smoothstep(0.,12.,room.y)*mix(.2,1.,smoothstep(0.,40.,room.x))*foot_(vP);
  float lit=uLamp*exp(-length(vP-uLid.xy)/(uLid.z*1.4));
  float a=vL.y>.5?smoothstep(1.,.6,r)*keep:exp(-r*r*3.)*smoothstep(1.,.7,r)*keep*.42*(.5+texture(uRelief,vP/160.).r);
  vec3 c=vL.y>.5?vec3(.085,.062,.036)*(SKY*(1.+vQ.y*-1.2)+LAMP*lit*3.):vec3(.24,.215,.165)*(SKY*.95+LAMP*lit*3.);
  outColor=vec4(screen(c)*a,a);
}`;
