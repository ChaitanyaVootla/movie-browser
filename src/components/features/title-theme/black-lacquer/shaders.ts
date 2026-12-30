/**
 * The lacquer on the graphics card. Thickness is kept in "x": 0 where the ground is bare (a little
 * under 0 beside a rim, so that the rim is a clean line between two cells), 1 on the resting pool, more
 * on a lip. REST bakes the resting shape, SLASH opens it, FLOW lets it close, LIGHT is the one place
 * where it is lit; DROP lights what flies and lies beside it the same way.
 */

export const MAX_DRIPS = 26;
export const MAX_POINTS = 16;

export const FULL_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uSize;
uniform vec2 uCells;
uniform float uUnit;
out vec4 o;
// Always 0, but the compiler cannot know: else Windows unrolls every loop.
#define ZERO min(int(uUnit),0)
`;

/** Position in css px (y down) of the cell being written: the fields lie with y down. */
const CELL_POS = `vec2 here(){return gl_FragCoord.xy/uCells*uSize;}
`;

export const REST_FRAG = `${HEAD}
uniform vec4 uEdge;   // x1, y1, x2, y2
uniform vec2 uStrip;   // the pool's upper rim; the part of it that never leaves
uniform vec4 uDrip[${MAX_DRIPS}]; // x, y0, tip, r
uniform vec4 uForm[${MAX_DRIPS}]; // neck, bulb, lift, lean
uniform int uDrips;
uniform vec4 uPool;   // what stays under the texts: l, t, r, b
uniform vec3 uFall;   // how far the sheet has slid or where the curtain's front is, how far right the sheet reaches, which of the two (0 none, 1 sheet, 2 curtain)
${CELL_POS}
vec2 join(vec2 a,vec2 b,float k){
  float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);
  return vec2(mix(b.x,a.x,h)-k*h*(1.-h),mix(b.y,a.y,h));
}
float cap(float a,float b,float k){float h=clamp(.5-.5*(b-a)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float drip(vec2 p,vec4 d,vec4 f,out float r){
  float y=clamp(p.y,d.y,d.z),s=(y-d.y)/max(1.,d.z-d.y),e=(d.z-y)/(d.w*1.7);
  r=d.w*(1.4+(f.x-1.4)*smoothstep(0.,.5,s)+(1.+f.y-f.x)*exp(-e*e));
  return length(vec2(p.x-d.x-f.w*sin(s*2.6),p.y-y))-r;
}
void main(){
  vec2 p=here();
  float k=uUnit/12.,sheet=uFall.z==1.?1.:0.;
  float slide=sheet*uFall.x*(1.+.07*sin(p.x/k*.0105+.6)+.035*sin(p.x/k*.031+2.));
  vec2 q=vec2(p.x,p.y-slide);
  float fx=uEdge.x+k*(9.*sin(q.y/k*.0205+1.2)+4.5*sin(q.y/k*.051+.3));
  float hy=uEdge.y+(uEdge.w-uEdge.y)*smoothstep(uEdge.x-uUnit*4.,uEdge.z,q.x)+k*(7.*sin(q.x/k*.031+.7)+4.*sin(q.x/k*.067+2.1));
  float slope=(uEdge.w-uEdge.y)/(uEdge.z-uEdge.x)*1.3;
  vec2 a=join(vec2(q.x-fx,uUnit),vec2((q.y-hy)/sqrt(1.+slope*slope),uUnit),uUnit*5.);
  float runs=0.,swell=0.,wave=k*(3.2*sin(p.x/k*.019+.4)+1.9*sin(p.x/k*.047+1.9));
  if(uFall.z==2.){
    // The curtain: a thick front with fingers that run ahead of it. The drips of the edge grow after it has passed.
    float f=p.y-uFall.x-k*(11.*sin(p.x/k*.016+1.)+6.*sin(p.x/k*.041)),r;
    vec2 c=vec2(f,uUnit*1.5);
    for(int i=ZERO;i<uDrips;i++){
      if(uForm[i].z>=0.)break;
      float d=drip(p,uDrip[i],uForm[i],r);
      c=join(c,vec2(d,r),uUnit*3.5);
    }
    a.x=max(a.x,c.x);
    if(a.x==c.x)a.y=c.y;
    float g=(c.x+uUnit*1.9)/(uUnit*1.5);
    swell=.75*exp(-g*g);
  }
  for(int i=ZERO;i<uDrips;i++){
    float r;
    if(uForm[i].z<0.)continue;
    float d=drip(q,uDrip[i],uForm[i],r);
    if(uForm[i].z>0.){float c=clamp(-d/r,0.,1.);c=c*c*(3.-2.*c);runs+=uForm[i].z*c;}
    else a=join(a,vec2(d,r),r*1.5+uUnit*.8);
  }
  a=join(a,vec2(uStrip.x+wave-q.y,uUnit*.9),uUnit*4.5);
  if(sheet>0.){
    // Its upper end, and its right one: it never goes down over her.
    a.x=cap(a.x,-60.-q.y,uUnit*2.);
    a.x=cap(a.x,p.x-uFall.y,uUnit*2.);
  }
  // The pool under the texts, and the one along the bottom that she stands on.
  if(uFall.z>0.){
    vec2 m=.5*(uPool.xy+uPool.zw),b=.5*(uPool.zw-uPool.xy)-uUnit*2.2,e=abs(p-m)-b;
    float d=length(max(e,0.))+min(max(e.x,e.y),0.)-uUnit*2.2+min(k,1.4*k-.5)*(6.*sin(p.x/k*.027+.8)+4.*sin(p.y/k*.043+p.x/k*.012)+2.5*sin(p.x/k*.071));
    a=join(a,vec2(d,uUnit),uUnit*4.);
  }
  // The same rim twice: a soft join would swell it.
  if(uFall.z>0.)a=join(a,vec2(uStrip.y+wave-p.y,uUnit*.9),.5);
  float s=-a.x,rho=a.y,t=clamp(s/rho,0.,1.),full=pow(min(rho/uUnit,1.),1.5);
  // Thick at its rim, as anything poured is.
  float lip=(s-rho*1.05)/(rho*.8);
  float x=s>0.?full*(t*(2.-t)+.3*exp(-lip*lip)*smoothstep(0.,.5,t)):max(-.5,full*2.*s/rho);
  // Less one: half floats are fine near nought, and a still pool lies at one. Coarser, its reflections get stairs.
  o=vec4(x-1.+(s>0.?runs*smoothstep(0.,1.,s/rho)+swell*t:0.),s,0.,1.);
}`;

const NOISE = `float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

/** kind 0: a razor's cut, 1: a slow shove, 2: the hole a drop makes, 3: a lump that falls in. */
export const SLASH_FRAG = `${HEAD}
uniform sampler2D uRest,uState,uKeep;
uniform vec4 uPts[${MAX_POINTS}]; // x, y, how far along, half width
uniform int uCount;
uniform float uKind,uSide,uHold,uKick,uSeed,uLip,uLetters;
${CELL_POS}${NOISE}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec2 p=here();
  vec4 s=texelFetch(uState,c,0);
  vec4 keep=texture(uKeep,gl_FragCoord.xy/uCells);
  float rest=texelFetch(uRest,c,0).r+1.,x=rest+s.r,was=x;
  if(uKind==3.){
    float r=length(p-uPts[0].xy)/uPts[0].w,g=exp(-r*r);
    x+=uLip*g*smoothstep(-.1,.3,x);
    s.b-=uKick*g;
  }else{
    float d=1e4,along=0.,across=0.,wide=1.,front=0.;
    bool past=false;
    if(uKind==2.){
      vec2 v=p-uPts[0].xy;
      float a=atan(v.y,v.x),lobes=vnoise(vec2(a*2.6+uSeed,uSeed))+.5*vnoise(vec2(a*6.+9.,uSeed));
      wide=uPts[0].w*(.9+.16*lobes);
      d=length(v)-wide;
      along=a*40.;
      across=length(v)/wide;
      if(d<uUnit*3.2)s.a=max(s.a,uHold-2.5*smoothstep(1.2,3.2,d/uUnit));
      float ring=d-uUnit*.62;
      ring/=uUnit*.5;
      float lip=uLip*exp(-ring*ring)*(.45+.6*lobes);
      float body=smoothstep(.05,.5,x);
      x=min(x,d/(uUnit*.5));
      if(d>0.)x=max(x,min(d/(uUnit*.32),body*(max(rest,0.)+lip)));
    }else{
      for(int i=ZERO;i<uCount-1;i++){
        vec4 A=uPts[i],B=uPts[i+1];
        vec2 e=B.xy-A.xy,v=p-A.xy;
        float way=dot(v,e)/max(dot(e,e),1e-3),t=clamp(way,0.,1.),r=mix(A.w,B.w,t),l=length(v-e*t),q=l-r;
        if(q<d){d=q;wide=r;past=way<0.&&A.z>0.;front=dot(v-e,e)/max(length(v-e)*length(e),1.);along=mix(A.z,B.z,t);across=(e.x*v.y-e.y*v.x)/max(length(e),1e-3);}
      }
      // A slow hand comes in short steps: what it has passed is done, or every step leaves a mark.
      if(past&&uKind==1.){o=s;return;}
      float body=smoothstep(.05,.5,x),shove=uKind;
      float ramp=uUnit*mix(.55,.95,shove),lumps=vnoise(p*(.42/uUnit)+uSeed*9.);
      // The lip goes up on the side the blade leans to. A slow hand heaps it up in lumps on both and before it, hardly where it began.
      float up=mix((.2+.8*smoothstep(-7.,7.,across*uSide))*(.45+.75*lumps)*smoothstep(3.,80.,along),(.12+.88*smoothstep(10.,150.,along))*(.25+1.05*lumps)*(1.+.35*smoothstep(-.3,1.,front)),shove)*uLip*smoothstep(2.2,5.6,wide);
      // Steep inside, gentle outside: only the highest lumps are steep enough for the lights.
      float ring=(d-uUnit*mix(.7,1.1,shove))/uUnit;
      ring/=ring<0.?.6:mix(.95,1.2,shove);
      float lip=up*exp(-ring*ring);
      float ways=vnoise(vec2(across*mix(.55,.2,shove)+uSeed*7.,along*.012+uSeed)),rimmed=clamp(abs(across)/max(wide,1.),0.,1.);
      // What the blade leaves behind: hair-thin lines, or the ridges of something blunt.
      float film=mix(.05*smoothstep(.8,.97,ways)*smoothstep(0.,2.5,-d),.0004+.004*smoothstep(.7,.95,ways)+.07*pow(rimmed,8.),shove);
      // Where it is thin as a hair it is shallow too.
      film-=.0009;
      float open=max(d/ramp+1.-smoothstep(0.,2.6,wide),d<0.?(film>0.?film:max(-.7,film*800.)):-.7);
      x=min(x,open);
      if(d>0.)x=max(x,body*(max(rest,0.)+lip)*smoothstep(0.,2.6,wide)*(1.-exp(-2.4*d/ramp)));
      // Some places let go sooner: the lips meet there first, and what is left between them is a broken line.
      if(d<uUnit*4.&&wide>.6)s.a=max(s.a,uHold-.9*smoothstep(.3,.7,vnoise(vec2(along*.27/uUnit+uSeed,uSeed)))-2.5*smoothstep(1.4,4.,d/uUnit));
      float kick=(d-3.)/5.;
      s.b+=body*mix(11.,0.,shove)*exp(-kick*kick)*smoothstep(1.,4.,wide);
    }
  }
  if(uLetters<1.5)x=max(x,min(.62,max((keep.r-.68)*1.7,keep.g*.62-.1)));
  // Bare ground stays as bare as it was.
  // Deep enough that the line between bare and wet is drawn from both sides, or it gets stairs.
  o=vec4(was<=0.&&x<=0.?min(s.r,max(x,-.7)-rest):clamp(x,-.7,2.6)-rest,s.gba);
}`;

export const FLOW_FRAG = `${HEAD}
uniform sampler2D uRest,uState,uKeep;
uniform float uDt,uNow,uFlow,uHurry,uLetters,uSlide,uEase;
${CELL_POS}
vec4 S(ivec2 c){return texelFetch(uState,clamp(c,ivec2(0),ivec2(uCells)-1),0);}
float R(ivec2 c){return texelFetch(uRest,clamp(c,ivec2(0),ivec2(uCells)-1),0).r+1.;}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float rest=R(c);
  if(uSlide>0.){
    // The whole sheet moves down and takes its cuts along.
    float k=uUnit/12.;
    vec2 p=here();
    p.y-=uSlide*(1.+.07*sin(p.x/k*.0105+.6)+.035*sin(p.x/k*.031+2.));
    vec4 s=p.y<0.?vec4(0):texture(uState,p/uSize);
    s.a=uNow+.3;
    if(rest<-.02)s=vec4(0);
    s.r=max(s.r,min(.62,texture(uKeep,gl_FragCoord.xy/uCells).g*.9-.2)-max(rest,0.))*step(-.02,rest);
    o=s;
    return;
  }
  vec4 s=S(c);
  float cell=uSize.x/uCells.x,x=rest+s.r,h=clamp(x,0.,2.2),late=uNow-s.a,gate=smoothstep(-.1,.9,late),sum=0.,lw=0.,lv=0.;
  float rh=max(rest,0.);
  // Thin it hardly runs, thick it does: the lips come together as fronts, they do not flood the ground.
  for(int i=ZERO;i<4;i++){
    ivec2 d=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
    vec4 n=S(c+d);
    float nr=R(c+d),nh=clamp(nr+n.r,0.,2.2),mean=.5*(h+nh),m=min(2.2,1.15*mean*mean)*min(gate,smoothstep(-.1,.9,uNow-n.a));
    sum+=m*(n.r-s.r);
    // Its own weight: what is thicker than it should be goes down.
    if(d.y!=0){float up=d.y<0?nh-max(nr,0.):h-rh;sum+=(d.y<0?1.:-1.)*.055*m*clamp(up,-.4,1.);}
    lw+=n.g-s.g;
    lv+=n.b-s.b;
  }
  float e=s.r+uDt*uFlow*uHurry/(cell*cell)*sum;
  // Then it levels out until nothing is left to see.
  float calm=gate*uEase;
  e*=1.-min(.5,uDt*calm*(.7*smoothstep(.3,1.,x)+4.*smoothstep(3.6,5.,late)*step(1.,s.a)));
  e=max(e,mix(-.7,-.12,gate)-max(rest,0.));
  float wet=smoothstep(.0,.35,x);
  float v=s.b+uDt*(30000./(cell*cell)*lw-9.*s.g)+uDt*70./(cell*cell)*lv;
  v*=1.-min(.4,uDt*2.4);
  float g=(s.g+uDt*v)*mix(.7,1.,wet);
  vec4 keep=texture(uKeep,gl_FragCoord.xy/uCells);
  float film=min(.62,max((keep.r-.68)*1.7,keep.g*.62-.1));
  if(uLetters<1.5&&film>0.)e=max(e,film-rest);
  o=vec4(e,g,v*mix(.5,1.,wet),s.a);
  if(abs(o.r)<.0004&&uEase>0.)o.r=0.;
}`;

/** The room the lacquer mirrors, asked by the slope of the surface: two tall windows, one above, small lamps. */
const STUDIO = `
// e: how much the slope turns within one pixel. A light thinner than that is spread out, or it sparkles.
float pane(vec2 q,vec2 c,vec2 s,float f,float e){f+=e;vec2 d=smoothstep(s+f,s-f,abs(q-c));return d.x*d.y*s.x/(s.x+.7*e);}
float fresnel(vec2 q){float c=1./sqrt(1.+dot(q,q));return .042+.958*pow(1.-c,5.);}
vec3 studio(vec2 q,float e){
  float bar=1.-.8*smoothstep(.09,.03,abs(q.y+.3));
  float l=19.*pane(q,vec2(-.92,-.12),vec2(.17,1.3),.09,e)*bar;
  l+=.9*pane(q,vec2(-1.25,-.1),vec2(.5,1.6),.5,e);
  l+=9.*pane(q,vec2(.95,-.2),vec2(.1,1.1),.08,e)*bar;
  l+=7.*pane(q,vec2(.06,-.95),vec2(.5,.2),.12,e)*(1.-.75*smoothstep(.08,.03,abs(q.x-.1)));
  vec2 a=q-vec2(-.42,-.52),b=q-vec2(.48,-.36);
  float s=e*e;
  l+=.27*exp(-dot(a,a)/(.0045+s))/(.0045+s)+.1*exp(-dot(b,b)/(.003+s))/(.003+s);
  return vec3(1.,.985,.955)*(l+.012+.2*smoothstep(.2,1.2,length(q))*smoothstep(3.2,1.5,length(q)));
}
vec3 toLinear(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 toScreen(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
const vec3 SUN=vec3(.9823,.7605,.0232);
`;

export const LIGHT_FRAG = `${HEAD}
uniform sampler2D uRest,uState,uKeep,uPhoto;
uniform vec2 uRes;
uniform vec4 uView;
uniform vec3 uBase;
uniform vec4 uWindow;  // where the large window lies on the still pool, how far it reaches
uniform vec2 uSwing;   // the pointer moves the lights
uniform vec4 uHand;    // x, y, how deep, how wide
uniform float uLive;   // 0: nothing but the resting shape
uniform float uGlass;  // how bright the window is at its upper end
uniform vec2 uClear;   // under this height the texts begin; the top bar
${STUDIO}${NOISE}
// Thickness at rest, what was done to it, ripples; their slopes, and how the thickness turns (xx, yy, xy). Smooth between the cells.
void field(vec2 c,out vec3 v,out vec3 dx,out vec3 dy,out vec3 turn){
  vec2 b=floor(c-.5),f=c-.5-b;
  ivec2 i0=ivec2(b),lim=ivec2(uCells)-1;
  vec4 wx,wy,gx,gy,hx=vec4(1.-f.x,3.*f.x-2.,1.-3.*f.x,f.x),hy=vec4(1.-f.y,3.*f.y-2.,1.-3.*f.y,f.y);
  vec2 g=1.-f,f2=f*f,f3=f2*f;
  wx=vec4(g.x*g.x*g.x,4.-6.*f2.x+3.*f3.x,1.+3.*f.x+3.*f2.x-3.*f3.x,f3.x)/6.;
  wy=vec4(g.y*g.y*g.y,4.-6.*f2.y+3.*f3.y,1.+3.*f.y+3.*f2.y-3.*f3.y,f3.y)/6.;
  gx=vec4(-g.x*g.x,3.*f2.x-4.*f.x,1.+2.*f.x-3.*f2.x,f2.x)*.5;
  gy=vec4(-g.y*g.y,3.*f2.y-4.*f.y,1.+2.*f.y-3.*f2.y,f2.y)*.5;
  v=dx=dy=turn=vec3(0);
  for(int j=ZERO;j<4;j++)for(int i=ZERO;i<4;i++){
    ivec2 at=clamp(i0+ivec2(i-1,j-1),ivec2(0),lim);
    vec3 s=vec3(texelFetch(uRest,at,0).r,0.,0.);
    if(uLive>0.)s.yz=texelFetch(uState,at,0).rg;
    v+=s*(wx[i]*wy[j]);
    dx+=s*(gx[i]*wy[j]);
    dy+=s*(wx[i]*gy[j]);
    turn+=(s.x+s.y)*vec3(hx[i]*wy[j],wx[i]*hy[j],gx[i]*gy[j]);
  }
}
// The contact with the ground is round: how much steeper that makes it at this thickness.
float swellOf(float a,out float t){
  float q=1.+a*a;
  t=sqrt(a*a+.95*a/q);
  return (2.*a+.95*(1.-a*a)/(q*q))/(2.*max(t,.13));
}
float thick(vec2 p){
  vec2 u=p/uSize;
  return 1.+texture(uRest,u).r+(uLive>0.?texture(uState,u).r:0.);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*uSize;
  float px=uSize.x/uRes.x,cell=uSize.x/uCells.x;
  vec2 at=(p-uView.xy)/uView.zw;
  vec3 ground=SUN;
  if(at.x>.6&&at.x<1.&&at.y>0.&&at.y<1.)ground=mix(SUN,toLinear(texture(uPhoto,at).rgb),smoothstep(.6,.64,at.x)*smoothstep(1.,.955,at.y));
  float far=texture(uRest,p/uSize).g;
  if(far<-64.&&uLive==0.){o=vec4(toScreen(ground),1);return;}
  vec3 v,dx,dy,turn;
  field(p/cell,v,dx,dy,turn);
  float x=v.x+v.y+1.;
  vec2 g=vec2(dx.x+dx.y,dy.x+dy.y)/cell;
  float hand=0.;
  if(uHand.z>0.){
    vec2 e=(p-uHand.xy)/uHand.w;
    hand=uHand.z*exp(-dot(e,e))*smoothstep(.2,.9,x);
    x-=hand;
    g+=2.*hand*e/uHand.w;
  }
  float cover=clamp(x/max(length(g)*px,.004)+.5,0.,1.);
  // Shade of the thick rim on the ground beside it.
  float shade=0.;
  if(cover<1.){
    for(int i=ZERO+1;i<=4;i++)shade+=smoothstep(.05,1.1,thick(p-vec2(.72,.86)*uUnit*(.35*float(i*i)*.42+.2)))*(.34-.055*float(i));
    ground*=mix(vec3(1),vec3(.58,.51,.30),min(1.,shade*1.15));
  }
  if(cover<=0.){o=vec4(toScreen(ground),1);return;}
  float a=max(x,.0008),t,t1,rise=swellOf(a,t),more=abs(swellOf(a+.02,t1)-rise)*50.;
  vec2 slope=-(rise*g+vec2(dx.z,dy.z)/cell)*uUnit;
  // Steeper than this only makes a dotted line of light.
  float held=min(1.,2.4/max(length(slope),.01));
  slope*=held;
  // How far the slope turns within a pixel. Not from fwidth: that goes by pairs of pixels and leaves dots along every light.
  float ends=abs(g.x)+abs(g.y);
  float foot=.5*px*uUnit*held*(rise*(abs(turn.x)+abs(turn.y)+2.*abs(turn.z))/(cell*cell)+more*ends*ends);
  // Nothing poured is quite flat.
  vec2 k=p*(12./uUnit);
  float flat_=smoothstep(.55,1.,a);
  vec2 waves=flat_*.5*vec2(.034*cos(k.x*.0216+.9*sin(k.y*.0072))+.022*cos(k.x*.047+k.y*.011+2.),.011*cos(k.y*.017+k.x*.006+1.)+.006*cos(k.y*.041-k.x*.013));
  slope+=waves;
  vec2 q=slope+vec2(-uSwing.x*.16,-uSwing.y*.12)-(p-uSize*vec2(.42,.45))/uSize.x*.16;
  float f=fresnel(q);
  float calm=texture(uKeep,p/uSize).g,letters=texture(uKeep,p/uSize).r;
  // The large window, sharp where the lacquer lies still, bent by every ridge and spread out where that bends hard.
  // Ripples and cuts only darken it: bent by them too, it would draw contour lines.
  float e=min(3.,foot*9.);
  vec2 w=(p-uWindow.xy-uSwing*uWindow.zw*.45)/uWindow.zw+(waves-vec2(dx.x,dy.x)*rise*held*uUnit/cell)*vec2(9.,8.);
  w.x+=w.y*.45+.1*sin(w.y*3.4+.6);
  float win=smoothstep(-1.-e,-.97+e,w.x)*smoothstep(1.+e,.9-e,w.x)*smoothstep(-1.-e,-.985+e,w.y)*pow(clamp(.5-.5*w.y,0.,1.),1.7);
  win*=1.-.85*smoothstep(.06+e,.045,abs(w.x-.16))*.05/(.05+e);
  win*=1.-.85*(smoothstep(.022+e,.014,abs(w.y+.45))+smoothstep(.022+e,.014,abs(w.y-.12)))*.03/(.03+e);
  float changed=abs(v.y)+.4*uUnit/cell*length(vec2(dx.y,dy.y)),made=smoothstep(.04,.25,changed),steep=length(slope);
  win*=smoothstep(.2,.8,x)*(1.-.75*made*smoothstep(.1,.5,steep));
  vec3 light=studio(q,min(1.2,foot))*f;
  // A fresh lip is black: one thin line on the side of the light, and that is broken.
  if(made>0.)light*=mix(1.,(.1+1.7*smoothstep(.42,.74,vnoise(p*(.5/uUnit)+3.)))*smoothstep(-.1,.6,dot(slope,vec2(-.55,-.83))/max(steep,.01))*smoothstep(.1,.5,x)*smoothstep(.72,.36,foot),made*smoothstep(.2,.6,steep));
  light+=vec3(1.,.97,.92)*win*uGlass/(1.+3.*e)*(1.-.85*letters);
  // The yellow beside it, mirrored in every flank that looks that way.
  if(steep>.12){
    vec2 way=slope/steep;
    float seen=0.;
    for(int i=ZERO+1;i<=4;i++){float d=uUnit*(.35+.55*float(i));seen+=exp(-9.*max(thick(p+way*d),0.))*(.46-.08*float(i));}
    light+=SUN*seen*(.05*smoothstep(.12,.6,steep)+.75*fresnel(slope*.8)*smoothstep(.5,2.,steep))*mix(1.,smoothstep(.95,.1,x),smoothstep(0.,.03,changed));
  }
  light*=1.-.8*calm*smoothstep(1.2,.3,steep);
  light*=1.-smoothstep(uSize.y-34.,uSize.y-3.,p.y);
  light*=1.-.55*smoothstep(uClear.y,uClear.y*.3,p.y);
  // Yellow through a thin black film is a darker yellow, then olive, never brown.
  vec3 through=exp(-t*vec3(15.,14.3,30.));
  vec3 wet=ground*through+uBase*(1.-through)+light;
  o=vec4(toScreen(mix(ground,wet,cover)),1);
}`;

export const DROP_VERT = `#version 300 es
layout(location=0) in vec4 aPlace; // x, y, radius, how long it is drawn out
layout(location=1) in vec4 aForm;  // direction, how flat, kind (1 shadow, -1 a drop on the yellow, 0 on the black), strength
uniform vec2 uSize;
uniform float uPx;
out vec2 vAt;
out vec4 vForm;
out float vR;
flat out vec2 vDir;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec2 dir=vec2(cos(aForm.x),sin(aForm.x));
  float r=aPlace.z,grow=1.+(aForm.z>0.?1.2:1.5*uPx/max(r,.5));
  vec2 l=c*grow*vec2(r*aPlace.w,r/sqrt(aPlace.w));
  vec2 p=aPlace.xy+dir*l.x+vec2(-dir.y,dir.x)*l.y;
  vAt=c*grow;vForm=aForm;vR=r;vDir=dir;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,0,1);
}`;

export const DROP_FRAG = `#version 300 es
precision highp float;
in vec2 vAt;
in vec4 vForm;
in float vR;
flat in vec2 vDir;
uniform float uPx;
uniform vec3 uBase;
uniform vec2 uSwing;
out vec4 o;
${STUDIO}
void main(){
  float d=length(vAt);
  if(vForm.z>0.){o=vec4(.12,.05,0.,1.)*smoothstep(2.,.2,d)*vForm.w*.55;return;}
  // Drawn out, it has a thick head and a thin tail.
  vec2 a=vAt;
  float cover=clamp((1.-d)*vR/uPx+.5,0.,1.);
  if(cover<=0.)discard;
  d=min(d,.995);
  vec2 n=a/max(.36,sqrt(1.-d*d))*vForm.y;
  vec2 q=vDir*n.x+vec2(-vDir.y,vDir.x)*n.y;
  float steep=length(q);
  vec3 c=uBase+studio(q-uSwing*.12,uPx/max(vR,1.))*fresnel(q)+SUN*(.3*fresnel(q*.8)*smoothstep(.9,2.6,steep)+.012*smoothstep(.3,1.2,steep))*(.12-.88*vForm.z)*smoothstep(-1.,.6,q.x/max(steep,.01));
  o=vec4(toScreen(c)*cover,cover)*vForm.w;
}`;
