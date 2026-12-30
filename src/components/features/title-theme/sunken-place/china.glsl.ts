/**
 * Glazed china, tea and an old silver spoon, lit like the man in the photograph: one soft warm lamp from the right, a dim brown room,
 * a cold strip of window. As he sinks (`uSunk`) the room's light goes and a cold one comes from the front, as it falls on him in the film.
 */
import { NOISE } from "./gl";
import { LIP, SAUCER, TEA } from "./shapes";

export const PART = { cup: 0, saucer: 1, handle: 2, spoon: 3, tea: 4, ground: 5 };

/** The tea's surface: a slow bowl, a funnel when it is stirred hard, the rings of a struck rim, and a rise where the spoon goes in. */
const SURFACE = `
uniform vec4 uTea; // whirl 0..1, turned (rad), ring age (s, <0 none), funnel 0..1
uniform vec4 uDip; // where the spoon goes in: x, z; stir speed 0..1; how the streaks are wound
float level(vec2 q){float r=length(q);
 float h=uTea.x*.075*(r*r-.45)-uTea.w*.30/(1.+pow(r/.27,2.))+.018*smoothstep(.93,1.,r);
 vec2 d=q-uDip.xy;float l=length(d);h+=.020*exp(-l*l/.0035);
 h+=uDip.z*.012*sin(l*46.-uTea.y*9.)*exp(-l*5.);
 if(uTea.z>=0.)h+=.010*sin(r*34.-uTea.z*30.)*exp(-uTea.z*2.6)*smoothstep(0.,.1,uTea.z);
 return h;}
`;

export const CHINA_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNormal;layout(location=2) in vec2 aUv;
uniform mat4 uCamera,uLamp,uModel;uniform highp int kPart;
out vec3 vPos,vNormal;out vec2 vUv;out vec4 vLit;
${SURFACE}
void main(){vec3 p=aPos;if(kPart==4){p=vec3(aPos.x*${TEA.r},${TEA.y}+level(aPos.xz),aPos.z*${TEA.r});}
 if(kPart==5)p*=vec3(2.24,1.,2.24);
 vec4 w=uModel*vec4(p,1.);vPos=w.xyz;vNormal=mat3(uModel)*aNormal;vUv=aUv;vLit=uLamp*w;gl_Position=uCamera*w;}`;

/** Only depth: what the lamp sees. */
export const SHADE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uLamp,uModel;
void main(){gl_Position=uLamp*(uModel*vec4(aPos,1.));}`;
export const SHADE_FS = `#version 300 es
precision mediump float;
void main(){}`;

export const CHINA_FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;
in vec3 vPos,vNormal;in vec2 vUv;in vec4 vLit;out vec4 o;
uniform highp int kPart;uniform vec3 uEye,uKey;uniform vec2 uFoot;uniform float uSunk,uFlash,uGlint;uniform vec4 uWindow; // the far window: direction, size
uniform sampler2DShadow sShade;uniform sampler2D sCup,sSaucer;
${NOISE}${SURFACE}
float box(vec2 q,vec2 c,vec2 h,float w){vec2 d=abs(q-c)-h;return smoothstep(w,-w,d.x)*smoothstep(w,-w,d.y);}
// The room as the glaze sees it: an armchair lamp in front of the cup, its big soft bounce above, a window behind, brown curtains.
vec3 room(vec3 d,float rough){float az=atan(d.x,d.z),el=asin(clamp(d.y,-1.,1.)),w=.035+rough*.6,k=1.-uSunk*.93;
 vec3 c=mix(vec3(.016,.010,.008),vec3(.075,.050,.036),smoothstep(-.4,1.1,el))*k;
 c*=1.+.45*sin(az*9.+2.)*(1.-rough)*smoothstep(.9,.2,el);
 c+=vec3(1.,.90,.76)*3.0*box(vec2(az,el),vec2(.92,.86),vec2(.36,.20),w)*k;
 c+=vec3(1.,.62,.30)*2.0*box(vec2(az,el),vec2(-.42,.42),vec2(.10,.13),w)*k;
 c+=vec3(.20,.42,.80)*1.5*(box(vec2(az,el),vec2(2.25,.34),vec2(.16,.5),w*1.5)+.8*box(vec2(az,el),vec2(-2.0,.4),vec2(.10,.5),w*1.5))*k;
 // Over it the pale ceiling; behind it, where the tea looks, the light on his curtain.
 c+=vec3(.42,.36,.30)*smoothstep(.75,1.35,el)*k+vec3(.52,.40,.29)*.75*box(vec2(abs(az),el),vec2(2.72,.62),vec2(.22,.16),w*2.4)*k;
 // Below: the photograph's far window, small and warm, and a cold light from the front.
 float s=max(uWindow.w,.02);vec3 side=normalize(cross(vec3(0,1,0),uWindow.xyz)),up=cross(uWindow.xyz,side);vec2 q=vec2(dot(d,side),dot(d,up))/max(dot(d,uWindow.xyz),.05);
 c+=vec3(1.,.72,.46)*2.6*uSunk*step(.05,dot(d,uWindow.xyz))*box(q,vec2(0),vec2(1.7,1.)*s,.02+rough*.3);
 c+=vec3(.16,.30,.62)*1.1*uSunk*box(vec2(az,el),vec2(.15,.75),vec2(.45,.22),w*1.6);
 return c+uFlash*vec3(1.5,1.6,1.7);}
float shade(vec3 n){vec3 q=vLit.xyz*.5+.5;if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return 1.;float s=0.;
 float turn=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*.55;
 for(int i=0;i<20;i++){float r=sqrt((float(i)+.5)/20.)*.021,a=float(i)*2.39996+turn;s+=texture(sShade,vec3(q.xy+r*vec2(cos(a),sin(a)),q.z-.0045-.004*(1.-abs(dot(n,uKey)))));}
 return s/20.;}
vec3 cobalt(float k){return mix(mix(vec3(.72,.70,.63),vec3(.115,.185,.40),smoothstep(.02,.5,k)),vec3(.008,.024,.076),smoothstep(.42,.98,k));}
void main(){vec3 v=normalize(uEye-vPos),n=normalize(vNormal);float r=length(vPos.xz);
 // Left of the cup the lamp is far away.
 float fall=mix(.42,1.,smoothstep(-2.1,1.3,vPos.x));
 if(kPart==5){ // A dark polished table, seen only where the lamp reaches it.
  float g=fbm(vec3(vPos.x*1.3,vPos.z*11.,2.)),line=noise(vec3(vPos.x*2.,vPos.z*46.,5.));
  vec3 wood=mix(vec3(.020,.0085,.0040),vec3(.092,.040,.018),smoothstep(.25,.75,g))*(.75+.4*line);
  float s=shade(vec3(0,1,0)),near=smoothstep(1.75,.85,r);
  vec3 d=reflect(-v,vec3(0,1,0));vec2 q=vPos.xz+d.xz*(.27/max(d.y,.1));float under=smoothstep(1.72,1.55,length(q));
  vec3 c=wood*(vec3(1.,.88,.72)*.95*uKey.y*s*fall*(1.-uSunk*.93)+.05)*(1.-.75*near)+mix(vec3(.050,.034,.024)*fall,vec3(.020,.017,.015),under)*(1.-uSunk*.9)*.55;
  c+=uFlash*wood*2.;
  float al=smoothstep(2.2,1.45,r+.10*(g-.5))*(1.-smoothstep(.55,.95,uSunk))*smoothstep(uFoot.x,uFoot.y,gl_FragCoord.y);c=pow(c*1.1,vec3(1./2.2));o=vec4(c*al,al);return;}
 vec3 base=vec3(.72,.70,.63),spec=vec3(.045);float rough=.06,ao=1.,metal=0.,glaze=1.;
 vec3 bounce=vec3(0);
 float leaves=1.;
 if(kPart==0){
  if(vUv.y<1.5){float y=clamp(vUv.y,0.,1.);float k=texture(sCup,vec2(vUv.x,(1.-y)*(820./1024.))).r*step(.004,vUv.y);
   base=cobalt(k);
   // Saucer and table under it, and the white they send back up.
   float h=vPos.y;ao=mix(.24,1.,smoothstep(.10,.62,h))*(.62+.38*smoothstep(-1.,.5,n.y));bounce=vec3(.34,.31,.26)*smoothstep(.95,.15,h)*max(.25-n.y*.9,0.);
  }else{float deep=vUv.y-2.;float k=texture(sCup,vec2(vUv.x,(860.+clamp(deep/.30,0.,1.)*160.)/1024.)).r*smoothstep(.31,.29,deep);
   base=cobalt(k);ao=mix(1.,.34,smoothstep(0.,.42,deep));
   // The tea colours the wall just over it, and its edge lies in a thin wet dark line.
   float over=(vPos.y-${TEA.y})/.25;base*=mix(vec3(.80,.62,.46),vec3(1),smoothstep(0.,.7,over));}
  // The lip is thin: the glaze is worn to white there and a little light comes through.
  float lip=smoothstep(.035,.0,abs(vPos.y-${LIP}+.006));base=mix(base,vec3(.66,.66,.64),lip*.72);
 }else if(kPart==1){
  if(vUv.y>=0.){float k=texture(sSaucer,vPos.xz/${SAUCER.r}*.5*.985+.5).r;base=cobalt(k);
   float under=smoothstep(.50,1.30,r);ao=mix(.16,1.,under);
   float lip=smoothstep(.022,.0,abs(vUv.y-.992));base=mix(base,vec3(.64,.64,.62),lip*.8);
  }else ao=.30+.35*smoothstep(1.,1.65,r);
 }else if(kPart==2){ao=.55+.45*smoothstep(-.6,.6,n.y);ao*=mix(.55,1.,smoothstep(.95,1.12,r));
 }else if(kPart==3){
  // Old plate: soft scratches along it, tarnish in the hollows, wet near the tea.
  metal=1.;glaze=0.;float wear=fbm(vec3(vPos*vec3(9.)));float fine=noise(vec3(vUv.x*26.,vUv.y*90.,1.));
  rough=.24+.12*wear;spec=mix(vec3(.60,.56,.50),vec3(.30,.25,.19),smoothstep(.5,.75,wear)*.7)*(.90+.16*fine);
  float wet=smoothstep(.62,.40,vUv.x);rough=mix(rough,.07,wet*.75);
  ao=mix(1.,.40,smoothstep(${LIP}+.02,${TEA.y},vPos.y)*step(r,1.));
  base=vec3(.02);
 }else{ // Tea with milk.
  vec2 q=vUv;float rr=length(q),e=.006;
  float hx=level(q+vec2(e,0))-level(q-vec2(e,0)),hz=level(q+vec2(0,e))-level(q-vec2(0,e));
  float a=atan(q.y,q.x),arm=a-uTea.y+uDip.w*log(rr+.10);
  vec2 way=vec2(cos(arm),sin(arm));
  float milk=fbm(vec3(way*1.7,rr*2.6+3.)),vein=fbm(vec3(way*3.6+9.,rr*7.)),fine=noise(vec3(way*9.,rr*24.));
  float s=smoothstep(.30,.72,milk)*.62+smoothstep(.52,.66,vein)*.34+(fine-.5)*.10;
  base=mix(vec3(.142,.064,.030),vec3(.395,.262,.165),clamp(s,0.,1.));
  // The skin catches in fine wrinkles; froth keeps to the wall and turns with the rest.
  float wrinkle=noise(vec3(way*16.,rr*9.))-noise(vec3(way*16.+.5,rr*9.+.3));
  n=normalize(vec3(-hx/(2.*e*${TEA.r})-wrinkle*.05*way.x,1.,-hz/(2.*e*${TEA.r})-wrinkle*.05*way.y));
  float ring=smoothstep(.80,.95,rr)*smoothstep(.40,.62,noise(vec3(way*4.,2.)));
  float froth=ring*smoothstep(.42,.70,noise(vec3(way*34.,rr*40.)));
  base=mix(base,vec3(.50,.37,.25),froth*.55);n.xz+=froth*.35*way;n=normalize(n);
  base*=mix(1.,.55,smoothstep(.93,1.,rr));
  ao=mix(1.,.52,smoothstep(.35,1.,rr));rough=.045+.05*vein;spec=vec3(.028);
  // The whirl's eye: where he goes.
  base*=1.-uTea.w*smoothstep(.36,.05,rr);leaves=1.-uTea.w*.96*smoothstep(.30,.06,rr);}
 float nl=max(dot(n,uKey),0.),nv=max(dot(n,v),.02),sh=nl>0.?shade(n):0.;
 float room1=1.-uSunk*.90;
 vec3 key=vec3(1.,.88,.74)*1.12*fall*room1+uFlash*vec3(3.2,3.3,3.5);
 vec3 soft=mix(vec3(.020,.014,.011),vec3(.105,.080,.064),n.y*.5+.5)*room1+vec3(.012,.024,.046)*max(-n.x,0.)*room1;
 vec3 cold=vec3(.075,.125,.235)*uSunk*(pow(max(dot(n,normalize(vec3(.25,.50,.83))),0.),2.)*.85+.03)*mix(.35,1.,smoothstep(-1.7,1.,vPos.x));
 vec3 c=base*(1.-metal)*(key*nl*sh+soft*2.*ao+cold*ao+bounce*key*.55);
 // China is not paint: light spreads a little round the shadow's edge.
 if(kPart<3)c+=base*vec3(.16,.09,.05)*key*max(.35-abs(nl-.12),0.)*ao*sh;
 vec3 f=spec+(max(vec3(1.-rough),spec)-spec)*pow(1.-nv,5.)*(kPart==4?.75:.85);
 vec3 mirror=reflect(-v,n);
 vec3 seen=room(mirror,rough);
 // The cup's wall leans out over the saucer: that is what its glaze shows.
 if(kPart==0&&vUv.y<1.5&&mirror.y<-.05){vec2 q=vPos.xz+mirror.xz*((.19-vPos.y)/mirror.y);float far=length(q);
  seen=mix(vec3(.03,.018,.012),cobalt(textureLod(sSaucer,q/${SAUCER.r}*.5*.985+.5,2.).r)*key*.75,smoothstep(1.7,1.6,far)*smoothstep(.55,1.1,far));f*=1.6;
  // The lamp's own long gleam down the glaze, bent by the wall, and a cold one of the window at its edge.
  float az=atan(n.x,n.z);c+=vec3(1.,.92,.80)*.30*room1*smoothstep(.20,.0,abs(az-.82+.10*vPos.y))*smoothstep(.34,.6,vPos.y)*(.65+.35*smoothstep(.7,1.3,vPos.y));
  c+=vec3(.16,.42,.70)*.55*room1*smoothstep(.13,.0,abs(az-1.36))*smoothstep(.3,.8,vPos.y);}
 // Silver always finds something pale to show.
 if(kPart==3){float g=mirror.x*.75+mirror.y*.65,edge=abs(cos(vUv.y*6.2832)),groove=smoothstep(.05,.0,abs(edge-.74))*smoothstep(.42,.5,vUv.x);
  // A line of the lamp runs along the handle, whichever way it is held.
  float line=exp(-pow((cos(vUv.y*6.2832)-.30)/.20,2.));
  vec3 pale=mix(vec3(.085,.070,.058),vec3(.33,.285,.24),smoothstep(-.42,.62,g))+vec3(1.,.90,.76)*(.95*exp(-pow((g-.80)/.13,2.))*(.35+.65*line)+.34*line*smoothstep(.75,.2,g));pale*=.55+.65*smoothstep(.2,.9,vUv.x)*(1.-.5*smoothstep(.55,1.,edge));
  seen=seen*.9+pale*(1.-uSunk*.93)+vec3(.10,.17,.32)*uSunk*smoothstep(-.45,.8,g);seen*=1.-.65*groove;}
 c+=seen*f*mix(ao,1.,.35)*leaves;
 vec3 h=normalize(uKey+v);float a=max(rough*rough,.006),nh=max(dot(n,h),0.),D=a*a/(3.1416*pow(nh*nh*(a*a-1.)+1.,2.));
 c+=min(D,38.)*.20*f*key*nl*sh*leaves;
 c+=uGlint*spec*vec3(1.,.95,.85)*2.5*pow(max(dot(n,normalize(v+vec3(.2,.8,.1))),0.),24.)*float(kPart==3);
 c*=.98;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}`;
