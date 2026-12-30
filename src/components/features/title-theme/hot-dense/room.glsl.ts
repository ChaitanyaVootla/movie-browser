/**
 * The hero as the hot point changes it: its light on the photograph and on the letters, both bent when space is
 * drawn in, the dark, then the bang, the shock, the violet clouds behind the friends, and the title card.
 * The page's own fades over the photograph are rebuilt here (`veil`), so where the picture is redrawn it fits.
 */
import { HEAD, SPACE } from "./shared.glsl";

export const ROOM_FRAGMENT = `${HEAD}
out vec4 outColor;
uniform vec2 uRes; uniform float uDpr; uniform float uPhone; uniform vec3 uBase;
uniform vec4 uVeil;  // px: left fade, bottom fade, solid part of the bottom fade, top fade
uniform sampler2D sStill; uniform sampler2D sPlate; uniform sampler2D sLogo; uniform sampler2D sGas;
uniform float uSpill; uniform float uDark; uniform float uFlash; uniform float uSince; uniform float uPullIn;
uniform float uGasSize; uniform float uGas; uniform float uCool; uniform float uEven; uniform float uShock; uniform float uOwn; uniform float uCard; uniform float uCardSize;
${SPACE}
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 letters(vec2 p,float lod){vec2 u=(p-uLogo.xy)/max(uLogo.zw,vec2(1));if(uLogo.z<1.||any(lessThan(u,vec2(-.2)))||any(greaterThan(u,vec2(1.2))))return vec4(0);
 return textureLod(sLogo,u,lod)*inside(u);}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// How much of the photograph the page itself lets through here.
float veil(vec2 p,float x){float l=smoothstep(0.,max(uVeil.x,.01),x-uStill.x);float b=smoothstep(uVeil.z,uVeil.z+uVeil.y,uStill.y+uStill.w-p.y);
 float t=1.-mix(.25,.62*exp(-p.y/20.)+.25,uPhone)*smoothstep(uVeil.w,0.,p.y);return l*b*t;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;
 vec2 o=p-uC;float dist=length(o);vec2 dir=o/max(dist,.001);float d=dist/uUnit;
 float faces=faceKeep(p),txt=textKeep(p);
 vec2 fr=front(p,0.);fr.y*=smoothstep(0.,.13,picture(p).x);float group=fr.x;float behind=(1.-group)*(1.-fr.y*.85);
 vec2 src=bent(p,1.);

 // --- Light: white hot, then the bang, a ring of light that runs out through the room, the cold glow of the clouds.
 vec3 hot=vec3(1.,.72,.44);vec3 blast=vec3(1.,.95,.92);vec3 cold=vec3(.62,.50,1.);
 float ring=uSince>0.?exp(-pow((dist-uLens.z)/(uSize.x*.06),2.))*uShock:0.;
 float glow=uGas*exp(-uSince*.22);
 float fall=smoothstep(9.,1.2,d)/(1.+d*d*.30);
 vec3 L=hot*uSpill*1.9*fall+blast*uFlash*(5./(1.+d*d*.05)+.6)+mix(blast,cold,uCool)*ring*1.5+mix(vec3(1.,.70,.42),cold,uCool)*glow*(1.5/(1.+d*d*.035)+.10);
 L+=vec3(1.,.66,.22)*uCard*.9/(1.+pow(distance(p,uLogo.xy+uLogo.zw*.5)/uLogo.z,2.)*1.4);

 // --- The photograph. Its own pixels are lit, so the light lies on the things in it; the wall bends, the friends never do.
 float amb=1.-uDark*mix(1.,uSince<0.?.80:.60,group);float dim=sqrt(amb);
 vec3 page=uBase,room=uBase*dim;float pic=0.;
 vec2 uv=picture(p);
 if(uStill.z>1.&&inside(uv)>0.){
  pic=1.;vec3 S0=textureLod(sStill,uv,0.).rgb;page=mix(uBase,S0,veil(p,p.x));
  // The wall is only drawn in as far as there is wall: it crowds up against whoever stands in the way.
  vec2 go=bent(p,.8)-p;float far=length(go);
  if(far>.5&&group<1.){vec2 gd=go/far;float st=far*.18,clear=1.,D=0.;for(int i=ZERO;i<14;i++){clear*=1.-smoothstep(.05,.75,front(p+gd*st*(float(i)+.5),4.6).x);D+=st*clear;}go=gd*D*(1.-exp(-far/max(D,.01)))*(1.-group);}else go=vec2(0);
vec2 u2=abs(uv+go/uStill.zw);float M=veil(p,p.x+go.x);
  vec3 S=mix(textureLod(sPlate,u2,0.).rgb,S0,group);
  vec2 st=dir*4.5/uStill.zw;float relief=mix(lum(textureLod(sPlate,u2,1.).rgb)-lum(textureLod(sPlate,u2-st,1.6).rgb),lum(textureLod(sStill,uv,1.).rgb)-lum(textureLod(sStill,uv-st,1.6).rgb),group);
  float lit=clamp(1.+relief*3.4*smoothstep(10.,1.,d),.4,2.2);
  // The edges of the friends catch what burns behind and beside them.
  float rim=clamp(front(p,1.).x-front(p-dir*uSize.y*.010,1.8).x,0.,1.)*group;
  float glare=clamp(front(p,1.).x-front(p,4.4).x,0.,1.)*group;
  vec3 onIt=L*lit*mix(.62,1.,faces);
  vec3 v=S*S*(amb+onIt);vec3 a=S*dim;vec3 T=a+(1.-a)*(1.-exp(-max(sqrt(v)-a,0.)/(1.-a+.002)));
  T+=(S*.6+.12)*(rim*L*.55+glare*mix(blast,cold,uCool)*glow*1.5)*mix(.6,1.,faces);
  // Its light opens the dark side of the picture that the page has faded away.
  float open=clamp(lum(onIt)*.8,0.,.92)*smoothstep(.0,.17,uv.x)*smoothstep(1.,.86,uv.y)*mix(1.,smoothstep(1.,.9,uv.x),uPhone);
  room=mix(uBase*dim,T,M+(1.-M)*open*(1.-uPhone*.4));
 }

 // --- Air: the light in the dust of the room.
 vec3 sky=hot*vec3(1.,.74,.54)*(.12*exp(-d*.6)+.045*exp(-d*.24))*uSpill*mix(.35,1.,behind);

 // --- The bang and the clouds, behind the friends.
 if(uSince>=0.&&uGas+uFlash>.001){
  vec2 q=o/(mix(vec2(uUnit*3.4),reachTo(dir),uEven)*uGasSize);float t=uSince;float r=length(q);
  vec4 slow=textureLod(sGas,.5+q*.17+vec2(t*.012,-t*.009),0.);
  vec2 flow=(vec2(slow.b,textureLod(sGas,.56+q.yx*.15,0.).b)-.5)*(.05+.05*min(t,3.));
  vec4 g=texture(sGas,.5+.4*(q+flow));
  mat2 m=mat2(.73,-.68,.68,.73);vec4 h=texture(sGas,.5+.4*(m*q*.74-flow*1.4));
  float thin=smoothstep(1.06,.25,r+(slow.b-.5)*.35);
  // Clouds: violet and indigo, soft, with white knots where stars are lit.
  vec3 violet=mix(vec3(.74,.24,.78),vec3(.17,.15,.66),smoothstep(.3,.75,slow.b+q.x*.15));
  vec3 gas=violet*(pow(g.b,1.6)*1.0+pow(h.b,1.6)*.75)*thin;
  gas+=vec3(.92,.97,1.)*(pow(g.r,1.5)*1.15+pow(h.r,2.)*.6)*thin*mix(1.6,.16,uCool);
  gas*=1.-.45*h.a*uCool;
  // The shock: thin crossing filaments, sharp and bright with dark gaps, gathered in the shell behind the front.
  float shell=exp(-pow((r-.80)/.24,2.))+.30*thin;float web=g.g*g.g*3.2+h.g*h.g*2.;
  gas+=mix(vec3(.80,.90,1.),mix(vec3(.36,.58,1.),vec3(1.,.50,.26),smoothstep(.45,.62,h.b)),uCool)*web*shell*(.10+1.5*exp(-t*1.1));
  // At first it is only light: white in the middle, falling away.
  gas+=vec3(.92,.95,1.)*exp(-t*3.2)*(2.2*exp(-r*r*7.)+.10*exp(-r*3.));
  // The letters stand in it: they throw long shadows away from the point.
  float sh=0.;for(int i=ZERO+1;i<=8;i++)sh+=letters(src-o*float(i)*.055,1.8).a;
  sky+=gas*uGas*exp(-sh*.40*smoothstep(3.,.3,t))*txt*edgeKeep(p)*behind*mix(.35,1.,faces);
 }
 // --- The front itself: no drawn circle but thin threads that end sharply on it and trail off behind.
 if(uShock>.01&&uSince>0.){float wob=texture(sGas,.5+dir*.21+uSince*.03).b;float x=dist-uLens.z*(.93+.14*wob);
  vec2 w=vec2(texture(sGas,.5+o/uSize.y*.42).g,texture(sGas,.45-o.yx/uSize.y*.30).g);float th=w.x*w.x*2.2+w.y*w.y*1.4;
  sky+=mix(blast,cold,uCool*.8)*th*exp(min(x,0.)/(uSize.y*.10))*smoothstep(3.,-2.,x)*uShock*1.1*behind*txt*mix(.3,1.,faces)*edgeKeep(p);}
 sky+=blast*uFlash*(3.4*exp(-d*2.5)+.05*exp(-d*.8))*mix(.5,1.,txt)*mix(.35,1.,behind)*faces;

 sky=1.-exp(-sky*1.2);
 room=room+sky*(1.-room*.8);

 // --- The title card: the show's yellow glow, orange, then crimson into the dark.
 vec2 lc=uLogo.xy+uLogo.zw*.5;float yl=0.;
 if(uCard>.002){vec2 e2=(p-lc)/(vec2(uLogo.z*.62,uLogo.w*.86)*uCardSize);float e=length(e2);float n=texture(sGas,.5+e2*.12).b-.4;e+=n*.22;
  vec3 y=mix(vec3(1.,.93,.45),vec3(1.,.78,.20),smoothstep(0.,.85,e));y=mix(y,vec3(.95,.42,.08),smoothstep(.75,1.15,e));y=mix(y,vec3(.62,.08,.17),smoothstep(1.05,1.5,e));y=mix(y,vec3(.20,.03,.17),smoothstep(1.4,2.1,e));
  float k=uCard*smoothstep(2.7,1.25,e)*mix(1.,behind,pic)*(uText.x<-900.?1.:1.-.97*smoothstep(uText.y-uGap*1.25,uText.y-uGap*.05,p.y));room=mix(room,y,k);
  yl=smoothstep(.18,.42,uCard);} // The letters turn at once: grey on yellow could not be read.

 // --- Put together: over the wall and round the letters this picture replaces the page, elsewhere it only darkens and lights it.
 vec2 lb=max(uLogo.xy-p,p-uLogo.xy-uLogo.zw);float onLogo=uLogo.z>1.?1.-smoothstep(4.,16.,max(lb.x,lb.y)):0.;
 float own=uOwn*mix(1.-group,1.,onLogo)*smoothstep(uGap*.12,uGap*.8,textAway(p));
 float cover=mix((1.-dim)*mix(uSince<0.?.45:.22,1.,smoothstep(.16,1.,txt)),1.,own);
 vec3 add=max(room-(1.-cover)*page,0.);

 // --- The letters: bent like the wall; the side near the point is warm and bright, the far side falls into shade, the edges catch it.
 vec4 L0=letters(src,0.);float A=L0.a;float soft=letters(src,3.).a;
 if(A<.99&&uOwn>0.){float drop=letters(src-vec2(0,5),2.2).a*.4*own*(1.-uCard);add*=1.-drop;}
 if(A>.003){
  vec3 ink=L0.rgb/A;float near=1./(1.+d*d*.09);
  float edge=clamp((letters(src,1.4).a-letters(src-dir*2.2,1.4).a)*2.2,0.,1.);
  float wide=clamp((letters(src,3.).a-letters(src-dir*6.,3.).a)*1.9,0.,1.);
  float power=uSpill*near+uFlash*1.6/(1.+d*d*.02)+glow*.5/(1.+d*d*.05)+ring*.5;
  vec3 tone=mix(mix(vec3(1.,.80,.58),vec3(1.,.96,.94),clamp(uFlash*2.,0.,1.)),vec3(.86,.82,1.),uCool*step(0.,uSince)*(1.-uCard));
  float shade=clamp((.36-.44*power+uDark*.30)*(uSince<0.?1.:.5),0.,.52)*(1.-uCard);float tint=clamp(power*.55,0.,.42)*(1.-uCard);
  float cv=shade+tint*(1.-shade);
  vec3 ad=ink*tone*tint*(1.-shade)+tone*mix(vec3(1.,.62,.32),vec3(1),clamp(uFlash+uCool,0.,1.))*(edge*.9+wide*.5)*min(power*1.4,1.5)*(1.-uCard);
  // On the card they are the show's own: black, and BANG runs from black into dark red.
  float red=smoothstep(.12,.4,ink.r-ink.g);vec3 card=mix(vec3(.03,.015,.01),mix(vec3(.05,.01,.01),vec3(.66,.05,.04),smoothstep(.42,1.,(p.x-uLogo.x)/uLogo.z+.12*sin(p.y*.05))),red);
  vec3 lit=ink*(1.-cv)+ad;float hold=uOwn;
  vec3 l1=mix(lit,card,yl);add=add*(1.-A)+A*mix(ad,l1,hold);cover=cover*(1.-A)+A*mix(cv,1.,hold);
 } else add+=vec3(1.,.55,.26)*soft*.20*uSpill/(1.+d*d*.25)*(1.-uCard);

 add+=(hash21(gl_FragCoord.xy+fract(uTime)*61.)-.5)/190.*step(.004,lum(add));
 outColor=vec4(clamp(add,0.,1.),clamp(cover,0.,1.));
}`;
