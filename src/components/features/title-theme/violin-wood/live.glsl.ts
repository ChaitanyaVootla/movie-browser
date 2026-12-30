/** What moves over the finished picture of the violin: strings, their shadows and mirror images, dust in figures, the letters; and small things in the air. */
import { VIOLIN_HEAD } from "./bake.glsl";

export const LIVE_FRAG = `${VIOLIN_HEAD}
uniform sampler2D uBase;
uniform float uPx, uGlow, uFoot; // uFoot: the still's lower edge when it ends early, else 0
uniform vec4 uA[8], uB[8];  // a piece of string: page x, y, distance, mm along
uniform vec4 uMA[4], uMB[4]; // the same in the mirror of the varnish
uniform vec4 uGut[4];       // thickness (mm), mm across at the bridge, height there, how bright
uniform vec4 uSwing[4];     // how far it swings (px), where it is now -1..1, pulled by (px), pulled where (page x)
uniform vec4 uDust[2];      // figure, how much, how far it has run, where it came from (mm along)
uniform vec3 uKey;
uniform vec2 uEnd;          // between these the page's own still takes over from ours
uniform vec4 uLamp;         // a soft lamp on our side: where, how wide, how much
uniform float uSharp;       // distance that is in focus
/** How far the plate swings here for figure n: 0 on the lines where dust comes to rest. */
float swing(vec2 q,float n){
  vec2 u=vec2(q.x+88.,q.y)*.0195; float a=2.+n,b=n<1.5?5.+n:3.+n*.5,m=n<.5?1.:-1.;
  if(n>8.) a=0.; float rings=sin(length((q-vec2(-96.,40.))*vec2(.72,1.))*.34);
  return n>8.?rings:cos(a*u.x*1.9)*cos(b*u.y*1.7)+m*.8*cos(b*u.x*1.35)*cos(a*u.y*2.3)+.18*sin(u.x*7.+n);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uArea.w*uPx-gl_FragCoord.y)/uPx+uArea.xy;
  vec4 base=texelFetch(uBase,ivec2(gl_FragCoord.xy),0); vec3 c=base.rgb,warm=vec3(1.,.83,.57);
  vec2 room=roomAt(p),e=(p-uEye.xy)/uEye.z; float ink=inkAt(p),free_=smoothstep(3.,16.,ink);
  vec3 rd=uAway+uRight*e.x-uUp*e.y; vec2 q=(uFrom+rd*((9.-uFrom.z)/rd.z)).xy; float mm=abs((9.-uFrom.z)/rd.z)/uEye.z;
  float on=smoothstep(.5,1.,base.a),solid=min(1.,base.a*2.),lum=dot(c,vec3(.3,.6,.1));
  // Dust: grains that lie on the quiet lines of the figure.
  float grains=smoothstep(.42,.70,noise(q*vec2(2.6,2.9)))*.8+.45*noise(q*8.),dust=0.;
  for(int i=ZERO;i<2;i++){
    vec4 D=uDust[i]; float v[3]; for(int k=ZERO;k<3;k++) v[k]=swing(q+(k==1?vec2(1.,0.):k==2?vec2(0.,1.):vec2(0.)),D.x);
    float g=length(vec2(v[1]-v[0],v[2]-v[0]))+.004,way=abs(q.x-D.w);
    dust+=D.y*(smoothstep(2.6,.2,abs(v[0])/g)*(.45+.65*noise(q*.11+D.x*7.))+.10*noise(q*.5))*smoothstep(0.,40.,D.z-way);
  }
  c=mix(c,vec3(.95,.80,.56)*(.10+2.2*lum+.22*uGlow),clamp(dust*grains,0.,1.)*on*mix(.25,1.,free_)*smoothstep(-6.,46.,room.x));
  // Strings: shadow on the wood, picture in the varnish, then the string itself.
  vec3 over=vec3(0.); float cover=0.;
  for(int i=ZERO;i<8;i++){
    int s=i%4; vec4 A=uA[i],B=uB[i],G=uGut[s],W=uSwing[s];
    vec2 ab=B.xy-A.xy; float L=length(ab),t=clamp(dot(p-A.xy,ab)/(L*L),0.,1.),iz=mix(1./A.z,1./B.z,t),zz=1./iz,x=mix(A.w/A.z,B.w/B.z,t)*zz;
    float bend=i<4?sin(3.1416*clamp(-x/328.,0.,1.))*2.1:0.; bend=min(bend,1.);
    float pull=i<4?W.z*(p.x<W.w?smoothstep(A.x-260.,W.w,p.x):clamp((B.x-p.x)/max(20.,B.x-W.w),0.,1.)):0.;
    float dd=((p.x-A.x)*ab.y-(p.y-A.y)*ab.x)/L*-1.,off=pull+W.x*W.y*bend,wide=W.x*bend*.55;
    float r=G.x*uEye.z*iz,soft=.75/uPx+abs(1.-zz/uSharp)*uEye.z*1.1*iz*.55,u=(dd-off)/r;
    float along=smoothstep(-2.,2.,dot(p-A.xy,ab)/L)*smoothstep(-2.,1.,L-dot(p-A.xy,ab)/L);
    float cov=(clamp(.5+(dd-off+r+wide)/(2.*soft),0.,1.)-clamp(.5+(dd-off-r-wide)/(2.*soft),0.,1.))*along*mix(1.,.62,smoothstep(0.,8.,wide));
    // Wound with fine wire; the thinnest is plain steel.
    float turns=sin(x*9.5+u*1.1),wind=s==0?1.:mix(1.,.62+.38*turns,smoothstep(1.3,3.4,r)*smoothstep(1.8,.6,soft));
    float hi=exp(-pow((u+.34+wide/r*.2)*2.2,2.)),lo=exp(-pow((u-.62)*2.6,2.));
    vec3 sc=(vec3(.115,.10,.085)*(1.-.45*u)+warm*hi*wind*(.95+1.3*uGlow+.05*W.x)*G.w+vec3(.25,.10,.03)*lo*.5);
    sc=mix(sc,vec3(.55,.5,.42),smoothstep(-62.,-10.,x)*step(x,0.)*.22*noise(vec2(x*1.4,float(i))));
    if(i<4){
      float ys=G.y*(1.+q.x/600.)-uKey.y/uKey.z*(G.z-11.+q.x*.045)+pull*mm*.9,xs=q.x+uKey.x/uKey.z*34.;
      c*=1.-on*.42*exp(-pow((q.y-ys)/(1.2+W.x*.12),2.))*step(xs,0.);
      vec4 M=uMA[s],Q=uMB[s]; vec2 mb=Q.xy-M.xy; float md=((p.x-M.x)*mb.y-(p.y-M.y)*mb.x)/length(mb)*-1.;
      c+=warm*on*.085*G.w*exp(-pow((md+off*.7)/(1.5+W.x*.3),2.))*step(p.x,Q.x)*step(M.x,p.x)*(.4+2.*lum);
    }
    over=mix(over,sc,cov); cover=max(cover,cov);
  }
  c=mix(c,over/max(cover,.001),cover);
  c*=1.+uGlow*vec3(.75,.55,.32)*smoothstep(0.,.05,lum)*mix(.15,1.,smoothstep(0.,90.,room.x));
  // A lamp on our side takes him and his wall out of the dark.
  vec2 to=(p-uLamp.xy)/uLamp.z; vec3 lamp=vec3(1.,.92,.74)*uLamp.w*(.32+.68*exp(-dot(to,to))); c*=1.+lamp*(1.-solid);
  // One wide shadow for the texts, and the letters: old bone, lit from his side.
  c*=mix(.24,1.,smoothstep(0.,120.,room.x));
  c*=1.-.55*smoothstep(13.,-3.,inkAt(p-vec2(-4.,6.)));
  vec4 lg=logoAt(p); float gx=inkAt(p+vec2(1.,0.))-ink,gy=inkAt(p+vec2(0.,1.))-ink,edge=smoothstep(-3.6,-.4,ink);
  vec3 bone=vec3(.92,.82,.63)*mix(.62,1.12,smoothstep(uInk.x-60.,uInk.x+uInk.z,p.x))*(1.+edge*clamp((gx*.6-gy*.9),-1.,1.)*.45)+uGlow*vec3(.16,.10,.04);
  c=mix(c,bone,lg.a);
  float a=max(1.-smoothstep(uEnd.x,uEnd.y,p.x),solid);
  // Where the still is over before the hero is: the dark of his room.
  float under=uFoot>0.?smoothstep(uFoot-110.,uFoot-6.,p.y)*(1.-a):0.; c=mix(c,vec3(.0030,.0019,.0010),under*(1.-lg.a));
  a=max(max(a,lg.a),under); vec3 own=stillAt(p,.6)*smoothstep(uFoot>0.?uFoot-6.:1e5,uFoot>0.?uFoot-110.:9e4,p.y);
  // Where the page's still shows, the lamp's light is added to it.
  outColor=show(c,a)+vec4((show(own*(1.+lamp),1.).rgb-show(own,1.).rgb)*(1.-a),0.);
}`;

/** Grains of rosin and flies. One quad each: page x, y, half size, turn; kind (0 grain, 1 fly that sits, 2 fly in the air), light, wing, seed. */
export const AIR_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aKind;
uniform vec4 uArea; out vec2 vQ; flat out vec4 vKind; flat out float vR;
void main(){vec2 k=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.,s=vec2(cos(aAt.w),sin(aAt.w));vec2 o=vec2(s.x*k.x-s.y*k.y,s.y*k.x+s.x*k.y)*aAt.z;
  vQ=k;vKind=aKind;vR=aAt.z;vec2 c=(aAt.xy+o-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`;

export const AIR_FRAG = `${VIOLIN_HEAD}
uniform float uPx;
in vec2 vQ; flat in vec4 vKind; flat in float vR;
/** Part of a fly's body: height of a rounded form, 0 outside. */
vec4 part(vec2 q,vec2 at,vec2 r){vec2 d=(q-at)/r;float h=1.-dot(d,d);return vec4(d,sqrt(max(h,0.)),h);}
void main(){
  float aa=1.6/(vR*uPx);
  if(vKind.x<.5){float r=length(vQ);vec2 page=vec2(gl_FragCoord.x,uArea.w*uPx-gl_FragCoord.y)/uPx+uArea.xy;outColor=show(vec3(.95,.80,.55)*vKind.y,(1.-smoothstep(.25,1.,r))*vKind.w*mix(.12,1.,smoothstep(2.,34.,roomAt(page).x)));return;}
  vec2 q=vQ*1.25; float fly=step(1.5,vKind.x),y=abs(q.y);
  vec4 b=part(q,vec2(-.30,0.),vec2(.40,.235)),t=part(q,vec2(.20,0.),vec2(.235,.215)),h=part(q,vec2(.52,0.),vec2(.135,.185));
  vec4 w=b.w>0.&&b.z>.0?b:t; float kind=0.; if(t.w>0.&&(b.w<=0.||t.z*1.1>b.z)){w=t;kind=1.;} if(h.w>0.&&t.w<h.w){w=h;kind=2.;}
  float body=smoothstep(0.,aa*3.,max(max(b.w,t.w),h.w));
  vec3 n=normalize(vec3(w.x,w.y,w.z+.15)),l=normalize(vec3(.35,-.55,.75));
  vec3 col=kind<.5?mix(vec3(.020,.026,.030),vec3(.05,.075,.06),smoothstep(.2,.9,sin(q.x*26.)*.5+.5)):kind<1.5?vec3(.035,.034,.032):vec3(.11,.022,.012);
  vec3 c=col*(.35+1.5*max(0.,dot(n,l)))+vec3(1.,.85,.62)*pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),26.)*.20;
  c+=vec3(.05)*step(.5,kind)*step(kind,1.5)*smoothstep(.6,1.,sin(q.y*46.));
  // Six thin legs when it sits.
  float leg=0.; for(int i=ZERO;i<3;i++){float f=float(i)-1.;vec2 a=vec2(.20+f*.10,.14),k=a+vec2(f*.16+.02,.24),z=k+vec2(f*.17-.03,.20);
    vec2 v=vec2(q.x,y); for(int m=ZERO;m<2;m++){vec2 s=m==0?a:k,d=(m==0?k:z)-s;float u=clamp(dot(v-s,d)/dot(d,d),0.,1.);leg=max(leg,smoothstep(.026+aa,.026-aa*.2,length(v-s-d*u)));}}
  leg*=(1.-fly)*.9;
  // Wings: folded back like glass, or only a haze when they beat.
  vec2 wq=vec2(q.x-.18,y-.10); float ang=mix(-.30,.95+.35*vKind.z,fly); vec2 wr=vec2(-cos(ang)*wq.x+sin(ang)*wq.y,sin(ang)*wq.x+cos(ang)*wq.y);
  float wd=1.-dot((wr-vec2(.50,0.))/vec2(.54,mix(.19,.34,fly)),(wr-vec2(.50,0.))/vec2(.54,mix(.19,.34,fly))),wing=smoothstep(0.,aa*3.+fly*.5,wd);
  float vein=(1.-fly)*smoothstep(.05+aa,.0,min(abs(wr.y-.03-wr.x*.08),min(abs(wr.y+.07-wr.x*.03),abs(wd)*.12)));
  vec3 cw=mix(vec3(.30,.27,.22),vec3(.05,.04,.03),vein)+vec3(.16,.13,.09)*(1.-fly)*pow(max(0.,sin(wr.x*7.+wr.y*9.+vKind.w*6.)),6.);
  float aw=wing*mix(.34+.4*vein,.20,fly);
  float al=max(body,leg); vec3 r=mix(vec3(.012),c,step(.001,body));
  vec3 mixd=mix(mix(cw,r,al),cw,(1.-fly)*aw*.55*body); float all=max(al,aw);
  outColor=show(mixd*vKind.y,all);
}`;
