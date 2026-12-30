/** Green sill: leaves with veins the light goes through, a clay pot, and the room (wall, window post, sill, letters). All lengths of the plant are units, z towards us. */

const PRECISE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const SPACE = `
uniform vec2 uSize; uniform vec4 uFoot;            // hero css px; pot foot x, y, css px per unit, 1 = drawing the shadow map
uniform vec3 uSun; uniform vec4 uMap;              // towards the light; middle (y), half size of the map in units
vec3 rightOf(vec3 L){return normalize(vec3(-L.z,0.,L.x));}
vec3 upOf(vec3 L){return normalize(vec3(-L.x*L.y,1.-L.y*L.y,-L.z*L.y));}
/** Where a point lies as the light sees it: x, y in -1..1, z nearer to the light = more. */
vec3 toLight(vec3 P){vec3 q=P-vec3(0.,uMap.x,0.); return vec3(dot(q,rightOf(uSun)),dot(q,upOf(uSun)),dot(q,uSun))/uMap.y;}
vec4 onScreen(vec3 P){
  if(uFoot.w>.5){vec3 l=toLight(P); return vec4(l.xy,-l.z*.5,1.);}
  float f=1./(1.-P.z/1500.); vec2 s=uFoot.xy+vec2(P.x,P.z*.24-P.y*.975)*uFoot.z*f;
  return vec4(s.x/uSize.x*2.-1.,1.-s.y/uSize.y*2.,-(P.z*.975+P.y*.22)/900.,1.);
}
`;

export const LEAF_VERT = `${PRECISE}${SPACE}
layout(location=0) in vec3 aAt;   // along 0..1, across -1..1, 0 stalk or 1 blade
layout(location=1) in vec4 aA; layout(location=2) in vec4 aB; layout(location=3) in vec4 aC; layout(location=4) in vec4 aD;
centroid out vec3 vP; centroid out vec3 vN; centroid out vec3 vAt; flat out vec4 vLook; flat out vec4 vSize;
void main(){
  float grow=aC.x,L=(aA.z+aA.w)*grow,joint=aA.z/(aA.z+aA.w),half_=aB.x*mix(.35,1.,grow);
  float s=aAt.z<.5?aAt.x*joint*1.01:joint+(1.-joint)*aAt.x;
  vec3 out_=vec3(cos(aA.x),0.,sin(aA.x)),B=vec3(-out_.z,0.,out_.x),P=vec3(out_.x*3.,aA.y,out_.z*3.); float th=0.;
  for(int i=0;i<14;i++){float q=s*(float(i)+.5)/14.; th=aB.y+(aB.z-aB.y)*pow(q,1.6)+aB.w*q*1.2; P+=(out_*sin(th)+vec3(0.,cos(th),0.))*L*s/14.;}
  th=aB.y+(aB.z-aB.y)*pow(s,1.6)+aB.w*s*1.2;
  vec3 T=out_*sin(th)+vec3(0.,cos(th),0.),U=cross(T,B); if(U.y<0.&&th<1.57) U=-U; U=normalize(vec3(0.,1.,0.)-T*T.y+out_*1e-3); if(th<.02) U=-out_;
  vec3 N;
  if(aAt.z<.5){
    // The stalk: a tube turned to us, thick and pale at its foot, where it holds the stem.
    float w=mix(5.2,2.1,smoothstep(0.,.75,aAt.x))*mix(.5,1.,grow); vec3 E=uFoot.w>.5?uSun:vec3(0.,.24,.97),S=normalize(cross(T,E));
    P+=S*aAt.y*w; N=normalize(S*aAt.y*.95+E*sqrt(max(0.,1.-aAt.y*aAt.y*.9)));
  } else {
    float u=aAt.x,w=half_*pow(max(0.,sin(3.14159*pow(u,.74))),.86)*(1.-.22*u*u)*(1.-.62*aC.y*0.);
    w=max(w,.6*(1.-u));
    // Rolled up like a paper bag at first, in the end only a shallow keel; the rim waves a little.
    float curl=mix(.62,5.6,aC.y),a=aAt.y*curl; float wave=sin(u*11.+aD.x*40.+aAt.y*1.7)*aAt.y*aAt.y*.075+sin(u*5.+aD.x*17.)*aAt.y*.07;
    P+=(B*sin(a)/curl+U*((1.-cos(a))/curl+wave*(1.-aC.y)))*w;
    N=normalize(U*cos(a)-B*sin(a)+T*(cos(u*11.+aD.x*40.)*.14*aAt.y*aAt.y+(u-.4)*.12)-B*wave*1.4*sign(aAt.y));
  }
  vP=P; vN=N; vAt=aAt; vLook=vec4(aD.x,aC.z,aC.w,aD.z); vSize=vec4(half_,aA.w*grow,aD.y,grow);
  gl_Position=grow<.01?vec4(2.,2.,2.,1.):onScreen(P);
}`;

export const POT_VERT = `${PRECISE}${SPACE}
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aN;
uniform float uTurn; centroid out vec3 vP; centroid out vec3 vN; centroid out vec3 vAt;
void main(){vP=aAt; vN=aN; float c=cos(uTurn),s=sin(uTurn); vAt=vec3(c*aAt.x+s*aAt.z,aAt.y,-s*aAt.x+c*aAt.z); gl_Position=onScreen(aAt);}`;

/** What lies nearest to the light: how much, and how near in two bytes. */
export const SHADE_FRAG = `${PRECISE}${SPACE}
centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vAt; out vec4 outColor;
void main(){float d=clamp(toLight(vP).z*.5+.5,0.,.999)*255.; outColor=vec4(1.,floor(d)/255.,fract(d),1.);}`;

const LOOK = `
uniform sampler2D uShade,uRelief,uRoom,uLogo; uniform vec4 uInk; uniform vec3 uSunCol,uAir; uniform float uPx,uHeight;
vec2 here(){return vec2(gl_FragCoord.x,uHeight-gl_FragCoord.y)/uPx;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/** 1 in the light, 0 behind a leaf; five by five, with a soft edge. */
float seen(vec3 P,float off){
  vec3 l=toLight(P); vec2 n=vec2(textureSize(uShade,0)); float z=l.z*.5+.5+off/uMap.y,sum=0.,all=0.; vec2 at=(l.xy*.5+.5)*n-.5,f=fract(at); ivec2 i=ivec2(floor(at));
  for(int y=-2;y<=3;y++) for(int x=-2;x<=3;x++){vec2 o=(vec2(float(x),float(y))-f)/3.; float w=max(0.,1.-dot(o,o)); w*=w; if(w<=0.) continue; vec4 t=texelFetch(uShade,clamp(i+ivec2(x,y),ivec2(0),ivec2(n)-1),0); float d=t.g+t.b/255.; sum+=(t.r>.5?1.-smoothstep(z,z+9./uMap.y,d):1.)*w; all+=w;}
  return sum/all;
}
vec4 relief(vec2 uv){vec4 t=texture(uRelief,uv);return vec4((t.r*2.-1.)/1.3,t.gb*2.-1.,t.a);}
vec3 screen(vec3 c){c=max(c,0.); c=c/(1.+max(c-.55,0.)*.62); return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
const vec3 EYE=vec3(0.,.24,.97);
/** The bright street as a waxy leaf mirrors it. */
vec3 mirrored(vec3 r){float sky=smoothstep(.30,.98,dot(r,normalize(vec3(.62,.62,-.48))));float room=smoothstep(.2,1.,r.y)*.10;return uSunCol*sky*1.25+uAir*(room+.12);}
`;

export const LEAF_FRAG = `${PRECISE}${SPACE}${LOOK}
centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vAt; flat in vec4 vLook; flat in vec4 vSize; out vec4 outColor;
void main(){
  vec2 p=here(),room=texture(uRoom,p/uSize).rg; float a=1.;
  a*=smoothstep(-1.,5.,room.y);
  vec2 q=(p-uInk.xy)/uInk.zw; float letter=texture(uLogo,clamp(q,0.,1.)).a*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
  if(vSize.z>.5) a*=1.-letter;
  vec3 n=normalize(vN),c; float u=vAt.x,v=vAt.y,m=min(abs(v),1.),seed=vLook.x,fresh=smoothstep(.93,1.,vLook.w);
  float open_=seen(vP,13.),inner=smoothstep(20.,150.,length(vP-vec3(0.,125.,0.))),ao=mix(.30,1.,inner);
  if(vAt.z<.5){
    vec3 skin=mix(vec3(.30,.36,.13),vec3(.10,.19,.045),smoothstep(.0,.55,u)); float d=dot(n,uSun);
    c=skin*(uAir*(.30+.25*n.y)*ao+uSunCol*(max(0.,d)*.8+.30*smoothstep(-.9,.4,d))*mix(.25,1.,open_));
    c+=mirrored(reflect(-EYE,n))*.05;
  } else {
    bool under=dot(n,EYE)<0.; vec3 up=n; if(under) n=-n;
    vec2 leaf=vec2(v*vSize.x,u*vSize.y); vec4 r1=relief(leaf/210.+seed*7.),r2=relief(leaf/62.+seed*3.);
    // Side veins leave the middle one in a bow and run towards the tip.
    float side=u*10.5-m*(2.1-.75*m)+r1.x*.22+sign(v)*.17,f=abs(fract(side)-.5),fw=fwidth(side),fine=smoothstep(.55,.2,fw);
    float vein=smoothstep(.075+fw,.0+fw*.3,.5-f)*(1.-smoothstep(.55,.97,m))*fine,mid=smoothstep(.085,.02,m*(.35+u*.9)*(vSize.x/24.));
    // Silver between the veins, in feathers; the rim and the middle stay dark.
    float plume=smoothstep(.28,.86,.5+.17*sin(side*6.283+1.3)*fine+.85*r1.x+.42*r2.x+.20*sin(side*1.7+seed*9.))*smoothstep(.06,.24,m)*smoothstep(1.02,.66,m+.13*r2.x)*smoothstep(.02,.13,u)*smoothstep(1.,.86,u);
    vec3 dark=mix(vec3(.013,.046,.014),vec3(.030,.082,.020),r1.x*.5+.5),silver=mix(vec3(.17,.27,.135),vec3(.25,.33,.19),r2.x*.5+.5);
    dark=mix(dark,vec3(.075,.155,.026),fresh*.85); silver=mix(silver,vec3(.20,.33,.08),fresh*.6);
    vec3 skin=mix(dark,silver,plume*(1.-.25*fresh)*.86); skin=mix(skin,vec3(.20,.30,.10),max(mid*.85,vein*.16)); if(under) skin=mix(skin,vec3(.10,.17,.07),.55);
    vec3 thin=mix(vec3(.24,.52,.012),vec3(.62,.80,.16),plume*.8); thin=mix(thin,vec3(.38,.60,.03),fresh*.7); thin*=1.-.45*vein-.30*mid+.16*r2.x; thin*=mix(1.,.6,smoothstep(.72,1.,m));
    // Between two veins the leaf is a small cushion.
    n=normalize(n+dFdx(vP)/max(length(dFdx(vP)),1e-4)*r2.y*.12+vec3(0.,1.,0.)*((fract(side)-.5)*.30*fine*(1.-m*.6)+r2.z*.10)*(under?-1.:1.));
    float d=dot(n,uSun)*clamp(dot(n,EYE)*4.,0.,1.),lit=mix(.12,1.,open_);
    vec3 sky=uSunCol*(.5+.5*dot(n,normalize(vec3(.75,.55,-.30))));
    c=skin*(uAir*(.55+.45*n.y)*.62+sky*.42)*ao+skin*uSunCol*max(0.,d)*1.9*lit;
    c+=thin*uSunCol*(smoothstep(0.,.75,-d)*1.55*lit+.10*ao);
    float gloss=.55+.45*vLook.z; vec3 ref=reflect(-EYE,n); float fr=.045+.75*pow(1.-max(0.,dot(n,EYE)),4.);
    vec3 bead=vec3(0);
    if(vLook.y>.01&&!under){
      // Water stands on it in beads.
      vec2 g=leaf/7.5,id=floor(g),o=fract(g)-.5; float h=hash(id+seed*91.),big=.10+.32*h*h; vec2 w=o-(vec2(hash(id+3.),hash(id+7.))-.5)*.36; float rr=length(w)/big;
      if(h<.18+vLook.y*.5&&rr<1.){vec3 bn=normalize(n+vec3(w.x,-w.y,0.)/big*.95); float e=smoothstep(1.,.80,rr); c*=mix(1.,.72+.5*smoothstep(.2,1.,dot(vec2(w.x,-w.y)/big,vec2(-.6,-.6))),e); bead=(uSunCol*pow(max(0.,dot(reflect(-EYE,bn),normalize(uSun+vec3(-.35,.35,.95)))),26.)*1.5)*e;}
    }
    c+=mirrored(ref)*fr*gloss*(1.-.35*plume)*mix(.5,1.,inner)+bead; c+=uSunCol*pow(max(0.,dot(normalize(uSun+EYE),n)),30.)*.16*gloss*lit;
    
  }
  float text=smoothstep(-6.,44.,room.x); c*=mix(.10,1.,text);
  outColor=vec4(screen(c)*a,a);
}`;

export const POT_FRAG = `${PRECISE}${SPACE}${LOOK}
uniform float uSoil; centroid in vec3 vP; centroid in vec3 vN; centroid in vec3 vAt; out vec4 outColor;
void main(){
  vec3 n=normalize(vN); float a=atan(vAt.x,vAt.z); vec2 g=vec2(a*62.,vAt.y); vec4 r=relief(g/330.),s=relief(g/90.+.3),t=relief(g/26.); vec3 c; float open_=seen(vP,8.);
  if(vAt.y>86.&&length(vAt.xz)<57.5&&vN.y>.5){
    vec4 e=relief(vAt.xz/34.),e2=relief(vAt.xz/90.); vec3 earth=mix(vec3(.030,.018,.010),vec3(.085,.055,.034),e.x*.5+.5)*mix(1.,.38,uSoil);
    n=normalize(vec3(-e.y*1.1,1.,-e.z*1.1)); c=earth*(uAir*.30+uSunCol*(.10+max(0.,dot(n,uSun))*1.2*open_)*smoothstep(58.,30.,length(vAt.xz)));
  } else {
    // Old clay: burnt orange, white lime where water dried, dark where it is damp, turning marks all round.
    vec3 clay=mix(vec3(.36,.125,.052),vec3(.52,.215,.10),clamp(.5+.6*r.x+.25*s.x,0.,1.)); float rim=step(77.5,vAt.y);
    float lime=smoothstep(.12,.62,r.x*.75+s.x*.55+.34*smoothstep(40.,4.,vAt.y)+.22*rim-.08); clay=mix(clay,vec3(.60,.42,.31),lime*.42);
    clay*=1.-.26*smoothstep(.15,.7,-r.x+.35*s.x)*(1.-rim)-.35*uSoil*smoothstep(60.,85.,vAt.y+r.x*22.)*(1.-rim);
    n=normalize(n+vec3(0.,1.,0.)*(sin(vAt.y*2.1+r.x*2.)*.045+s.z*.16+t.z*.12)+vec3(n.z,0.,-n.x)*(s.y*.16+t.y*.12)); clay*=1.+.16*t.x;
    float d=dot(n,uSun),under=smoothstep(77.,69.,vAt.y)*0.+smoothstep(66.,77.,vAt.y)*(1.-rim);
    c=clay*(uAir*(.42+.20*n.y)+uSunCol*(.20*smoothstep(-.3,1.,dot(n,normalize(vec3(.9,.25,-.1))))+max(0.,d)*1.75*mix(.12,1.,open_)+.055*max(0.,-n.y+.35)))*(1.-.62*under)*mix(.45,1.,smoothstep(-2.,20.,vAt.y));
    c+=uSunCol*pow(1.-max(0.,dot(n,EYE)),4.)*.12*smoothstep(-.2,.6,n.x);
  }
  vec2 room=texture(uRoom,here()/uSize).rg; c*=mix(.10,1.,smoothstep(-6.,44.,room.x)); float k=smoothstep(-1.,5.,room.y); outColor=vec4(screen(c)*k,k);
}`;

export const SCREEN_VERT = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,.999,1.);}`;

export const ROOM_FRAG = `${PRECISE}${SPACE}${LOOK}
uniform sampler2D uStill; uniform vec4 uStillAt,uPatch,uShadeAt; uniform vec3 uWhere; // patch: middle, half size; shadow: x, y of the foot, css px a unit; jamb x, 1 = above the title, night
out vec4 outColor;
float cover(vec2 l,float soft){
  float sum=0.; float lod=log2(max(1.,soft*float(textureSize(uShade,0).x)*.5));
  for(int i=0;i<8;i++){float a=float(i)*2.4+.4,r=sqrt((float(i)+.5)/8.); vec2 u=(l+vec2(cos(a),sin(a))*r*soft)*.5+.5; vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); sum+=textureLod(uShade,u,lod).r*e.x*e.y;}
  return sum/8.;
}
float band(float x,float w,float s){return smoothstep(-s,s,w-abs(x));}
void main(){
  vec2 p=here(); float k=uFoot.z,phone=uWhere.y; vec2 room=texture(uRoom,p/uSize).rg;
  vec4 big=relief(p/760.+.13),mid=relief(p/250.+.4),fine=relief(p/64.);
  // The wall: old lime paint, here and there a bit darker.
  vec3 paint=mix(vec3(.150,.098,.056),vec3(.205,.142,.085),clamp(.5+.55*big.x+.2*mid.x,0.,1.))*(1.+.10*fine.x);
  vec3 n=normalize(vec3(-big.yz*.10-mid.yz*.12-fine.yz*.13,1.)); float graze=clamp(dot(n,normalize(vec3(.80,-.34,.50)))/.50,.2,2.);
  // The window falls on it: two panes wide, two high, softer the further it has come.
  vec2 g=p-uPatch.xy; float along=(g.x+g.y*.30)/uPatch.z,down=(g.y+g.x*.085)/uPatch.w,s=.030+.050*smoothstep(.6,-1.,along);
  float pane=band(along,1.,s)*band(down,1.,s*1.6)*(1.-.88*band(along-.04,.030,s*.8))*(1.-.88*band(down+.12,.042,s*1.3));
  vec2 w=(p-uShadeAt.xy)/uShadeAt.z; vec3 l=vec3((w.x+w.y*.16)/uMap.y,(-w.y-uMap.x*.9)/uMap.y,0.);
  float far=clamp(-w.y/330.,0.,1.),leafy=cover(l.xy,mix(.016,.050,far));
  float sunny=pane*(1.-.90*leafy),spill=exp(-dot(vec2(along,down)*.62,vec2(along,down)*.62))*.16;
  vec3 wall=paint*(uAir*.13+uSunCol*(spill*.55+sunny*graze*1.15));
  wall*=mix(.42,1.,smoothstep(-10.,95.,room.x));
  // The still, a window on it, and the sill.
  vec2 q=(p-uStillAt.xy)/uStillAt.zw; vec3 street=textureLod(uStill,q,0.).rgb*mix(vec3(1.),uAir*.9+uSunCol*.25,uWhere.z*.7);
  float jamb=uWhere.x,wide=17.*k,x=p.x-jamb; vec3 c; float a=1.;
  if(phone>.5){
    c=wall; float in_=smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-34.*k,p.y); float low=smoothstep(uFoot.y+12.*k,uFoot.y+30.*k,p.y);
    c=mix(c*low,street,smoothstep(uFoot.y+26.*k,uFoot.y+10.*k,p.y)); a=1.;
  } else {
    float bottom=smoothstep(uStillAt.y+uStillAt.w,uStillAt.y+uStillAt.w-40.*k,p.y);
    vec3 wood=mix(vec3(.17,.125,.085),vec3(.30,.235,.165),clamp(.5+.8*relief(vec2(x/40.,p.y/420.)).x,0.,1.));
    float round_=x/wide; vec3 post=wood*(uAir*.22+uSunCol*(.045+1.35*smoothstep(.62,1.,round_)*(.75+.25*fine.x)+.16*band(round_-.42,.03,.03)));
    c=mix(wall,post,smoothstep(-.6,.6,x)); c*=1.-.55*exp(-max(0.,-x)/(16.*k))*step(x,0.); c=mix(c,street*bottom,smoothstep(wide-.6,wide+.6,x));
  }
  // The sill: worn white paint on an old board, seen a little from above.
  float y=(p.y-uFoot.y)/k,left=phone>.5?-9.:smoothstep(jamb+wide*.4,jamb+wide*.4+2.,p.x); if(phone>.5) left=1.;
  float top=smoothstep(-19.5,-18.6,y)*smoothstep(15.6,14.6,y),front=smoothstep(14.6,15.6,y)*smoothstep(phone>.5?25.:34.,phone>.5?24.:33.,y);
  vec4 gr=relief(vec2(p.x/300.,y/(front>.5?60.:22.))),ch=relief(p/(90.*k)+.7); float worn=smoothstep(.40,.62,ch.x*.6+.55*gr.x+.42*smoothstep(8.,15.,abs(y-1.5)));
  vec3 board=mix(vec3(.46,.40,.32),vec3(.27,.175,.10)*(1.+.5*gr.x),worn*.85)*(1.+.16*gr.x-.08*fine.x)*mix(.12,1.,smoothstep(-4.,phone>.5?30.:75.,room.y));
  vec3 P=vec3((p.x-uFoot.x)/k,0.,y/.24); vec3 lp=toLight(P); float shade=cover(lp.xy,.02); float pot=length(vec2(P.x,P.z*1.0)/46.);
  float touch=1.-.72*smoothstep(1.55,.95,pot);
  vec3 sill=board*(uAir*.26+uSunCol*(.10+.95*(1.-.92*shade)))*touch*top+board*(uAir*.18+uSunCol*(.045+.15*smoothstep(17.,15.,y)))*front;
  float onSill=max(top,front)*left; c=mix(c,sill,onSill);
  if(phone<.5) c*=1.-.93*smoothstep(33.,36.,y)*left;
  float text=mix(.10,1.,smoothstep(-6.,40.,room.x)); c*=mix(1.,text,phone>.5?1.:step(uWhere.x,p.x));
  // The letters are cut from pale card and stand a finger's breadth before the wall.
  vec2 lq=(p-uInk.xy)/uInk.zw,off=vec2(-.012,.030)*vec2(uInk.w/uInk.z*3.,1.); vec2 o2=lq-off; vec2 off2=(o2-clamp(o2,0.,1.))*uInk.zw; float th=textureLod(uLogo,clamp(o2,0.,1.),2.2).a*exp(-dot(off2,off2)/9.);
  c*=1.-.62*th*(phone>.5?.8:1.)*mix(.5,1.,pane);
  float ink=texture(uLogo,clamp(lq,0.,1.)).a*step(0.,lq.x)*step(lq.x,1.)*step(0.,lq.y)*step(lq.y,1.),ink1=textureLod(uLogo,clamp(lq+vec2(1.3/uInk.z,-1.3/uInk.w),0.,1.),0.).a;
  vec3 card=vec3(.90,.83,.70)*(1.+.035*fine.x+.03*mid.x)*(uAir*.10+vec3(.52,.50,.46)*(1.-.45*uWhere.z)+uSunCol*(.44*sunny+.12*spill)); card+=uSunCol*.20*(ink-ink1)*step(ink1,ink);
  c=mix(c,card,ink);
  float side=smoothstep(uSize.y,uSize.y-14.,p.y); if(phone<.5) c*=side;
  float free=mix(smoothstep(0.,phone>.5?40.:130.,room.y),smoothstep(-2.,9.,room.y),onSill); if(uStillAt.y+uStillAt.w<uSize.y-60.) free=mix(free,1.,smoothstep(uStillAt.y+uStillAt.w-46.,uStillAt.y+uStillAt.w,p.y)); a*=free; if(phone>.5) a*=smoothstep(uSize.y,uSize.y-40.,p.y);
  vec3 v=screen(c)+(hash(gl_FragCoord.xy)-.5)/255.; a=max(a,ink); outColor=vec4(clamp(v,0.,1.)*a,a+(1.-a)*th*.6);
}`;

/** Water drops and dust in the light: x, y, radius, how long; kind (0 water, 1 dust), alpha. */
export const BIT_VERT = `${PRECISE}
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aKind; uniform vec2 uSize; uniform float uPx; out vec2 vQ; flat out vec2 vKind; out vec2 vS;
void main(){vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; float g=1.+1.2/(aAt.z*uPx); vec2 s=aAt.xy+q*g*vec2(aAt.z,aAt.z*aAt.w); vQ=q*g; vKind=aKind; vS=s; gl_Position=vec4(s.x/uSize.x*2.-1.,1.-s.y/uSize.y*2.,-.9,1.);}`;
export const BIT_FRAG = `${PRECISE}
in vec2 vQ; flat in vec2 vKind; in vec2 vS; uniform vec3 uSunCol; uniform sampler2D uRoom; uniform vec2 uSize; out vec4 outColor;
void main(){
  float r=length(vQ),aa=fwidth(r); vec2 room=texture(uRoom,vS/uSize).rg; float clear_=smoothstep(-2.,8.,room.y);
  if(vKind.x>.5){float g=smoothstep(1.,.1,r)*vKind.y*clear_*smoothstep(0.,30.,room.x); outColor=vec4(sqrt(uSunCol)*g,g*.15); return;}
  float a=clamp((1.-r)/aa+.5,0.,1.); vec3 n=vec3(vQ,sqrt(max(0.,1.-r*r))); vec3 c=sqrt(uSunCol)*(.30+.55*smoothstep(-.1,.9,vQ.y)+.9*smoothstep(.86,.97,dot(n,normalize(vec3(.45,-.55,.7)))))*mix(1.,.45,smoothstep(.6,1.,r));
  a*=vKind.y*clear_; outColor=vec4(c*a,a*.75);
}`;
